'use client'

import { FormEvent, useMemo, useState } from 'react'
import useSWR from 'swr'
import { ArrowDownLeft, ArrowUpRight, CalendarClock, CircleAlert, CreditCard, LoaderCircle, Plus, ReceiptText, Trash2, Wallet } from 'lucide-react'
import { FinanceApiError, financeApi, toApiDate, type Budget, type Expense, type Subscription } from '../lib/finance-client'
import { amountInUsd, formatConvertedMoney, type Currency, type CurrencyRates } from '../lib/currency'
import { useCurrencyRates } from '../lib/use-currency-rates'
import { CustomDropdown } from './custom-dropdown'
import en from '../src/locales/en.json'

type FinanceScreen = 'finance' | 'subscriptions' | 'budgets'
type Props = {
  screen: FinanceScreen
  plan: string
  token: string
  locale: 'en' | 'es'
  currency: Currency
  t: typeof en
  onUpgrade: () => void
}

const categoryKeys = [
  { value: 'Software', key: 'software' }, { value: 'Groceries', key: 'groceries' },
  { value: 'Dining', key: 'dining' }, { value: 'Housing', key: 'housing' },
  { value: 'Utilities', key: 'utilities' }, { value: 'Other', key: 'other' },
] as const
const text = {
  en: (t: typeof en) => ({
    monthlySpend: t.financeMonthlySpend, remaining: t.financeRemaining, projection: t.financeProjection,
    monthlyBalanceNote: t.financeMonthlyBalanceNote, noBudgets: t.financeNoBudgets,
    addExpense: t.financeAddExpense, merchant: t.financeMerchant, category: t.financeCategory,
    amount: t.financeAmount, date: t.financeDate, save: t.financeSave, cancel: t.financeCancel,
    recent: t.financeRecent, emptyExpenses: t.financeEmptyExpenses, delete: t.financeDelete,
    loading: t.financeLoading, loadError: t.financeLoadError, newSubscription: t.financeNewSubscription,
    name: t.financeName, cycle: t.financeCycle, nextRenewal: t.financeNextRenewal,
    weekly: t.financeWeekly, monthly: t.financeMonthly, quarterly: t.financeQuarterly, annual: t.financeAnnual,
    emptySubscriptions: t.financeEmptySubscriptions, freeLimit: t.financeFreeLimit,
    daysLeft: t.financeDaysLeft, dueToday: t.financeDueToday, renewalAlert: t.financeRenewalAlert,
    newBudget: t.financeNewBudget, monthlyLimit: t.financeMonthlyLimit, emptyBudgets: t.financeEmptyBudgets,
    projectedSpend: t.financeProjectedSpend, onTrack: t.financeOnTrack, overBudget: t.financeOverBudget,
    currency: t.financeCurrency, limitReached: t.financeLimitReached, schemaNote: t.financeSchemaNotice,
  }),
}
type FinanceLabels = ReturnType<typeof text.en>
function categoryOptions(t: typeof en) {
  return categoryKeys.map(({ value, key }) => ({ value, label: t[key] }))
}

function daysUntil(date: string) {
  return Math.max(0, Math.ceil((new Date(date).getTime() - Date.now()) / 86_400_000))
}

function ErrorNote({ message }: { message: string }) {
  return <p role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"><CircleAlert size={16} className="mt-0.5 shrink-0"/>{message}</p>
}

function SectionHeading({ eyebrow, title, description }: { eyebrow: string; title: string; description: string }) {
  return <div><p className="mb-2 text-sm font-medium text-primary">{eyebrow}</p><h1 className="text-balance text-3xl font-semibold tracking-[-.04em]">{title}</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">{description}</p></div>
}

