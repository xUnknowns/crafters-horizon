import type { PlanLimits } from '../src/config/planRules'

export const API_BASE_URL = 'https://craftershorizon.ripdeath56.workers.dev'
export const SESSION_KEY = 'ch_session_token'
export const USER_KEY = 'ch_user_profile'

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

export type Usage = { expensesThisMonth: number; activeSubscriptions: number }
export type AuthSnapshot = { user: UserProfile; planLimits: PlanLimits; usage: Usage }
type AuthResponse = AuthSnapshot & { token: string; expiresAt: string }

async function request<T>(path: string, body?: unknown, token?: string, method: 'GET' | 'POST' | 'DELETE' = body === undefined ? 'GET' : 'POST'): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers: {
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  })
  const payload = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(payload.error || 'Request failed. Please try again.')
  return payload as T
}

export const authApi = {
  register: (values: { username: string; firstName: string; lastName: string; email: string; password: string }) =>
    request<AuthResponse>('/api/auth/register', values),
  login: (identity: string, password: string) => request<AuthResponse>('/api/auth/login', { identity: identity.trim(), password }),
  me: (token: string) => request<AuthSnapshot>('/api/auth/me', undefined, token),
  logout: (token: string) => request<{ ok: true }>('/api/auth/logout', {}, token),
  changePassword: (token: string, currentPassword: string, newPassword: string) =>
    request<{ ok: true }>('/api/auth/password', { currentPassword, newPassword }, token),
  createCheckout: (token: string, planId: string, billingCycle: NonNullable<UserProfile['billing_cycle']>) =>
    request<{ checkoutId: string; purchaseUrl: string }>('/api/checkout/create', { planId, billingCycle }, token),
  cancelPlan: (token: string) => request<{ ok: true }>('/api/subscription/plan/cancel', {}, token),
  renewPlan: (token: string) => request<{ checkoutId: string; purchaseUrl: string }>('/api/subscription/plan/renew', {}, token),
  clearPlan: (token: string) => request<{ ok: true }>('/api/subscription/plan', undefined, token, 'DELETE'),
  billingHistory: (token: string) => request<{ invoices: { plan_name: string; amount: number; purchased_at: string; renews_at: string | null; billing_cycle: string }[] }>('/api/billing/history', undefined, token),
}
