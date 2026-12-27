'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import useSWR, { useSWRConfig } from 'swr'
import Image from 'next/image'
import { isTauri } from '@tauri-apps/api/core'
import { openUrl } from '@tauri-apps/plugin-opener'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowDownLeft, ArrowLeft, ArrowRight, ArrowUpRight, Bell, BellOff, ChevronLeft, ChevronRight, CircleHelp, CreditCard, FileUp, Filter, Globe2, Grid2X2, LayoutDashboard, LockKeyhole, MoreHorizontal, Plus, ReceiptText, Repeat2, Search, Settings, ShieldCheck, Sparkles, Wallet, Wifi, Zap, ChartNoAxesCombined } from 'lucide-react'
import { CustomDropdown } from '../components/custom-dropdown'
import { AuthScreen } from '../components/auth-screen'
import { SettingsPanel, settingsCategories, type SettingsSection } from '../components/settings-panel'
import { FinanceWorkspace } from '../components/finance-workspace'
import { FinanceApiError, financeApi, toApiDate, type ScannedReceipt } from '../lib/finance-client'
import { amountInUsd, currencies, formatConvertedMoney, type Currency, type CurrencyRates } from '../lib/currency'
import { useCurrencyRates } from '../lib/use-currency-rates'
import { authApi, SESSION_EXPIRED_EVENT, type AuthSnapshot, type UserProfile } from '../lib/auth-client'
import { deleteSecureSessionToken, readSecureSessionToken, writeSecureSessionToken } from '../lib/session-vault'
import { PlanLimitNotice } from '../components/plan-limit-notice'
import { PlansBilling } from '../components/plans-billing'
import { normalizePlan, planRules, type Plan } from '../src/config/planRules'
import en from '../src/locales/en.json'
import es from '../src/locales/es.json'

type Locale = 'en' | 'es'
type Theme = 'default' | 'system' | 'dark'
type Transaction = { merchant: string; category: string; date: string; amount: number; icon: string; color: string }
const translations = { en, es }
const bills = [
  { name: 'Notion Plus', detail: 'Productivity · Monthly', amount: 10, days: 2, icon: 'N', color: 'slate' },
  { name: 'Netflix Premium', detail: 'Entertainment · Monthly', amount: 22.99, days: 5, icon: 'N', color: 'coral' },
  { name: 'iCloud+', detail: 'Cloud storage · Monthly', amount: 2.99, days: 9, icon: 'i', color: 'blue' },
]
const OFFICIAL_PLANS_URL = 'https://craftershorizon.pages.dev/products'
const requiredPlans = ['starter', 'pro']