export function FinanceWorkspace({ screen, plan, token, locale, currency, t, onUpgrade }: Props) {
  const rates = useCurrencyRates()
  const labels = text.en(t)
  const expensesQuery = useSWR(token ? ['finance-expenses', token] : null, ([, session]) => financeApi.expenses(session), { revalidateOnFocus: true, shouldRetryOnError: false })
  const subscriptionsQuery = useSWR(token ? ['finance-subscriptions', token] : null, ([, session]) => financeApi.subscriptions(session), { revalidateOnFocus: true, shouldRetryOnError: false })
  const budgetsQuery = useSWR(token ? ['finance-budgets', token] : null, ([, session]) => financeApi.budgets(session), { revalidateOnFocus: true, shouldRetryOnError: false })

  if (screen === 'finance') {
    return <Overview
      t={t}
      labels={labels}
      locale={locale}
      currency={currency}
      rates={rates}
      plan={plan}
      expenses={expensesQuery.data?.expenses || []}
      subscriptions={subscriptionsQuery.data?.subscriptions || []}
      budgets={budgetsQuery.data?.budgets || []}
      loading={expensesQuery.isLoading || subscriptionsQuery.isLoading || budgetsQuery.isLoading}
      error={expensesQuery.error || subscriptionsQuery.error || budgetsQuery.error}
      onCreateExpense={async (values) => {
        const result = await financeApi.createExpense(token, values)
        await expensesQuery.mutate((current) => current ? { expenses: [result, ...current.expenses] } : { expenses: [result] }, { revalidate: true })
      }}
      onDeleteExpense={async (id) => {
        await financeApi.deleteExpense(token, id)
        await expensesQuery.mutate((current) => current ? { expenses: current.expenses.filter((item) => item.id !== id) } : current, { revalidate: false })
      }}
      onUpgrade={onUpgrade}
    />
  }

  if (screen === 'subscriptions') {
    return <Subscriptions
      t={t}
      labels={labels}
      locale={locale}
      currency={currency}
      rates={rates}
      plan={plan}
      subscriptions={subscriptionsQuery.data?.subscriptions || []}
      loading={subscriptionsQuery.isLoading}
      error={subscriptionsQuery.error}
      onUpgrade={onUpgrade}
      onCreate={async (values) => {
        const result = await financeApi.createSubscription(token, values)
        await subscriptionsQuery.mutate((current) => current ? { subscriptions: [...current.subscriptions, result].sort((a, b) => a.next_billing_at.localeCompare(b.next_billing_at)) } : { subscriptions: [result] }, { revalidate: true })
      }}
      onDelete={async (id) => {
        await financeApi.deleteSubscription(token, id)
        await subscriptionsQuery.mutate((current) => current ? { subscriptions: current.subscriptions.filter((item) => item.id !== id) } : current, { revalidate: false })
      }}
    />
  }

  return <Budgets
    t={t}
    labels={labels}
    locale={locale}
    currency={currency}
    rates={rates}
    expenses={expensesQuery.data?.expenses || []}
    budgets={budgetsQuery.data?.budgets || []}
    loading={budgetsQuery.isLoading || expensesQuery.isLoading}
    error={budgetsQuery.error || expensesQuery.error}
    onSave={async (values) => {
      const result = await financeApi.saveBudget(token, values)
      await budgetsQuery.mutate((current) => current ? { budgets: [...current.budgets.filter((item) => item.category !== result.category), result].sort((a, b) => a.category.localeCompare(b.category)) } : { budgets: [result] }, { revalidate: true })
    }}
    onDelete={async (id) => {
      await financeApi.deleteBudget(token, id)
      await budgetsQuery.mutate((current) => current ? { budgets: current.budgets.filter((item) => item.id !== id) } : current, { revalidate: false })
    }}
  />
}

