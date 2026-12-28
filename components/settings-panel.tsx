'use client'

import { FormEvent, useEffect, useState } from 'react'
import useSWR, { mutate } from 'swr'
import { ArrowLeft, Bell, Blocks, ChevronRight, Clock, CreditCard, Eye, KeyRound, Laptop, LifeBuoy, LockKeyhole, LogOut, MapPin, Monitor, MonitorSmartphone, Palette, ShieldCheck, Smartphone, Tablet, Trash2, UserPen, UserRound, Volume2 } from 'lucide-react'
import { authApi, type DeviceSession, type UserProfile } from '../lib/auth-client'
import { ConfirmationDialog } from './confirmation-dialog'
import { UpdaterControl } from './updater-control'
import { CustomDropdown } from './custom-dropdown'
import { normalizePlan, planRules } from '../src/config/planRules'
import type { Currency } from '../lib/currency'
import { getNotificationPreferences, playNotificationSound, saveNotificationPreferences, type NotificationPreferences } from '../lib/notification-preferences'
import en from '../src/locales/en.json'
import es from '../src/locales/es.json'
import ptBR from '../src/locales/pt-BR.json'

type Locale = 'en' | 'es' | 'pt-BR'
type Theme = 'default' | 'system' | 'dark'
export type SettingsSection = 'overview' | 'profile' | 'preferences' | 'notifications' | 'security' | 'privacy' | 'devices' | 'billing' | 'apps' | 'support'
type TextKey = keyof typeof en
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
  onOpenPlans: () => void
  onLogout: (revokeRemote?: boolean) => void | Promise<void>
}
type Preferences = { language: Locale; currency: Currency; dateFormat: 'DD/MM/YYYY' | 'MM/DD/YYYY'; theme: Theme }
type SettingsCategory = { id: SettingsSection; icon: typeof Palette; titleKey: TextKey; descriptionKey: TextKey; comingSoon?: boolean }
type ComingSoonOption = { titleKey: TextKey; descriptionKey: TextKey }
const preferenceKey = 'ch_device_preferences'

export const settingsCategories: SettingsCategory[] = [
  { id: 'overview', icon: UserRound, titleKey: 'settingsOverview', descriptionKey: 'settingsOverviewDesc' },
  { id: 'profile', icon: UserPen, titleKey: 'settingsProfileTitle', descriptionKey: 'settingsProfileDesc' },
  { id: 'preferences', icon: Palette, titleKey: 'settingsAppearance', descriptionKey: 'settingsPreferencesDesc' },
  { id: 'notifications', icon: Bell, titleKey: 'settingsNotificationsTitle', descriptionKey: 'settingsNotificationsDesc' },
  { id: 'security', icon: KeyRound, titleKey: 'settingsSecurity', descriptionKey: 'settingsSecurityDesc' },
  { id: 'privacy', icon: LockKeyhole, titleKey: 'settingsPrivacyTitle', descriptionKey: 'settingsPrivacyDesc' },
  { id: 'devices', icon: MonitorSmartphone, titleKey: 'settingsSessionsTitle', descriptionKey: 'settingsDevicesDesc' },
  { id: 'billing', icon: CreditCard, titleKey: 'settingsBillingTitle', descriptionKey: 'settingsBillingDesc' },
  { id: 'apps', icon: Blocks, titleKey: 'settingsAppsTitle', descriptionKey: 'settingsAppsDesc', comingSoon: true },
  { id: 'support', icon: LifeBuoy, titleKey: 'settingsSupportTitle', descriptionKey: 'settingsSupportDesc', comingSoon: true },
]

const preferencesComingSoon: ComingSoonOption[] = [
  { titleKey: 'settingsAccentColor', descriptionKey: 'settingsAccentColorDesc' },
  { titleKey: 'settingsNumberFormat', descriptionKey: 'settingsNumberFormatDesc' },
  { titleKey: 'settingsTimezone', descriptionKey: 'settingsTimezoneDesc' },
  { titleKey: 'settingsDisplayPrefs', descriptionKey: 'settingsDisplayPrefsDesc' },
]