export default function Page() {
  const [locale, setLocale] = useState<Locale>('en')
  const [theme, setTheme] = useState<Theme>('system')
  const [today, setToday] = useState<Date | null>(null)
  const [screen, setScreen] = useState<'dashboard' | 'finance' | 'receipt' | 'subscriptions' | 'budgets' | 'plans' | 'settings' | 'notifications'>('dashboard')
  const [settingsSection, setSettingsSection] = useState<SettingsSection>('overview')
  const [plan, setPlan] = useState<Plan>('free')
  const [currency, setCurrency] = useState<Currency>('USD')
  const rates = useCurrencyRates()
  const [user, setUser] = useState<UserProfile | null>(null)
  const [accountSnapshot, setAccountSnapshot] = useState<AuthSnapshot | null>(null)
  const [authResolved, setAuthResolved] = useState(false)
  const [sessionToken, setSessionToken] = useState('')
  const [showSplash, setShowSplash] = useState(true)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [isMobile, setIsMobile] = useState(false)
  const sidebarRef = useRef<HTMLElement | null>(null)
  const sidebarBrandRef = useRef<HTMLButtonElement>(null)
  const navigationToggleRef = useRef<HTMLButtonElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const t = translations[locale]
  const languageOptions: { value: Locale; label: string }[] = [
    { value: 'en', label: locale === 'en' ? t.languageEnglishInEnglish : t.languageEnglishInSpanish },
    { value: 'es', label: locale === 'en' ? t.languageSpanishInEnglish : t.languageSpanishInSpanish },
  ]

  useEffect(() => { const timer = window.setTimeout(() => setShowSplash(false), 1800); return () => window.clearTimeout(timer) }, [])
  useEffect(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem('ch_device_preferences') || '{}')
      if (saved.language === 'en' || saved.language === 'es') setLocale(saved.language)
      if (saved.theme === 'default' || saved.theme === 'system' || saved.theme === 'dark') setTheme(saved.theme)
      if (currencies.includes(saved.currency)) setCurrency(saved.currency)
    } catch { /* Ignore malformed device preferences. */ }
  }, [])
  useEffect(() => {
    setToday(new Date())
    document.documentElement.lang = locale === 'es' ? 'es' : 'en'
  }, [locale])
  useEffect(() => {
    const systemTheme = window.matchMedia('(prefers-color-scheme: dark)')
    const applyTheme = () => document.documentElement.classList.toggle('dark', theme === 'dark' || (theme === 'system' && systemTheme.matches))
    applyTheme()
    if (theme !== 'system') return
    systemTheme.addEventListener('change', applyTheme)
    return () => systemTheme.removeEventListener('change', applyTheme)
  }, [theme])
  useEffect(() => {
    const viewport = window.matchMedia('(max-width: 767px)')
    const updateNavigation = () => {
      setIsMobile(viewport.matches)
      setSidebarCollapsed(viewport.matches)
    }
    updateNavigation()
    viewport.addEventListener('change', updateNavigation)
    return () => viewport.removeEventListener('change', updateNavigation)
  }, [])
  const [sessionExpiresAt, setSessionExpiresAt] = useState<string | null>(null)
  useEffect(() => {
    let active = true
    void readSecureSessionToken().then((token) => {
      if (!active) return
      if (token) setSessionToken(token)
      else setAuthResolved(true)
    }).catch(() => { if (active) setAuthResolved(true) })
    return () => { active = false }
  }, [])
  useEffect(() => {
    const expireSession = () => {
      void deleteSecureSessionToken().catch(() => undefined)
      setSessionToken(''); setSessionExpiresAt(null); setUser(null); setAccountSnapshot(null); setPlan('free'); setAuthResolved(true)
    }
    window.addEventListener(SESSION_EXPIRED_EVENT, expireSession)
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, expireSession)
  }, [])
  const { data: sessionData, error: sessionError, isValidating: sessionValidating } = useSWR(
    sessionToken ? ['authenticated-user', sessionToken] : null,
    ([, token]) => authApi.me(token),
    { fallbackData: accountSnapshot ?? undefined, revalidateOnMount: !accountSnapshot, revalidateOnFocus: false, revalidateOnReconnect: false, revalidateIfStale: false, shouldRetryOnError: false },
  )
  useEffect(() => {
    if (sessionError) {
      void deleteSecureSessionToken().catch(() => undefined)
      setSessionToken(''); setSessionExpiresAt(null); setUser(null); setAccountSnapshot(null); setAuthResolved(true)
    } else if (sessionData?.user && !sessionValidating) {
      setUser(sessionData.user)
      setAccountSnapshot(sessionData)
      setSessionExpiresAt(sessionData.expiresAt || null)
      setPlan(normalizePlan(sessionData.user.active_plan))
      setAuthResolved(true)
    }
  }, [sessionData, sessionError, sessionValidating])
  useEffect(() => {
    if (!sessionExpiresAt) return
    const expiryTime = Date.parse(sessionExpiresAt)
    if (!Number.isFinite(expiryTime)) return
    let timer = 0
    const checkExpiry = () => {
      const remaining = expiryTime - Date.now()
      if (remaining <= 0) {
        window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT))
        return
      }
      timer = window.setTimeout(checkExpiry, Math.min(remaining, 2_147_000_000))
    }
    checkExpiry()
    return () => window.clearTimeout(timer)
  }, [sessionExpiresAt])
  const acceptAuthentication = async (snapshot: AuthSnapshot, token?: string) => {
    if (!token) throw new Error(t.authGenericError)
    await writeSecureSessionToken(token)
    setSessionToken(token)
    setSessionExpiresAt(snapshot.expiresAt || null)
    setUser(snapshot.user); setAccountSnapshot(snapshot); setPlan(normalizePlan(snapshot.user.active_plan)); setAuthResolved(true)
  }
  const logout = async (revokeRemote = true) => {
    if (revokeRemote && sessionToken) await authApi.logout(sessionToken).catch(() => undefined)
    await deleteSecureSessionToken().catch(() => undefined)
    setSessionToken(''); setSessionExpiresAt(null); setUser(null); setAccountSnapshot(null); setPlan('free'); setScreen('dashboard')
  }
  const closeMobileSidebar = () => {
    setSidebarCollapsed(true)
    window.requestAnimationFrame(() => navigationToggleRef.current?.focus())
  }
  const toggleNavigation = () => {
    const nextCollapsed = !sidebarCollapsed
    setSidebarCollapsed(nextCollapsed)
    if (isMobile) window.requestAnimationFrame(() => (nextCollapsed ? navigationToggleRef.current : sidebarBrandRef.current)?.focus())
  }
  const handleMobileSidebarKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
    if (!isMobile || sidebarCollapsed) return
    if (event.key === 'Escape') {
      event.preventDefault()
      closeMobileSidebar()
      return
    }
    if (event.key !== 'Tab') return
    const focusable = sidebarRef.current?.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], input:not([disabled]), [tabindex]:not([tabindex="-1"])')
    if (!focusable?.length) return
    const first = focusable[0]
    const last = focusable[focusable.length - 1]
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus() }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
  }
  if (!showSplash && (!authResolved || !user)) return authResolved ? <AuthScreen locale={locale} onAuthenticated={acceptAuthentication} /> : <main className="grid min-h-screen place-items-center bg-background"><Image src="/crafters-horizon-color.svg" alt="Crafters Horizon" width={72} height={72} className="size-18 animate-pulse object-contain"/></main>
  const navigate = (next: typeof screen) => {
    setScreen(next)
    if (isMobile && !sidebarCollapsed) closeMobileSidebar()
  }
  const openSettings = (next: SettingsSection = 'overview') => {
    setSettingsSection(next)
    navigate('settings')
  }
  const changeLocale = (next: Locale) => {
    setLocale(next)
    try {
      const saved = JSON.parse(window.localStorage.getItem('ch_device_preferences') || '{}')
      window.localStorage.setItem('ch_device_preferences', JSON.stringify({ ...saved, language: next }))
    } catch { /* Keep the active language if device storage is unavailable. */ }
  }
  const redirectToPlans = async () => {
    try {
      if (isTauri()) {
        await openUrl(OFFICIAL_PLANS_URL)
        return
      }
      window.open(OFFICIAL_PLANS_URL, '_blank', 'noopener,noreferrer')
    } catch {
      // Keep the current workspace open if the system browser cannot be launched.
    }
  }
  const chooseFinance = () => navigate('finance')
  const openReceiptScanner = () => navigate('receipt')
  const financeWorkspace = screen === 'finance' || screen === 'receipt' || screen === 'subscriptions' || screen === 'budgets' || screen === 'notifications'
  const settingsWorkspace = screen === 'settings'
  const activeSettingsCategory = settingsCategories.find((category) => category.id === settingsSection)
  const settingsSectionTitle = settingsSection === 'overview' || !activeSettingsCategory ? t.settings : t[activeSettingsCategory.titleKey]

  return <div className="h-screen overflow-hidden bg-background text-foreground">
    <AnimatePresence>{showSplash && <motion.div key="splash" initial={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: .35 }} className="fixed inset-0 z-[80] flex flex-col items-center justify-center bg-white">
      <motion.div initial={{ scale: .84, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: .55, ease: 'easeOut' }} className="flex flex-col items-center gap-3"><Image src="/crafters-horizon-color.svg" alt="Crafters Horizon" width={180} height={180} priority className="size-40 object-contain"/><p className="text-xs tracking-wide text-slate-400">{t.companyCaption}</p></motion.div>
      <div className="mt-10 h-1 w-40 overflow-hidden rounded-full bg-slate-100"><motion.div initial={{ width: '4%' }} animate={{ width: '100%' }} transition={{ duration: 1.55, ease: 'easeInOut' }} className="h-full rounded-full bg-primary"/></div>
    </motion.div>}</AnimatePresence>
    <div className="flex h-full min-h-0">
      {isMobile && !sidebarCollapsed && <button type="button" aria-hidden="true" tabIndex={-1} onClick={closeMobileSidebar} className="fixed inset-0 z-40 bg-foreground/30 md:hidden"/>}
      <aside ref={sidebarRef} id="app-sidebar" role={isMobile && !sidebarCollapsed ? 'dialog' : undefined} aria-label={isMobile && !sidebarCollapsed ? t.mainNavigation : undefined} aria-modal={isMobile && !sidebarCollapsed ? true : undefined} aria-hidden={sidebarCollapsed} inert={sidebarCollapsed} onKeyDown={handleMobileSidebarKeyDown} className={`flex h-full min-w-0 shrink-0 flex-col overflow-x-hidden overflow-y-auto border-r border-slate-200/80 bg-white px-4 py-4 transition-[width,transform] duration-300 ease-in-out dark:border-zinc-800 max-md:fixed max-md:left-0 max-md:top-0 max-md:z-50 max-md:h-dvh max-md:w-[260px] max-md:shadow-xl ${sidebarCollapsed ? 'w-0 border-r-0 px-0 py-0 max-md:w-[260px] max-md:-translate-x-full' : 'w-[260px] max-md:translate-x-0'}`}>
        <button ref={sidebarBrandRef} onClick={() => navigate('dashboard')} className="flex items-center gap-3 rounded-xl px-2 pb-5 text-left transition hover:opacity-80"><Image src="/crafters-horizon-color.svg" alt="Crafters Horizon" width={54} height={54} priority className="size-[54px] shrink-0 object-contain"/><div><div className="font-semibold tracking-tight">Crafters Horizon</div><div className="text-[10px] font-medium uppercase tracking-[.12em] text-slate-400">{t.brandTagline}</div></div></button>
        {financeWorkspace || settingsWorkspace ? <button onClick={() => navigate('dashboard')} className="mb-5 flex h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 shadow-sm transition hover:-translate-y-0.5 hover:border-primary/20 hover:shadow-md active:scale-[.97]"><ArrowLeft size={16}/>{t.back}</button> : <div className="mb-3 px-3 text-[10px] font-semibold uppercase tracking-[.15em] text-slate-400">{t.workspace}</div>}
        <nav className="flex flex-col gap-1" aria-label={t.mainNavigation}>
          {financeWorkspace ? <>
            <button onClick={() => navigate('finance')} className={`nav-item ${screen === 'finance' ? 'nav-active' : ''}`}><LayoutDashboard size={18}/><span>{t.overview}</span></button>
            <button data-required-plans={JSON.stringify(requiredPlans)} onClick={openReceiptScanner} className={`nav-item ${screen === 'receipt' ? 'nav-active' : ''}`}><ReceiptText size={18}/><span>{t.receiptScanner}</span>{plan === 'free' && <span className="ml-auto rounded-full bg-primary/5 px-2 py-0.5 text-[9px] font-semibold text-primary">{t.fromPrice}</span>}</button>
            <button onClick={() => navigate('subscriptions')} className={`nav-item ${screen === 'subscriptions' ? 'nav-active' : ''}`}><Repeat2 size={18}/><span>{t.subscriptions}</span></button>
            <button onClick={() => navigate('budgets')} className={`nav-item ${screen === 'budgets' ? 'nav-active' : ''}`}><ChartNoAxesCombined size={18}/><span>{t.budgetsAnalytics}</span></button>
          </> : settingsWorkspace ? <>
            {settingsCategories.map((category) => {
              const Icon = category.icon
              const categoryActive = settingsSection === category.id
              return <button key={category.id} onClick={() => openSettings(category.id)} aria-current={categoryActive ? 'page' : undefined} className={`nav-item ${categoryActive ? 'nav-active' : ''}`}>
                <Icon size={18} aria-hidden="true"/>
                <span className="min-w-0 flex-1 leading-snug">{t[category.titleKey]}</span>
                {category.comingSoon && <span className="shrink-0 whitespace-nowrap rounded-md bg-slate-100 px-1.5 py-0.5 text-[9px] font-semibold text-slate-500">{t.soon}</span>}
              </button>
            })}
          </> : <>
            <button onClick={() => navigate('dashboard')} className={`nav-item ${screen === 'dashboard' ? 'nav-active' : ''}`}><LayoutDashboard size={18}/><span>{t.dashboard}</span></button>
            <button onClick={chooseFinance} className="nav-item"><Wallet size={18}/><span>{t.finance}</span><span className="ml-auto h-1.5 w-1.5 rounded-full bg-primary/50"/></button>
            <button className="nav-item opacity-60" disabled><Grid2X2 size={18}/><span>{t.study}</span><span className="ml-auto rounded-md bg-slate-100 px-1.5 py-0.5 text-[9px] font-semibold text-slate-500">{t.soon}</span></button>
            <button className="nav-item opacity-60" disabled><Sparkles size={18}/><span>{t.creator}</span><span className="ml-auto rounded-md bg-slate-100 px-1.5 py-0.5 text-[9px] font-semibold text-slate-500">{t.soon}</span></button>
          </>}
        </nav>
        {financeWorkspace && <button onClick={() => navigate('notifications')} className={`nav-item mb-2 ${screen === 'notifications' ? 'nav-active' : ''}`} aria-current={screen === 'notifications' ? 'page' : undefined}><Bell size={18}/><span>{t.notifications}</span></button>}
        <div className="my-5 border-t border-slate-100"/><div className="mb-3 px-3 text-[10px] font-semibold uppercase tracking-[.15em] text-slate-400">{t.account}</div>
        <nav className="flex flex-col gap-1"><button onClick={() => navigate('plans')} className={`nav-item ${screen === 'plans' ? 'nav-active' : ''}`}><CreditCard size={18}/><span>{t.plans}</span></button><button onClick={() => openSettings()} className={`nav-item ${screen === 'settings' ? 'nav-active' : ''}`}><Settings size={18}/><span>{t.settings}</span></button></nav>
        <div className="mt-4 rounded-2xl border border-primary/15 bg-primary/5 p-3"><div className="flex items-center gap-2 text-sm font-semibold"><ShieldCheck size={16} className="text-primary"/>{t.yourData}</div><p className="mt-1 text-xs leading-5 text-slate-500">{t.dataNote}</p><button onClick={() => openSettings('privacy')} className="mt-2 text-xs font-semibold text-primary">{t.learnMore}<ArrowRight size={13} className="ml-1 inline"/></button></div>
        <div className="mt-3 flex items-center gap-3 rounded-xl px-2 py-2"><div className="grid h-9 w-9 place-items-center rounded-full bg-primary/10 text-xs font-bold uppercase text-primary">{`${user?.first_name?.[0] || ''}${user?.last_name?.[0] || ''}`}</div><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{user?.first_name} {user?.last_name}</p><p className="truncate text-xs text-slate-400">@{user?.username}</p></div><button onClick={() => openSettings()} aria-label={t.settings} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"><MoreHorizontal size={17}/></button></div>
      </aside>
      <main className="flex h-full min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-[72px] shrink-0 items-center justify-between border-b border-border bg-background/90 px-4 text-foreground backdrop-blur-md sm:px-7 lg:px-9">
          <div className="flex items-center gap-3"><button aria-label={sidebarCollapsed ? t.openNavigation : t.closeNavigation} aria-expanded={!sidebarCollapsed} aria-controls="app-sidebar" title={sidebarCollapsed ? t.openNavigation : t.closeNavigation} ref={navigationToggleRef} onClick={toggleNavigation} className="grid size-7 shrink-0 place-items-center rounded-full border border-border text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"><span className="sr-only">{sidebarCollapsed ? t.openNavigation : t.closeNavigation}</span>{sidebarCollapsed ? <ChevronRight size={16}/> : <ChevronLeft size={16}/>}</button><div className="hidden items-center gap-2 text-xs text-slate-400 sm:flex"><span>Crafters Horizon</span><span>/</span><span className="font-medium text-slate-700">{screen === 'finance' ? t.overview : screen === 'receipt' ? t.receiptScanner : screen === 'subscriptions' ? t.subscriptions : screen === 'budgets' ? t.budgetsAnalytics : screen === 'dashboard' ? t.dashboard : screen === 'plans' ? t.plans : screen === 'notifications' ? t.notifications : settingsSectionTitle}</span></div><div className="sm:hidden text-sm font-semibold">{screen === 'finance' ? t.overview : screen === 'receipt' ? t.receiptScanner : screen === 'subscriptions' ? t.subscriptions : screen === 'budgets' ? t.budgetsAnalytics : screen === 'notifications' ? t.notifications : screen === 'plans' ? t.plans : screen === 'settings' ? settingsSectionTitle : t.dashboard}</div></div>
          <div className="flex items-center gap-2 sm:gap-3"><button onClick={() => navigate('notifications')} aria-label={t.notifications} className="rounded-xl p-2.5 text-slate-500 transition hover:bg-slate-100"><Bell size={18}/></button><div className="mx-1 h-7 border-l border-slate-200"/><CustomDropdown ariaLabel={t.settingsLanguage} value={locale} onChange={changeLocale} options={languageOptions} triggerClassName="min-h-9 px-2 text-xs" align="end" languageStyle languageHeading={locale === 'es' ? 'IDIOMA' : 'LANGUAGE'} /><button onClick={() => openSettings()} aria-label={`${user?.first_name} ${user?.last_name} (@${user?.username}), ${t.settings}`} className="hidden h-9 w-9 items-center justify-center rounded-full bg-primary/10 text-xs font-bold uppercase text-primary sm:flex">{`${user?.first_name?.[0] || ''}${user?.last_name?.[0] || ''}`}</button></div>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto">
        <AnimatePresence mode="wait"><motion.div key={screen} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -5 }} transition={{ duration: .2 }} className="mx-auto max-w-[1440px] px-4 py-7 sm:px-7 sm:py-9 lg:px-10">
          {screen === 'dashboard' && <Dashboard t={t} currency={currency} rates={rates} locale={locale} dateLabel={today ? new Intl.DateTimeFormat(locale === 'es' ? 'es-CL' : 'en-US', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(today) : ''} firstName={user?.first_name || ''} lastName={user?.last_name || ''} username={user?.username || ''} token={sessionToken} onFinance={chooseFinance} onScanner={openReceiptScanner} onPlans={() => navigate('plans')} />}
          {screen === 'finance' && <FinanceWorkspace screen="finance" plan={plan} token={sessionToken} locale={locale} currency={currency} t={t} onUpgrade={() => void redirectToPlans()} />}
          {screen === 'receipt' && <ReceiptScanner t={t} inputRef={inputRef} plan={plan} scanCount={accountSnapshot?.usage.aiScansThisMonth || 0} token={sessionToken} locale={locale} currency={currency} rates={rates} redirectToPlans={redirectToPlans} onSaved={(destination) => navigate(destination)} />}
          {screen === 'subscriptions' && <FinanceWorkspace screen="subscriptions" plan={plan} token={sessionToken} locale={locale} currency={currency} t={t} onUpgrade={() => void redirectToPlans()} />}
          {screen === 'budgets' && <FinanceWorkspace screen="budgets" plan={plan} token={sessionToken} locale={locale} currency={currency} t={t} onUpgrade={() => void redirectToPlans()} />}
          {screen === 'plans' && <PlansBilling t={t} token={sessionToken} locale={locale} snapshot={accountSnapshot} onExplorePlans={() => void redirectToPlans()} onSnapshotChange={(snapshot) => { setAccountSnapshot(snapshot); setUser(snapshot.user); setPlan(normalizePlan(snapshot.user.active_plan)) }} onOpenCheckout={async (url) => { if (isTauri()) await openUrl(url); else window.location.assign(url) }} />}
          {screen === 'settings' && user && <SettingsPanel section={settingsSection} onSectionChange={setSettingsSection} locale={locale} onLocaleChange={changeLocale} currency={currency} onCurrencyChange={setCurrency} theme={theme} onThemeChange={setTheme} user={user} token={sessionToken} onOpenPlans={() => navigate('plans')} onLogout={logout} />}
          {screen === 'notifications' && <NotificationsPanel t={t} />}
        </motion.div></AnimatePresence>
        </div>
      </main>
    </div>
  </div>
}

