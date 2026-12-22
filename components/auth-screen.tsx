'use client'

import { FormEvent, useMemo, useState } from 'react'
import Image from 'next/image'
import { Eye, EyeOff, ShieldCheck } from 'lucide-react'
import { authApi, type UserProfile } from '../lib/auth-client'

type Props = { locale: 'en' | 'es'; onAuthenticated: (user: UserProfile, token: string) => void }
const copy = {
  en: { signIn: 'Welcome back', create: 'Create your account', intro: 'A clearer view of your money, your work, and what comes next.', username: 'Username', first: 'First name', last: 'Last name', email: 'Email', identity: 'Username or email', password: 'Password', confirm: 'Confirm password', submitIn: 'Sign in', submitUp: 'Create account', switchIn: 'Already have an account?', switchUp: 'New to Crafters Horizon?', linkIn: 'Sign in', linkUp: 'Create account', mismatch: 'Passwords do not match.', weak: 'Weak', fair: 'Fair', good: 'Good', strong: 'Strong', oauth: 'More sign-in options coming soon', secure: 'Your account is protected with encrypted credentials.', generic: 'Please check your details and try again.' },
  es: { signIn: 'Te damos la bienvenida', create: 'Crea tu cuenta', intro: 'Una visión más clara de tu dinero, tu trabajo y lo que sigue.', username: 'Usuario', first: 'Nombre', last: 'Apellido', email: 'Correo electrónico', identity: 'Usuario o correo', password: 'Contraseña', confirm: 'Confirmar contraseña', submitIn: 'Iniciar sesión', submitUp: 'Crear cuenta', switchIn: '¿Ya tienes una cuenta?', switchUp: '¿Primera vez en Crafters Horizon?', linkIn: 'Iniciar sesión', linkUp: 'Crear cuenta', mismatch: 'Las contraseñas no coinciden.', weak: 'Débil', fair: 'Regular', good: 'Buena', strong: 'Fuerte', oauth: 'Más opciones de acceso próximamente', secure: 'Tu cuenta está protegida con credenciales cifradas.', generic: 'Revisa tus datos e inténtalo de nuevo.' },
}

