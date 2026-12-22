'use client'

import { FormEvent, useState } from 'react'
import { LogOut, ShieldCheck } from 'lucide-react'
import { authApi, type UserProfile } from '../lib/auth-client'
import { CustomDropdown } from './custom-dropdown'
import type { Currency } from '../lib/currency'
import en from '../src/locales/en.json'
import es from '../src/locales/es.json'

type Locale = 'en' | 'es'
type Theme = 'default' | 'system' | 'dark'
type Props = {
  locale: Locale
  onLocaleChange: (locale: Locale) => void
  currency: Currency
  onCurrencyChange: (currency: Currency) => void
  theme: Theme
  onThemeChange: (theme: Theme) => void
  user: UserProfile
  token: string
  onLogout: () => void
}
type Preferences = { language: Locale; currency: Currency; dateFormat: 'DD/MM/YYYY' | 'MM/DD/YYYY'; theme: Theme }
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

export function SettingsPanel({ locale, onLocaleChange, currency, onCurrencyChange, theme, onThemeChange, user, token, onLogout }: Props) {
  const t = locale === 'en' ? en : es
  const [preferences, setPreferences] = useState<Preferences>(() => typeof window === 'undefined' ? { language: locale, currency: 'USD', dateFormat: 'MM/DD/YYYY', theme } : readPreferences())
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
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
      setMessage(t.settingsPasswordUpdated)
      form.reset()
    } catch {
      setMessage(t.settingsPasswordError)
    } finally {
      setBusy(false)
    }
  }

  const input = 'h-11 w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/10'
  const selector = 'w-full sm:w-64'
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

    <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
      <div className="flex items-center gap-2"><ShieldCheck size={17} className="text-primary"/><h2 className="text-sm font-semibold">{t.settingsAppearance}</h2></div>
      <div className="mt-3 divide-y divide-border">
        <div className="flex flex-col justify-between gap-2 py-4 sm:flex-row sm:items-center"><label className="text-sm font-medium">{t.settingsLanguage}</label><CustomDropdown ariaLabel={t.settingsLanguage} value={locale} onChange={(value) => update('language', value)} options={languageOptions} className={selector} languageStyle languageHeading={locale === 'es' ? 'IDIOMA' : 'LANGUAGE'}/></div>
        <div className="flex flex-col justify-between gap-2 py-4 sm:flex-row sm:items-center"><label className="text-sm font-medium">{t.theme}</label><CustomDropdown ariaLabel={t.theme} value={theme} onChange={(value) => update('theme', value)} options={themeOptions} className={selector}/></div>
        <div className="flex flex-col justify-between gap-2 py-4 sm:flex-row sm:items-center"><label className="text-sm font-medium">{t.settingsCurrency}</label><CustomDropdown ariaLabel={t.settingsCurrency} value={currency} onChange={(value) => update('currency', value as Preferences['currency'])} options={currencyOptions} className={selector}/></div>
        <div className="flex flex-col justify-between gap-2 py-4 sm:flex-row sm:items-center"><label className="text-sm font-medium">{t.settingsDateFormat}</label><CustomDropdown ariaLabel={t.settingsDateFormat} value={preferences.dateFormat} onChange={(value) => update('dateFormat', value as Preferences['dateFormat'])} options={dateOptions} className={selector}/></div>
      </div>
    </section>

    <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
      <div className="flex items-center gap-2"><ShieldCheck size={17} className="text-primary"/><h2 className="text-sm font-semibold">{t.settingsSecurity}</h2></div>
      <form onSubmit={changePassword} className="mt-5 grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5 text-xs font-medium">{t.settingsCurrentPassword}<input className={input} type="password" name="currentPassword" required autoComplete="current-password" maxLength={128}/></label>
        <label className="flex flex-col gap-1.5 text-xs font-medium">{t.settingsNewPassword}<input className={input} type="password" name="newPassword" required minLength={10} autoComplete="new-password" maxLength={128}/></label>
        <label className="flex flex-col gap-1.5 text-xs font-medium sm:col-span-2">{t.settingsConfirmPassword}<input className={input} type="password" name="confirmPassword" required minLength={10} autoComplete="new-password" maxLength={128}/></label>
        <div className="flex items-center justify-between gap-3 sm:col-span-2"><p role="status" aria-live="polite" className="text-xs text-muted-foreground">{message}</p><button disabled={busy} className="rounded-xl bg-primary px-4 py-2.5 text-xs font-semibold text-primary-foreground disabled:opacity-60">{busy ? t.settingsSaving : t.settingsChangePassword}</button></div>
      </form>
      <button onClick={onLogout} className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl border border-destructive/30 px-4 py-3 text-sm font-semibold text-destructive transition hover:bg-destructive/10"><LogOut size={16}/>{t.settingsLogout}</button>
    </section>
  </div>
}
