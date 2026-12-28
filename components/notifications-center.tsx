'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { Bell, BellOff, CheckCheck, CircleAlert, LoaderCircle, Trash2, X } from 'lucide-react'
import { isTauri } from '@tauri-apps/api/core'
import { checkNotifications, deleteLocalNotifications, deletePaidNotifications, getFreeHistory, markFreeRead, markPaidRead, saveNotificationHistory, sendNativeNotifications, type NotificationPlan, type NotificationRecord } from '../lib/notifications-client'
import { getNotificationPreferences, notificationMatchesPreferences, notificationPreferencesEventName, playNotificationSound, type NotificationPreferences } from '../lib/notification-preferences'
import { ConfirmationDialog } from './confirmation-dialog'

type Copy = {
  notifications: string; notificationsCenterDescription: string; notificationsEmpty: string; notificationsEmptyDescription: string
  notificationsLoading: string; notificationsError: string; notificationsRetry: string; notificationsMarkAllRead: string
  notificationsMarkRead: string; notificationsLocalNote: string; notificationsSyncNote: string; notificationsDesktopNote: string
  notificationsDelete: string; notificationsDeleteAll: string; notificationsDeleteConfirm: string
  notificationsDeleteAllConfirm: string; notificationsDeleteError: string; notificationsDismissToast: string; financeCancel: string
  notificationsTypeSubscriptionDue: string; notificationsTypeSubscriptionOverdue: string
  notificationsTypePlanRenewal: string; notificationsTypeBudgetWarning: string; notificationsTypeBudgetLimit: string; notificationsTypeSecurityLogin: string
}

type PendingDelete = 'all' | string | null

