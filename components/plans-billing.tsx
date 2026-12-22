'use client'

import useSWR from 'swr'
import { ArrowRight, Check, CircleAlert } from 'lucide-react'
import { authApi, type AuthSnapshot } from '../lib/auth-client'
import { planRules, type Plan } from '../src/config/planRules'
import en from '../src/locales/en.json'

type Props = {
  t: typeof en
  plan: Plan
  token: string
  locale: 'en' | 'es'
  initialSnapshot: AuthSnapshot | null
  onExplorePlans: () => void
}

export function PlansBilling({ t, plan, token, locale, initialSnapshot, onExplorePlans }: Props) {
  const { data, error, isLoading } = useSWR(token ? ['plan-usage', token] : null, ([, session]) => authApi.me(session), { fallbackData: initialSnapshot ?? undefined, revalidateOnFocus: true, shouldRetryOnError: false })
  const rule = planRules[plan]
  const usage = data?.usage
  const benefits = locale === 'es'
    ? [`Hasta ${rule.maxExpenses.toLocaleString(locale)} gastos al mes`, `Hasta ${rule.maxSubscriptions.toLocaleString(locale)} suscripciones activas`, rule.allowAiScan ? 'Escáner de boletas con IA incluido' : 'Escáner de boletas con IA no incluido', rule.allowExport ? 'Exportación de reportes CSV y PDF incluida' : 'Exportación de reportes CSV y PDF no incluida']
    : [`Up to ${rule.maxExpenses.toLocaleString(locale)} expenses per month`, `Up to ${rule.maxSubscriptions.toLocaleString(locale)} active subscriptions`, rule.allowAiScan ? 'AI receipt scanning included' : 'AI receipt scanning not included', rule.allowExport ? 'CSV and PDF report exports included' : 'CSV and PDF report exports not included']
  const expenseCount = usage?.expensesThisMonth ?? 0
  const subscriptionCount = usage?.activeSubscriptions ?? 0
  const expensePercent = Math.min(100, expenseCount / rule.maxExpenses * 100)
  const subscriptionPercent = Math.min(100, subscriptionCount / rule.maxSubscriptions * 100)

  return <section className="mx-auto max-w-4xl">
    <p className="mb-2 text-sm font-medium text-primary">{t.account}</p>
    <h1 className="text-balance text-3xl font-semibold tracking-[-.04em]">{t.plansBilling}</h1>
    <p className="mt-2 text-sm leading-6 text-muted-foreground">{t.plansSub}</p>
    <div className="mt-7 grid gap-4 md:grid-cols-2">
      <section className="rounded-2xl border border-primary/20 bg-card p-6 shadow-sm" aria-labelledby="current-plan-title">
        <span className="rounded-full bg-primary/5 px-2.5 py-1 text-xs font-semibold text-primary">{t.currentPlan}</span>
        <h2 id="current-plan-title" className="mt-4 text-xl font-semibold">{rule.name}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{rule.priceLabel}{rule.billingPeriod === 'no charge' ? '' : ` / ${rule.billingPeriod}`}</p>
        <ul className="mt-5 flex flex-col gap-3 border-t border-border pt-5">
          {benefits.map((benefit) => <li key={benefit} className="flex items-start gap-2 text-sm leading-6"><Check aria-hidden="true" size={16} className="mt-1 shrink-0 text-primary"/><span>{benefit}</span></li>)}
        </ul>
        <div className="mt-6 flex flex-col gap-5 border-t border-border pt-5">
          {isLoading && <p role="status" className="text-sm text-muted-foreground">{locale === 'es' ? 'Actualizando uso…' : 'Refreshing usage…'}</p>}
          {error && <p role="alert" className="flex items-start gap-2 text-sm text-destructive"><CircleAlert aria-hidden="true" size={16} className="mt-0.5 shrink-0"/>{locale === 'es' ? 'No se pudo actualizar el uso. Vuelve a abrir esta pantalla para intentarlo de nuevo.' : 'Could not refresh usage. Reopen this screen to try again.'}</p>}
          <UsageBar label={locale === 'es' ? 'Gastos este mes' : 'Expenses this month'} count={expenseCount} limit={rule.maxExpenses} percent={expensePercent} />
          <UsageBar label={locale === 'es' ? 'Suscripciones activas' : 'Active subscriptions'} count={subscriptionCount} limit={rule.maxSubscriptions} percent={subscriptionPercent} />
          <p className="text-xs leading-5 text-muted-foreground">{locale === 'es' ? 'Uso consultado en tiempo real desde tu cuenta.' : 'Usage refreshed in real time from your account.'}</p>
        </div>
      </section>
      <section className="flex flex-col justify-between rounded-2xl border border-border bg-card p-6">
        <div><div className="grid size-10 place-items-center rounded-xl bg-primary/5 text-primary"><Check aria-hidden="true" size={18}/></div><h2 className="mt-4 text-lg font-semibold">{t.moreHorizon}</h2><p className="mt-1 text-sm leading-6 text-muted-foreground">{t.moreHorizonSub}</p></div>
        <button onClick={onExplorePlans} className="tactile mt-6 flex h-11 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-sm">{t.explorePlans}<ArrowRight aria-hidden="true" size={15}/></button>
      </section>
    </div>
    <section className="mt-5 rounded-2xl border border-border bg-card p-6"><h2 className="font-semibold">{t.billingHistory}</h2><p className="mt-1 text-sm text-muted-foreground">{t.noBilling}</p></section>
  </section>
}

function UsageBar({ label, count, limit, percent }: { label: string; count: number; limit: number; percent: number }) {
  return <div>
    <div className="mb-2 flex items-center justify-between gap-3 text-sm"><span className="font-medium">{label}</span><span className="tabular-nums text-muted-foreground">{count.toLocaleString()} / {limit.toLocaleString()}</span></div>
    <div role="progressbar" aria-label={label} aria-valuenow={Math.round(percent)} aria-valuemin={0} aria-valuemax={100} className="h-2 w-full overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${percent}%` }}/></div>
  </div>
}