function Overview({ t, labels, locale, currency, rates, plan, expenses, subscriptions, budgets, loading, error,   onCreateExpense, onDeleteExpense, onUpgrade }: {
  t: typeof en
  labels: FinanceLabels
  locale: 'en' | 'es'
  currency: Currency
  rates: CurrencyRates
  plan: string
  expenses: Expense[]
  subscriptions: Subscription[]
  budgets: Budget[]
  loading: boolean
  error?: Error
  onCreateExpense: (values: Omit<Expense, 'id' | 'occurred_at'> & { occurredAt: string }) => Promise<void>
  onDeleteExpense: (id: string) => Promise<void>
  onUpgrade: () => void
}) {
  const [showForm, setShowForm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [category, setCategory] = useState('All activity')
  const [expenseCategory, setExpenseCategory] = useState('Software')
  const categoriesForMenu = categoryOptions(t)
  const money = (amount: number, sourceCurrency: Currency = 'USD', currencyLocale = locale) => formatConvertedMoney(amount, sourceCurrency, currency, rates, currencyLocale)
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1)
  const monthEnd = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 1)
  const currentExpenses = expenses.filter((item) => {
    const occurred = new Date(item.occurred_at)
    return occurred >= monthStart && occurred < monthEnd
  })
  const totalSpent = currentExpenses.reduce((sum, item) => sum + amountInUsd(item.amount, item.currency, rates), 0)
  const totalBudget = budgets.reduce((sum, item) => sum + amountInUsd(item.monthly_limit, item.currency, rates), 0)
  const today = new Date().getDate()
  const daysThisMonth = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate()
  const projectedSpend = today > 0 ? totalSpent / today * daysThisMonth : totalSpent
  const projectedSavings = Math.max(0, totalBudget - projectedSpend)
  const upcoming = subscriptions.filter((item) => daysUntil(item.next_billing_at) <= 7)
  const upcomingTotal = upcoming.reduce((sum, item) => sum + amountInUsd(item.amount, item.currency, rates), 0)
  const visibleExpenses = category === 'All activity' ? expenses : expenses.filter((item) => item.category === category)
  const spendByCategory = useMemo(() => {
    const groups = new Map<string, number>()
    for (const expense of currentExpenses) groups.set(expense.category, (groups.get(expense.category) || 0) + amountInUsd(expense.amount, expense.currency, rates))
    return [...groups.entries()].sort((a, b) => b[1] - a[1])
  }, [currentExpenses, rates])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formElement = event.currentTarget
    setBusy(true)
    setMessage('')
    const form = new FormData(formElement)
    try {
      await onCreateExpense({
        merchant: String(form.get('merchant') || '').trim(),
        category: String(form.get('category') || 'Other'),
        amount: Number(form.get('amount')),
        currency,
        occurredAt: toApiDate(String(form.get('date') || new Date().toISOString().slice(0, 10))),
      })
      formElement.reset()
      setExpenseCategory('Software')
      setShowForm(false)
    } catch (cause) {
      if (cause instanceof FinanceApiError && cause.upgradeRequired && plan === 'free') {
        onUpgrade()
        setMessage(labels.limitReached)
      } else setMessage(cause instanceof Error ? cause.message : labels.loadError)
    } finally { setBusy(false) }
  }

  return <div className="flex flex-col gap-7">
    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
      <SectionHeading eyebrow={t.financeLabel} title={t.moneyOverview} description={t.moneySub}/>
      <button onClick={() => setShowForm((value) => !value)} className="tactile flex h-10 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground shadow-sm"><Plus size={15}/>{labels.addExpense}</button>
    </div>
    {loading && <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground"><LoaderCircle size={16} className="animate-spin"/>{labels.loading}</p>}
    {error && <ErrorNote message={error instanceof FinanceApiError && error.status === 500 ? `${labels.loadError} ${labels.schemaNote}` : error.message || labels.loadError}/>}
    {message && <ErrorNote message={message}/>}
    {showForm && <form onSubmit={submit} className="grid gap-4 rounded-2xl border border-border bg-card p-5 sm:grid-cols-2">
      <label className="flex flex-col gap-1.5 text-sm font-medium">{labels.merchant}<input name="merchant" required maxLength={120} className="h-11 rounded-xl border border-border bg-background px-3 text-sm"/></label>
      <label className="flex flex-col gap-1.5 text-sm font-medium">{labels.category}<CustomDropdown name="category" ariaLabel={labels.category} value={expenseCategory} onChange={setExpenseCategory} options={categoriesForMenu} className="w-full" triggerClassName="h-11" /></label>
      <label className="flex flex-col gap-1.5 text-sm font-medium">{labels.amount} ({currency})<input name="amount" type="number" required min="0.01" max="1000000000" step="0.01" className="h-11 rounded-xl border border-border bg-background px-3 text-sm"/></label>
      <label className="flex flex-col gap-1.5 text-sm font-medium">{labels.date}<input name="date" type="date" required defaultValue={new Date().toISOString().slice(0, 10)} className="h-11 rounded-xl border border-border bg-background px-3 text-sm"/></label>
      <div className="flex gap-2 sm:col-span-2"><button disabled={busy} className="tactile flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-60">{busy && <LoaderCircle size={15} className="animate-spin"/>}{labels.save}</button><button type="button" onClick={() => setShowForm(false)} className="h-10 rounded-xl border border-border px-4 text-sm font-medium">{labels.cancel}</button></div>
    </form>}
    <div className="grid gap-4 md:grid-cols-3">
      <Kpi title={t.monthlyBalance} value={money(Math.max(0, totalBudget - totalSpent), 'USD', locale)} note={totalBudget ? labels.monthlyBalanceNote : labels.noBudgets} icon={<Wallet size={17}/>} />
      <Kpi title={t.upcomingBills} value={money(upcomingTotal, 'USD', locale)} note={`${upcoming.length} ${t.renewalsNext7}`} icon={<CreditCard size={17}/>} />
      <Kpi title={t.projectedSavings} value={money(projectedSavings, 'USD', locale)} note={`${labels.projectedSpend}: ${money(projectedSpend, 'USD', locale)}`} icon={<ArrowUpRight size={17}/>} />
    </div>
    <div className="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
      <section className="overflow-hidden rounded-2xl border border-border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-5 sm:px-6"><div><h2 className="font-semibold tracking-tight">{labels.recent}</h2><p className="mt-1 text-xs text-muted-foreground">{t.last30Days}</p></div><CustomDropdown ariaLabel={labels.category} value={category} onChange={setCategory} options={[{ value: 'All activity', label: t.allActivity }, ...categoriesForMenu]} triggerClassName="h-9 px-2 text-xs" /></div>
        {visibleExpenses.length ? <div className="divide-y divide-border">{visibleExpenses.map((item) => <div key={item.id} className="flex items-center gap-3 px-5 py-3.5 sm:px-6"><span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary/5 text-xs font-semibold text-primary">{item.merchant.slice(0, 1).toUpperCase()}</span><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{item.merchant}</p><p className="mt-0.5 text-xs text-muted-foreground">{item.category} · {new Date(item.occurred_at).toLocaleDateString(locale === 'es' ? 'es-CL' : 'en-US')}</p></div><div className="text-right"><p className="text-sm font-semibold">{money(item.amount, item.currency, locale)}</p><button onClick={() => void onDeleteExpense(item.id)} aria-label={`${labels.delete} ${item.merchant}`} className="mt-1 text-xs text-muted-foreground hover:text-destructive"><Trash2 size={13}/></button></div></div>)}</div> : <p className="px-5 pb-6 text-sm text-muted-foreground sm:px-6">{labels.emptyExpenses}</p>}
      </section>
      <div className="flex flex-col gap-5">
        <section className="rounded-2xl border border-border bg-card p-5 sm:p-6"><h2 className="font-semibold tracking-tight">{t.spendingBreakdown}</h2><p className="mt-1 text-xs text-muted-foreground">{labels.monthlySpend}: {money(totalSpent, 'USD', locale)} · {t.thisMonth}</p>{spendByCategory.length ? <div className="mt-5 flex flex-col gap-4">{spendByCategory.map(([name, amount]) => <div key={name}><div className="mb-1.5 flex justify-between gap-3 text-xs"><span className="truncate text-muted-foreground">{name}</span><span className="font-semibold">{money(amount, 'USD', locale)}</span></div><div className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, totalSpent > 0 ? amount / totalSpent * 100 : 0)}%` }}/></div></div>)}</div> : <p className="mt-4 text-sm text-muted-foreground">{labels.emptyExpenses}</p>}<p className="mt-5 flex items-center gap-1.5 border-t border-border pt-4 text-xs text-muted-foreground"><ArrowDownLeft size={14}/>{labels.projection}: {money(projectedSpend, 'USD', locale)}</p></section>
        <section className="rounded-2xl border border-border bg-card p-5 sm:p-6"><div className="flex items-center justify-between gap-3"><div><h2 className="font-semibold tracking-tight">{t.recurringBills}</h2><p className="mt-1 text-xs text-muted-foreground">{t.nextRenewals}</p></div><CalendarClock size={18} className="text-primary"/></div>{upcoming.length ? <div className="mt-3 divide-y divide-border">{upcoming.map((item) => <div key={item.id} className="flex items-center justify-between gap-3 py-3"><div className="min-w-0"><p className="truncate text-sm font-semibold">{item.name}</p><p className="text-xs text-muted-foreground">{daysUntil(item.next_billing_at) === 0 ? labels.dueToday : `${daysUntil(item.next_billing_at)} ${labels.daysLeft}`}</p></div><p className="text-sm font-semibold">{money(item.amount, item.currency, locale)}</p></div>)}</div> : <p className="mt-4 text-sm text-muted-foreground">{labels.emptySubscriptions}</p>}</section>
      </div>
    </div>
  </div>
}

function Subscriptions({ t, labels, locale, currency, rates, plan, subscriptions, loading, error, onUpgrade, onCreate, onDelete }: {
  t: typeof en; labels: FinanceLabels; locale: 'en' | 'es'; plan: string; subscriptions: Subscription[]; loading: boolean; error?: Error
  currency: Currency
  rates: CurrencyRates
  onUpgrade: () => void
  onCreate: (values: Omit<Subscription, 'id' | 'next_billing_at' | 'billing_cycle'> & { billingCycle: Subscription['billing_cycle']; nextBillingAt: string }) => Promise<void>
  onDelete: (id: string) => Promise<void>
}) {
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [subscriptionCategory, setSubscriptionCategory] = useState('Software')
  const [billingCycle, setBillingCycle] = useState<Subscription['billing_cycle']>('monthly')
  const categoriesForMenu = categoryOptions(t)
  const [message, setMessage] = useState('')
  const money = (amount: number, sourceCurrency: Currency = 'USD', currencyLocale = locale) => formatConvertedMoney(amount, sourceCurrency, currency, rates, currencyLocale)
  const monthlyEquivalent = subscriptions.reduce((sum, item) => sum + amountInUsd(item.amount, item.currency, rates) * ({ weekly: 52 / 12, monthly: 1, quarterly: 1 / 3, annual: 1 / 12 }[item.billing_cycle]), 0)
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formElement = event.currentTarget
    setMessage('')
    if (plan === 'free' && subscriptions.length >= 2) {
      onUpgrade()
      setMessage(labels.freeLimit)
      return
    }
    setBusy(true)
    const form = new FormData(event.currentTarget)
    try {
      await onCreate({
        name: String(form.get('name') || '').trim(),
        category: String(form.get('category') || 'Other'),
        amount: Number(form.get('amount')),
        currency,
        billingCycle,
        nextBillingAt: toApiDate(String(form.get('nextBillingAt') || new Date().toISOString().slice(0, 10))),
      })
      formElement.reset()
      setSubscriptionCategory('Software')
      setBillingCycle('monthly')
      setOpen(false)
    } catch (cause) {
      if (cause instanceof FinanceApiError && cause.upgradeRequired) onUpgrade()
      setMessage(cause instanceof Error ? cause.message : labels.loadError)
    } finally { setBusy(false) }
  }
  return <div className="flex flex-col gap-6">
    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><SectionHeading eyebrow={t.financeLabel} title={t.subscriptions} description={t.subscriptionsSub}/><button onClick={() => { if (plan === 'free' && subscriptions.length >= 2) { onUpgrade(); setMessage(labels.freeLimit); return }; setOpen((value) => !value) }} className="tactile flex h-10 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground"><Plus size={15}/>{labels.newSubscription}</button></div>
    {loading && <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground"><LoaderCircle size={16} className="animate-spin"/>{labels.loading}</p>}
    {error && <ErrorNote message={error.message || labels.loadError}/>}{message && <ErrorNote message={message}/>}
    {open && <form onSubmit={submit} className="grid gap-4 rounded-2xl border border-border bg-card p-5 sm:grid-cols-2"><label className="flex flex-col gap-1.5 text-sm font-medium">{labels.name}<input name="name" required maxLength={120} className="h-11 rounded-xl border border-border bg-background px-3 text-sm"/></label><label className="flex flex-col gap-1.5 text-sm font-medium">{labels.category}<CustomDropdown name="category" ariaLabel={labels.category} value={subscriptionCategory} onChange={setSubscriptionCategory} options={categoriesForMenu} className="w-full" triggerClassName="h-11" /></label><label className="flex flex-col gap-1.5 text-sm font-medium">{labels.amount} ({currency})<input name="amount" type="number" min="0.01" max="1000000000" step="0.01" required className="h-11 rounded-xl border border-border bg-background px-3 text-sm"/></label><label className="flex flex-col gap-1.5 text-sm font-medium">{labels.cycle}<CustomDropdown name="cycle" ariaLabel={labels.cycle} value={billingCycle} onChange={setBillingCycle} options={(['weekly', 'monthly', 'quarterly', 'annual'] as const).map((cycle) => ({ value: cycle, label: labels[cycle] }))} className="w-full" triggerClassName="h-11" /></label><label className="flex flex-col gap-1.5 text-sm font-medium sm:col-span-2">{labels.nextRenewal}<input name="nextBillingAt" type="date" required defaultValue={new Date().toISOString().slice(0, 10)} className="h-11 rounded-xl border border-border bg-background px-3 text-sm"/></label><div className="flex gap-2 sm:col-span-2"><button disabled={busy} className="tactile flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-60">{busy && <LoaderCircle size={15} className="animate-spin"/>}{labels.save}</button><button type="button" onClick={() => setOpen(false)} className="h-10 rounded-xl border border-border px-4 text-sm">{labels.cancel}</button></div></form>}
    <section className="rounded-2xl border border-border bg-card p-5 sm:p-6"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold">{t.recurringBills}</h2><p className="mt-1 text-xs text-muted-foreground">{t.nextRenewals}</p></div><span className="rounded-full bg-primary/5 px-3 py-1 text-xs font-semibold text-primary">{money(monthlyEquivalent, 'USD', locale)} / {t.month}</span></div>{subscriptions.length ? <div className="mt-4 divide-y divide-border">{subscriptions.map((item) => { const remaining = daysUntil(item.next_billing_at); return <div key={item.id} className="flex items-center gap-3 py-4"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/5 text-sm font-semibold text-primary">{item.name.slice(0,1).toUpperCase()}</span><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{item.name}</p><p className="mt-1 text-xs text-muted-foreground">{item.category} · {labels[item.billing_cycle]}</p><p className={`mt-1 text-xs ${remaining <= 7 ? 'font-medium text-amber-700' : 'text-muted-foreground'}`}>{remaining === 0 ? labels.dueToday : `${remaining} ${labels.daysLeft}`}{remaining <= 7 && ` · ${labels.renewalAlert}`}</p></div><div className="text-right"><p className="text-sm font-semibold">{money(item.amount, item.currency, locale)}</p><button onClick={() => void onDelete(item.id)} aria-label={`${labels.delete} ${item.name}`} className="mt-1 text-xs text-muted-foreground hover:text-destructive"><Trash2 size={13}/></button></div></div> })}</div> : <p className="mt-5 text-sm text-muted-foreground">{labels.emptySubscriptions}</p>}</section>
  </div>
}

function Budgets({ t, labels, locale, currency, rates, expenses, budgets, loading, error, onSave, onDelete }: {
  t: typeof en; labels: FinanceLabels; locale: 'en' | 'es'; currency: Currency; rates: CurrencyRates; expenses: Expense[]; budgets: Budget[]; loading: boolean; error?: Error
  onSave: (values: Pick<Budget, 'category' | 'currency'> & { monthlyLimit: number }) => Promise<void>
  onDelete: (id: string) => Promise<void>
}) {
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [budgetCategory, setBudgetCategory] = useState('Software')
  const categoriesForMenu = categoryOptions(t)
  const money = (amount: number, sourceCurrency: Currency = 'USD', currencyLocale = locale) => formatConvertedMoney(amount, sourceCurrency, currency, rates, currencyLocale)
  const spentFor = (category: string) => expenses.filter((item) => item.category === category && new Date(item.occurred_at).getMonth() === new Date().getMonth() && new Date(item.occurred_at).getFullYear() === new Date().getFullYear()).reduce((sum, item) => sum + amountInUsd(item.amount, item.currency, rates), 0)
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formElement = event.currentTarget
    setBusy(true)
    setMessage('')
    const form = new FormData(formElement)
    try {
      await onSave({ category: String(form.get('category') || 'Other'), monthlyLimit: Number(form.get('monthlyLimit')), currency })
      formElement.reset()
      setBudgetCategory('Software')
    } catch (cause) { setMessage(cause instanceof Error ? cause.message : labels.loadError) }
    finally { setBusy(false) }
  }
  return <div className="flex flex-col gap-6">
    <SectionHeading eyebrow={t.financeLabel} title={t.budgetsAnalytics} description={t.budgetsSub}/>
    {loading && <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground"><LoaderCircle size={16} className="animate-spin"/>{labels.loading}</p>}
    {error && <ErrorNote message={error.message || labels.loadError}/>}{message && <ErrorNote message={message}/>}
    <form onSubmit={submit} className="grid gap-4 rounded-2xl border border-border bg-card p-5 sm:grid-cols-[1fr_1fr_auto] sm:items-end"><label className="flex flex-col gap-1.5 text-sm font-medium">{labels.category}<CustomDropdown name="category" ariaLabel={labels.category} value={budgetCategory} onChange={setBudgetCategory} options={categoriesForMenu} className="w-full" triggerClassName="h-11" /></label><label className="flex flex-col gap-1.5 text-sm font-medium">{labels.monthlyLimit} ({currency})<input name="monthlyLimit" type="number" min="0.01" max="1000000000" step="0.01" required className="h-11 rounded-xl border border-border bg-background px-3 text-sm"/></label><button disabled={busy} className="tactile flex h-11 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-60"><Plus size={15}/>{t.createBudget}</button></form>
    <section className="rounded-2xl border border-border bg-card p-5 sm:p-6"><div className="flex items-center justify-between gap-3"><div><h2 className="font-semibold">{t.monthlyBudgets}</h2><p className="mt-1 text-xs text-muted-foreground">{t.budgetProjection}</p></div><CalendarClock size={18} className="text-primary"/></div>{budgets.length ? <div className="mt-6 flex flex-col gap-6">{budgets.map((budget) => { const spent = spentFor(budget.category); const projected = spent / Math.max(1, new Date().getDate()) * new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate(); const budgetLimitUsd = amountInUsd(budget.monthly_limit, budget.currency, rates); const percent = Math.min(100, spent / budgetLimitUsd * 100); return <div key={budget.id}><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-sm font-semibold">{budget.category}</p><p className="mt-1 text-xs text-muted-foreground">{labels.projectedSpend}: {money(projected, 'USD', locale)}</p></div><div className="text-right"><p className="text-sm font-semibold">{money(spent, 'USD', locale)} <span className="text-muted-foreground">/ {money(budget.monthly_limit, budget.currency, locale)}</span></p><button onClick={() => void onDelete(budget.id)} aria-label={`${labels.delete} ${budget.category}`} className="mt-1 text-xs text-muted-foreground hover:text-destructive"><Trash2 size={13}/></button></div></div><div className="mt-2 h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary transition-all" style={{ width: `${percent}%` }}/></div><p className={`mt-2 text-xs ${projected > budget.monthly_limit ? 'font-medium text-amber-700' : 'text-muted-foreground'}`}>{projected > budgetLimitUsd ? labels.overBudget : labels.onTrack}</p></div> })}</div> : <p className="mt-5 text-sm text-muted-foreground">{labels.emptyBudgets}</p>}</section>
  </div>
}

function Kpi({ title, value, note, icon }: { title: string; value: string; note: string; icon: React.ReactNode }) {
  return <section className="rounded-2xl border border-border bg-card p-5 sm:p-6"><div className="flex items-center justify-between gap-3"><p className="text-xs font-medium text-muted-foreground">{title}</p><span className="grid size-8 place-items-center rounded-lg bg-primary/5 text-primary">{icon}</span></div><p className="mt-4 text-2xl font-semibold tracking-[-.04em]">{value}</p><p className="mt-2 text-xs leading-5 text-muted-foreground">{note}</p></section>
}
