export type NotificationPreferences = {
  inApp: boolean
  subscriptions: boolean
  renewals: boolean
  security: boolean
  finance: boolean
  sound: boolean
  visual: boolean
}

const KEY = 'ch_notification_preferences'
const UPDATED_EVENT = 'ch-notification-preferences-changed'
export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences = {
  inApp: true,
  subscriptions: true,
  renewals: true,
  security: true,
  finance: true,
  sound: false,
  visual: true,
}

export function getNotificationPreferences(): NotificationPreferences {
  if (typeof window === 'undefined') return DEFAULT_NOTIFICATION_PREFERENCES
  try {
    const saved: unknown = JSON.parse(window.localStorage.getItem(KEY) || '{}')
    if (!saved || typeof saved !== 'object') return DEFAULT_NOTIFICATION_PREFERENCES
    const values = saved as Partial<NotificationPreferences>
    return Object.fromEntries(Object.entries(DEFAULT_NOTIFICATION_PREFERENCES).map(([key, fallback]) => [key, typeof values[key as keyof NotificationPreferences] === 'boolean' ? values[key as keyof NotificationPreferences] : fallback])) as NotificationPreferences
  } catch { return DEFAULT_NOTIFICATION_PREFERENCES }
}

export function saveNotificationPreferences(preferences: NotificationPreferences) {
  try { window.localStorage.setItem(KEY, JSON.stringify(preferences)) } catch { /* Preferences remain active until reload if storage is unavailable. */ }
  window.dispatchEvent(new Event(UPDATED_EVENT))
}

export function notificationMatchesPreferences(type: string, preferences: NotificationPreferences) {
  if (!preferences.inApp) return false
  if (type === 'subscription_due' || type === 'subscription_overdue' || type === 'subscription_expired') return preferences.subscriptions
  if (type === 'plan_renewal') return preferences.renewals
  if (type === 'security_login') return preferences.security
  if (type === 'budget_warning' || type === 'budget_limit') return preferences.finance
  return true
}

export function notificationPreferencesEventName() { return UPDATED_EVENT }

export async function playNotificationSound() {
  try {
    const audio = new Audio('/notification-chime.mp3')
    audio.volume = 0.45
    await audio.play()
  } catch { /* Browsers may block playback until the user interacts with the app. */ }
}
