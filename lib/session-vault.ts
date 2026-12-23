import { invoke, isTauri } from '@tauri-apps/api/core'

export async function readSecureSessionToken(): Promise<string | null> {
  if (!isTauri()) return null
  return invoke<string | null>('get_session_token')
}

export async function writeSecureSessionToken(token: string): Promise<void> {
  if (!isTauri()) return
  await invoke('set_session_token', { token })
}

export async function deleteSecureSessionToken(): Promise<void> {
  if (!isTauri()) return
  await invoke('delete_session_token')
}
