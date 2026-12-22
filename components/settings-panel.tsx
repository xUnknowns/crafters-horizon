'use client'

import { FormEvent, useState } from 'react'
import { LogOut, ShieldCheck } from 'lucide-react'
import { authApi, type UserProfile } from '../lib/auth-client'

type Props = { locale: 'en' | 'es'; onLocaleChange: (locale: 'en' | 'es') => void; user: UserProfile; token: string; onLogout: () => void }
type Preferences = { language: 'en' | 'es'; currency: 'USD' | 'CLP' | 'EUR' | 'MXN'; dateFormat: 'DD/MM/YYYY' | 'MM/DD/YYYY' }
const preferenceKey = 'ch_device_preferences'
const labels = { en: { profile: 'Profile information', username: 'Username', email: 'Email', fullName: 'Full name', plan: 'Active plan', preferences: 'App preferences', language: 'Language', currency: 'Default currency', dateFormat: 'Date format', security: 'Security & session', current: 'Current password', next: 'New password', confirm: 'Confirm new password', change: 'Change password', logout: 'Log out', saved: 'Password updated.', failed: 'Unable to update password. Check your current password and try again.', mismatch: 'New passwords do not match.' }, es: { profile: 'Información del perfil', username: 'Usuario', email: 'Correo electrónico', fullName: 'Nombre completo', plan: 'Plan activo', preferences: 'Preferencias de la aplicación', language: 'Idioma', currency: 'Moneda predeterminada', dateFormat: 'Formato de fecha', security: 'Seguridad y sesión', current: 'Contraseña actual', next: 'Nueva contraseña', confirm: 'Confirmar nueva contraseña', change: 'Cambiar contraseña', logout: 'Cerrar sesión', saved: 'Contraseña actualizada.', failed: 'No se pudo actualizar. Revisa la contraseña actual e inténtalo de nuevo.', mismatch: 'Las contraseñas nuevas no coinciden.' } }

function readPreferences(): Preferences {
  try {
    const saved = JSON.parse(localStorage.getItem(preferenceKey) || '{}')
    return { language: saved.language === 'es' ? 'es' : 'en', currency: ['USD','CLP','EUR','MXN'].includes(saved.currency) ? saved.currency : 'USD', dateFormat: saved.dateFormat === 'DD/MM/YYYY' ? 'DD/MM/YYYY' : 'MM/DD/YYYY' }
  } catch { return { language: 'en', currency: 'USD', dateFormat: 'MM/DD/YYYY' } }
}

export function SettingsPanel({ locale, onLocaleChange, user, token, onLogout }: Props) {
  const t = labels[locale]
  const [preferences, setPreferences] = useState<Preferences>(() => typeof window === 'undefined' ? { language: 'en', currency: 'USD', dateFormat: 'MM/DD/YYYY' } : readPreferences())
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  function update<K extends keyof Preferences>(key: K, value: Preferences[K]) {
    const next = { ...preferences, [key]: value }
    setPreferences(next)
    localStorage.setItem(preferenceKey, JSON.stringify(next))
  }
  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setMessage('')
    const form = event.currentTarget
    const data = new FormData(form)
    const currentPassword = String(data.get('currentPassword') || '')
    const newPassword = String(data.get('newPassword') || '')
    const confirmPassword = String(data.get('confirmPassword') || '')
    if (newPassword !== confirmPassword) { setMessage(t.mismatch); return }
    setBusy(true)
    try { await authApi.changePassword(token, currentPassword, newPassword); setMessage(t.saved); form.reset() }
    catch { setMessage(t.failed) }
    finally { setBusy(false) }
  }
  const input = 'h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/10'
  return <div className="mx-auto max-w-3xl"><p className="mb-2 text-sm font-medium text-primary">{t.profile}</p><h1 className="text-3xl font-semibold tracking-[-.04em]">{locale === 'en' ? 'Settings' : 'Configuración'}</h1><p className="mt-2 text-sm text-slate-500">{locale === 'en' ? 'Manage your account and device preferences.' : 'Administra tu cuenta y las preferencias de este dispositivo.'}</p>
    <section className="mt-7 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"><h2 className="text-sm font-semibold">{t.profile}</h2><dl className="mt-4 grid gap-4 sm:grid-cols-2"><div><dt className="text-xs text-slate-500">{t.username}</dt><dd className="mt-1 text-sm font-medium">@{user.username}</dd></div><div><dt className="text-xs text-slate-500">{t.email}</dt><dd className="mt-1 text-sm font-medium">{user.email}</dd></div><div><dt className="text-xs text-slate-500">{t.fullName}</dt><dd className="mt-1 text-sm font-medium">{user.first_name} {user.last_name}</dd></div><div><dt className="text-xs text-slate-500">{t.plan}</dt><dd className="mt-1 inline-flex rounded-full bg-primary/5 px-2.5 py-1 text-xs font-semibold text-primary">{user.active_plan.replaceAll('_', ' ')}</dd></div></dl></section>
    <section className="mt-4 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"><h2 className="text-sm font-semibold">{t.preferences}</h2><div className="mt-4 divide-y divide-slate-100"><div className="flex items-center justify-between gap-4 py-4"><label htmlFor="pref-language" className="text-sm font-medium">{t.language}</label><select id="pref-language" value={locale} onChange={(event) => { const language = event.target.value as 'en'|'es'; update('language', language); onLocaleChange(language) }} className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm"><option value="en">English</option><option value="es">Español</option></select></div><div className="flex items-center justify-between gap-4 py-4"><label htmlFor="pref-currency" className="text-sm font-medium">{t.currency}</label><select id="pref-currency" value={preferences.currency} onChange={(event) => update('currency', event.target.value as Preferences['currency'])} className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm">{['USD','CLP','EUR','MXN'].map((value) => <option key={value}>{value}</option>)}</select></div><div className="flex items-center justify-between gap-4 py-4"><label htmlFor="pref-date" className="text-sm font-medium">{t.dateFormat}</label><select id="pref-date" value={preferences.dateFormat} onChange={(event) => update('dateFormat', event.target.value as Preferences['dateFormat'])} className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm"><option>DD/MM/YYYY</option><option>MM/DD/YYYY</option></select></div></div></section>
    <section className="mt-4 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"><div className="flex items-center gap-2"><ShieldCheck size={17} className="text-primary"/><h2 className="text-sm font-semibold">{t.security}</h2></div><form onSubmit={changePassword} className="mt-4 grid gap-3 sm:grid-cols-2"><label className="flex flex-col gap-1.5 text-xs font-medium">{t.current}<input className={input} type="password" name="currentPassword" required autoComplete="current-password" maxLength={128}/></label><label className="flex flex-col gap-1.5 text-xs font-medium">{t.next}<input className={input} type="password" name="newPassword" required minLength={10} autoComplete="new-password" maxLength={128}/></label><label className="flex flex-col gap-1.5 text-xs font-medium sm:col-span-2">{t.confirm}<input className={input} type="password" name="confirmPassword" required minLength={10} autoComplete="new-password" maxLength={128}/></label><div className="flex items-center justify-between gap-3 sm:col-span-2"><p role="status" className="text-xs text-slate-500">{message}</p><button disabled={busy} className="rounded-lg bg-primary px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-60">{busy ? '…' : t.change}</button></div></form><button onClick={onLogout} className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl border border-rose-200 px-4 py-3 text-sm font-semibold text-rose-700 transition hover:bg-rose-50"><LogOut size={16}/>{t.logout}</button></section>
  </div>
}