const securityComingSoon: ComingSoonOption[] = [
  { titleKey: 'settingsTwoFactor', descriptionKey: 'settingsTwoFactorDesc' },
  { titleKey: 'settingsRecoveryCodes', descriptionKey: 'settingsRecoveryCodesDesc' },
  { titleKey: 'settingsLoginAlerts', descriptionKey: 'settingsLoginAlertsDesc' },
  { titleKey: 'settingsNewDeviceConfirm', descriptionKey: 'settingsNewDeviceConfirmDesc' },
  { titleKey: 'settingsAccessHistory', descriptionKey: 'settingsAccessHistoryDesc' },
  { titleKey: 'settingsAccountRecovery', descriptionKey: 'settingsAccountRecoveryDesc' },
]

const privacyComingSoon: ComingSoonOption[] = [
  { titleKey: 'settingsPrivacyVisibility', descriptionKey: 'settingsPrivacyVisibilityDesc' },
  { titleKey: 'settingsPrivacyPermissions', descriptionKey: 'settingsPrivacyPermissionsDesc' },
  { titleKey: 'settingsPrivacyImprove', descriptionKey: 'settingsPrivacyImproveDesc' },
  { titleKey: 'settingsPrivacyPersonalization', descriptionKey: 'settingsPrivacyPersonalizationDesc' },
  { titleKey: 'settingsPrivacyExport', descriptionKey: 'settingsPrivacyExportDesc' },
  { titleKey: 'settingsPrivacyDelete', descriptionKey: 'settingsPrivacyDeleteDesc' },
  { titleKey: 'settingsPrivacyFinancial', descriptionKey: 'settingsPrivacyFinancialDesc' },
  { titleKey: 'settingsPrivacyAi', descriptionKey: 'settingsPrivacyAiDesc' },
  { titleKey: 'settingsPrivacyLegal', descriptionKey: 'settingsPrivacyLegalDesc' },
]

const appsComingSoon: ComingSoonOption[] = [
  { titleKey: 'settingsAppsConnected', descriptionKey: 'settingsAppsConnectedDesc' },
  { titleKey: 'settingsAppsPermissions', descriptionKey: 'settingsAppsPermissionsDesc' },
  { titleKey: 'settingsAppsModules', descriptionKey: 'settingsAppsModulesDesc' },
  { titleKey: 'settingsAppsIntegrations', descriptionKey: 'settingsAppsIntegrationsDesc' },
  { titleKey: 'settingsAppsRevoke', descriptionKey: 'settingsAppsRevokeDesc' },
  { titleKey: 'settingsAppsKeys', descriptionKey: 'settingsAppsKeysDesc' },
]

const supportComingSoon: ComingSoonOption[] = [
  { titleKey: 'settingsSupportHelp', descriptionKey: 'settingsSupportHelpDesc' },
  { titleKey: 'settingsSupportReport', descriptionKey: 'settingsSupportReportDesc' },
  { titleKey: 'settingsSupportTerms', descriptionKey: 'settingsSupportTermsDesc' },
  { titleKey: 'settingsSupportPrivacy', descriptionKey: 'settingsSupportPrivacyDesc' },
  { titleKey: 'settingsSupportRefunds', descriptionKey: 'settingsSupportRefundsDesc' },
  { titleKey: 'settingsSupportCookies', descriptionKey: 'settingsSupportCookiesDesc' },
  { titleKey: 'settingsSupportAcceptable', descriptionKey: 'settingsSupportAcceptableDesc' },
  { titleKey: 'settingsSupportSecurity', descriptionKey: 'settingsSupportSecurityDesc' },
  { titleKey: 'settingsSupportAiFinance', descriptionKey: 'settingsSupportAiFinanceDesc' },
]

const comingSoonSections: Partial<Record<SettingsSection, ComingSoonOption[]>> = {
  apps: appsComingSoon,
  support: supportComingSoon,
}

