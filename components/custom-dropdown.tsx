'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Check, ChevronDown } from 'lucide-react'

type DropdownOption<Value extends string> = {
  label: string
  value: Value
}

type CustomDropdownProps<Value extends string> = {
  value: Value
  options: DropdownOption<Value>[]
  onChange: (value: Value) => void
  ariaLabel: string
  className?: string
  triggerClassName?: string
  align?: 'start' | 'end'
  name?: string
  languageStyle?: boolean
  languageHeading?: string
}

export function CustomDropdown<Value extends string>({
  value,
  options,
  onChange,
  ariaLabel,
  className = '',
  triggerClassName = '',
  align = 'start',
  name,
  languageStyle = false,
  languageHeading = 'LANGUAGE',
}: CustomDropdownProps<Value>) {
  const [open, setOpen] = useState(false)
  const listboxId = useId()
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([])
  const rootRef = useRef<HTMLDivElement>(null)
  const selectedOption = options.find((option) => option.value === value)

  useEffect(() => {
    if (!open) return

    const closeOnOutsideClick = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }

    document.addEventListener('pointerdown', closeOnOutsideClick)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [open])

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      {name && <input type="hidden" name={name} value={value} />}
      <button
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-controls={listboxId}
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className={`flex min-h-10 items-center justify-between gap-3 rounded-xl border border-border bg-background px-3 text-sm font-medium text-foreground shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${triggerClassName}`}
      >
        <span className="truncate">{selectedOption?.label ?? value}</span>
        <ChevronDown
          aria-hidden="true"
          size={15}
          className={`shrink-0 text-muted-foreground transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            id={listboxId}
            role="listbox"
            aria-label={ariaLabel}
            initial={{ opacity: 0, scale: 0.96, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -4 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            className={`absolute top-full z-50 mt-2 min-w-full origin-top rounded-2xl border border-border bg-background p-1.5 text-foreground shadow-lg shadow-black/10 backdrop-blur-xl ${languageStyle ? 'w-80' : ''} ${align === 'end' ? 'right-0' : 'left-0'}`}
          >
            {languageStyle && <p className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-[.12em] text-muted-foreground">{languageHeading}</p>}
            {options.map((option) => {
              const selected = option.value === value
              return (
                <button
                  key={option.value}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  ref={(element) => { optionRefs.current[options.indexOf(option)] = element }}
                  onKeyDown={(event) => {
                    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return
                    event.preventDefault()
                    const currentIndex = options.indexOf(option)
                    const nextIndex = event.key === 'Home' ? 0 : event.key === 'End' ? options.length - 1 : (currentIndex + (event.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length
                    optionRefs.current[nextIndex]?.focus()
                  }}
                  onClick={() => {
                    onChange(option.value)
                    setOpen(false)
                  }}
                  className={`flex w-full items-center justify-between gap-5 rounded-lg px-3 py-2.5 text-left text-sm transition-colors ${languageStyle ? 'text-foreground hover:bg-muted' : selected ? 'bg-primary/10 text-primary' : 'text-foreground hover:bg-muted hover:text-foreground'}`}
                >
                  <span className="flex min-w-0 items-center gap-3">
                    {languageStyle && <span className={`grid size-8 shrink-0 place-items-center rounded-md text-xs font-bold ${selected ? 'bg-emerald-500/15 text-emerald-400' : 'bg-muted text-muted-foreground'}`}>{option.value.toUpperCase()}</span>}
                    <span className="whitespace-nowrap">{option.label}</span>
                  </span>
                  {selected && <Check aria-hidden="true" size={17} className={`shrink-0 ${languageStyle ? 'text-emerald-400' : 'text-primary'}`} />}
                </button>
              )
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
