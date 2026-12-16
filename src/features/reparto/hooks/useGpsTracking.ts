import { useEffect, useRef, useState } from 'react'
import { ApiError } from '@/shared/api'
import { repartoApi } from '../api/reparto.api'
import { geolocationErrorMessage } from '../utils/geolocation'
import {
  loadLastAttempt,
  saveLastAttempt,
  shouldSendPosition,
  type PositionSample,
} from '../utils/tracking'

export type TrackingStatus = 'idle' | 'starting' | 'tracking' | 'denied' | 'unavailable' | 'unsupported'

export interface SentPosition {
  lat: number
  lng: number
  speed: number | null
  at: string
}

const PERMISSION_DENIED = 1
const POSITION_UNAVAILABLE = 2

// Sigue la posición del dispositivo y la envía a la API mientras `deliveryId` no sea null.
// - Cambiar `attempt` reinicia el seguimiento (reintentar tras un error de permisos o GPS).
// - El último intento se guarda en sessionStorage: reanudar o recargar no duplica envíos.
// - Tras un fallo, el intervalo entre intentos se duplica (ver sendIntervalMs).
// - `onSent` se llama con cada posición enviada con éxito.
export function useGpsTracking(
  deliveryId: string | null,
  attempt: number,
  onSent?: (position: SentPosition) => void,
) {
  const [status, setStatus] = useState<TrackingStatus>('idle')
  const [message, setMessage] = useState<string | null>(null)
  const [sendError, setSendError] = useState<string | null>(null)
  const [sent, setSent] = useState(0)
  const [speedKmh, setSpeedKmh] = useState<number | null>(null)
  const [firstPoint, setFirstPoint] = useState<{ lat: number; lng: number } | null>(null)

  const onSentRef = useRef(onSent)
  useEffect(() => {
    onSentRef.current = onSent
  })

  useEffect(() => {
    if (!deliveryId) {
      setStatus('idle')
      setMessage(null)
      setSendError(null)
      setFirstPoint(null)
      return
    }
    if (!('geolocation' in navigator)) {
      setStatus('unsupported')
      setMessage('Este dispositivo no permite obtener la ubicación.')
      return
    }

    let cancelled = false
    let inFlight = false
    let failures = 0
    let lastAttempt: PositionSample | null = loadLastAttempt(deliveryId)
    setStatus('starting')
    setMessage(null)
    setSendError(null)
    setFirstPoint(null)

    const watchId = navigator.geolocation.watchPosition(
      async (position) => {
        const sample: PositionSample = {
          lat: position.coords.latitude,
          lng: position.coords.longitude,
          timestamp: position.timestamp,
          accuracy: position.coords.accuracy,
        }
        const speed =
          typeof position.coords.speed === 'number' &&
          Number.isFinite(position.coords.speed) &&
          position.coords.speed >= 0
            ? position.coords.speed
            : null
        setStatus('tracking')
        setMessage(null)
        setSpeedKmh(speed === null ? null : speed * 3.6)
        setFirstPoint((current) => current ?? { lat: sample.lat, lng: sample.lng })

        if (inFlight || !shouldSendPosition(lastAttempt, sample, failures)) return
        inFlight = true
        lastAttempt = sample
        saveLastAttempt(deliveryId, sample)
        try {
          await repartoApi.addPosition(deliveryId, { lat: sample.lat, lng: sample.lng, speed })
          failures = 0
          if (!cancelled) {
            setSent((count) => count + 1)
            setSendError(null)
            onSentRef.current?.({
              lat: sample.lat,
              lng: sample.lng,
              speed,
              at: new Date(sample.timestamp).toISOString(),
            })
          }
        } catch (err) {
          failures++
          if (!cancelled) {
            setSendError(
              err instanceof ApiError ? err.message : 'No se pudo enviar la posición. Se reintentará.',
            )
          }
        } finally {
          inFlight = false
        }
      },
      (error) => {
        if (cancelled) return
        setMessage(geolocationErrorMessage(error.code))
        if (error.code === PERMISSION_DENIED) setStatus('denied')
        else if (error.code === POSITION_UNAVAILABLE) setStatus('unavailable')
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 },
    )

    return () => {
      cancelled = true
      navigator.geolocation.clearWatch(watchId)
    }
  }, [deliveryId, attempt])

  return { status, message, sendError, sent, speedKmh, firstPoint }
}