function Dashboard({ t, currency, rates, locale, dateLabel, firstName, lastName, username, token, onFinance, onScanner, onPlans }: { t: typeof en; currency: Currency; rates: ReturnType<typeof useCurrencyRates>; locale: Locale; dateLabel: string; firstName: string; lastName: string; username: string; token: string; onFinance: () => void; onScanner: () => void; onPlans: () => void }) {
  const { data: financeData } = useSWR(token ? ['finance-expenses', token] : null, ([, session]) => financeApi.expenses(session), { revalidateOnFocus: false, revalidateOnReconnect: false, revalidateIfStale: false, shouldRetryOnError: false })
  const now = new Date()
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1)
  const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 1)
  const monthSpend = (financeData?.expenses || []).filter((expense) => {
    const occurredAt = new Date(expense.occurred_at)
    return occurredAt >= monthStart && occurredAt < monthEnd
  }).reduce((total, expense) => total + amountInUsd(expense.amount, expense.currency, rates), 0)
  return <div className="space-y-8"><div className="flex flex-col justify-between gap-5 md:flex-row md:items-end"><div><p className="mb-2 text-sm font-medium uppercase text-primary"><time>{dateLabel}</time></p><h1 className="text-balance text-3xl font-semibold tracking-[-.04em] text-slate-900 sm:text-4xl">{t.welcome}<span className="text-primary">{firstName} {lastName}.</span></h1><p className="mt-2 max-w-xl text-sm leading-6 text-slate-500">{t.welcomeSub} <span className="font-medium text-slate-600">@{username}</span></p></div><button onClick={onPlans} className="tactile flex h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 shadow-sm"><CreditCard size={16}/>{t.viewPlans}<ArrowRight size={15}/></button></div>
    <div className="relative overflow-hidden rounded-[26px] bg-[#0F1F3F] p-6 text-white shadow-xl shadow-primary/10 sm:p-8"><div className="relative z-10 flex flex-col justify-between gap-7 sm:flex-row sm:items-center"><div className="max-w-lg"><div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-medium text-white/80"><Sparkles size={13}/>{t.horizonOverview}</div><h2 className="text-balance text-2xl font-semibold tracking-tight sm:text-3xl">{t.horizonTitle}</h2><p className="mt-2 text-sm leading-6 text-white/75">{t.horizonSub}</p><button onClick={onFinance} className="tactile mt-6 flex h-11 items-center gap-2 rounded-xl bg-white px-4 text-sm font-semibold text-slate-900 shadow-md">{t.openFinance}<ArrowRight size={16}/></button></div><div className="hidden h-36 w-56 items-end gap-2 rounded-2xl border border-white/10 bg-white/[.06] p-4 sm:flex"><div className="flex h-full flex-1 items-end gap-2">{[32,48,40,60,46,75,54,86,63,96].map((h,i)=><motion.div key={i} initial={{height:0}} animate={{height:`${h}%`}} transition={{duration:.5,delay:i*.045}} className={`flex-1 rounded-t-md ${i===9?'bg-[#00D9FF]':'bg-white/25'}`}/>)}</div><div className="absolute"/></div></div><div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full border border-white/10"/><div className="pointer-events-none absolute -right-5 -top-14 h-64 w-64 rounded-full border border-white/10"/></div>
    <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-4 sm:px-6"><div><p className="text-xs font-medium text-slate-500">{t.totalSpent}</p><p className="mt-1 text-xs text-slate-400">{t.thisMonth}</p></div><p aria-live="polite" className="text-xl font-semibold tracking-tight">{financeData ? formatConvertedMoney(monthSpend, 'USD', currency, rates, locale) : t.financeLoading}</p></section>
    <div className="flex items-end justify-between"><div><h2 className="text-lg font-semibold tracking-tight">{t.yourWorkspaces}</h2><p className="mt-1 text-sm text-slate-500">{t.workspaceSub}</p></div><span className="hidden text-xs text-slate-400 sm:block">{t.oneAvailable}</span></div>
    <div className="grid gap-4 xl:grid-cols-3"><ModuleCard title={t.finance} description={t.financeDesc} icon={<Wallet size={20}/>} accent="blue" active label={t.active} openText={t.openWorkspace} onClick={onFinance} /><ModuleCard title={t.study} description={t.studyDesc} icon={<Grid2X2 size={20}/>} disabled label={t.soon}/><ModuleCard title={t.creator} description={t.creatorDesc} icon={<Sparkles size={20}/>} disabled label={t.soon}/></div>
    <div className="grid gap-4 lg:grid-cols-2"><div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"><div className="flex items-center justify-between"><div><p className="text-sm font-semibold">{t.quickStart}</p><p className="mt-1 text-xs text-slate-500">{t.quickStartSub}</p></div><Zap size={18} className="text-primary"/></div><div className="mt-5 flex flex-wrap gap-2"><button onClick={onFinance} className="quick-chip"><Plus size={15}/>{t.addExpense}</button><button data-required-plans={JSON.stringify(requiredPlans)} onClick={onScanner} className="quick-chip"><FileUp size={15}/>{t.scanReceipt}</button><button onClick={onPlans} className="quick-chip"><CreditCard size={15}/>{t.managePlan}</button></div></div><div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"><div className="flex items-center justify-between"><div><p className="text-sm font-semibold">{t.planStatus}</p><p className="mt-1 text-xs text-slate-500">{t.planSub}</p></div><span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold text-emerald-700">{t.active}</span></div><div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4"><div><p className="text-sm font-semibold">{t.financeMonthlyPlan}</p><p className="mt-1 text-xs text-slate-500">{t.renews}</p></div><button onClick={onPlans} className="text-xs font-semibold text-primary">{t.manage}<ArrowRight size={13} className="ml-1 inline"/></button></div></div></div>
  </div>
}
function ModuleCard({ title, description, icon, active, disabled, label, onClick, accent, openText }: { title: string; description: string; icon: React.ReactNode; active?: boolean; disabled?: boolean; label?: string; onClick?: () => void; accent?: string; openText?: string }) { return <button onClick={onClick} disabled={disabled} className={`group relative flex min-h-[210px] flex-col rounded-2xl border p-5 text-left transition-all duration-200 sm:p-6 ${active?'tactile border-primary/20 bg-white shadow-sm hover:border-primary/40 hover:shadow-lg hover:shadow-primary/10':'border-slate-200 bg-white/70 opacity-75'} ${disabled?'cursor-not-allowed':''}`}><div className="flex items-start justify-between"><div className={`grid h-11 w-11 place-items-center rounded-xl ${active?'bg-primary/5 text-primary':'bg-slate-100 text-slate-500'}`}>{icon}</div>{disabled ? <span className="flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-semibold text-slate-500"><LockKeyhole size={11}/>{label}</span> : <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold text-emerald-700">{label}</span>}</div><div className="mt-6"><h3 className="font-semibold tracking-tight">{title}</h3><p className="mt-1.5 max-w-xs text-sm leading-5 text-slate-500">{description}</p></div>{active && <div className="mt-auto flex items-center gap-1.5 pt-5 text-xs font-semibold text-primary">{onClick && <>{openText}<ArrowRight size={14} className="transition-transform group-hover:translate-x-1"/></>}</div>}</button> }
function Finance({ t, plan, redirectToPlans, onAddExpense, transactions, category, setCategory, period, setPeriod, inputRef }: any) {
  return <div className="space-y-7"><div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><p className="mb-2 text-sm font-medium text-primary">{t.financeLabel}</p><h1 className="text-3xl font-semibold tracking-[-.04em]">{t.moneyOverview}</h1><p className="mt-2 text-sm text-slate-500">{t.moneySub}</p></div><div className="flex gap-2"><CustomDropdown ariaLabel="Transaction period" value={period} onChange={setPeriod} triggerClassName="min-h-10 px-3 text-xs" options={[{ value: 'This month', label: t.thisMonth }, { value: 'Last month', label: 'Last month' }, { value: 'Last 3 months', label: 'Last 3 months' }, { value: 'This year', label: 'This year' }]} /><button data-required-plans={JSON.stringify(requiredPlans)} onClick={onAddExpense} className="tactile flex h-10 items-center gap-2 rounded-xl bg-primary px-3 text-xs font-semibold text-white shadow-md shadow-primary/10"><Plus size={15}/>{t.addExpense}{plan==='free' && <span className="rounded-full bg-white/20 px-2 py-0.5 text-[9px]">{t.fromPrice}</span>}</button></div></div>
    <div className="grid gap-4 md:grid-cols-3"><Kpi title={t.monthlyBalance} value="$4,280.50" note={<><ArrowUpRight size={13}/> 12.8% {t.vsLastMonth}</>} icon={<Wallet size={17}/>} color="blue"/><Kpi title={t.upcomingBills} value="$312.40" note={<><span className="h-1.5 w-1.5 rounded-full bg-amber-500"/> 3 {t.renewalsNext7}</>} icon={<CreditCard size={17}/>} color="amber"/><Kpi title={t.projectedSavings} value="$640.00" note={<><ArrowUpRight size={13}/> 8.2% {t.vsLastMonth}</>} icon={<Sparkles size={17}/>} color="green"/></div>
    <div className="grid gap-5 xl:grid-cols-[1.55fr_1fr]"><section className="overflow-hidden rounded-2xl border border-slate-200 bg-white"><div className="flex items-center justify-between px-5 py-5 sm:px-6"><div><h2 className="font-semibold tracking-tight">{t.recentTransactions}</h2><p className="mt-1 text-xs text-slate-500">{t.last30Days}</p></div><button className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"><MoreHorizontal size={18}/></button></div><div className="flex items-center justify-between gap-3 border-y border-slate-100 bg-slate-50/70 px-5 py-3 sm:px-6"><div className="flex items-center gap-2 text-xs font-medium text-slate-500"><Filter size={14}/><CustomDropdown ariaLabel="Transaction category" value={category} onChange={setCategory} triggerClassName="min-h-9 px-2.5 text-xs" options={[{ value: 'All activity', label: 'All activity' }, ...['Software','Groceries','Dining','Utilities'].map((value) => ({ value, label: value }))]} /></div><span className="text-[11px] text-slate-400">{transactions.length} {t.transactions}</span></div><div className="divide-y divide-slate-100">{transactions.map((item: Transaction,i:number)=><div key={`${item.merchant}-${i}`} className="flex items-center gap-3 px-5 py-3.5 sm:px-6"><div className={`merchant-icon ${item.color}`}>{item.icon}</div><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{item.merchant}</p><p className="mt-0.5 text-xs text-slate-400">{item.category} · {item.date}</p></div><div className="text-right"><p className="text-sm font-semibold">−${item.amount.toFixed(2)}</p><p className="mt-0.5 text-[10px] text-slate-400">USD</p></div></div>)}</div><button className="w-full border-t border-slate-100 py-3.5 text-xs font-semibold text-primary hover:bg-slate-50">{t.viewAllTransactions}<ArrowRight size={14} className="ml-1 inline"/></button></section>
    <div className="space-y-5"><section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"><div className="flex items-center justify-between"><div><h2 className="font-semibold tracking-tight">{t.spendingBreakdown}</h2><p className="mt-1 text-xs text-slate-500">{t.thisMonth}</p></div><button aria-label="Search spending" className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"><Search size={16}/></button></div><div className="mt-5 flex items-center gap-5"><div className="spend-chart shrink-0"><div className="flex flex-col items-center"><span className="text-lg font-semibold tracking-tight">$2,480</span><span className="text-[10px] text-slate-400">{t.totalSpent}</span></div></div><div className="min-w-0 flex-1 space-y-3">{[[t.software,'$940','38%','bg-primary'],[t.groceries,'$720','29%','bg-[#00D9FF]'],[t.housing,'$520','21%','bg-slate-400'],[t.other,'$300','12%','bg-slate-200']].map(([name,amount,pct,color])=><div key={name} className="flex items-center gap-2"><span className={`h-2 w-2 rounded-full ${color}`}/><span className="min-w-0 flex-1 truncate text-[11px] text-slate-500">{name}</span><span className="text-[11px] font-semibold">{pct}</span></div>)}</div></div><div className="mt-5 border-t border-slate-100 pt-4"><p className="flex items-center gap-1.5 text-xs text-slate-500"><ArrowDownLeft size={14} className="text-emerald-600"/>{t.spendingCompared}</p></div></section>
    <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"><div className="flex items-center justify-between"><div><h2 className="font-semibold tracking-tight">{t.recurringBills}</h2><p className="mt-1 text-xs text-slate-500">{t.nextRenewals}</p></div><button className="text-xs font-semibold text-primary">{t.viewAll}</button></div><div className="mt-3 divide-y divide-slate-100">{bills.map((bill)=><div key={bill.name} className="flex items-center gap-3 py-3"><div className={`merchant-icon ${bill.color}`}>{bill.icon}</div><div className="min-w-0 flex-1"><p className="truncate text-xs font-semibold">{bill.name}</p><p className="mt-0.5 text-[10px] text-slate-400">{bill.detail}</p></div><div className="text-right"><p className="text-xs font-semibold">${bill.amount}</p><span className={`text-[10px] ${bill.days<=2?'text-amber-600':'text-slate-400'}`}>{bill.days} {t.days}</span></div></div>)}</div></section></div></div>
    <button onClick={onAddExpense} className="group flex w-full items-center gap-4 rounded-2xl border border-dashed border-primary/20 bg-white p-5 text-left transition hover:border-primary/40 hover:bg-primary/10 sm:p-6"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-primary/5 text-primary"><Sparkles size={20}/></span><span className="min-w-0 flex-1"><span className="block font-semibold tracking-tight">{t.receiptScanner}</span><span className="mt-1 block text-xs leading-5 text-slate-500">{t.receiptSub}</span></span><span className="flex items-center gap-2 text-xs font-semibold text-primary"><FileUp size={15}/>{t.openScanner}<ArrowRight size={14}/></span></button>
    {plan==='free' && <button onClick={redirectToPlans} className="tactile flex w-full items-center justify-between rounded-2xl border border-primary/15 bg-primary/10 p-4 text-left sm:p-5"><span className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-white text-primary shadow-sm"><Zap size={18}/></span><span><span className="block text-sm font-semibold">{t.unlockInsights}</span><span className="mt-1 block text-xs text-slate-500">{t.unlockSub}</span></span></span><span className="rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-primary">{t.fromPrice}<ArrowRight size={13} className="ml-1 inline"/></span></button>}
  </div>
}
function nextReceiptBillingDate(date: string, cycle: 'weekly' | 'monthly' | 'quarterly' | 'annual') {
  const [year, month, day] = date.split('-').map(Number)
  if (cycle === 'weekly') return new Date(Date.UTC(year, month - 1, day + 7)).toISOString().slice(0, 10)
  const monthOffset = cycle === 'monthly' ? 1 : cycle === 'quarterly' ? 3 : 12
  const targetMonth = new Date(Date.UTC(year, month - 1 + monthOffset, 1))
  const lastDay = new Date(Date.UTC(targetMonth.getUTCFullYear(), targetMonth.getUTCMonth() + 1, 0)).getUTCDate()
  return new Date(Date.UTC(targetMonth.getUTCFullYear(), targetMonth.getUTCMonth(), Math.min(day, lastDay))).toISOString().slice(0, 10)
}

async function renderPdfFirstPage(file: File): Promise<File> {
  const pdfjs = await import('pdfjs-dist')
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString()
  const loadingTask = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) })
  const pdf = await loadingTask.promise
  try {
    if (!pdf.numPages) throw new Error()
    const page = await pdf.getPage(1)
    const baseViewport = page.getViewport({ scale: 1 })
    const scale = Math.min(2, 1600 / Math.max(baseViewport.width, baseViewport.height))
    const viewport = page.getViewport({ scale })
    const canvas = document.createElement('canvas')
    canvas.width = Math.ceil(viewport.width)
    canvas.height = Math.ceil(viewport.height)
    const context = canvas.getContext('2d')
    if (!context) throw new Error()
    await page.render({ canvas, canvasContext: context, viewport }).promise
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((value) => value ? resolve(value) : reject(new Error()), 'image/jpeg', 0.88)
    })
    return new File([blob], file.name.replace(/\.pdf$/i, '.jpg'), { type: 'image/jpeg' })
  } finally {
    await loadingTask.destroy()
  }
}

