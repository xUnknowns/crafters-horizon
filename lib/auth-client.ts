import { isTauri } from '@tauri-apps/api/core'
import type { PlanLimits } from '../src/config/planRules'
import { readSecureSessionToken } from './session-vault'

export const API_BASE_URL = 'https://craftershorizon.ripdeath56.workers.dev'
export const SESSION_EXPIRED_EVENT = 'crafters-horizon:session-expired'

export type UserProfile = {
  id: string
  username: string
  first_name: string
  last_name: string
  email: string
  active_plan: string
  billing_cycle: 'weekly' | 'monthly' | 'quarterly' | 'yearly' | null
  plan_status: 'active' | 'cancelled' | 'expired'
  plan_renews_at: string | null
}

export type Usage = { expensesThisMonth: number; activeSubscriptions: number; aiScansThisMonth: number }
export type AuthSnapshot = { user: UserProfile; planLimits: PlanLimits; usage: Usage; expiresAt: string }
export type AuthResponse = AuthSnapshot & { token?: string }
export type DeviceSession = {
  id: string
  deviceName: string
  deviceType: 'desktop' | 'browser' | 'phone' | 'tablet'
  platform: string
  location: string
  createdAt: string
  lastSeenAt: string
  expiresAt: string
  revokedAt: string | null
  isCurrent: boolean
  status: 'active' | 'expired' | 'revoked'
}

export function notifySessionExpired() {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT))
}

export async function resolveSessionToken(token?: string): Promise<string | undefined> {
  if (token) return token
  return (await readSecureSessionToken()) || undefined
}

function clientSessionHeaders(): Record<string, string> {
  const nativeApp = isTauri()
  const userAgent = typeof navigator === 'undefined' ? '' : navigator.userAgent
  const rawPlatform = typeof navigator === 'undefined' ? '' : navigator.platform
  const platform = /win/i.test(rawPlatform || userAgent) ? 'Windows'
    : /mac|iphone|ipad/i.test(rawPlatform || userAgent) ? 'macOS'
      : /android/i.test(userAgent) ? 'Android'
        : /linux/i.test(rawPlatform || userAgent) ? 'Linux' : 'Unknown'
  const browser = /Edg\//i.test(userAgent) ? 'Edge'
    : /OPR\//i.test(userAgent) ? 'Opera'
      : /Firefox\//i.test(userAgent) ? 'Firefox'
        : /Chrome\//i.test(userAgent) ? 'Chrome'
          : /Safari\//i.test(userAgent) ? 'Safari' : 'Browser'
  const type = nativeApp ? 'desktop' : /ipad|tablet/i.test(userAgent) ? 'tablet' : /mobile|iphone|android/i.test(userAgent) ? 'phone' : 'browser'
  return {
    'X-Session-Transport': nativeApp ? 'native' : 'browser',
    'X-Device-Name': nativeApp ? `Crafters Horizon - ${platform}` : `${browser} - ${platform}`,
    'X-Device-Type': type,
    'X-Device-Platform': platform,
  }
}

async function request<T>(path: string, body?: unknown, token?: string, method: 'GET' | 'POST' | 'PUT' | 'DELETE' = body === undefined ? 'GET' : 'POST', sessionStart = false): Promise<T> {
  const authorizationToken = await resolveSessionToken(token)
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    credentials: 'omit',
    headers: {
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...(authorizationToken ? { Authorization: `Bearer ${authorizationToken}` } : {}),
      ...(sessionStart ? clientSessionHeaders() : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  })
  const payload = await response.json().catch(() => ({}))
  if (response.status === 401 && authorizationToken) notifySessionExpired()
  if (!response.ok) throw new Error(payload.error || 'Request failed. Please try again.')
  return payload as T
}

export const authApi = {
  register: (values: { username: string; firstName: string; lastName: string; email: string; password: string }) =>
    request<AuthResponse>('/api/auth/register', values, undefined, 'POST', true),
  login: (identity: string, password: string) => request<AuthResponse>('/api/auth/login', { identity: identity.trim(), password }, undefined, 'POST', true),
  me: (token: string) => request<AuthResponse>('/api/auth/me', undefined, token),
  logout: (token: string) => request<{ ok: true }>('/api/auth/logout', {}, token),
  changePassword: (token: string, currentPassword: string, newPassword: string) =>
    request<{ ok: true }>('/api/auth/password', { currentPassword, newPassword }, token),
  updateProfile: (token: string, values: { username: string; firstName: string; lastName: string }) =>
    request<AuthSnapshot & { expiresAt: string }>('/api/auth/profile', values, token, 'PUT'),
  sessions: (token: string) => request<{ sessions: DeviceSession[] }>('/api/auth/sessions', undefined, token),
  revokeSession: (token: string, sessionId: string) => request<{ ok: true }>(`/api/auth/sessions/${encodeURIComponent(sessionId)}`, undefined, token, 'DELETE'),
  deleteSessionLog: (token: string, sessionId: string) => request<{ ok: true }>(`/api/auth/sessions/${encodeURIComponent(sessionId)}/log`, undefined, token, 'DELETE'),
  revokeAllSessions: (token: string) => request<{ ok: true }>('/api/auth/sessions/revoke-all', {}, token),
  createCheckout: (token: string, planId: string, billingCycle: NonNullable<UserProfile['billing_cycle']>) =>
    request<{ checkoutId: string; purchaseUrl: string }>('/api/checkout/create', { planId, billingCycle }, token),
  cancelPlan: (token: string) => request<{ ok: true }>('/api/subscription/plan/cancel', {}, token),
  renewPlan: (token: string) => request<{ checkoutId: string; purchaseUrl: string }>('/api/subscription/plan/renew', {}, token),
  clearPlan: (token: string) => request<{ ok: true }>('/api/subscription/plan', undefined, token, 'DELETE'),
  billingHistory: (token: string) => request<{ invoices: { id: string; plan_name: string; amount: number | string; purchased_at: string; renews_at: string | null; billing_cycle: string }[] }>('/api/billing/history', undefined, token),
  deleteBillingHistory: (token: string, ids: string[]) => request<{ ok: true }>('/api/billing/history', { ids }, token, 'DELETE'),
  clearBillingHistory: (token: string) => request<{ ok: true }>('/api/billing/history', undefined, token, 'DELETE'),
}
