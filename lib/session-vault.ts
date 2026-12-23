import { invoke, isTauri } from '@tauri-apps/api/core'

const VAULT_DB = 'crafters-horizon-vault'
const VAULT_STORE = 'secrets'
const KEY_ENTRY = 'session-key'
const TOKEN_ENTRY = 'session-token'

type SealedToken = { iv: Uint8Array; data: ArrayBuffer }

let cachedToken: string | null = null

function openVault(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(VAULT_DB, 1)
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(VAULT_STORE)) request.result.createObjectStore(VAULT_STORE)
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

function readEntry<T>(db: IDBDatabase, key: string): Promise<T | undefined> {
  return new Promise((resolve, reject) => {
    const request = db.transaction(VAULT_STORE, 'readonly').objectStore(VAULT_STORE).get(key)
    request.onsuccess = () => resolve(request.result as T | undefined)
    request.onerror = () => reject(request.error)
  })
}

function writeEntries(db: IDBDatabase, entries: [string, unknown][]): Promise<void> {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(VAULT_STORE, 'readwrite')
    const store = transaction.objectStore(VAULT_STORE)
    for (const [key, value] of entries) store.put(value, key)
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(transaction.error)
    transaction.onabort = () => reject(transaction.error)
  })
}

function deleteEntries(db: IDBDatabase, keys: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(VAULT_STORE, 'readwrite')
    const store = transaction.objectStore(VAULT_STORE)
    for (const key of keys) store.delete(key)
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(transaction.error)
    transaction.onabort = () => reject(transaction.error)
  })
}

function browserVaultAvailable(): boolean {
  return typeof indexedDB !== 'undefined' && typeof globalThis.crypto?.subtle !== 'undefined'
}

async function readBrowserToken(): Promise<string | null> {
  if (!browserVaultAvailable()) return null
  const db = await openVault()
  try {
    const [key, sealed] = await Promise.all([readEntry<CryptoKey>(db, KEY_ENTRY), readEntry<SealedToken>(db, TOKEN_ENTRY)])
    if (!key || !sealed) return null
    const plain = await globalThis.crypto.subtle.decrypt({ name: 'AES-GCM', iv: sealed.iv }, key, sealed.data)
    return new TextDecoder().decode(plain)
  } catch {
    await deleteEntries(db, [TOKEN_ENTRY, KEY_ENTRY]).catch(() => undefined)
    return null
  } finally {
    db.close()
  }
}

async function writeBrowserToken(token: string): Promise<void> {
  if (!browserVaultAvailable()) return
  const db = await openVault()
  try {
    let key = await readEntry<CryptoKey>(db, KEY_ENTRY)
    if (!key) {
      key = await globalThis.crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
      await writeEntries(db, [[KEY_ENTRY, key]])
    }
    const iv = globalThis.crypto.getRandomValues(new Uint8Array(12))
    const data = await globalThis.crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(token))
    await writeEntries(db, [[TOKEN_ENTRY, { iv, data }]])
  } finally {
    db.close()
  }
}

async function deleteBrowserToken(): Promise<void> {
  if (!browserVaultAvailable()) return
  const db = await openVault()
  try {
    await deleteEntries(db, [TOKEN_ENTRY, KEY_ENTRY])
  } finally {
    db.close()
  }
}

export async function readSecureSessionToken(): Promise<string | null> {
  if (cachedToken) return cachedToken
  const token = isTauri() ? await invoke<string | null>('get_session_token') : await readBrowserToken()
  cachedToken = token || null
  return cachedToken
}

export async function writeSecureSessionToken(token: string): Promise<void> {
  cachedToken = token
  try {
    if (isTauri()) await invoke('set_session_token', { token })
    else await writeBrowserToken(token)
  } catch {
    // A storage failure keeps the session alive in memory for this run only.
  }
}

export async function deleteSecureSessionToken(): Promise<void> {
  cachedToken = null
  try {
    if (isTauri()) await invoke('delete_session_token')
    else await deleteBrowserToken()
  } catch {
    // Clearing memory is enough when persistent storage is unavailable.
  }
}