function ReceiptScanner({ t, inputRef, plan, scanCount, token, locale, currency, rates, redirectToPlans, onSaved }: { t: typeof en; inputRef: React.RefObject<HTMLInputElement | null>; plan: Plan; scanCount: number; token: string; locale: Locale; currency: Currency; rates: CurrencyRates; redirectToPlans: () => Promise<void>; onSaved: (destination: 'finance' | 'subscriptions') => void }) {
  const [selectedFile, setSelectedFile] = useState('')
  const [receipt, setReceipt] = useState<ScannedReceipt | null>(null)
  const [recordType, setRecordType] = useState<'subscription' | 'transaction'>('transaction')
  const [busy, setBusy] = useState(false)
  const [isDragging, setIsDragging] = useState(false)
  const [message, setMessage] = useState('')
  const [showUpgradeNotice, setShowUpgradeNotice] = useState(false)
  const [usedScans, setUsedScans] = useState(scanCount)
  useEffect(() => setUsedScans(scanCount), [scanCount])
  const { mutate } = useSWRConfig()
  const labels = {
    scan: t.receiptScan, merchant: t.receiptMerchant, amount: t.receiptAmount,
    category: t.receiptCategory, currency: t.receiptCurrency, date: t.receiptDate,
    save: t.receiptSave, scanning: t.receiptScanning, saving: t.receiptSaving,
    fileError: t.receiptFileError,
    type: locale === 'es' ? 'Tipo de registro' : 'Record type',
    transaction: locale === 'es' ? 'Transacción' : 'Transaction',
    subscription: locale === 'es' ? 'Suscripción' : 'Subscription',
    cycle: t.financeCycle, nextRenewal: t.financeNextRenewal,
    weekly: t.financeWeekly, monthly: t.financeMonthly, quarterly: t.financeQuarterly, annual: t.financeAnnual,
  }
  const scanFile = useCallback(async (file?: File) => {
    setMessage('')
    setShowUpgradeNotice(false)
    setReceipt(null)
    if (!file || busy) return
    if (!planRules[normalizePlan(plan)].allowAiScan) { setShowUpgradeNotice(true); return }
    if (!['image/jpeg', 'image/png', 'image/webp', 'application/pdf'].includes(file.type) || file.size > 5_000_000) {
      setMessage(labels.fileError)
      return
    }
    setSelectedFile(file.name)
    setBusy(true)
    try {
      const imageFile = file.type === 'application/pdf' ? await renderPdfFirstPage(file) : file
      if (imageFile.size > 5_000_000) throw new Error(labels.fileError)
      const image = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error(labels.fileError))
        reader.onerror = () => reject(new Error(labels.fileError))
        reader.readAsDataURL(imageFile)
      })
      const scannedReceipt = await financeApi.scanReceipt(token, image)
      setReceipt(scannedReceipt)
      setUsedScans((count) => count + 1)
      setRecordType(scannedReceipt.recordType === 'subscription' ? 'subscription' : 'transaction')
    } catch (cause) {
      if (cause instanceof FinanceApiError && cause.upgradeRequired) {
        setShowUpgradeNotice(true)
        setMessage(cause.message === 'AI_SCAN_LIMIT_REACHED' ? t.planAiScanLimitReached : t.planAiScanRequired)
      } else setMessage(cause instanceof Error ? cause.message : labels.fileError)
    } finally { setBusy(false) }
  }, [busy, labels.fileError, plan, token])
  useEffect(() => {
    const handlePaste = (event: ClipboardEvent) => {
      const imageItem = Array.from(event.clipboardData?.items ?? []).find((item) => item.kind === 'file' && ['image/jpeg', 'image/png', 'image/webp'].includes(item.type))
      const file = imageItem?.getAsFile()
      if (!file) return
      event.preventDefault()
      void scanFile(new File([file], file.name || 'clipboard-image.png', { type: file.type }))
    }
    window.addEventListener('paste', handlePaste)
    return () => window.removeEventListener('paste', handlePaste)
  }, [scanFile])
  async function saveExpense(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const merchant = String(form.get('merchant') || '').trim()
    const category = String(form.get('category') || '').trim()
    const amount = amountInUsd(Number(form.get('amount')), currency, rates)
    setBusy(true)
    setMessage('')
    try {
      if (recordType === 'subscription') {
        const billingCycle = String(form.get('billingCycle') || '')
        if (!['weekly', 'monthly', 'quarterly', 'annual'].includes(billingCycle)) throw new Error(locale === 'es' ? 'Selecciona el ciclo de facturación.' : 'Choose a billing cycle.')
        await financeApi.createSubscription(token, {
          name: merchant,
          category,
          amount,
          currency: 'USD',
          billingCycle: billingCycle as 'weekly' | 'monthly' | 'quarterly' | 'annual',
          nextBillingAt: toApiDate(String(form.get('nextBillingAt') || '')),
        })
        await mutate(['finance-subscriptions', token])
        onSaved('subscriptions')
      } else {
        await financeApi.createExpense(token, {
          merchant,
          category,
          amount,
          currency: 'USD',
          occurredAt: toApiDate(String(form.get('date') || '')),
        })
        await mutate(['finance-expenses', token])
        onSaved('finance')
      }
    } catch (cause) {
      if (cause instanceof FinanceApiError && cause.upgradeRequired) {
        setShowUpgradeNotice(true)
        setMessage(recordType === 'subscription' ? t.planSubscriptionLimitReached : t.planExpenseLimitReached)
      } else setMessage(cause instanceof Error ? cause.message : t.financeLoadError)
    } finally { setBusy(false) }
  }
  return <section className="mx-auto max-w-3xl"><p className="mb-2 text-sm font-medium text-primary">{t.financeLabel}</p><div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><h1 className="text-3xl font-semibold tracking-[-.04em]">{t.receiptScanner}</h1><p className="mt-2 text-sm leading-6 text-slate-500">{t.scannerIntro}</p><p className="mt-2 text-xs font-medium text-muted-foreground">{plan === 'pro' ? t.usageUnlimited : t.usageAiScans.replace('{count}', String(usedScans)).replace('{limit}', String(planRules[plan].maxAiScans))}</p></div>{plan === 'free' && <button onClick={redirectToPlans} className="rounded-full bg-primary/5 px-3 py-1.5 text-xs font-semibold text-primary">{t.fromPrice}</button>}</div>
    {!planRules[normalizePlan(plan)].allowAiScan && <div className="mt-5"><PlanLimitNotice message={t.planAiScanRequired} buttonLabel={t.explorePlans} closeLabel={t.planLockedClose} onUpgrade={() => void redirectToPlans()} onClose={() => setShowUpgradeNotice(false)}/></div>}
    <div
      role="button"
      tabIndex={busy || !planRules[normalizePlan(plan)].allowAiScan ? -1 : 0}
      aria-label={t.uploadReceipt}
      aria-describedby="receipt-drop-help"
      aria-disabled={busy || !planRules[normalizePlan(plan)].allowAiScan}
      onClick={() => { if (busy) return; if (!planRules[normalizePlan(plan)].allowAiScan) return; inputRef.current?.click() }}
      onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); if (!busy) { if (!planRules[normalizePlan(plan)].allowAiScan) return; inputRef.current?.click() } } }}
      onDragEnter={(event) => { event.preventDefault(); setIsDragging(true) }}
      onDragOver={(event) => { event.preventDefault(); event.dataTransfer.dropEffect = 'copy'; setIsDragging(true) }}
      onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setIsDragging(false) }}
      onDrop={(event) => { event.preventDefault(); setIsDragging(false); void scanFile(event.dataTransfer.files[0]) }}
      className={`mt-7 cursor-pointer rounded-3xl border-2 border-dashed px-5 py-12 text-center transition-colors sm:px-10 ${isDragging ? 'border-primary bg-primary/5' : 'border-primary/20 bg-white hover:border-primary/40'} ${busy ? 'cursor-wait opacity-70' : 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2'}`}
    >
      <input ref={inputRef} type="file" accept="image/png,image/jpeg,image/webp,application/pdf" className="sr-only" aria-label={t.uploadReceipt} tabIndex={-1} onClick={(event) => event.stopPropagation()} onChange={(event) => { void scanFile(event.currentTarget.files?.[0]); event.currentTarget.value = '' }}/>
      <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-primary/5 text-primary"><ReceiptText size={25}/></div>
      <h2 className="mt-5 text-lg font-semibold">{busy ? labels.scanning : t.dropReceipt}</h2>
      <p id="receipt-drop-help" className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">{t.receiptDropHelp}</p>
      {selectedFile && <p aria-live="polite" className="mt-4 text-xs font-medium text-slate-500">{selectedFile}</p>}
    </div>
    {showUpgradeNotice ? <div className="mt-4"><PlanLimitNotice message={message || t.planAiScanRequired} buttonLabel={t.explorePlans} closeLabel={t.planLockedClose} onUpgrade={() => void redirectToPlans()} onClose={() => setShowUpgradeNotice(false)}/></div> : message && <p role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{message}</p>}
    {receipt && <form onSubmit={saveExpense} className="mt-5 grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-2"><p className="text-sm font-semibold sm:col-span-2">{t.receiptReview}</p><label className="flex flex-col gap-1.5 text-sm font-medium sm:col-span-2">{labels.type}<select value={recordType} onChange={(event) => setRecordType(event.target.value as 'subscription' | 'transaction')} className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm"><option value="transaction">{labels.transaction}</option><option value="subscription">{labels.subscription}</option></select></label><p className="-mt-2 text-xs leading-5 text-slate-500 sm:col-span-2">{locale === 'es' ? 'Detectado en la boleta: ' : 'Detected on receipt: '}{new Intl.NumberFormat(locale === 'es' ? 'es-CL' : 'en-US', { style: 'currency', currency: receipt.detectedCurrency, maximumFractionDigits: 2 }).format(receipt.originalAmount)} · {receipt.detectedCurrency}</p><label className="flex flex-col gap-1.5 text-sm font-medium">{labels.merchant}<input name="merchant" required maxLength={120} defaultValue={receipt.merchant} className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm"/></label><label className="flex flex-col gap-1.5 text-sm font-medium">{labels.category}<input name="category" required maxLength={60} defaultValue={receipt.category} className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm"/></label><label className="flex flex-col gap-1.5 text-sm font-medium">{labels.amount} ({currency})<input name="amount" type="number" required min="0.01" max="1000000000" step="0.01" defaultValue={Number((receipt.amount * rates.rates[currency]).toFixed(2))} className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm"/></label><div className="flex flex-col gap-1.5 text-sm font-medium"><span>{labels.currency}</span><p className="flex h-11 items-center rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm">{currency} <span className="ml-2 text-xs font-normal text-slate-500">{locale === 'es' ? 'Moneda de visualización' : 'Display currency'}</span></p></div>{recordType === 'subscription' && <label className="flex flex-col gap-1.5 text-sm font-medium">{labels.cycle}<select name="billingCycle" required defaultValue={receipt.billingCycle || ''} className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm"><option value="" disabled>{locale === 'es' ? 'Selecciona un ciclo' : 'Select a cycle'}</option><option value="weekly">{labels.weekly}</option><option value="monthly">{labels.monthly}</option><option value="quarterly">{labels.quarterly}</option><option value="annual">{labels.annual}</option></select></label>}<label key={recordType} className="flex flex-col gap-1.5 text-sm font-medium sm:col-span-2">{recordType === 'subscription' ? labels.nextRenewal : labels.date}<input name={recordType === 'subscription' ? 'nextBillingAt' : 'date'} type="date" required defaultValue={recordType === 'subscription' ? receipt.nextBillingAt || (receipt.billingCycle ? nextReceiptBillingDate(receipt.date, receipt.billingCycle) : '') : receipt.date} className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm"/></label><button disabled={busy} className="flex h-11 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-white disabled:opacity-60 sm:col-span-2">{busy ? labels.saving : recordType === 'subscription' ? (locale === 'es' ? 'Guardar suscripción' : 'Save subscription') : labels.save}</button></form>}
    <div className="mt-5 rounded-2xl border border-slate-200 bg-white p-5"><h3 className="text-sm font-semibold">{t.privacy}</h3><p className="mt-1 text-xs leading-5 text-slate-500">{t.scannerPrivacy}</p></div></section>
}
function SubscriptionsView({ t }: any) { return <div className="mx-auto max-w-4xl"><p className="mb-2 text-sm font-medium text-primary">{t.financeLabel}</p><h1 className="text-3xl font-semibold tracking-[-.04em]">{t.subscriptions}</h1><p className="mt-2 text-sm text-slate-500">{t.subscriptionsSub}</p><section className="mt-7 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"><div className="flex items-center justify-between"><div><h2 className="font-semibold">{t.recurringBills}</h2><p className="mt-1 text-xs text-slate-500">{t.nextRenewals}</p></div><span className="rounded-full bg-primary/5 px-3 py-1 text-xs font-semibold text-primary">$312.40 / {t.month}</span></div><div className="mt-4 divide-y divide-slate-100">{bills.map((bill) => <div key={bill.name} className="flex items-center gap-3 py-4"><div className={`merchant-icon ${bill.color}`}>{bill.icon}</div><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{bill.name}</p><p className="mt-1 text-xs text-slate-400">{bill.detail}</p></div><div className="text-right"><p className="text-sm font-semibold">${bill.amount.toFixed(2)}</p><p className="mt-1 text-xs text-slate-400">{bill.days} {t.days}</p></div><button aria-label={`${t.manage} ${bill.name}`} className="ml-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600">{t.manage}</button></div>)}</div></section></div> }
function BudgetsView({ t }: any) { return <div className="mx-auto max-w-4xl"><p className="mb-2 text-sm font-medium text-primary">{t.financeLabel}</p><h1 className="text-3xl font-semibold tracking-[-.04em]">{t.budgetsAnalytics}</h1><p className="mt-2 text-sm text-slate-500">{t.budgetsSub}</p><section className="mt-7 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"><div className="flex items-center justify-between"><div><h2 className="font-semibold">{t.monthlyBudgets}</h2><p className="mt-1 text-xs text-slate-500">{t.budgetProjection}</p></div><button className="rounded-xl bg-primary px-4 py-2.5 text-xs font-semibold text-white">{t.createBudget}</button></div><div className="mt-6 space-y-6">{[[t.software, '$940', '$1,200', 78],[t.groceries, '$720', '$900', 80],[t.housing, '$520', '$700', 74],[t.other, '$300', '$500', 60]].map(([name, spent, limit, percent]: any) => <div key={name}><div className="flex items-center justify-between gap-3 text-sm"><span className="font-medium">{name}</span><span className="text-slate-500">{spent} <span className="text-slate-300">/</span> {limit}</span></div><div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100"><div className={`h-full rounded-full ${percent >= 80 ? 'bg-primary' : 'bg-[#00D9FF]'}`} style={{width:`${percent}%`}}/></div></div>)}</div><div className="mt-7 flex items-start gap-3 rounded-xl bg-primary/5 p-4"><Sparkles size={17} className="mt-0.5 shrink-0 text-primary"/><div><p className="text-sm font-semibold">{t.projectionInsight}</p><p className="mt-1 text-xs leading-5 text-slate-600">{t.projectionCopy}</p></div></div></section></div> }
function Kpi({ title, value, note, icon, color }: any) { return <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"><div className="flex items-center justify-between"><p className="text-xs font-medium text-slate-500">{title}</p><span className={`grid h-8 w-8 place-items-center rounded-lg ${color==='blue'?'bg-primary/5 text-primary':color==='amber'?'bg-amber-50 text-amber-600':'bg-emerald-50 text-emerald-600'}`}>{icon}</span></div><p className="mt-4 text-2xl font-semibold tracking-[-.04em]">{value}</p><p className="mt-2 flex items-center gap-1 text-[11px] font-medium text-emerald-700">{note}</p></div> }


function NotificationsPanel({ t }: { t: typeof en }) {
  return <section className="mx-auto flex min-h-[55vh] max-w-3xl flex-col justify-center">
    <p className="mb-2 text-sm font-medium text-primary">{t.finance}</p>
    <h1 className="text-3xl font-semibold tracking-[-.04em]">{t.notifications}</h1>
    <div className="mt-8 flex flex-col items-center rounded-2xl border border-border bg-card px-6 py-14 text-center">
      <span className="grid size-14 place-items-center rounded-2xl bg-muted text-muted-foreground"><BellOff aria-hidden="true" size={25}/></span>
      <h2 className="mt-5 text-lg font-semibold">{t.notificationsEmpty}</h2>
      <p className="mt-2 max-w-sm text-sm leading-6 text-muted-foreground">{t.notificationsEmptyDescription}</p>
    </div>
  </section>
}

