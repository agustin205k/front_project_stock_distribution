import { useEffect, useState } from 'react'
import { repartoApi } from '../api/reparto.api'
import type { LatestPosition } from '../types'
import { LIVE_POLL_MS } from '../utils/liveTracking'

type Options = {
  // El polling solo corre mientras esté activo (reparto seleccionado y EN_RUTA).
  enabled: boolean
  intervalMs?: number
}

// Consulta periódicamente la última posición GPS de un reparto. Se detiene al desactivarse,
// al cambiar de reparto o al desmontar la pantalla, y descarta respuestas que llegan tarde.
export function useLatestPosition(deliveryId: string | null, { enabled, intervalMs = LIVE_POLL_MS }: Options) {
  const [position, setPosition] = useState<LatestPosition | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [checkedAt, setCheckedAt] = useState<number | null>(null)

  useEffect(() => {
    setPosition(null)
    setError(null)
    setCheckedAt(null)
    if (!deliveryId || !enabled) {
      setLoading(false)
      return
    }

    // Se marca al limpiar el efecto: las respuestas pendientes de esta ejecución se ignoran.
    let cancelled = false

    async function fetchLatest(id: string) {
      try {
        const latest = await repartoApi.getLatestPosition(id)
        if (cancelled) return
        setPosition(latest)
        setError(null)
      } catch (err) {
        if (cancelled) return
        setError(err instanceof Error ? err.message : 'No se pudo obtener la ubicación')
      } finally {
        if (!cancelled) {
          setCheckedAt(Date.now())
          setLoading(false)
        }
      }
    }

    setLoading(true)
    void fetchLatest(deliveryId)
    const timer = window.setInterval(() => void fetchLatest(deliveryId), intervalMs)
    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [deliveryId, enabled, intervalMs])

  return { position, loading, error, checkedAt }
}
