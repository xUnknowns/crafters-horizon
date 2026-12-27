import { isTauri } from '@tauri-apps/api/core'
import { API_BASE_URL, notifySessionExpired, resolveSessionToken } from './auth-client'
import { DEFAULT_CURRENCY_RATES, currencies, type Currency, type CurrencyRates } from './currency'

export type { Currency, CurrencyRates } from './currency'
export type Expense = {
  id: string
  merchant: string
  category: string
  amount: number
  currency: Currency
  occurred_at: string
}
export type Subscription = {
  id: string
  name: string
  category: string
  amount: number
  currency: Currency
  billing_cycle: 'weekly' | 'monthly' | 'quarterly' | 'annual'
  next_billing_at: string
}
export type Budget = {
  id: string
  category: string
  monthly_limit: number
  currency: Currency
}
export type ScannedReceipt = {
  merchant: string
  amount: number
  currency: 'USD'
  originalAmount: number
  detectedCurrency: Currency
  category: string
  date: string
  recordType: 'subscription' | 'transaction'
  billingCycle: Subscription['billing_cycle'] | null
  nextBillingAt: string
}

export function toApiDate(value: string) {
  if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(value)) throw new RangeError('Date must use YYYY-MM-DD format.')
  const date = new Date(`${value}T12:00:00Z`)
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) throw new RangeError('Date must be a valid calendar date.')
  return date.toISOString()
}

async function fetchCurrencyRates(): Promise<CurrencyRates> {
  const response = await fetch(`${API_BASE_URL}/api/rates`, { cache: 'force-cache' })
  const payload: unknown = await response.json().catch(() => null)
  if (!response.ok || !payload || typeof payload !== 'object' || !('base' in payload) || payload.base !== 'USD' || !('rates' in payload) || !payload.rates || typeof payload.rates !== 'object') {
    throw new Error('Currency rates are unavailable.')
  }
  const source = payload.rates as Record<string, unknown>
  const rates = { ...DEFAULT_CURRENCY_RATES.rates }
  for (const currency of currencies) {
    if (currency === 'USD') continue
    const rate = source[currency]
    if (typeof rate === 'number' && Number.isFinite(rate) && rate > 0) rates[currency] = rate
  }
  return { base: 'USD', rates }
}

export class FinanceApiError extends Error {
  constructor(message: string, readonly status: number, readonly upgradeRequired = false) {
    super(message)
    this.name = 'FinanceApiError'
  }
}

async function request<T>(path: string, token: string, method: 'GET' | 'POST' | 'PUT' | 'DELETE', body?: unknown): Promise<T> {
  const authorizationToken = await resolveSessionToken(token)
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    cache: 'no-store',
    credentials: 'omit',
    headers: {
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...(authorizationToken ? { Authorization: `Bearer ${authorizationToken}` } : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  })
  const payload: unknown = await response.json().catch(() => ({}))
  if (response.status === 401 && token) notifySessionExpired()
  if (!response.ok) {
    const error = payload && typeof payload === 'object' && 'error' in payload && typeof payload.error === 'string'
      ? payload.error
      : 'Request failed. Please try again.'
    const upgradeRequired = Boolean(payload && typeof payload === 'object' && 'upgradeRequired' in payload && payload.upgradeRequired === true)
    throw new FinanceApiError(error, response.status, upgradeRequired)
  }
  return payload as T
}

export const financeApi = {
  rates: fetchCurrencyRates,
  scanReceipt: (token: string, image: string) => request<ScannedReceipt>('/api/receipts/scan', token, 'POST', { image }),
  authorizeExport: (token: string) => request<{ ok: true }>('/api/exports/authorize', token, 'POST', {}),
  authorizeSync: (token: string, feature: 'cloudEdgeSync' | 'multiDeviceSync') => request<{ ok: true; feature: string }>('/api/sync/authorize', token, 'POST', { feature }),
  expenses: (token: string) => request<{ expenses: Expense[] }>('/api/expenses?limit=200', token, 'GET'),
  createExpense: (token: string, values: Omit<Expense, 'id' | 'occurred_at'> & { occurredAt: string }) =>
    request<Expense>('/api/expenses', token, 'POST', values),
  updateExpense: (token: string, id: string, values: Omit<Expense, 'id' | 'occurred_at'> & { occurredAt: string }) =>
    request<Expense>(`/api/expenses/${encodeURIComponent(id)}`, token, 'PUT', values),
  deleteExpense: (token: string, id: string) => request<{ ok: true }>(`/api/expenses/${encodeURIComponent(id)}`, token, 'DELETE'),
  subscriptions: (token: string) => request<{ subscriptions: Subscription[] }>('/api/subscriptions', token, 'GET'),
  createSubscription: (token: string, values: Omit<Subscription, 'id' | 'next_billing_at' | 'billing_cycle'> & { billingCycle: Subscription['billing_cycle']; nextBillingAt: string }) =>
    request<Subscription>('/api/subscriptions', token, 'POST', { ...values, amount: Number(values.amount) }),
  updateSubscription: (token: string, id: string, values: Omit<Subscription, 'id' | 'next_billing_at' | 'billing_cycle'> & { billingCycle: Subscription['billing_cycle']; nextBillingAt: string }) =>
    request<Subscription>(`/api/subscriptions/${encodeURIComponent(id)}`, token, 'PUT', { ...values, amount: Number(values.amount) }),
  deleteSubscription: (token: string, id: string) => request<{ ok: true }>(`/api/subscriptions/${encodeURIComponent(id)}`, token, 'DELETE'),
  budgets: (token: string) => request<{ budgets: Budget[] }>('/api/budgets', token, 'GET'),
  saveBudget: (token: string, values: Pick<Budget, 'category' | 'currency'> & { monthlyLimit: number }) =>
    request<Budget>('/api/budgets', token, 'POST', values),
  updateBudget: (token: string, id: string, values: Pick<Budget, 'category' | 'currency'> & { monthlyLimit: number }) =>
    request<Budget>(`/api/budgets/${encodeURIComponent(id)}`, token, 'PUT', values),
  deleteBudget: (token: string, id: string) => request<{ ok: true }>(`/api/budgets/${encodeURIComponent(id)}`, token, 'DELETE'),
}
