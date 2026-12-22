'use client'

import { useEffect, useRef, useState } from 'react'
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
}

export function CustomDropdown<Value extends string>({
  value,
  options,
  onChange,
  ariaLabel,
  className = '',
  triggerClassName = '',
  align = 'start',
}: CustomDropdownProps<Value>) {
  const [open, setOpen] = useState(false)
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
      <button
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className={`flex min-h-10 items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-200 ${triggerClassName}`}
      >
        <span className="truncate">{selectedOption?.label ?? value}</span>
        <ChevronDown
          aria-hidden="true"
          size={15}
          className={`shrink-0 text-slate-400 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="listbox"
            aria-label={ariaLabel}
            initial={{ opacity: 0, scale: 0.96, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -4 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            className={`absolute top-full z-50 mt-2 min-w-full origin-top rounded-2xl border border-slate-200/80 bg-white/95 p-1.5 shadow-lg shadow-slate-900/10 backdrop-blur-xl ${align === 'end' ? 'right-0' : 'left-0'}`}
          >
            {options.map((option) => {
              const selected = option.value === value
              return (
                <button
                  key={option.value}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => {
                    onChange(option.value)
                    setOpen(false)
                  }}
                  className={`flex w-full items-center justify-between gap-5 rounded-xl px-3 py-2.5 text-left text-sm transition-colors ${selected ? 'bg-blue-50 text-blue-700' : 'text-slate-700 hover:bg-blue-50/70 hover:text-blue-700'}`}
                >
                  <span className="whitespace-nowrap">{option.label}</span>
                  {selected && <Check aria-hidden="true" size={15} className="shrink-0 text-blue-600" />}
                </button>
              )
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
