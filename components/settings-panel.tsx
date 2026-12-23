'use client'

import { FormEvent, useState } from 'react'
import useSWR from 'swr'
import { ArrowLeft, ChevronRight, KeyRound, Laptop, LockKeyhole, LogOut, MapPin, Monitor, MonitorSmartphone, Palette, ShieldCheck, Smartphone, Tablet, Trash2 } from 'lucide-react'
import { authApi, type DeviceSession, type UserProfile } from '../lib/auth-client'
import { ConfirmationDialog } from './confirmation-dialog'
import { CustomDropdown } from './custom-dropdown'
import type { Currency } from '../lib/currency'
import en from '../src/locales/en.json'
import es from '../src/locales/es.json'

type Locale = 'en' | 'es'
type Theme = 'default' | 'system' | 'dark'
export type SettingsSection = 'overview' | 'preferences' | 'security' | 'devices' | 'privacy'
type Props = {
  section: SettingsSection
  onSectionChange: (section: SettingsSection) => void
  locale: Locale
  onLocaleChange: (locale: Locale) => void
  currency: Currency
  onCurrencyChange: (currency: Currency) => void
  theme: Theme
  onThemeChange: (theme: Theme) => void
  user: UserProfile
  token: string
  onLogout: (revokeRemote?: boolean) => void | Promise<void>
}
type Preferences = { language: Locale; currency: Currency; dateFormat: 'DD/MM/YYYY' | 'MM/DD/YYYY'; theme: Theme }
type CategoryId = Exclude<SettingsSection, 'overview'>
const preferenceKey = 'ch_device_preferences'

function readPreferences(): Preferences {
  try {
    const saved = JSON.parse(localStorage.getItem(preferenceKey) || '{}')
    return {
      language: saved.language === 'es' ? 'es' : 'en',
      currency: ['USD', 'CLP', 'EUR', 'MXN'].includes(saved.currency) ? saved.currency : 'USD',
      dateFormat: saved.dateFormat === 'DD/MM/YYYY' ? 'DD/MM/YYYY' : 'MM/DD/YYYY',
      theme: saved.theme === 'dark' || saved.theme === 'default' ? saved.theme : 'system',
    }
  } catch {
    return { language: 'en', currency: 'USD', dateFormat: 'MM/DD/YYYY', theme: 'default' }
  }
}

function SessionDeviceIcon({ deviceType }: { deviceType: DeviceSession['deviceType'] }) {
  const Icon = deviceType === 'phone' ? Smartphone : deviceType === 'tablet' ? Tablet : deviceType === 'browser' ? Monitor : Laptop
  return <Icon size={18} aria-hidden="true" />
}

function formatSessionDeviceName(name: string) {
  const normalized = name.replaceAll('\uFFFD', '·')
  return normalized.replace(/ - (Windows|macOS|Apple|Android|Linux|Unknown)$/, ' · $1')
}

