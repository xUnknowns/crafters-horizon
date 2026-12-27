'use client'

import { ArrowUpRight, CircleAlert, X } from 'lucide-react'

export function PlanLimitNotice({ message, buttonLabel, closeLabel, onUpgrade, onClose }: { message: string; buttonLabel: string; closeLabel: string; onUpgrade: () => void; onClose: () => void }) {
  return <div className="fixed inset-0 z-[90] grid place-items-center bg-black/45 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
    <section role="alertdialog" aria-modal="true" aria-labelledby="plan-limit-message" className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-2xl">
      <div className="flex items-start justify-between gap-3"><div className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><CircleAlert aria-hidden="true" size={19}/></div><button type="button" aria-label={closeLabel} onClick={onClose} className="rounded-lg p-2 text-muted-foreground hover:bg-muted"><X size={17}/></button></div>
      <p id="plan-limit-message" className="mt-4 text-sm leading-6 text-foreground">{message}</p>
      <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end"><button type="button" onClick={onClose} className="h-10 rounded-xl border border-border px-4 text-sm font-medium">{closeLabel}</button><button type="button" onClick={() => { onClose(); onUpgrade() }} className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground">{buttonLabel}<ArrowUpRight aria-hidden="true" size={15}/></button></div>
    </section>
  </div>
}