export function NotificationsCenter({ t, token, userId, active }: { t: Copy; token: string; userId: string; active: boolean }) {
  const [records, setRecords] = useState<NotificationRecord[]>([])
  const [plan, setPlan] = useState<NotificationPlan>('free')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(false)
  const [pendingDelete, setPendingDelete] = useState<PendingDelete>(null)
  const [deleting, setDeleting] = useState(false)
  const [notificationPreferences, setNotificationPreferences] = useState<NotificationPreferences>(() => getNotificationPreferences())
  const [toasts, setToasts] = useState<NotificationRecord[]>([])
  const inFlight = useRef(false)
  const recordsRef = useRef<NotificationRecord[]>([])
  const initializedRef = useRef(false)

  const refresh = useCallback(async (showSpinner = false) => {
    if (!token || !userId || inFlight.current) return
    inFlight.current = true
    if (showSpinner) setLoading(true)
    try {
      const result = await checkNotifications(token)
      const current = result.plan === 'free' ? getFreeHistory(userId, result.notifications) : result.notifications
      if (result.plan !== 'free') saveNotificationHistory(userId, current)
      const previousIds = new Set(recordsRef.current.map((record) => record.id))
      const arrivals = initializedRef.current ? current.filter((record) => !previousIds.has(record.id)) : []
      recordsRef.current = current
      initializedRef.current = true
      setRecords(current)
      setPlan(result.plan)
      setError(false)
      const prefs = getNotificationPreferences()
      setNotificationPreferences(prefs)
      const deliver = arrivals.filter((record) => notificationMatchesPreferences(record.type, prefs))
      if (deliver.length && prefs.sound) void playNotificationSound()
      if (deliver.length && prefs.visual) {
        if (isTauri()) void sendNativeNotifications(userId, deliver)
        else setToasts((existing) => [...existing, ...deliver].slice(-3))
      }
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
    const interval = window.setInterval(() => { if (document.visibilityState === 'visible') void refresh() }, 5 * 60 * 1000)
    const onVisible = () => { if (document.visibilityState === 'visible') void refresh() }
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('focus', onVisible)
    return () => { window.clearInterval(interval); document.removeEventListener('visibilitychange', onVisible); window.removeEventListener('focus', onVisible) }
  }, [token, userId, refresh])

  useEffect(() => {
    const updatePreferences = () => {
      setNotificationPreferences(getNotificationPreferences())
      void refresh()
    }
    const eventName = notificationPreferencesEventName()
    window.addEventListener(eventName, updatePreferences)
    return () => window.removeEventListener(eventName, updatePreferences)
  }, [refresh])

  useEffect(() => {
    if (!toasts.length) return
    const timer = window.setTimeout(() => setToasts([]), 7000)
    return () => window.clearTimeout(timer)
  }, [toasts])

  const markRead = async (ids: string[]) => {
    const selected = records.filter((record) => ids.includes(record.id) && !record.read_at)
    if (!selected.length) return
    if (plan === 'free') {
      setRecords(markFreeRead(userId, selected.map((record) => record.id)))
      return
    }
    const previous = records
    const at = new Date().toISOString()
    const updated = records.map((record) => ids.includes(record.id) && !record.read_at ? { ...record, read_at: at } : record)
    setRecords(updated)
    saveNotificationHistory(userId, updated)
    try { await markPaidRead(token, selected.map((record) => record.id)) }
    catch { setRecords(previous); saveNotificationHistory(userId, previous); setError(true) }
  }

  const deleteNotifications = async () => {
    if (pendingDelete === null) return
    const isAll = pendingDelete === 'all'
    const ids = isAll ? records.map((record) => record.id) : [pendingDelete]
    setDeleting(true)
    setError(false)
    try {
      if (plan !== 'free') await deletePaidNotifications(token, isAll ? undefined : ids)
      const remainingLocal = deleteLocalNotifications(userId, isAll ? undefined : ids)
      const remaining = isAll ? [] : records.filter((record) => !ids.includes(record.id))
      setRecords(remaining)
      if (plan !== 'free') saveNotificationHistory(userId, remainingLocal.filter((record) => remaining.some((item) => item.id === record.id)))
      setPendingDelete(null)
    } catch {
      setError(true)
    } finally {
      setDeleting(false)
    }
  }

  const unread = records.filter((record) => !record.read_at).length
  const pendingRecord = pendingDelete && pendingDelete !== 'all' ? records.find((record) => record.id === pendingDelete) : null

  return <>
    {notificationPreferences.inApp && notificationPreferences.visual && toasts.length > 0 && <div className="fixed right-4 top-20 z-50 flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-2" role="status" aria-live="polite">{toasts.map((item) => <div key={item.id} className="rounded-xl border border-border bg-card p-4 shadow-xl"><div className="flex items-start gap-3"><span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary"><Bell size={16}/></span><div className="min-w-0 flex-1"><p className="text-sm font-semibold">{item.title}</p><p className="mt-1 text-xs leading-5 text-muted-foreground">{item.body}</p></div><button type="button" aria-label={t.notificationsDismissToast} onClick={() => setToasts((current) => current.filter((record) => record.id !== item.id))} className="rounded-md p-1 text-muted-foreground hover:bg-muted"><X size={14}/></button></div></div>)}</div>}
    {active && <section className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3"><div><h1 className="text-3xl font-semibold tracking-[-.04em]">{t.notifications}</h1><p className="mt-2 text-sm text-muted-foreground">{t.notificationsCenterDescription}</p></div><div className="flex flex-wrap gap-2">{unread > 0 && <button onClick={() => void markRead(records.filter((record) => !record.read_at).map((record) => record.id))} className="inline-flex h-10 items-center gap-2 rounded-xl border border-border bg-card px-3 text-xs font-semibold hover:bg-muted"><CheckCheck size={15}/>{t.notificationsMarkAllRead}</button>}{records.length > 0 && <button type="button" onClick={() => setPendingDelete('all')} className="inline-flex h-10 items-center gap-2 rounded-xl border border-border bg-card px-3 text-xs font-semibold text-destructive hover:bg-destructive/5"><Trash2 size={15}/>{t.notificationsDeleteAll}</button>}</div></div>
      {error && <div role="alert" className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"><CircleAlert size={17} className="mt-0.5 shrink-0"/><div className="flex-1">{pendingDelete === null ? t.notificationsError : t.notificationsDeleteError}</div><button onClick={() => void refresh(true)} className="font-semibold underline">{t.notificationsRetry}</button></div>}
      {loading && records.length === 0 ? <div role="status" className="flex min-h-48 items-center justify-center gap-2 rounded-2xl border border-border bg-card text-sm text-muted-foreground"><LoaderCircle size={17} className="animate-spin"/>{t.notificationsLoading}</div>
        : records.length === 0 ? <div className="flex min-h-[40vh] flex-col items-center justify-center rounded-2xl border border-border bg-card px-6 py-14 text-center"><span className="grid size-14 place-items-center rounded-2xl bg-muted text-muted-foreground"><BellOff aria-hidden="true" size={25}/></span><h2 className="mt-5 text-lg font-semibold">{t.notificationsEmpty}</h2><p className="mt-2 max-w-sm text-sm leading-6 text-muted-foreground">{t.notificationsEmptyDescription}</p></div>
        : <div className="overflow-hidden rounded-2xl border border-border bg-card"><ul className="divide-y divide-border">{records.map((record) => <li key={record.id} className={`flex gap-4 p-4 sm:p-5 ${record.read_at ? 'opacity-70' : 'bg-primary/[.025]'}`}><span className={`mt-0.5 grid size-10 shrink-0 place-items-center rounded-xl ${record.read_at ? 'bg-muted text-muted-foreground' : 'bg-primary/10 text-primary'}`}><Bell size={18}/></span><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-x-2 gap-y-1"><span className="text-[10px] font-semibold uppercase tracking-wider text-primary">{t[`notificationsType${({ subscription_due: 'SubscriptionDue', subscription_overdue: 'SubscriptionOverdue', plan_renewal: 'PlanRenewal', budget_warning: 'BudgetWarning', budget_limit: 'BudgetLimit', security_login: 'SecurityLogin' } as const)[record.type]}` as keyof Copy]}</span>{!record.read_at && <span className="size-1.5 rounded-full bg-primary"/>}<span className="text-[10px] text-muted-foreground">{new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(record.created_at))}</span></div><h2 className="mt-1.5 text-sm font-semibold leading-5">{record.title}</h2><p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">{record.body}</p></div><div className="flex shrink-0 items-start gap-1">{!record.read_at && <button aria-label={t.notificationsMarkRead} title={t.notificationsMarkRead} onClick={() => void markRead([record.id])} className="rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-foreground"><CheckCheck size={16}/></button>}<button type="button" aria-label={t.notificationsDelete} title={t.notificationsDelete} onClick={() => setPendingDelete(record.id)} className="rounded-lg p-2 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"><Trash2 size={16}/></button></div></li>)}</ul></div>}
      <p className="text-xs leading-5 text-muted-foreground">{plan === 'free' ? t.notificationsLocalNote : t.notificationsSyncNote} {t.notificationsDesktopNote}</p>
    </section>}
    <ConfirmationDialog open={pendingDelete !== null} title={pendingDelete === 'all' ? t.notificationsDeleteAll : t.notificationsDelete} description={pendingDelete === 'all' ? t.notificationsDeleteAllConfirm : `${t.notificationsDeleteConfirm}${pendingRecord ? ` ${pendingRecord.title}` : ''}`} cancelLabel={t.financeCancel} confirmLabel={pendingDelete === 'all' ? t.notificationsDeleteAll : t.notificationsDelete} busy={deleting} onOpenChange={(open) => { if (!open && !deleting) setPendingDelete(null) }} onConfirm={() => void deleteNotifications()} />
  </>
}
