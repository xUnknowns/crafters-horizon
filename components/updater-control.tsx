'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { isTauri } from '@tauri-apps/api/core'
import { relaunch } from '@tauri-apps/plugin-process'
import { ArrowDownToLine, RefreshCw } from 'lucide-react'

type Props = { locale: 'en' | 'es' | 'pt-BR'; autoCheck?: boolean }

export function UpdaterControl({ locale, autoCheck = false }: Props) {
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('')
  const checked = useRef(false)
  const text = locale === 'es'
    ? { check: 'Buscar actualizaciones', checking: 'Buscando actualizaciones…', latest: 'La aplicación está actualizada.', available: 'Hay una actualización disponible. ¿Descargar e instalar ahora?', failed: 'No se pudo buscar o instalar la actualización.', installing: 'Descargando e instalando…' }
    : locale === 'pt-BR'
      ? { check: 'Buscar atualizações', checking: 'Buscando atualizações…', latest: 'O aplicativo está atualizado.', available: 'Há uma atualização disponível. Deseja baixá-la e instalá-la agora?', failed: 'Não foi possível buscar ou instalar a atualização.', installing: 'Baixando e instalando…' }
      : { check: 'Check for updates', checking: 'Checking for updates…', latest: 'The application is up to date.', available: 'An update is available. Download and install it now?', failed: 'Could not check for or install the update.', installing: 'Downloading and installing…' }

  const check = useCallback(async (notify: boolean) => {
    if (!isTauri() || busy) return
    setBusy(true)
    setStatus(text.checking)
    try {
      const { check: checkForUpdate } = await import('@tauri-apps/plugin-updater')
      const update = await checkForUpdate()
      if (!update) {
        setStatus(notify ? text.latest : '')
        return
      }
      if (!window.confirm(`${text.available}\n\n${update.version}`)) { setStatus(''); return }
      setStatus(text.installing)
      await update.downloadAndInstall()
      await relaunch()
    } catch {
      setStatus(text.failed)
    } finally { setBusy(false) }
  }, [busy, text.available, text.checking, text.failed, text.installing, text.latest])
  const Icon = busy ? RefreshCw : ArrowDownToLine

  useEffect(() => {
    if (autoCheck && !checked.current && isTauri()) {
      checked.current = true
      void check(false)
    }
  }, [autoCheck, check])

  return <div className="flex flex-wrap items-center gap-3">
    <button type="button" disabled={!isTauri() || busy} onClick={() => void check(true)} className="inline-flex h-10 items-center gap-2 rounded-xl border border-border px-3 text-sm font-medium disabled:opacity-60"><Icon size={15} className={busy ? 'animate-spin' : ''}/>{busy ? text.checking : text.check}</button>
    {status && <span role="status" className="text-xs text-muted-foreground">{status}</span>}
  </div>
}
