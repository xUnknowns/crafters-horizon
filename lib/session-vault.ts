import { invoke, isTauri } from '@tauri-apps/api/core'

const STORAGE_KEY = 'ch_session_token'
let cachedToken: string | null = null

function readBrowserToken(): string | null {
  if (typeof window === 'undefined') return null
  try {
    return window.localStorage.getItem(STORAGE_KEY)
  } catch {
    return null
  }
}

export async function readSecureSessionToken(): Promise<string | null> {
  if (cachedToken) return cachedToken
  const token = isTauri() ? await invoke<string | null>('get_session_token') : readBrowserToken()
  cachedToken = token || null
  return cachedToken
}

export async function writeSecureSessionToken(token: string): Promise<void> {
  cachedToken = token
  if (isTauri()) {
    try {
      await invoke('set_session_token', { token })
    } catch {
      // The session stays alive in memory if the OS keyring is unavailable.
    }
    return
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, token)
  } catch {
    // The session stays alive in memory when storage is blocked.
  }
}

export async function deleteSecureSessionToken(): Promise<void> {
  cachedToken = null
  if (isTauri()) {
    try {
      await invoke('delete_session_token')
    } catch {
      // Nothing else to clear when the keyring is unavailable.
    }
    return
  }
  try {
    window.localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Nothing else to clear when storage is blocked.
  }
}
