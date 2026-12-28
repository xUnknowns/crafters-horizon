import { isTauri } from '@tauri-apps/api/core'
import { API_BASE_URL, resolveSessionToken } from './auth-client'

export type NotificationType = 'subscription_due' | 'subscription_overdue' | 'subscription_expired' | 'plan_renewal' | 'budget_warning' | 'budget_limit' | 'security_login'
export type NotificationDetails = {
  userName?: string
  subscriptionName?: string
  amount?: number
  currency?: string
  billingCycle?: string
  renewalDate?: string
  deviceName?: string
  platform?: string
  location?: string
  plan?: string
  category?: string
  percent?: number
  budgetLimit?: number
  spend?: number
}
export type NotificationRecord = {
  id: string
  type: NotificationType
  title: string
  body: string
  created_at: string
  read_at: string | null
  entity_id?: string
  details?: NotificationDetails
}
export type NotificationPlan = 'free' | 'starter' | 'pro'

const LOCAL_HISTORY_PREFIX = 'ch_notifications_history:'
const NATIVE_SEEN_PREFIX = 'ch_notifications_native_seen:'
const DISMISSED_PREFIX = 'ch_notifications_dismissed:'
const ALLOWED_TYPES = new Set<NotificationType>(['subscription_due', 'subscription_overdue', 'subscription_expired', 'plan_renewal', 'budget_warning', 'budget_limit', 'security_login'])

function localHistoryKey(userId: string) { return `${LOCAL_HISTORY_PREFIX}${userId}` }
function nativeSeenKey(userId: string) { return `${NATIVE_SEEN_PREFIX}${userId}` }
function dismissedKey(userId: string) { return `${DISMISSED_PREFIX}${userId}` }
function loadLocalHistory(userId: string): NotificationRecord[] {
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(localHistoryKey(userId)) || '[]')
    return Array.isArray(value) ? value.filter(isNotificationRecord) : []
  } catch { return [] }
}
function saveLocalHistory(userId: string, records: NotificationRecord[]) {
  try { window.localStorage.setItem(localHistoryKey(userId), JSON.stringify(records)) } catch { /* Storage may be unavailable or full. */ }
}
function loadDismissedIds(userId: string) {
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(dismissedKey(userId)) || '[]')
    return new Set(Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string') : [])
  } catch { return new Set<string>() }
}
function saveDismissedIds(userId: string, ids: Set<string>) {
  try { window.localStorage.setItem(dismissedKey(userId), JSON.stringify([...ids].slice(-1000))) } catch { /* Dismissals remain best-effort if storage is unavailable. */ }
}
function isNotificationRecord(value: unknown): value is NotificationRecord {
  if (!value || typeof value !== 'object') return false
  const item = value as Partial<NotificationRecord>
  const detailsValid = item.details === undefined || (typeof item.details === 'object' && item.details !== null && !Array.isArray(item.details))
  return typeof item.id === 'string' && ALLOWED_TYPES.has(item.type as NotificationType) && typeof item.title === 'string' && typeof item.body === 'string' && typeof item.created_at === 'string' && (item.read_at === null || typeof item.read_at === 'string') && detailsValid
}

async function authorizedPost<T>(path: string, token: string, body: unknown): Promise<T> {
  const authorizationToken = await resolveSessionToken(token)
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: 'POST', cache: 'no-store', credentials: 'omit',
    headers: { 'Content-Type': 'application/json', ...(authorizationToken ? { Authorization: `Bearer ${authorizationToken}` } : {}) },
    body: JSON.stringify(body),
  })
  const payload: unknown = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(payload && typeof payload === 'object' && 'error' in payload && typeof payload.error === 'string' ? payload.error : 'Notification request failed.')
  return payload as T
}

export async function checkNotifications(token: string): Promise<{ notifications: NotificationRecord[]; plan: NotificationPlan }> {
  const result = await authorizedPost<{ notifications: NotificationRecord[]; plan: NotificationPlan }>('/api/notifications/check', token, {})
  if (!result || !Array.isArray(result.notifications) || !['free', 'starter', 'pro'].includes(result.plan)) throw new Error('Unexpected notification response.')
  return { ...result, notifications: result.notifications.filter(isNotificationRecord) }
}

export function saveNotificationHistory(userId: string, records: NotificationRecord[]) {
  saveLocalHistory(userId, records)
}

export function getFreeHistory(userId: string, candidates: NotificationRecord[]) {
  const old = loadLocalHistory(userId)
  const dismissed = loadDismissedIds(userId)
  const byId = new Map(old.filter((record) => !dismissed.has(record.id)).map((record) => [record.id, record]))
  for (const candidate of candidates) {
    if (dismissed.has(candidate.id)) continue
    const saved = byId.get(candidate.id)
    byId.set(candidate.id, saved ? { ...candidate, read_at: saved.read_at } : candidate)
  }
  const records = [...byId.values()].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
  saveLocalHistory(userId, records)
  return records
}

export function deleteLocalNotifications(userId: string, ids?: string[]) {
  const old = loadLocalHistory(userId)
  const deleting = ids ? new Set(ids) : new Set(old.map((record) => record.id))
  const records = old.filter((record) => !deleting.has(record.id))
  const dismissed = loadDismissedIds(userId)
  deleting.forEach((id) => dismissed.add(id))
  saveDismissedIds(userId, dismissed)
  saveLocalHistory(userId, records)
  return records
}

export function markFreeRead(userId: string, ids: string[]) {
  const idSet = new Set(ids)
  const now = new Date().toISOString()
  const records = loadLocalHistory(userId).map((record) => idSet.has(record.id) && !record.read_at ? { ...record, read_at: now } : record)
  saveLocalHistory(userId, records)
  return records
}

export async function markPaidRead(token: string, ids: string[]) {
  await authorizedPost<{ ok: true }>('/api/notifications/read', token, { ids })
}

export async function deletePaidNotifications(token: string, ids?: string[]) {
  await authorizedPost<{ ok: true }>('/api/notifications/delete', token, ids ? { ids } : { all: true })
}

export async function sendNativeNotifications(userId: string, records: NotificationRecord[]) {
  if (!isTauri() || records.length === 0) return
  try {
    const { isPermissionGranted, requestPermission, sendNotification } = await import('@tauri-apps/plugin-notification')
    let granted = await isPermissionGranted()
    if (!granted) granted = (await requestPermission()) === 'granted'
    if (!granted) return
    let seen: string[] = []
    try {
      const value: unknown = JSON.parse(window.localStorage.getItem(nativeSeenKey(userId)) || '[]')
      if (Array.isArray(value)) seen = value.filter((id): id is string => typeof id === 'string')
    } catch { /* Treat malformed state as empty. */ }
    const known = new Set(seen)
    const unseen = records.filter((record) => !known.has(record.id))
    if (!unseen.length) return
    // Persist before sending so Strict Mode/retries cannot emit duplicate alerts.
    const next = [...seen, ...unseen.map((record) => record.id)].slice(-500)
    try { window.localStorage.setItem(nativeSeenKey(userId), JSON.stringify(next)) } catch { /* Continue with current-session alerting. */ }
    for (const record of unseen) sendNotification({ title: record.title, body: record.body })
  } catch { /* Native notifications are best-effort; history remains available in-app. */ }
}