export function AuthScreen({ locale, onAuthenticated }: Props) {
  const t = copy[locale]
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [visible, setVisible] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const strength = useMemo(() => {
    if (!password) return 0
    let score = 0
    if (password.length >= 10) score++
    if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score++
    if (/\d/.test(password)) score++
    if (/[^A-Za-z0-9]/.test(password)) score++
    return score
  }, [password])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    const data = new FormData(event.currentTarget)
    if (mode === 'register') {
      if (password !== confirm) { setError(t.mismatch); return }
      if (strength < 2) { setError(locale === 'en' ? 'Use a longer, more varied password.' : 'Usa una contraseña más larga y variada.'); return }
    }
    setBusy(true)
    try {
      const result = mode === 'login'
        ? await authApi.login(String(data.get('identity') || '').trim(), password)
        : await authApi.register({ username: String(data.get('username') || '').trim(), firstName: String(data.get('firstName') || '').trim(), lastName: String(data.get('lastName') || '').trim(), email: String(data.get('email') || '').trim(), password })
      onAuthenticated(result.user, result.token)
    } catch (err) {
      setError(err instanceof Error ? err.message : t.generic)
    } finally { setBusy(false) }
  }

  const field = 'h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-primary focus:ring-4 focus:ring-primary/10'
  return <main className="grid min-h-screen place-items-center bg-white px-4 py-10 text-slate-900 sm:px-6">
    <section className="w-full max-w-[440px]">
      <div className="mb-8 flex items-center gap-3"><Image src="/crafters-horizon-color.svg" alt="Crafters Horizon" width={44} height={44} className="size-11 object-contain"/><div><p className="font-semibold tracking-tight">Crafters Horizon</p><p className="text-[10px] font-medium tracking-[.14em] text-slate-400">CRAFT YOUR TOMORROW</p></div></div>
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-[0_24px_70px_-44px_rgba(15,31,63,.35)] sm:p-9">
        <div className="mb-7"><p className="mb-2 text-xs font-semibold uppercase tracking-[.14em] text-primary">{locale === 'en' ? 'Your workspace' : 'Tu espacio'}</p><h1 className="text-2xl font-semibold tracking-tight">{mode === 'login' ? t.signIn : t.create}</h1><p className="mt-2 text-sm leading-6 text-slate-500">{t.intro}</p></div>
        <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
          {mode === 'register' && <><div className="grid grid-cols-2 gap-3"><label className="flex flex-col gap-1.5 text-xs font-medium">{t.first}<input className={field} name="firstName" autoComplete="given-name" required maxLength={80}/></label><label className="flex flex-col gap-1.5 text-xs font-medium">{t.last}<input className={field} name="lastName" autoComplete="family-name" required maxLength={80}/></label></div><label className="flex flex-col gap-1.5 text-xs font-medium">{t.username}<input className={field} name="username" autoComplete="username" required minLength={3} maxLength={32} pattern="[A-Za-z0-9_]+"/></label><label className="flex flex-col gap-1.5 text-xs font-medium">{t.email}<input className={field} name="email" type="email" autoComplete="email" required maxLength={254}/></label></>}
          {mode === 'login' && <label className="flex flex-col gap-1.5 text-xs font-medium">{t.identity}<input className={field} name="identity" autoComplete="username" required maxLength={254}/></label>}
          <label className="flex flex-col gap-1.5 text-xs font-medium">{t.password}<span className="relative"><input className={`${field} pr-12`} name="password" type={visible ? 'text' : 'password'} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={password} onChange={(event) => setPassword(event.target.value)} required minLength={10} maxLength={128}/><button type="button" onClick={() => setVisible((value) => !value)} aria-label={visible ? 'Hide password' : 'Show password'} className="absolute inset-y-0 right-0 grid w-11 place-items-center text-slate-400 hover:text-slate-700">{visible ? <EyeOff size={17}/> : <Eye size={17}/>}</button></span></label>
          {mode === 'register' && <><div aria-live="polite"><div className="flex gap-1.5" aria-label={`${t.strong} ${strength} of 4`}>{[1,2,3,4].map((step) => <span key={step} className={`h-1 flex-1 rounded-full ${strength >= step ? step < 2 ? 'bg-rose-500' : step < 3 ? 'bg-amber-500' : step < 4 ? 'bg-primary' : 'bg-emerald-500' : 'bg-slate-100'}`}/>)}</div><p className="mt-1.5 text-[11px] text-slate-500">{password ? [t.weak,t.fair,t.good,t.strong][Math.max(0,strength-1)] : t.password}</p></div><label className="flex flex-col gap-1.5 text-xs font-medium">{t.confirm}<input className={field} type={visible ? 'text' : 'password'} autoComplete="new-password" value={confirm} onChange={(event) => setConfirm(event.target.value)} required minLength={10} maxLength={128}/></label></>}
          {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm text-rose-700">{error}</p>}
          <button type="submit" disabled={busy} className="tactile mt-1 flex h-12 items-center justify-center rounded-xl bg-primary px-4 text-sm font-semibold text-white shadow-md shadow-primary/15 disabled:cursor-wait disabled:opacity-60">{busy ? (locale === 'en' ? 'Please wait…' : 'Un momento…') : mode === 'login' ? t.submitIn : t.submitUp}</button>
        </form>
        {mode === 'register' && <div className="mt-5 border-t border-slate-100 pt-4 text-center text-xs text-slate-400">{t.oauth}</div>}
        <p className="mt-5 text-center text-sm text-slate-500">{mode === 'login' ? t.switchUp : t.switchIn} <button onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(''); setPassword(''); setConfirm('') }} className="font-semibold text-primary hover:underline">{mode === 'login' ? t.linkUp : t.linkIn}</button></p>
      </div>
      <p className="mt-5 flex items-center justify-center gap-2 text-xs text-slate-400"><ShieldCheck size={14}/>{t.secure}</p>
    </section>
  </main>
}
