'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { Bell, BellOff, CheckCheck, CircleAlert, LoaderCircle } from 'lucide-react'
import { isTauri } from '@tauri-apps/api/core'
import { checkNotifications, getFreeHistory, markFreeRead, markPaidRead, sendNativeNotifications, type NotificationPlan, type NotificationRecord } from '../lib/notifications-client'

type Copy = {
  finance: string; notifications: string; notificationsEmpty: string; notificationsEmptyDescription: string
  notificationsLoading: string; notificationsError: string; notificationsRetry: string; notificationsMarkAllRead: string
  notificationsMarkRead: string; notificationsLocalNote: string
  notificationsSyncNote: string; notificationsDesktopNote: string
}

export function NotificationsCenter({ t, token, userId, active }: { t: Copy; token: string; userId: string; active: boolean }) {
  const [records, setRecords] = useState<NotificationRecord[]>([])
  const [plan, setPlan] = useState<NotificationPlan>('free')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(false)
  const inFlight = useRef(false)

  const refresh = useCallback(async (showSpinner = false) => {
    if (!token || !userId || inFlight.current) return
    inFlight.current = true
    if (showSpinner) setLoading(true)
    try {
      const result = await checkNotifications(token)
      const current = result.plan === 'free' ? getFreeHistory(userId, result.notifications) : result.notifications
      setRecords(current)
      setPlan(result.plan)
      setError(false)
      void sendNativeNotifications(userId, result.notifications)
    } catch {
      setError(true)
    } finally {
      inFlight.current = false
      setLoading(false)
    }
  }, [token, userId])

  useEffect(() => {
    if (!token || !userId) return
    void refresh(true)
    const interval = window.setInterval(() => { if (document.visibilityState === 'visible') void refresh() }, 6 * 60 * 60 * 1000)
    const onVisible = () => { if (document.visibilityState === 'visible') void refresh() }
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('focus', onVisible)
    return () => { window.clearInterval(interval); document.removeEventListener('visibilitychange', onVisible); window.removeEventListener('focus', onVisible) }
  }, [token, userId, refresh])

  const markRead = async (ids: string[]) => {
    const selected = records.filter((record) => ids.includes(record.id) && !record.read_at)
    if (!selected.length) return
    if (plan === 'free') {
      setRecords(markFreeRead(userId, selected.map((record) => record.id)))
      return
    }
    // Optimistically update, then restore the server view if the write fails.
    const previous = records
    const at = new Date().toISOString()
    setRecords(records.map((record) => ids.includes(record.id) && !record.read_at ? { ...record, read_at: at } : record))
    try { await markPaidRead(token, selected.map((record) => record.id)) }
    catch { setRecords(previous); setError(true) }
  }
  const unread = records.filter((record) => !record.read_at).length

  return <>
    {active && <section className="mx-auto max-w-3xl space-y-6">
      <div><p className="mb-2 text-sm font-medium text-primary">{t.finance}</p><div className="flex flex-wrap items-end justify-between gap-3"><div><h1 className="text-3xl font-semibold tracking-[-.04em]">{t.notifications}</h1><p className="mt-2 text-sm text-muted-foreground">{isTauri() ? t.notificationsDesktopNote : (plan === 'free' ? t.notificationsLocalNote : t.notificationsSyncNote)}</p></div>{unread > 0 && <button onClick={() => void markRead(records.filter((record) => !record.read_at).map((record) => record.id))} className="inline-flex h-10 items-center gap-2 rounded-xl border border-border bg-card px-3 text-xs font-semibold hover:bg-muted"><CheckCheck size={15}/>{t.notificationsMarkAllRead}</button>}</div></div>
      {error && <div role="alert" className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"><CircleAlert size={17} className="mt-0.5 shrink-0"/><div className="flex-1">{t.notificationsError}</div><button onClick={() => void refresh(true)} className="font-semibold underline">{t.notificationsRetry}</button></div>}
      {loading && records.length === 0 ? <div role="status" className="flex min-h-48 items-center justify-center gap-2 rounded-2xl border border-border bg-card text-sm text-muted-foreground"><LoaderCircle size={17} className="animate-spin"/>{t.notificationsLoading}</div>
        : records.length === 0 ? <div className="flex min-h-[40vh] flex-col items-center justify-center rounded-2xl border border-border bg-card px-6 py-14 text-center"><span className="grid size-14 place-items-center rounded-2xl bg-muted text-muted-foreground"><BellOff aria-hidden="true" size={25}/></span><h2 className="mt-5 text-lg font-semibold">{t.notificationsEmpty}</h2><p className="mt-2 max-w-sm text-sm leading-6 text-muted-foreground">{t.notificationsEmptyDescription}</p></div>
        : <div className="overflow-hidden rounded-2xl border border-border bg-card"><ul className="divide-y divide-border">{records.map((record) => <li key={record.id} className={`flex gap-4 p-4 sm:p-5 ${record.read_at ? 'opacity-70' : 'bg-primary/[.025]'}`}><span className={`mt-0.5 grid size-10 shrink-0 place-items-center rounded-xl ${record.read_at ? 'bg-muted text-muted-foreground' : 'bg-primary/10 text-primary'}`}><Bell size={18}/></span><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-x-2 gap-y-1"><span className="text-[10px] font-semibold uppercase tracking-wider text-primary">{t[`notificationsType${({ subscription_due: 'SubscriptionDue', subscription_overdue: 'SubscriptionOverdue', plan_renewal: 'PlanRenewal', budget_warning: 'BudgetWarning', budget_limit: 'BudgetLimit' } as const)[record.type]}` as keyof Copy]}</span>{!record.read_at && <span className="size-1.5 rounded-full bg-primary"/>}<span className="text-[10px] text-muted-foreground">{new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(record.created_at))}</span></div><h2 className="mt-1.5 text-sm font-semibold leading-5">{record.title}</h2><p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">{record.body}</p></div>{!record.read_at && <button aria-label={t.notificationsMarkRead} title={t.notificationsMarkRead} onClick={() => void markRead([record.id])} className="self-start rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-foreground"><CheckCheck size={16}/></button>}</li>)}</ul></div>}
      <p className="text-xs leading-5 text-muted-foreground">{plan === 'free' ? t.notificationsLocalNote : t.notificationsSyncNote} {t.notificationsDesktopNote}</p>
    </section>}
  </>
}
