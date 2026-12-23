'use client'

import { useState } from 'react'
import useSWR from 'swr'
import { ArrowRight, Check, CircleAlert, RefreshCw, X } from 'lucide-react'
import { authApi, type AuthSnapshot } from '../lib/auth-client'
import { ConfirmationDialog } from './confirmation-dialog'
import { planRules, normalizePlan } from '../src/config/planRules'
import en from '../src/locales/en.json'

type Props = {
  t: typeof en
  token: string
  locale: 'en' | 'es'
  snapshot: AuthSnapshot | null
  onExplorePlans: () => void
  onSnapshotChange: (snapshot: AuthSnapshot) => void
  onOpenCheckout: (url: string) => Promise<void>
}

export function PlansBilling({ t, token, locale, snapshot, onExplorePlans, onSnapshotChange, onOpenCheckout }: Props) {
  const { data, error, isLoading, mutate } = useSWR(token ? ['plan-usage', token] : null, ([, session]) => authApi.me(session), { fallbackData: snapshot ?? undefined, revalidateOnMount: false, revalidateOnFocus: false, revalidateOnReconnect: false, revalidateIfStale: false, shouldRetryOnError: false, onSuccess: onSnapshotChange })
  const { data: billing, error: billingError, isLoading: billingLoading, mutate: refreshBilling } = useSWR(token ? ['billing-history', token] : null, ([, session]) => authApi.billingHistory(session), { revalidateOnFocus: false, revalidateOnReconnect: false, revalidateIfStale: false, shouldRetryOnError: false })
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState('')
  const [pendingPlanAction, setPendingPlanAction] = useState<'cancel' | 'clear' | null>(null)
  const currentPlan = data ? normalizePlan(data.user.active_plan) : 'free'
  const rule = planRules[currentPlan]
  const profile = data?.user
  const usage = data?.usage
  const renewsAt = profile?.plan_renews_at ? new Date(profile.plan_renews_at) : null
  const isExpired = Boolean(renewsAt && renewsAt.getTime() <= Date.now()) || profile?.plan_status === 'expired'
  const status = isExpired ? (locale === 'es' ? 'Expirado' : 'Expired') : profile?.plan_status === 'cancelled' ? (locale === 'es' ? 'Cancelado' : 'Cancelled') : (locale === 'es' ? 'Activo' : 'Active')
  const benefits = locale === 'es'
    ? [`Hasta ${rule.maxExpenses.toLocaleString(locale)} gastos al mes`, `Hasta ${rule.maxSubscriptions.toLocaleString(locale)} suscripciones activas`, rule.allowAiScan ? 'Escáner de boletas con IA incluido' : 'Escáner de boletas con IA no incluido', rule.allowExport ? 'Exportación de reportes CSV y PDF incluida' : 'Exportación de reportes CSV y PDF no incluida']
    : [`Up to ${rule.maxExpenses.toLocaleString(locale)} expenses per month`, `Up to ${rule.maxSubscriptions.toLocaleString(locale)} active subscriptions`, rule.allowAiScan ? 'AI receipt scanning included' : 'AI receipt scanning not included', rule.allowExport ? 'CSV and PDF report exports included' : 'CSV and PDF report exports not included']
  const expenseCount = usage?.expensesThisMonth ?? 0
  const subscriptionCount = usage?.activeSubscriptions ?? 0
  const expensePercent = Math.min(100, expenseCount / rule.maxExpenses * 100)
  const subscriptionPercent = Math.min(100, subscriptionCount / rule.maxSubscriptions * 100)
  const paidPlan = currentPlan !== 'free'
  const canCancel = paidPlan && !isExpired && profile?.plan_status !== 'cancelled'
  const canRenew = paidPlan && (isExpired || profile?.plan_status === 'cancelled')
  const canClear = paidPlan && (isExpired || profile?.plan_status === 'cancelled')

  async function refreshAccount() {
    const snapshot = await authApi.me(token)
    await mutate(snapshot, { revalidate: false })
    onSnapshotChange(snapshot)
    await refreshBilling()
  }

  async function runAction(action: () => Promise<unknown>) {
    setBusy(true)
    setActionError('')
    try {
      await action()
      await refreshAccount()
    } catch (caught) {
      setActionError(caught instanceof Error ? caught.message : (locale === 'es' ? 'No se pudo actualizar el plan.' : 'Could not update the plan.'))
    } finally {
      setBusy(false)
    }
  }

  async function renewPlan() {
    setBusy(true)
    setActionError('')
    try {
      const checkout = await authApi.renewPlan(token)
      await onOpenCheckout(checkout.purchaseUrl)
    } catch (caught) {
      setActionError(caught instanceof Error ? caught.message : (locale === 'es' ? 'No se pudo iniciar la renovación.' : 'Could not start renewal.'))
    } finally {
      setBusy(false)
    }
  }

  return <section className="mx-auto max-w-4xl">
    <p className="mb-2 text-sm font-medium text-primary">{t.account}</p>
    <h1 className="text-balance text-3xl font-semibold tracking-[-.04em]">{t.plansBilling}</h1>
    <p className="mt-2 text-sm leading-6 text-muted-foreground">{t.plansSub}</p>
    <div className="mt-7 grid gap-4 md:grid-cols-2">
      {data ? <section className="rounded-2xl border border-primary/20 bg-card p-6 shadow-sm" aria-labelledby="current-plan-title">
        <span className="rounded-full bg-primary/5 px-2.5 py-1 text-xs font-semibold text-primary">{t.currentPlan}</span>
        <h2 id="current-plan-title" className="mt-4 text-xl font-semibold">{rule.name}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{rule.priceLabel}{rule.billingPeriod === 'no charge' ? '' : ` / ${rule.billingPeriod}`}</p>
        <dl className="mt-4 grid gap-2 border-t border-border pt-4 text-sm sm:grid-cols-2">
          <div><dt className="text-muted-foreground">{locale === 'es' ? 'Estado' : 'Status'}</dt><dd className="font-medium">{status}</dd></div>
          <div><dt className="text-muted-foreground">{locale === 'es' ? 'Ciclo de facturación' : 'Billing cycle'}</dt><dd className="font-medium">{profile?.billing_cycle ? profile.billing_cycle[0].toUpperCase() + profile.billing_cycle.slice(1) : (locale === 'es' ? 'Sin cargo' : 'No charge')}</dd></div>
          <div className="sm:col-span-2"><dt className="text-muted-foreground">{locale === 'es' ? 'Próxima renovación' : 'Next renewal'}</dt><dd className="font-medium">{renewsAt && Number.isFinite(renewsAt.getTime()) ? new Intl.DateTimeFormat(locale === 'es' ? 'es-CL' : 'en-US', { dateStyle: 'medium' }).format(renewsAt) : '—'}</dd></div>
        </dl>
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
        <div className="mt-5 flex flex-wrap gap-2 border-t border-border pt-5">
          <button disabled={busy} onClick={onExplorePlans} className="tactile flex h-10 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-60">{locale === 'es' ? 'Mejorar / Cambiar plan' : 'Upgrade / Change plan'}<ArrowRight aria-hidden="true" size={15}/></button>
          {canCancel && <button disabled={busy} onClick={() => setPendingPlanAction('cancel')} className="flex h-10 items-center gap-2 rounded-xl border border-border px-3 text-sm font-medium disabled:opacity-60"><X aria-hidden="true" size={15}/>{locale === 'es' ? 'Cancelar plan' : 'Cancel plan'}</button>}
          {canRenew && <button disabled={busy} onClick={() => void renewPlan()} className="flex h-10 items-center gap-2 rounded-xl border border-border px-3 text-sm font-medium disabled:opacity-60"><RefreshCw aria-hidden="true" size={15}/>{locale === 'es' ? 'Renovar plan' : 'Renew plan'}</button>}
          {canClear && <button disabled={busy} onClick={() => setPendingPlanAction('clear')} className="flex h-10 items-center gap-2 rounded-xl border border-border px-3 text-sm font-medium disabled:opacity-60">{locale === 'es' ? 'Eliminar plan' : 'Clear plan'}</button>}
        </div>
        {actionError && <p role="alert" className="mt-3 text-sm text-destructive">{actionError}</p>}
      </section> : <section className="rounded-2xl border border-border bg-card p-6" aria-live="polite">
        <h2 className="font-semibold">{t.currentPlan}</h2>
        {error ? <p role="alert" className="mt-3 text-sm text-destructive">{locale === 'es' ? 'No se pudo consultar el plan actual desde tu cuenta.' : 'Could not load your current plan from your account.'}</p> : <p role="status" className="mt-3 text-sm text-muted-foreground">{isLoading ? (locale === 'es' ? 'Consultando tu plan actual…' : 'Loading your current plan…') : (locale === 'es' ? 'El plan aparecerá cuando se complete la consulta.' : 'Your plan will appear when the account refresh completes.')}</p>}
        <button type="button" onClick={() => void mutate()} className="mt-4 rounded-xl border border-border px-3 py-2 text-sm font-medium">{locale === 'es' ? 'Reintentar' : 'Retry'}</button>
      </section>}
      <section className="flex flex-col justify-between rounded-2xl border border-border bg-card p-6">
        <div><div className="grid size-10 place-items-center rounded-xl bg-primary/5 text-primary"><Check aria-hidden="true" size={18}/></div><h2 className="mt-4 text-lg font-semibold">{t.moreHorizon}</h2><p className="mt-1 text-sm leading-6 text-muted-foreground">{t.moreHorizonSub}</p></div>
        <button onClick={onExplorePlans} className="tactile mt-6 flex h-11 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-sm">{t.explorePlans}<ArrowRight aria-hidden="true" size={15}/></button>
      </section>
    </div>
    <section className="mt-5 rounded-2xl border border-border bg-card p-6" aria-labelledby="billing-history-title">
      <h2 id="billing-history-title" className="font-semibold">{t.billingHistory}</h2>
      {billingLoading && <p role="status" className="mt-3 text-sm text-muted-foreground">{locale === 'es' ? 'Cargando historial…' : 'Loading billing history…'}</p>}
      {billingError && <p role="alert" className="mt-3 text-sm text-destructive">{locale === 'es' ? 'No se pudo cargar el historial de facturación.' : 'Could not load billing history.'}</p>}
      {!billingLoading && !billingError && (!billing?.invoices.length) && <p className="mt-1 text-sm text-muted-foreground">{t.noBilling}</p>}
      {Boolean(billing?.invoices.length) && <div className="mt-4 overflow-x-auto"><table className="w-full min-w-[540px] text-left text-sm"><thead className="border-b border-border text-muted-foreground"><tr><th className="py-3 pr-4 font-medium">{locale === 'es' ? 'Plan' : 'Plan'}</th><th className="py-3 pr-4 font-medium">{locale === 'es' ? 'Importe' : 'Amount'}</th><th className="py-3 pr-4 font-medium">{locale === 'es' ? 'Fecha de compra' : 'Purchased'}</th><th className="py-3 font-medium">{locale === 'es' ? 'Renovación' : 'Renews'}</th></tr></thead><tbody>{billing?.invoices.map((invoice) => <tr key={`${invoice.purchased_at}-${invoice.plan_name}`} className="border-b border-border last:border-0"><td className="py-3 pr-4">{invoice.plan_name} <span className="text-xs text-muted-foreground">· {invoice.billing_cycle}</span></td><td className="py-3 pr-4 tabular-nums">{typeof invoice.amount === 'number' ? `$${invoice.amount.toFixed(2)} USD` : invoice.amount}</td><td className="py-3 pr-4">{new Intl.DateTimeFormat(locale === 'es' ? 'es-CL' : 'en-US', { dateStyle: 'medium' }).format(new Date(invoice.purchased_at))}</td><td className="py-3">{invoice.renews_at ? new Intl.DateTimeFormat(locale === 'es' ? 'es-CL' : 'en-US', { dateStyle: 'medium' }).format(new Date(invoice.renews_at)) : '—'}</td></tr>)}</tbody></table></div>}
    </section>
    <ConfirmationDialog
      open={pendingPlanAction !== null}
      title={pendingPlanAction === 'clear' ? (locale === 'es' ? '¿Eliminar el plan?' : 'Clear your plan?') : (locale === 'es' ? '¿Cancelar el plan?' : 'Cancel your plan?')}
      description={pendingPlanAction === 'clear'
        ? (locale === 'es' ? 'Se quitará el plan de tu cuenta. ¿Quieres continuar?' : 'This will remove the plan from your account. Do you want to continue?')
        : (locale === 'es' ? 'Tu plan se cancelará al final del ciclo de facturación actual.' : 'Your plan will be cancelled at the end of the current billing period.')}
      cancelLabel={locale === 'es' ? 'Volver' : 'Go back'}
      confirmLabel={pendingPlanAction === 'clear' ? (locale === 'es' ? 'Eliminar plan' : 'Clear plan') : (locale === 'es' ? 'Cancelar plan' : 'Cancel plan')}
      busy={busy}
      onOpenChange={(open) => { if (!open) setPendingPlanAction(null) }}
      onConfirm={() => {
        const action = pendingPlanAction
        setPendingPlanAction(null)
        if (action === 'cancel') void runAction(() => authApi.cancelPlan(token))
        else if (action === 'clear') void runAction(() => authApi.clearPlan(token))
      }}
    />
  </section>
}

function UsageBar({ label, count, limit, percent }: { label: string; count: number; limit: number; percent: number }) {
  return <div>
    <div className="mb-2 flex items-center justify-between gap-3 text-sm"><span className="font-medium">{label}</span><span className="tabular-nums text-muted-foreground">{count.toLocaleString()} / {limit.toLocaleString()}</span></div>
    <div role="progressbar" aria-label={label} aria-valuenow={Math.round(percent)} aria-valuemin={0} aria-valuemax={100} className="h-2 w-full overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${percent}%` }}/></div>
  </div>
}