function readPreferences(): Preferences {
  try {
    const saved = JSON.parse(localStorage.getItem(preferenceKey) || '{}')
    return {
      language: saved.language === 'es' || saved.language === 'pt-BR' ? saved.language : 'en',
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

function NotificationToggle({ title, description, checked, statusLabel, onChange }: { title: string; description: string; checked: boolean; statusLabel: string; onChange: () => void }) {
  return <div className="flex items-center justify-between gap-4 py-4 first:pt-0 last:pb-0">
    <div className="min-w-0"><p className="text-sm font-medium">{title}</p><p className="mt-1 text-xs leading-5 text-muted-foreground">{description}</p></div>
    <button type="button" role="switch" aria-checked={checked} aria-label={`${title}: ${statusLabel}`} onClick={onChange} className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${checked ? 'bg-primary' : 'bg-muted-foreground/30'}`}>
      <span className={`inline-block size-4 rounded-full bg-white shadow-sm transition-transform ${checked ? 'translate-x-6' : 'translate-x-1'}`} />
    </button>
  </div>
}

function formatSessionDeviceName(name: string) {
  const normalized = name.replaceAll('\uFFFD', '·')
  return normalized.replace(/ - (Windows|macOS|Apple|Android|Linux|Unknown)$/, ' · $1')
}

function SoonBadge({ label }: { label: string }) {
  return <span className="shrink-0 whitespace-nowrap rounded-full border border-border bg-muted px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[.08em] text-muted-foreground">{label}</span>
}

function ComingSoonOptions({ options, t }: { options: ComingSoonOption[]; t: typeof en }) {
  return <ul className="flex flex-col divide-y divide-border">
    {options.map((option) => <li key={option.titleKey} className="flex items-start justify-between gap-3 py-4">
      <div className="min-w-0">
        <p className="text-sm font-medium">{t[option.titleKey]}</p>
        <p className="mt-1 text-xs leading-5 text-muted-foreground">{t[option.descriptionKey]}</p>
      </div>
      <SoonBadge label={t.soon} />
    </li>)}
  </ul>
}

function ComingSoonBlock({ options, t }: { options: ComingSoonOption[]; t: typeof en }) {
  return <div className="mt-6 border-t border-border pt-5">
    <h2 className="text-xs font-semibold uppercase tracking-[.12em] text-muted-foreground">{t.settingsComingSoonTitle}</h2>
    <div className="mt-3 rounded-xl border border-dashed border-border bg-muted/30 px-4">
      <ComingSoonOptions options={options} t={t} />
    </div>
  </div>
}

function ComingSoonNotice({ t }: { t: typeof en }) {
  return <div className="flex items-start gap-3 rounded-xl border border-dashed border-border bg-muted/30 p-4">
    <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><Clock size={17} aria-hidden="true" /></span>
    <div className="min-w-0">
      <p className="text-sm font-semibold">{t.settingsComingSoonTitle}</p>
      <p className="mt-0.5 text-sm leading-6 text-muted-foreground">{t.settingsComingSoonBody}</p>
    </div>
  </div>
}

function SettingLinkRow({ title, description, onClick }: { title: string; description: string; onClick: () => void }) {
  return <li>
    <button type="button" onClick={onClick} className="group flex w-full items-center justify-between gap-3 rounded-lg py-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <span className="min-w-0">
        <span className="block text-sm font-medium">{title}</span>
        <span className="mt-1 block text-xs leading-5 text-muted-foreground">{description}</span>
      </span>
      <ChevronRight size={16} aria-hidden="true" className="shrink-0 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-primary" />
    </button>
  </li>
}

export function SettingsPanel({ section, onSectionChange, locale, onLocaleChange, currency, onCurrencyChange, theme, onThemeChange, user, token, onOpenPlans, onLogout }: Props) {
  const t = locale === 'en' ? en : locale === 'es' ? es : ptBR
  const { data: sessionData, error: sessionsError, isLoading: sessionsLoading, mutate: mutateSessions } = useSWR(
    token && section === 'devices' ? ['device-sessions', token] : null,
    ([, session]) => authApi.sessions(session),
    { revalidateOnFocus: false, revalidateOnReconnect: false, revalidateIfStale: false, shouldRetryOnError: false },
  )
  const [preferences, setPreferences] = useState<Preferences>(() => typeof window === 'undefined' ? { language: locale, currency: 'USD', dateFormat: 'MM/DD/YYYY', theme } : readPreferences())
  const [notificationPreferences, setNotificationPreferences] = useState<NotificationPreferences>(() => getNotificationPreferences())
  useEffect(() => { setNotificationPreferences(getNotificationPreferences()) }, [])
  const [message, setMessage] = useState('')
  const [profileMessage, setProfileMessage] = useState('')
  const [profileBusy, setProfileBusy] = useState(false)
  const [sessionActionError, setSessionActionError] = useState('')
  const [pendingSessionAction, setPendingSessionAction] = useState<DeviceSession | 'all' | null>(null)
  const [pendingDeleteLog, setPendingDeleteLog] = useState<DeviceSession | null>(null)
  const [busy, setBusy] = useState(false)
  const [sessionBusy, setSessionBusy] = useState(false)
  const languageOptions = [
    { value: 'en' as const, label: locale === 'es' ? 'Inglés' : locale === 'pt-BR' ? 'Inglês' : t.languageEnglishInEnglish },
    { value: 'es' as const, label: locale === 'es' ? 'Español' : locale === 'pt-BR' ? 'Espanhol' : t.languageSpanishInEnglish },
    { value: 'pt-BR' as const, label: locale === 'es' ? 'Portugués (Brasil)' : 'Português (Brasil)' },
  ]
  const themeOptions = [
    { value: 'default' as const, label: t.themeDefault },
    { value: 'system' as const, label: t.themeSystem },
    { value: 'dark' as const, label: t.themeDark },
  ]
  const currencyOptions = ['USD', 'CLP', 'EUR', 'MXN'].map((value) => ({ value, label: value }))
  const dateOptions = ['DD/MM/YYYY', 'MM/DD/YYYY'].map((value) => ({ value, label: value }))
  const categories = settingsCategories.filter((category) => category.id !== 'overview')
  const plan = normalizePlan(user.active_plan)
  const planName = plan === 'free' ? t.planFreeName : plan === 'starter' ? t.planStarterName : t.planProName
  const planRenewsAt = user.plan_renews_at ? new Date(user.plan_renews_at) : null
  const planRenewalTime = planRenewsAt && Number.isFinite(planRenewsAt.getTime()) ? planRenewsAt.getTime() : null
  const planStatus = planRenewalTime !== null && planRenewalTime <= Date.now() ? 'expired' : user.plan_status
  const planStatusLabel = planStatus === 'expired' ? t.settingsBillingStatusExpired : planStatus === 'cancelled' ? t.settingsBillingStatusCancelled : t.settingsBillingStatusActive
  const billingCycleLabels: Record<NonNullable<UserProfile['billing_cycle']>, string> = {
    weekly: t.settingsBillingCycleWeekly,
    monthly: t.settingsBillingCycleMonthly,
    quarterly: t.settingsBillingCycleQuarterly,
    yearly: t.settingsBillingCycleYearly,
  }
  const billingCycleLabel = user.billing_cycle ? billingCycleLabels[user.billing_cycle] : t.settingsBillingNoCharge
  const renewalLabel = planRenewsAt && planRenewalTime !== null ? new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(planRenewsAt) : '—'

  function update<K extends keyof Preferences>(key: K, value: Preferences[K]) {
    const next = { ...preferences, [key]: value }
    setPreferences(next)
    try { localStorage.setItem(preferenceKey, JSON.stringify(next)) } catch { /* Device preferences remain usable for this session. */ }
    if (key === 'language') onLocaleChange(value as Locale)
    if (key === 'currency') onCurrencyChange(value as Currency)
    if (key === 'theme') onThemeChange(value as Theme)
  }

  function updateNotificationPreference(key: keyof NotificationPreferences) {
    const next = { ...notificationPreferences, [key]: !notificationPreferences[key] }
    setNotificationPreferences(next)
    saveNotificationPreferences(next)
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

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setProfileMessage('')
    const data = new FormData(event.currentTarget)
    const username = String(data.get('username') || '').trim()
    const firstName = String(data.get('firstName') || '').trim()
    const lastName = String(data.get('lastName') || '').trim()
    if (!/^[A-Za-z0-9_]{3,32}$/.test(username) || !firstName || !lastName) { setProfileMessage(t.settingsProfileError); return }
    setProfileBusy(true)
    try {
      const snapshot = await authApi.updateProfile(token, { username, firstName, lastName })
      await mutate(['authenticated-user', token], snapshot, { revalidate: false })
      setProfileMessage(t.settingsProfileUpdated)
    } catch (error) {
      setProfileMessage(error instanceof Error && /taken/i.test(error.message) ? t.settingsProfileUsernameTaken : t.settingsProfileError)
    } finally {
      setProfileBusy(false)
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
    const active = settingsCategories.find((category) => category.id === section) || settingsCategories[0]
    const ActiveIcon = active.icon
    const comingSoonOptions = comingSoonSections[section]
    return <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="flex flex-col gap-4">
        <button type="button" onClick={() => onSectionChange('overview')} className="inline-flex w-fit items-center gap-1.5 rounded-lg text-xs font-semibold text-muted-foreground transition hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <ArrowLeft size={14} aria-hidden="true" />{t.settingsBack}
        </button>
        <header className="flex items-start gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary"><ActiveIcon size={20} aria-hidden="true" /></span>
          <div className="min-w-0">
            <p className="mb-1 text-sm font-medium text-primary">{t.settings}</p>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <h1 className="text-balance text-3xl font-semibold tracking-[-.04em]">{t[active.titleKey]}</h1>
              {active.comingSoon && <SoonBadge label={t.soon} />}
            </div>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">{t[active.descriptionKey]}</p>
          </div>
        </header>
      </div>

      <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
        {section === 'preferences' && <>
          <div className="divide-y divide-border">
            <div className="flex flex-col justify-between gap-2 py-4 first:pt-0 sm:flex-row sm:items-center"><label className="text-sm font-medium">{t.settingsLanguage}</label><CustomDropdown ariaLabel={t.settingsLanguage} value={locale} onChange={(value) => update('language', value)} options={languageOptions} className={selector} languageStyle languageHeading={locale === 'es' ? 'IDIOMA' : locale === 'pt-BR' ? 'IDIOMA' : 'LANGUAGE'} /></div>
            <div className="flex flex-col justify-between gap-2 py-4 sm:flex-row sm:items-center"><label className="text-sm font-medium">{t.theme}</label><CustomDropdown ariaLabel={t.theme} value={theme} onChange={(value) => update('theme', value)} options={themeOptions} className={selector} /></div>
            <div className="flex flex-col justify-between gap-2 py-4 sm:flex-row sm:items-center"><label className="text-sm font-medium">{t.settingsCurrency}</label><CustomDropdown ariaLabel={t.settingsCurrency} value={currency} onChange={(value) => update('currency', value as Preferences['currency'])} options={currencyOptions} className={selector} /></div>
            <div className="flex flex-col justify-between gap-2 py-4 last:pb-0 sm:flex-row sm:items-center"><label className="text-sm font-medium">{t.settingsDateFormat}</label><CustomDropdown ariaLabel={t.settingsDateFormat} value={preferences.dateFormat} onChange={(value) => update('dateFormat', value as Preferences['dateFormat'])} options={dateOptions} className={selector} /></div>
          </div>
          <ComingSoonBlock options={preferencesComingSoon} t={t} />
          <div className="mt-5 border-t border-border pt-5"><h3 className="mb-3 text-sm font-semibold">{locale === 'es' ? 'Actualizaciones de la aplicación' : locale === 'pt-BR' ? 'Atualizações do aplicativo' : 'Application updates'}</h3><UpdaterControl locale={locale} /></div>
        </>}

        {section === 'profile' && <>
          <div className="flex items-center gap-4">
            <span aria-hidden="true" className="grid size-14 shrink-0 place-items-center rounded-full bg-primary/10 text-lg font-semibold uppercase text-primary">{`${user.first_name?.[0] || ''}${user.last_name?.[0] || ''}`}</span>
            <div className="min-w-0">
              <p className="text-sm font-medium">{t.settingsAvatar}</p>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">{t.settingsAvatarDesc}</p>
            </div>
          </div>
          <form onSubmit={saveProfile} className="mt-6 grid gap-4 border-t border-border pt-5 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5 text-xs font-medium">{t.settingsUsername}<input className={input} name="username" defaultValue={user.username} required pattern="[A-Za-z0-9_]{3,32}" minLength={3} maxLength={32} autoComplete="username" /></label>
            <label className="flex flex-col gap-1.5 text-xs font-medium">{t.authFirstName}<input className={input} name="firstName" defaultValue={user.first_name} required minLength={1} maxLength={80} autoComplete="given-name" /></label>
            <label className="flex flex-col gap-1.5 text-xs font-medium">{t.authLastName}<input className={input} name="lastName" defaultValue={user.last_name} required minLength={1} maxLength={80} autoComplete="family-name" /></label>
            <label className="flex flex-col gap-1.5 text-xs font-medium">{t.settingsEmail}<input className={`${input} cursor-default text-muted-foreground`} value={user.email} readOnly aria-describedby="profile-email-note" /></label>
            <p id="profile-email-note" className="text-xs leading-5 text-muted-foreground sm:col-span-2">{t.settingsProfileEmailNote}</p>
            <div className="flex flex-col-reverse items-stretch justify-between gap-3 sm:col-span-2 sm:flex-row sm:items-center"><p role="status" aria-live="polite" className="text-xs text-muted-foreground">{profileMessage}</p><button disabled={profileBusy} className="rounded-xl bg-primary px-4 py-2.5 text-xs font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:opacity-60">{profileBusy ? t.settingsSaving : t.settingsSaveProfile}</button></div>
          </form>
        </>}

        {section === 'notifications' && <div>
          <div className="divide-y divide-border">
            <NotificationToggle title={t.settingsNotifyInApp} description={t.settingsNotifyInAppDesc} checked={notificationPreferences.inApp} statusLabel={notificationPreferences.inApp ? t.settingsNotifyEnabled : t.settingsNotifyDisabled} onChange={() => updateNotificationPreference('inApp')} />
            <NotificationToggle title={t.settingsNotifySubscriptions} description={t.settingsNotifySubscriptionsDesc} checked={notificationPreferences.subscriptions} statusLabel={notificationPreferences.subscriptions ? t.settingsNotifyEnabled : t.settingsNotifyDisabled} onChange={() => updateNotificationPreference('subscriptions')} />
            <NotificationToggle title={t.settingsNotifyRenewals} description={t.settingsNotifyRenewalsDesc} checked={notificationPreferences.renewals} statusLabel={notificationPreferences.renewals ? t.settingsNotifyEnabled : t.settingsNotifyDisabled} onChange={() => updateNotificationPreference('renewals')} />
            <NotificationToggle title={t.settingsNotifySecurity} description={t.settingsNotifySecurityDesc} checked={notificationPreferences.security} statusLabel={notificationPreferences.security ? t.settingsNotifyEnabled : t.settingsNotifyDisabled} onChange={() => updateNotificationPreference('security')} />
            <NotificationToggle title={t.settingsNotifyFinance} description={t.settingsNotifyFinanceDesc} checked={notificationPreferences.finance} statusLabel={notificationPreferences.finance ? t.settingsNotifyEnabled : t.settingsNotifyDisabled} onChange={() => updateNotificationPreference('finance')} />
          </div>
          <div className="mt-4 border-t border-border pt-2">
            <div className="mb-1 flex items-center gap-2 pt-2 text-xs font-semibold uppercase tracking-[.1em] text-muted-foreground"><Volume2 size={14}/>{t.settingsNotifySounds}</div>
            <NotificationToggle title={t.settingsNotifySound} description={t.settingsNotifySoundDesc} checked={notificationPreferences.sound} statusLabel={notificationPreferences.sound ? t.settingsNotifyEnabled : t.settingsNotifyDisabled} onChange={() => updateNotificationPreference('sound')} />
            <NotificationToggle title={t.settingsNotifyVisual} description={t.settingsNotifyVisualDesc} checked={notificationPreferences.visual} statusLabel={notificationPreferences.visual ? t.settingsNotifyEnabled : t.settingsNotifyDisabled} onChange={() => updateNotificationPreference('visual')} />
            <div className="flex justify-end pt-2"><button type="button" onClick={() => void playNotificationSound()} className="inline-flex h-9 items-center gap-2 rounded-lg border border-border px-3 text-xs font-semibold hover:bg-muted"><Eye size={14}/>{t.settingsNotifyTestSound}</button></div>
          </div>
        </div>}

        {section === 'security' && <>
          <form onSubmit={changePassword} className="grid gap-4 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5 text-xs font-medium">{t.settingsCurrentPassword}<input className={input} type="password" name="currentPassword" required autoComplete="current-password" maxLength={128} /></label>
            <label className="flex flex-col gap-1.5 text-xs font-medium">{t.settingsNewPassword}<input className={input} type="password" name="newPassword" required minLength={10} autoComplete="new-password" maxLength={128} /></label>
            <label className="flex flex-col gap-1.5 text-xs font-medium sm:col-span-2">{t.settingsConfirmPassword}<input className={input} type="password" name="confirmPassword" required minLength={10} autoComplete="new-password" maxLength={128} /></label>
            <div className="flex flex-col-reverse items-stretch justify-between gap-3 sm:col-span-2 sm:flex-row sm:items-center"><p role="status" aria-live="polite" className="text-xs text-muted-foreground">{message}</p><button disabled={busy} className="rounded-xl bg-primary px-4 py-2.5 text-xs font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:opacity-60">{busy ? t.settingsSaving : t.settingsChangePassword}</button></div>
          </form>
          <ComingSoonBlock options={securityComingSoon} t={t} />
        </>}

        {section === 'privacy' && <>
          <div className="flex flex-col gap-5">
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
          </div>
          <ComingSoonBlock options={privacyComingSoon} t={t} />
        </>}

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

        {section === 'billing' && <div className="flex flex-col gap-5">
          <dl className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
            <div><dt className="text-xs text-muted-foreground">{t.settingsActivePlan}</dt><dd className="mt-1 text-sm font-medium">{planRules[plan].name}</dd></div>
            <div><dt className="text-xs text-muted-foreground">{t.settingsBillingPlanStatus}</dt><dd className="mt-1 inline-flex rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">{planStatusLabel}</dd></div>
            <div><dt className="text-xs text-muted-foreground">{t.settingsBillingCycle}</dt><dd className="mt-1 text-sm font-medium">{billingCycleLabel}</dd></div>
            <div><dt className="text-xs text-muted-foreground">{t.settingsBillingRenewal}</dt><dd className="mt-1 text-sm font-medium">{renewalLabel}</dd></div>
          </dl>
          <ul className="flex flex-col divide-y divide-border border-t border-border">
            <SettingLinkRow title={t.settingsBillingHistory} description={t.settingsBillingHistoryDesc} onClick={onOpenPlans} />
            <SettingLinkRow title={t.settingsBillingChangePlan} description={t.settingsBillingChangePlanDesc} onClick={onOpenPlans} />
            <SettingLinkRow title={t.settingsBillingCancel} description={t.settingsBillingCancelDesc} onClick={onOpenPlans} />
            <li className="flex items-start justify-between gap-3 py-4">
              <div className="min-w-0">
                <p className="text-sm font-medium">{t.settingsBillingPaymentMethod}</p>
                <p className="mt-1 text-xs leading-5 text-muted-foreground">{t.settingsBillingPaymentMethodDesc}</p>
              </div>
              <SoonBadge label={t.soon} />
            </li>
          </ul>
        </div>}

        {comingSoonOptions && <div className="flex flex-col gap-5">
          <ComingSoonNotice t={t} />
          <ComingSoonOptions options={comingSoonOptions} t={t} />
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
        <div><dt className="text-xs text-muted-foreground">{t.settingsAccountStatus}</dt><dd className="mt-1 inline-flex rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">{t.settingsAccountActive}</dd></div>
        <div><dt className="text-xs text-muted-foreground">{t.settingsActivePlan}</dt><dd className="mt-1 inline-flex rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">{planName}</dd></div>
      </dl>
      <ul className="mt-6 flex flex-col divide-y divide-border border-t border-border">
        <SettingLinkRow title={t.settingsAvatar} description={t.settingsAvatarDesc} onClick={() => onSectionChange('profile')} />
        <SettingLinkRow title={t.settingsBasicProfile} description={t.settingsBasicProfileDesc} onClick={() => onSectionChange('profile')} />
      </ul>
    </section>

    <section aria-label={t.settings} className="grid gap-3 sm:grid-cols-2">
      {categories.map((category) => {
        const Icon = category.icon
        return <button key={category.id} type="button" onClick={() => onSectionChange(category.id)} className="group flex items-center gap-4 rounded-2xl border border-border bg-card p-4 text-left transition hover:border-primary/40 hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><Icon size={18} aria-hidden="true" /></span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold">{t[category.titleKey]}</span>
            <span className="mt-0.5 block text-xs leading-5 text-muted-foreground">{t[category.descriptionKey]}</span>
          </span>
          {category.comingSoon ? <SoonBadge label={t.soon} /> : <ChevronRight size={16} aria-hidden="true" className="shrink-0 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-primary" />}
        </button>
      })}
    </section>

    <button type="button" onClick={() => void onLogout()} className="flex w-full items-center justify-center gap-2 rounded-xl border border-destructive/30 bg-card px-4 py-3 text-sm font-semibold text-destructive transition hover:bg-destructive/10">
      <LogOut size={16} aria-hidden="true" />{t.settingsLogout}
    </button>
    {dialogs}
  </div>
}
