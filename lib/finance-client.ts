import { API_BASE_URL } from './auth-client'

export type Currency = 'USD' | 'CLP' | 'EUR' | 'MXN'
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
  currency: Currency
  category: string
  date: string
}

export class FinanceApiError extends Error {
  constructor(message: string, readonly status: number, readonly upgradeRequired = false) {
    super(message)
    this.name = 'FinanceApiError'
  }
}

async function request<T>(path: string, token: string, method: 'GET' | 'POST' | 'DELETE', body?: unknown): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    cache: 'no-store',
    headers: {
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      Authorization: `Bearer ${token}`,
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  })
  const payload: unknown = await response.json().catch(() => ({}))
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
  scanReceipt: (token: string, image: string) => request<ScannedReceipt>('/api/receipts/scan', token, 'POST', { image }),
  expenses: (token: string) => request<{ expenses: Expense[] }>('/api/expenses?limit=200', token, 'GET'),
  createExpense: (token: string, values: Omit<Expense, 'id' | 'occurred_at'> & { occurredAt: string }) =>
    request<Expense>('/api/expenses', token, 'POST', values),
  deleteExpense: (token: string, id: string) => request<{ ok: true }>(`/api/expenses/${encodeURIComponent(id)}`, token, 'DELETE'),
  subscriptions: (token: string) => request<{ subscriptions: Subscription[] }>('/api/subscriptions', token, 'GET'),
  createSubscription: (token: string, values: Omit<Subscription, 'id' | 'next_billing_at'> & { nextBillingAt: string }) =>
    request<Subscription>('/api/subscriptions', token, 'POST', values),
  deleteSubscription: (token: string, id: string) => request<{ ok: true }>(`/api/subscriptions/${encodeURIComponent(id)}`, token, 'DELETE'),
  budgets: (token: string) => request<{ budgets: Budget[] }>('/api/budgets', token, 'GET'),
  saveBudget: (token: string, values: Pick<Budget, 'category' | 'currency'> & { monthlyLimit: number }) =>
    request<Budget>('/api/budgets', token, 'POST', values),
  deleteBudget: (token: string, id: string) => request<{ ok: true }>(`/api/budgets/${encodeURIComponent(id)}`, token, 'DELETE'),
}
