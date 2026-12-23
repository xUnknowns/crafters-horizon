'use client'

import { useEffect, useState, type CSSProperties } from 'react'
import './horizon-fox.css'

export type HorizonFoxState = 'idle' | 'focus-username' | 'focus-password' | 'loading' | 'success' | 'error'

type Props = {
  state?: HorizonFoxState
  /** 0 = start of the text field, 1 = end. Fox eyes follow the caret. */
  look?: number
  className?: string
}

export function HorizonFox({ state = 'idle', look = 0.5, className = '' }: Props) {
  const [blinking, setBlinking] = useState(false)

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let stop = false
    let closeTimer: ReturnType<typeof setTimeout>
    let timer: ReturnType<typeof setTimeout>
    function scheduleBlink() {
      timer = setTimeout(() => {
        if (stop) return
        setBlinking(true)
        closeTimer = setTimeout(() => {
          setBlinking(false)
          scheduleBlink()
        }, 130)
      }, 2500 + Math.random() * 3000)
    }
    scheduleBlink()
    return () => {
      stop = true
      clearTimeout(timer)
      clearTimeout(closeTimer)
    }
  }, [])

  const tracksCaret = state === 'focus-username'
  const style = tracksCaret
    ? ({ '--hf-x': `${look * 7 - 3.5}px`, '--hf-y': '4px' } as CSSProperties)
    : undefined

  return <svg className={`hf ${blinking ? 'is-blinking' : ''} ${className}`} style={style} viewBox="0 0 240 200" data-state={state} role="img" aria-label="Horizon Fox">
    <g className="hf-jump">
      <g className="hf-tail">
        <path className="hf-ink hf-deep" d="M142 180C178 190 222 174 214 112C194 122 196 154 146 158Z"/>
        <path className="hf-ink hf-white" d="M214 112C200 119 196 130 195 140Q206 134 207 144Q214 138 217 143C219 134 218 123 214 112Z"/>
      </g>
      <g className="hf-body">
        <ellipse className="hf-ink hf-deep" cx="101" cy="190" rx="18" ry="9"/>
        <ellipse className="hf-ink hf-deep" cx="139" cy="190" rx="18" ry="9"/>
        <path className="hf-ink hf-blue" d="M94 126Q120 116 146 126Q162 160 155 188Q120 198 85 188Q78 160 94 126Z"/>
        <path className="hf-white" d="M104 132Q120 140 136 132Q144 164 120 184Q96 164 104 132Z"/>
        <path className="hf-ink hf-violet" d="M120 148l9 5v10l-9 5-9-5v-10Z"/>
        <circle className="hf-core hf-cyan" cx="120" cy="158" r="4"/>
        <g className="hf-head hf-move">
          <g className="hf-ear hf-ear--l hf-move"><path className="hf-ink hf-blue" d="M70 70L66 10Q92 20 108 42Z"/><path className="hf-violet" d="M76 52L74 24Q86 32 95 43Z"/></g>
          <g className="hf-ear hf-ear--r hf-move"><path className="hf-ink hf-blue" d="M170 70L174 10Q148 20 132 42Z"/><path className="hf-violet" d="M164 52L166 24Q154 32 145 43Z"/></g>
          <path className="hf-ink hf-blue" d="M120 36C154 36 172 58 172 82L186 98L164 108Q148 130 120 130Q92 130 76 108L54 98L68 82C68 58 86 36 120 36Z"/>
          <path className="hf-white" d="M62 97Q90 86 120 100Q150 86 178 97L162 105Q146 126 120 126Q94 126 78 105Z"/>
          <path className="hf-cyan" d="M120 46l5 9-5 9-5-9Z"/>
          <g className="hf-eye"><ellipse className="hf-white" cx="100" cy="82" rx="11" ry="12"/><g className="hf-pupil"><circle className="hf-dark" cx="100" cy="83" r="7"/><circle className="hf-white" cx="103" cy="80" r="2.4"/></g></g>
          <g className="hf-eye"><ellipse className="hf-white" cx="140" cy="82" rx="11" ry="12"/><g className="hf-pupil"><circle className="hf-dark" cx="140" cy="83" r="7"/><circle className="hf-white" cx="143" cy="80" r="2.4"/></g></g>
          <path className="hf-line hf-happy hf-move" d="M90 86q10-12 20 0M130 86q10-12 20 0"/>
          <path className="hf-line hf-brows hf-move" d="M89 68l19-7M151 68l-19-7"/>
          <path className="hf-ink hf-dark" d="M112 99h16l-8 8Z"/>
          <path className="hf-line hf-smile hf-move" d="M120 107v5q-6 6-12 1M120 112q6 6 12 1"/>
          <path className="hf-ink hf-dark hf-joy hf-move" d="M108 111h24q-2 14-12 14t-12-14Z"/>
          <path className="hf-line hf-worry hf-move" d="M110 120q10-9 20 0"/>
        </g>
        <g transform="translate(92 140)"><g className="hf-arm hf-arm--l">
          <rect className="hf-limb hf-ink hf-blue" x="-10" y="-4" width="20" height="42" rx="10"/>
          <g className="hf-paw"><circle className="hf-ink hf-deep" r="13"/><circle className="hf-cyan" r="4"/></g>
        </g></g>
        <g transform="translate(148 140)"><g className="hf-arm hf-arm--r">
          <rect className="hf-limb hf-ink hf-blue" x="-10" y="-4" width="20" height="42" rx="10"/>
          <g className="hf-paw"><circle className="hf-ink hf-deep" r="13"/><circle className="hf-cyan" r="4"/></g>
        </g></g>
      </g>
    </g>
  </svg>
}