export function SettingsPanel({ section, onSectionChange, locale, onLocaleChange, currency, onCurrencyChange, theme, onThemeChange, user, token, onLogout }: Props) {
  const t = locale === 'en' ? en : es
  const { data: sessionData, error: sessionsError, isLoading: sessionsLoading, mutate: mutateSessions } = useSWR(
    token && section === 'devices' ? ['device-sessions', token] : null,
    ([, session]) => authApi.sessions(session),
    { revalidateOnFocus: false, revalidateOnReconnect: false, revalidateIfStale: false, shouldRetryOnError: false },
  )
  const [preferences, setPreferences] = useState<Preferences>(() => typeof window === 'undefined' ? { language: locale, currency: 'USD', dateFormat: 'MM/DD/YYYY', theme } : readPreferences())
  const [message, setMessage] = useState('')
  const [sessionActionError, setSessionActionError] = useState('')
  const [pendingSessionAction, setPendingSessionAction] = useState<DeviceSession | 'all' | null>(null)
  const [pendingDeleteLog, setPendingDeleteLog] = useState<DeviceSession | null>(null)
  const [busy, setBusy] = useState(false)
  const [sessionBusy, setSessionBusy] = useState(false)
  const languageOptions = [
    { value: 'en' as const, label: locale === 'en' ? t.languageEnglishInEnglish : t.languageEnglishInSpanish },
    { value: 'es' as const, label: locale === 'en' ? t.languageSpanishInEnglish : t.languageSpanishInSpanish },
  ]
  const themeOptions = [
    { value: 'default' as const, label: t.themeDefault },
    { value: 'system' as const, label: t.themeSystem },
    { value: 'dark' as const, label: t.themeDark },
  ]
  const currencyOptions = ['USD', 'CLP', 'EUR', 'MXN'].map((value) => ({ value, label: value }))
  const dateOptions = ['DD/MM/YYYY', 'MM/DD/YYYY'].map((value) => ({ value, label: value }))
  const categories: { id: CategoryId; title: string; description: string; icon: typeof Palette }[] = [
    { id: 'preferences', title: t.settingsAppearance, description: t.settingsPreferencesDesc, icon: Palette },
    { id: 'security', title: t.settingsSecurity, description: t.settingsSecurityDesc, icon: KeyRound },
    { id: 'devices', title: t.settingsSessionsTitle, description: t.settingsDevicesDesc, icon: MonitorSmartphone },
    { id: 'privacy', title: t.settingsPrivacyTitle, description: t.settingsPrivacyDesc, icon: LockKeyhole },
  ]

  function update<K extends keyof Preferences>(key: K, value: Preferences[K]) {
    const next = { ...preferences, [key]: value }
    setPreferences(next)
    try { localStorage.setItem(preferenceKey, JSON.stringify(next)) } catch { /* Device preferences remain usable for this session. */ }
    if (key === 'language') onLocaleChange(value as Locale)
    if (key === 'currency') onCurrencyChange(value as Currency)
    if (key === 'theme') onThemeChange(value as Theme)
  }

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setMessage('')
    const form = event.currentTarget
    const data = new FormData(form)
    const currentPassword = String(data.get('currentPassword') || '')
    const newPassword = String(data.get('newPassword') || '')
    const confirmPassword = String(data.get('confirmPassword') || '')
    if (newPassword !== confirmPassword) { setMessage(t.settingsPasswordMismatch); return }
    setBusy(true)
    try {
      await authApi.changePassword(token, currentPassword, newPassword)
      const revokedAt = new Date().toISOString()
      await mutateSessions((current) => current ? { sessions: current.sessions.map((session) => session.isCurrent ? session : session.status === 'active' ? { ...session, status: 'revoked', revokedAt, isCurrent: false } : session) } : current, { revalidate: false })
      setMessage(t.settingsPasswordUpdated)
      form.reset()
    } catch {
      setMessage(t.settingsPasswordError)
    } finally {
      setBusy(false)
    }
  }

  async function revokeSession(session: DeviceSession) {
    setSessionActionError('')
    setSessionBusy(true)
    try {
      await authApi.revokeSession(token, session.id)
      const revokedAt = new Date().toISOString()
      await mutateSessions((current) => current ? { sessions: current.sessions.map((item) => item.id === session.id ? { ...item, status: 'revoked', revokedAt, isCurrent: false } : item) } : current, { revalidate: false })
      if (session.isCurrent) await onLogout(false)
    } catch {
      setSessionActionError(t.settingsSessionsActionError)
    } finally {
      setSessionBusy(false)
    }
  }

  async function revokeAllSessions() {
    setSessionActionError('')
    setSessionBusy(true)
    try {
      await authApi.revokeAllSessions(token)
      const revokedAt = new Date().toISOString()
      await mutateSessions((current) => current ? { sessions: current.sessions.map((session) => session.status === 'active' ? { ...session, status: 'revoked', revokedAt, isCurrent: false } : session) } : current, { revalidate: false })
      await onLogout(false)
    } catch {
      setSessionActionError(t.settingsSessionsActionError)
    } finally {
      setSessionBusy(false)
    }
  }

  async function deleteSessionLog(session: DeviceSession) {
    setSessionActionError('')
    setSessionBusy(true)
    try {
      await authApi.deleteSessionLog(token, session.id)
      await mutateSessions((current) => current ? { sessions: current.sessions.filter((item) => item.id !== session.id) } : current, { revalidate: false })
    } catch {
      setSessionActionError(t.settingsSessionsDeleteError)
    } finally {
      setSessionBusy(false)
    }
  }

  const input = 'h-11 w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/10'
  const selector = 'w-full sm:w-64'
  const dialogs = <>
    <ConfirmationDialog
      open={pendingSessionAction !== null}
      title={t.settingsSessionsTitle}
      description={pendingSessionAction === 'all' ? t.settingsSessionsConfirmRevokeAll : t.settingsSessionsConfirmRevoke}
      cancelLabel={t.financeCancel}
      confirmLabel={pendingSessionAction === 'all' ? t.settingsSessionsRevokeAll : t.settingsSessionRevoke}
      busy={sessionBusy}
      onOpenChange={(open) => { if (!open) setPendingSessionAction(null) }}
      onConfirm={() => {
        const action = pendingSessionAction
        setPendingSessionAction(null)
        if (action === 'all') void revokeAllSessions()
        else if (action) void revokeSession(action)
      }}
    />
    <ConfirmationDialog
      open={pendingDeleteLog !== null}
      title={t.settingsSessionDeleteLog}
      description={t.settingsSessionsConfirmDeleteLog}
      cancelLabel={t.financeCancel}
      confirmLabel={t.settingsSessionDeleteLog}
      busy={sessionBusy}
      onOpenChange={(open) => { if (!open) setPendingDeleteLog(null) }}
      onConfirm={() => {
        const target = pendingDeleteLog
        setPendingDeleteLog(null)
        if (target) void deleteSessionLog(target)
      }}
    />
  </>

  if (section !== 'overview') {
    const active = categories.find((category) => category.id === section) || categories[0]
    const ActiveIcon = active.icon
    return <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="flex flex-col gap-4">
        <button type="button" onClick={() => onSectionChange('overview')} className="inline-flex w-fit items-center gap-1.5 rounded-lg text-xs font-semibold text-muted-foreground transition hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <ArrowLeft size={14} aria-hidden="true" />{t.settingsBack}
        </button>
        <header className="flex items-start gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary"><ActiveIcon size={20} aria-hidden="true" /></span>
          <div className="min-w-0">
            <p className="mb-1 text-sm font-medium text-primary">{t.settings}</p>
            <h1 className="text-balance text-3xl font-semibold tracking-[-.04em]">{active.title}</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">{active.description}</p>
          </div>
        </header>
      </div>

      <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
        {section === 'preferences' && <div className="divide-y divide-border">
          <div className="flex flex-col justify-between gap-2 py-4 first:pt-0 sm:flex-row sm:items-center"><label className="text-sm font-medium">{t.settingsLanguage}</label><CustomDropdown ariaLabel={t.settingsLanguage} value={locale} onChange={(value) => update('language', value)} options={languageOptions} className={selector} languageStyle languageHeading={locale === 'es' ? 'IDIOMA' : 'LANGUAGE'} /></div>
          <div className="flex flex-col justify-between gap-2 py-4 sm:flex-row sm:items-center"><label className="text-sm font-medium">{t.theme}</label><CustomDropdown ariaLabel={t.theme} value={theme} onChange={(value) => update('theme', value)} options={themeOptions} className={selector} /></div>
          <div className="flex flex-col justify-between gap-2 py-4 sm:flex-row sm:items-center"><label className="text-sm font-medium">{t.settingsCurrency}</label><CustomDropdown ariaLabel={t.settingsCurrency} value={currency} onChange={(value) => update('currency', value as Preferences['currency'])} options={currencyOptions} className={selector} /></div>
          <div className="flex flex-col justify-between gap-2 py-4 last:pb-0 sm:flex-row sm:items-center"><label className="text-sm font-medium">{t.settingsDateFormat}</label><CustomDropdown ariaLabel={t.settingsDateFormat} value={preferences.dateFormat} onChange={(value) => update('dateFormat', value as Preferences['dateFormat'])} options={dateOptions} className={selector} /></div>
        </div>}

        {section === 'security' && <form onSubmit={changePassword} className="grid gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5 text-xs font-medium">{t.settingsCurrentPassword}<input className={input} type="password" name="currentPassword" required autoComplete="current-password" maxLength={128} /></label>
          <label className="flex flex-col gap-1.5 text-xs font-medium">{t.settingsNewPassword}<input className={input} type="password" name="newPassword" required minLength={10} autoComplete="new-password" maxLength={128} /></label>
          <label className="flex flex-col gap-1.5 text-xs font-medium sm:col-span-2">{t.settingsConfirmPassword}<input className={input} type="password" name="confirmPassword" required minLength={10} autoComplete="new-password" maxLength={128} /></label>
          <div className="flex flex-col-reverse items-stretch justify-between gap-3 sm:col-span-2 sm:flex-row sm:items-center"><p role="status" aria-live="polite" className="text-xs text-muted-foreground">{message}</p><button disabled={busy} className="rounded-xl bg-primary px-4 py-2.5 text-xs font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:opacity-60">{busy ? t.settingsSaving : t.settingsChangePassword}</button></div>
        </form>}

        {section === 'devices' && <div className="flex flex-col gap-4">
          <div className="flex justify-end">
            <button type="button" onClick={() => setPendingSessionAction('all')} disabled={sessionBusy || !sessionData?.sessions.some((session) => session.status === 'active')} className="shrink-0 rounded-lg border border-destructive/30 px-3 py-2 text-xs font-semibold text-destructive transition hover:bg-destructive/10 disabled:cursor-not-allowed disabled:opacity-50">{t.settingsSessionsRevokeAll}</button>
          </div>
          {sessionActionError && <p role="alert" className="text-xs text-destructive">{sessionActionError}</p>}
          {sessionsLoading ? <p role="status" className="text-sm text-muted-foreground">{t.settingsSessionsLoading}</p> : sessionsError ? <p role="alert" className="text-sm text-destructive">{t.settingsSessionsLoadError}</p> : sessionData?.sessions.length ? <ul className="divide-y divide-border">
            {sessionData.sessions.map((session) => <li key={session.id} className="flex flex-col gap-2 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:gap-3">
              <div className="flex min-w-0 flex-1 items-start gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-muted text-muted-foreground"><SessionDeviceIcon deviceType={session.deviceType} /></span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1"><p className="truncate text-sm font-medium">{formatSessionDeviceName(session.deviceName)}</p><span className={`text-xs font-medium ${session.isCurrent ? 'text-primary' : session.status === 'active' ? 'text-foreground' : 'text-muted-foreground'}`}>{session.isCurrent ? t.settingsCurrentDevice : session.status === 'active' ? t.settingsSessionActive : session.status === 'expired' ? t.settingsSessionExpired : t.settingsSessionRevoked}</span></div>
                  <p className="mt-1 text-xs text-muted-foreground">{session.platform}</p>
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                    <MapPin size={13} aria-hidden="true" className="shrink-0" />
                    <span className="min-w-0 break-words">{session.location || t.settingsSessionLocationUnknown}</span>
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">{t.settingsSessionLastActive}: <time dateTime={session.lastSeenAt}>{new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(session.lastSeenAt))}</time></p>
                  <p className="mt-1 text-xs text-muted-foreground">{t.settingsSessionSignedIn}: <time dateTime={session.createdAt}>{new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(new Date(session.createdAt))}</time></p>
                </div>
              </div>
              <div className="flex shrink-0 items-center justify-end gap-2 self-end sm:flex-col sm:items-end sm:gap-1 sm:self-start">
                {session.status === 'active' && <button type="button" onClick={() => setPendingSessionAction(session)} disabled={sessionBusy} aria-label={`${t.settingsSessionRevoke}: ${formatSessionDeviceName(session.deviceName)}`} className="shrink-0 rounded-lg px-2.5 py-2 text-xs font-semibold text-destructive transition hover:bg-destructive/10 disabled:opacity-50">{t.settingsSessionRevoke}</button>}
                {session.status !== 'active' && !session.isCurrent && <button type="button" onClick={() => setPendingDeleteLog(session)} disabled={sessionBusy} aria-label={`${t.settingsSessionDeleteLog}: ${formatSessionDeviceName(session.deviceName)}`} className="inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive disabled:opacity-50"><Trash2 size={13} aria-hidden="true" />{t.settingsSessionDeleteLog}</button>}
              </div>
            </li>)}
          </ul> : <p className="text-sm text-muted-foreground">{t.settingsSessionsEmpty}</p>}
        </div>}

        {section === 'privacy' && <div className="flex flex-col gap-5">
          <div className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><ShieldCheck size={18} aria-hidden="true" /></span>
            <div className="min-w-0">
              <h2 className="text-sm font-semibold">{t.yourData}</h2>
              <p className="mt-1 text-sm leading-6 text-muted-foreground">{t.dataNote}</p>
            </div>
          </div>
          <dl className="divide-y divide-border border-t border-border">
            <div className="py-4"><dt className="text-sm font-medium">{t.settingsPrivacyStorageTitle}</dt><dd className="mt-1 text-sm leading-6 text-muted-foreground">{t.settingsPrivacyBody}</dd></div>
            <div className="pt-4"><dt className="text-sm font-medium">{t.settingsPrivacyAccessTitle}</dt><dd className="mt-1 text-sm leading-6 text-muted-foreground">{t.settingsPrivacyAccessBody}</dd></div>
          </dl>
        </div>}
      </section>
      {dialogs}
    </div>
  }

  return <div className="mx-auto flex max-w-3xl flex-col gap-5">
    <header>
      <p className="mb-2 text-sm font-medium text-primary">{t.settings}</p>
      <h1 className="text-3xl font-semibold tracking-[-.04em]">{t.settingsTitle}</h1>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">{t.settingsSub}</p>
    </header>

    <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
      <h2 className="text-sm font-semibold">{t.settingsProfile}</h2>
      <dl className="mt-5 grid gap-x-8 gap-y-5 sm:grid-cols-2">
        <div><dt className="text-xs text-muted-foreground">{t.settingsUsername}</dt><dd className="mt-1 text-sm font-medium">@{user.username}</dd></div>
        <div><dt className="text-xs text-muted-foreground">{t.settingsEmail}</dt><dd className="mt-1 text-sm font-medium">{user.email}</dd></div>
        <div><dt className="text-xs text-muted-foreground">{t.settingsFullName}</dt><dd className="mt-1 text-sm font-medium">{user.first_name} {user.last_name}</dd></div>
        <div><dt className="text-xs text-muted-foreground">{t.settingsActivePlan}</dt><dd className="mt-1 inline-flex rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">{user.active_plan.replaceAll('_', ' ')}</dd></div>
      </dl>
    </section>

    <section aria-label={t.settings} className="grid gap-3 sm:grid-cols-2">
      {categories.map((category) => {
        const Icon = category.icon
        return <button key={category.id} type="button" onClick={() => onSectionChange(category.id)} className="group flex items-center gap-4 rounded-2xl border border-border bg-card p-4 text-left transition hover:border-primary/40 hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><Icon size={18} aria-hidden="true" /></span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold">{category.title}</span>
            <span className="mt-0.5 block text-xs leading-5 text-muted-foreground">{category.description}</span>
          </span>
          <ChevronRight size={16} aria-hidden="true" className="shrink-0 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-primary" />
        </button>
      })}
    </section>

    <button type="button" onClick={() => void onLogout()} className="flex w-full items-center justify-center gap-2 rounded-xl border border-destructive/30 bg-card px-4 py-3 text-sm font-semibold text-destructive transition hover:bg-destructive/10">
      <LogOut size={16} aria-hidden="true" />{t.settingsLogout}
    </button>
    {dialogs}
  </div>
}
