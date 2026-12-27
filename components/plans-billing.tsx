'use client'

import { useState } from 'react'
import useSWR from 'swr'
import { ArrowRight, Check, CircleAlert, LockKeyhole, RefreshCw, X } from 'lucide-react'
import { authApi, type AuthSnapshot } from '../lib/auth-client'
import { financeApi } from '../lib/finance-client'
import { ConfirmationDialog } from './confirmation-dialog'
import { planRules, normalizePlan } from '../src/config/planRules'
import en from '../src/locales/en.json'

type Props = {
  t: typeof en
  token: string
  locale: 'en' | 'es' | 'pt-BR'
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
  const [pendingHistoryDelete, setPendingHistoryDelete] = useState<'selected' | 'all' | null>(null)
  const [selectedInvoiceIds, setSelectedInvoiceIds] = useState<string[]>([])
  const [historyBusy, setHistoryBusy] = useState(false)
  const [historyActionError, setHistoryActionError] = useState('')
  const [lockedFeature, setLockedFeature] = useState<{ label: string; badge: string } | null>(null)
  const currentPlan = data ? normalizePlan(data.user.active_plan) : 'free'
  const rule = planRules[currentPlan]
  const currentPlanName = currentPlan === 'free' ? t.planFreeName : currentPlan === 'starter' ? t.planStarterName : t.planProName
  const profile = data?.user
  const usage = data?.usage
  const renewsAt = profile?.plan_renews_at ? new Date(profile.plan_renews_at) : null
  const isExpired = Boolean(renewsAt && renewsAt.getTime() <= Date.now()) || profile?.plan_status === 'expired'
  const status = isExpired ? (locale === 'es' ? 'Expirado' : locale === 'pt-BR' ? 'Expirado' : 'Expired') : profile?.plan_status === 'cancelled' ? (locale === 'es' ? 'Cancelado' : locale === 'pt-BR' ? 'Cancelado' : 'Cancelled') : (locale === 'es' ? 'Activo' : locale === 'pt-BR' ? 'Ativo' : 'Active')
  const benefits = locale === 'es'
    ? ['Gastos manuales ilimitados', rule.maxSubscriptions === Infinity ? 'Suscripciones activas ilimitadas' : `Hasta ${rule.maxSubscriptions} suscripciones activas`, rule.maxAiScans === Infinity ? 'Escaneos IA ilimitados' : `Hasta ${rule.maxAiScans} escaneos IA al mes`, t.featureBudgets, t.featureMultiCurrency, t.featureReminders, ...(planRules[currentPlan].cloudEdgeSyncEnabled ? [t.featureCloudSync] : []), ...(planRules[currentPlan].multiDeviceSyncEnabled ? [t.featureMultiDevice, t.featureExports, t.featurePrioritySupport, t.featureEarlyAccess] : [])]
    : [(locale === 'pt-BR' ? 'Despesas manuais ilimitadas' : 'Unlimited manual expenses'), rule.maxSubscriptions === Infinity ? (locale === 'pt-BR' ? 'Assinaturas ativas ilimitadas' : 'Unlimited active subscriptions') : `Up to ${rule.maxSubscriptions} active subscriptions`, rule.maxAiScans === Infinity ? 'Unlimited AI scans' : `Up to ${rule.maxAiScans} AI scans per month`, t.featureBudgets, t.featureMultiCurrency, t.featureReminders, ...(planRules[currentPlan].cloudEdgeSyncEnabled ? [t.featureCloudSync] : []), ...(planRules[currentPlan].multiDeviceSyncEnabled ? [t.featureMultiDevice, t.featureExports, t.featurePrioritySupport, t.featureEarlyAccess] : [])]
  const expenseCount = usage?.expensesThisMonth ?? 0
  const subscriptionCount = usage?.activeSubscriptions ?? 0
  const scanCount = usage?.aiScansThisMonth ?? 0
  const expensePercent = 0
  const subscriptionPercent = rule.maxSubscriptions === Infinity ? 0 : Math.min(100, subscriptionCount / rule.maxSubscriptions * 100)
  const paidPlan = currentPlan !== 'free'
  const invoices = billing?.invoices ?? []
  const allInvoicesSelected = invoices.length > 0 && invoices.every((invoice) => selectedInvoiceIds.includes(invoice.id))
  const canCancel = paidPlan && !isExpired && profile?.plan_status !== 'cancelled'
  const canRenew = paidPlan && (isExpired || profile?.plan_status === 'cancelled')
  const canClear = paidPlan && (isExpired || profile?.plan_status === 'cancelled')
  const planCards = [
    { id: 'free', title: t.planFreeName, price: '$0', period: t.planForever, scans: `${scanCount} / 5`, subscriptions: `${subscriptionCount} / 5`, flags: [true, true, true, false, false, false, false, false] },
    { id: 'starter', title: t.planStarterName, price: '$4.99', period: t.planMonthly, scans: `${scanCount} / 30`, subscriptions: t.usageUnlimited, flags: [true, true, true, true, false, false, false, false] },
    { id: 'pro', title: t.planProName, price: '$9.99', period: t.planMonthly, scans: t.usageUnlimited, subscriptions: t.usageUnlimited, flags: [true, true, true, true, true, true, true, true] },
  ] as const
  const planFeatures = [t.featureBudgets, t.featureMultiCurrency, t.featureReminders, t.featureCloudSync, t.featureMultiDevice, t.featureExports, t.featurePrioritySupport, t.featureEarlyAccess]
  async function openLockedFeature(index: number, label: string, badge: string) {
    try {
      if (index === 3) await financeApi.authorizeSync(token, 'cloudEdgeSync')
      if (index === 4) await financeApi.authorizeSync(token, 'multiDeviceSync')
      if (index === 5) await financeApi.authorizeExport(token)
    } catch { /* Display the localized upgrade dialog for denied entitlements. */ }
    setLockedFeature({ label, badge })
  }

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

  async function deleteBillingHistory() {
    const deleting = pendingHistoryDelete
    if (!deleting) return
    const ids = deleting === 'selected' ? selectedInvoiceIds : []
    setHistoryBusy(true)
    setHistoryActionError('')
    try {
      await (deleting === 'all' ? authApi.clearBillingHistory(token) : authApi.deleteBillingHistory(token, ids))
      const deleted = new Set(ids)
      await refreshBilling((current) => ({ invoices: deleting === 'all' ? [] : (current?.invoices ?? []).filter((invoice) => !deleted.has(invoice.id)) }), { revalidate: false })
      setSelectedInvoiceIds([])
      setPendingHistoryDelete(null)
      await refreshBilling()
    } catch (caught) {
      setHistoryActionError(caught instanceof Error ? caught.message : (locale === 'es' ? 'No se pudo eliminar el historial.' : 'Could not delete billing history.'))
    } finally {
      setHistoryBusy(false)
    }
  }

  return <section className="mx-auto max-w-4xl">
    <p className="mb-2 text-sm font-medium text-primary">{t.account}</p>
    <h1 className="text-balance text-3xl font-semibold tracking-[-.04em]">{t.plansBilling}</h1>
    <p className="mt-2 text-sm leading-6 text-muted-foreground">{t.plansSub}</p>
    <section className="mt-7" aria-label={t.plansTitle}>
      <div className="grid gap-4 lg:grid-cols-3">{planCards.map((card) => <article key={card.id} className={`rounded-2xl border bg-card p-5 shadow-sm ${currentPlan === card.id ? 'border-primary ring-1 ring-primary/20' : 'border-border'}`}>
        <div className="flex items-center justify-between gap-2"><h2 className="text-lg font-semibold">{card.title}</h2>{currentPlan === card.id && <span className="rounded-full bg-primary/10 px-2.5 py-1 text-[10px] font-semibold text-primary">{t.currentPlan}</span>}</div>
        <p className="mt-3 text-2xl font-bold tracking-tight">{card.price}<span className="ml-1 text-xs font-medium text-muted-foreground">{card.period}</span></p>
        <div className="mt-4 space-y-2 border-t border-border pt-4 text-sm">
          <p className="flex items-center justify-between gap-2"><span className="inline-flex items-center gap-1.5"><Check aria-hidden="true" size={14} className="text-emerald-600"/>{locale === 'es' ? 'Gastos manuales' : 'Manual expenses'}</span><span className="font-medium">{t.usageUnlimited}</span></p>
          <p className="flex items-center justify-between gap-2"><span className="inline-flex items-center gap-1.5"><Check aria-hidden="true" size={14} className="text-emerald-600"/>{locale === 'es' ? 'Suscripciones activas' : 'Active subscriptions'}</span><span className="font-medium">{card.subscriptions}</span></p>
          <p className="flex items-center justify-between gap-2"><span className="inline-flex items-center gap-1.5"><Check aria-hidden="true" size={14} className="text-emerald-600"/>{locale === 'es' ? 'Escaneos IA este mes' : 'AI scans this month'}</span><span className="font-medium">{card.scans}</span></p>
        </div>
        <ul className="mt-4 space-y-2 border-t border-border pt-4">{planFeatures.map((feature, index) => card.flags[index] ? <li key={feature} className="flex items-start gap-2 text-xs leading-5"><Check aria-hidden="true" size={15} className="mt-0.5 shrink-0 text-emerald-600"/><span>{feature}</span></li> : <li key={feature}><button type="button" onClick={() => void openLockedFeature(index, feature, index === 3 ? 'Starter' : 'Pro')} className="flex w-full items-start gap-2 text-left text-xs leading-5 text-muted-foreground hover:text-foreground"><LockKeyhole aria-hidden="true" size={14} className="mt-0.5 shrink-0"/><span className="flex-1">{feature}</span><span className="shrink-0 rounded bg-primary/10 px-1.5 py-0.5 text-[9px] font-bold text-primary">{index === 3 ? 'Starter' : 'Pro'}</span></button></li>)}</ul>
        {card.id !== currentPlan && <button type="button" onClick={onExplorePlans} className="tactile mt-5 flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-primary px-3 text-sm font-semibold text-primary-foreground">{card.id === 'starter' ? t.planChooseStarter : t.planChoosePro}<ArrowRight size={15}/></button>}
      </article>)}</div>
    </section>
    <div className="mt-7 grid gap-4 md:grid-cols-2">
      {data ? <section className="rounded-2xl border border-primary/20 bg-card p-6 shadow-sm" aria-labelledby="current-plan-title">
        <span className="rounded-full bg-primary/5 px-2.5 py-1 text-xs font-semibold text-primary">{t.currentPlan}</span>
        <h2 id="current-plan-title" className="mt-4 text-xl font-semibold">{currentPlanName}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{rule.priceLabel} / {rule.billingPeriod === 'forever' ? t.planForever : rule.billingPeriod}</p>
        <dl className="mt-4 grid gap-2 border-t border-border pt-4 text-sm sm:grid-cols-2">
          <div><dt className="text-muted-foreground">{locale === 'es' ? 'Estado' : locale === 'pt-BR' ? 'Status' : 'Status'}</dt><dd className="font-medium">{status}</dd></div>
          <div><dt className="text-muted-foreground">{locale === 'es' ? 'Ciclo de facturación' : 'Billing cycle'}</dt><dd className="font-medium">{profile?.billing_cycle ? profile.billing_cycle[0].toUpperCase() + profile.billing_cycle.slice(1) : (locale === 'es' ? 'Sin cargo' : 'No charge')}</dd></div>
          <div className="sm:col-span-2"><dt className="text-muted-foreground">{locale === 'es' ? 'Próxima renovación' : 'Next renewal'}</dt><dd className="font-medium">{renewsAt && Number.isFinite(renewsAt.getTime()) ? new Intl.DateTimeFormat(locale === 'es' ? 'es-CL' : locale === 'pt-BR' ? 'pt-BR' : 'en-US', { dateStyle: 'medium' }).format(renewsAt) : '—'}</dd></div>
        </dl>
        <ul className="mt-5 flex flex-col gap-3 border-t border-border pt-5">
          {benefits.map((benefit) => <li key={benefit} className="flex items-start gap-2 text-sm leading-6"><Check aria-hidden="true" size={16} className="mt-1 shrink-0 text-primary"/><span>{benefit}</span></li>)}
        </ul>
        <div className="mt-6 flex flex-col gap-5 border-t border-border pt-5">
          {isLoading && <p role="status" className="text-sm text-muted-foreground">{locale === 'es' ? 'Actualizando uso…' : 'Refreshing usage…'}</p>}
          {error && <p role="alert" className="flex items-start gap-2 text-sm text-destructive"><CircleAlert aria-hidden="true" size={16} className="mt-0.5 shrink-0"/>{locale === 'es' ? 'No se pudo actualizar el uso. Vuelve a abrir esta pantalla para intentarlo de nuevo.' : 'Could not refresh usage. Reopen this screen to try again.'}</p>}
          <div className="mb-2 flex items-center justify-between gap-3 text-sm"><span className="font-medium">{locale === 'es' ? 'Gastos manuales' : 'Manual expenses'}</span><span className="text-muted-foreground">{t.usageUnlimited}</span></div>
          {rule.maxSubscriptions !== Infinity ? <UsageBar label={locale === 'es' ? 'Suscripciones activas' : 'Active subscriptions'} count={subscriptionCount} limit={rule.maxSubscriptions} percent={subscriptionPercent} /> : <div className="mb-2 flex items-center justify-between gap-3 text-sm"><span className="font-medium">{locale === 'es' ? 'Suscripciones activas' : 'Active subscriptions'}</span><span className="text-muted-foreground">{t.usageUnlimited}</span></div>}
          <div className="mb-2 flex items-center justify-between gap-3 text-sm"><span className="font-medium">{locale === 'es' ? 'Escaneos IA este mes' : 'AI scans this month'}</span><span className="text-muted-foreground">{rule.maxAiScans === Infinity ? t.usageUnlimited : `${scanCount} / ${rule.maxAiScans}`}</span></div>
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
      {Boolean(invoices.length) && <>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <label className="mr-auto flex items-center gap-2 text-sm"><input type="checkbox" checked={allInvoicesSelected} onChange={(event) => setSelectedInvoiceIds(event.target.checked ? invoices.map((invoice) => invoice.id) : [])}/>{locale === 'es' ? 'Seleccionar todo' : 'Select all'}</label>
          <button type="button" disabled={!selectedInvoiceIds.length || historyBusy} onClick={() => setPendingHistoryDelete('selected')} className="rounded-lg border border-border px-3 py-2 text-sm disabled:opacity-50">{locale === 'es' ? 'Eliminar seleccionadas' : 'Delete selected'}</button>
          <button type="button" disabled={historyBusy} onClick={() => setPendingHistoryDelete('all')} className="rounded-lg border border-border px-3 py-2 text-sm disabled:opacity-50">{locale === 'es' ? 'Eliminar todo' : 'Delete all'}</button>
        </div>
        {historyActionError && <p role="alert" className="mt-3 text-sm text-destructive">{historyActionError}</p>}
        <div className="mt-2 overflow-x-auto"><table className="w-full min-w-[580px] text-left text-sm"><thead className="border-b border-border text-muted-foreground"><tr><th className="w-10 py-3 pr-2 font-medium"><span className="sr-only">{locale === 'es' ? 'Seleccionar' : 'Select'}</span></th><th className="py-3 pr-4 font-medium">{locale === 'es' ? 'Plan' : 'Plan'}</th><th className="py-3 pr-4 font-medium">{locale === 'es' ? 'Importe' : 'Amount'}</th><th className="py-3 pr-4 font-medium">{locale === 'es' ? 'Fecha de compra' : 'Purchased'}</th><th className="py-3 font-medium">{locale === 'es' ? 'Renovación' : 'Renews'}</th></tr></thead><tbody>{invoices.map((invoice) => <tr key={invoice.id} className="border-b border-border last:border-0"><td className="py-3 pr-2"><input type="checkbox" aria-label={`${locale === 'es' ? 'Seleccionar factura' : 'Select invoice'} ${invoice.plan_name}`} checked={selectedInvoiceIds.includes(invoice.id)} onChange={(event) => setSelectedInvoiceIds((current) => event.target.checked ? [...current, invoice.id] : current.filter((id) => id !== invoice.id))}/></td><td className="py-3 pr-4">{invoice.plan_name} <span className="text-xs text-muted-foreground">· {invoice.billing_cycle}</span></td><td className="py-3 pr-4 tabular-nums">{typeof invoice.amount === 'number' ? `$${invoice.amount.toFixed(2)} USD` : invoice.amount}</td><td className="py-3 pr-4">{new Intl.DateTimeFormat(locale === 'es' ? 'es-CL' : locale === 'pt-BR' ? 'pt-BR' : 'en-US', { dateStyle: 'medium' }).format(new Date(invoice.purchased_at))}</td><td className="py-3">{invoice.renews_at ? new Intl.DateTimeFormat(locale === 'es' ? 'es-CL' : locale === 'pt-BR' ? 'pt-BR' : 'en-US', { dateStyle: 'medium' }).format(new Date(invoice.renews_at)) : '—'}</td></tr>)}</tbody></table></div>
      </>}
    </section>
    {lockedFeature && <div className="fixed inset-0 z-[90] grid place-items-center bg-black/45 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setLockedFeature(null) }}>
      <section role="dialog" aria-modal="true" aria-labelledby="locked-feature-title" className="w-full max-w-sm rounded-2xl border border-border bg-card p-6 shadow-2xl">
        <div className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary"><LockKeyhole size={19}/></div>
        <h2 id="locked-feature-title" className="mt-4 text-lg font-semibold">{t.planLockedTitle}</h2>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">{lockedFeature.label} · {lockedFeature.badge}. {t.planLockedBody}</p>
        <div className="mt-5 flex gap-2"><button type="button" onClick={() => setLockedFeature(null)} className="h-10 flex-1 rounded-xl border border-border px-3 text-sm font-medium">{t.planLockedClose}</button><button type="button" onClick={() => { setLockedFeature(null); onExplorePlans() }} className="h-10 flex-1 rounded-xl bg-primary px-3 text-sm font-semibold text-primary-foreground">{t.planUpgrade}</button></div>
      </section>
    </div>}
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
    <ConfirmationDialog
      open={pendingHistoryDelete !== null}
      title={pendingHistoryDelete === 'all' ? (locale === 'es' ? '¿Eliminar todo el historial?' : 'Delete all billing history?') : (locale === 'es' ? '¿Eliminar facturas seleccionadas?' : 'Delete selected invoices?')}
      description={pendingHistoryDelete === 'all' ? (locale === 'es' ? 'Se eliminarán todas las facturas del historial.' : 'All invoices will be permanently removed from your history.') : (locale === 'es' ? `Se eliminarán ${selectedInvoiceIds.length} facturas seleccionadas.` : `${selectedInvoiceIds.length} selected invoices will be permanently removed.`)}
      cancelLabel={locale === 'es' ? 'Volver' : 'Go back'}
      confirmLabel={locale === 'es' ? 'Eliminar' : 'Delete'}
      busy={historyBusy}
      onOpenChange={(open) => { if (!open && !historyBusy) setPendingHistoryDelete(null) }}
      onConfirm={() => void deleteBillingHistory()}
    />
  </section>
}

function UsageBar({ label, count, limit, percent }: { label: string; count: number; limit: number; percent: number }) {
  return <div>
    <div className="mb-2 flex items-center justify-between gap-3 text-sm"><span className="font-medium">{label}</span><span className="tabular-nums text-muted-foreground">{count.toLocaleString()} / {limit.toLocaleString()}</span></div>
    <div role="progressbar" aria-label={label} aria-valuenow={Math.round(percent)} aria-valuemin={0} aria-valuemax={100} className="h-2 w-full overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${percent}%` }}/></div>
  </div>
}
