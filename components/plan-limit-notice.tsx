'use client'

import { ArrowUpRight, CircleAlert } from 'lucide-react'

export function PlanLimitNotice({ message, buttonLabel, onUpgrade }: { message: string; buttonLabel: string; onUpgrade: () => void }) {
  return <div role="alert" className="flex flex-col gap-3 rounded-xl border border-primary/20 bg-primary/5 p-4 sm:flex-row sm:items-center sm:justify-between">
    <p className="flex items-start gap-2 text-sm leading-6 text-foreground"><CircleAlert aria-hidden="true" size={17} className="mt-0.5 shrink-0 text-primary"/>{message}</p>
    <button type="button" onClick={onUpgrade} className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground">{buttonLabel}<ArrowUpRight aria-hidden="true" size={15}/></button>
  </div>
}
