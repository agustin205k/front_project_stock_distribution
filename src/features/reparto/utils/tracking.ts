import { isValidPoint } from './proximity'

export interface PositionSample {
  lat: number
  lng: number
  timestamp: number // milisegundos, como GeolocationPosition.timestamp
  accuracy?: number | null // metros
}

export const MIN_SEND_INTERVAL_MS = 10_000
export const MAX_SEND_INTERVAL_MS = 120_000
export const MAX_ACCURACY_METERS = 100

// Intervalo mínimo entre intentos de envío: 10 s, y se duplica con cada fallo consecutivo
// (20 s, 40 s...) hasta 2 minutos, para no insistir cuando el servidor no responde.
export function sendIntervalMs(failures: number): number {
  return Math.min(MIN_SEND_INTERVAL_MS * 2 ** Math.max(0, failures), MAX_SEND_INTERVAL_MS)
}

// Decide si una lectura de GPS debe enviarse. `lastAttempt` es el último intento, haya
// salido bien o mal: así un fallo también cuenta para el intervalo.
export function shouldSendPosition(
  lastAttempt: PositionSample | null,
  next: PositionSample,
  failures = 0,
): boolean {
  if (!isValidPoint(next) || !Number.isFinite(next.timestamp)) return false
  if (typeof next.accuracy === 'number' && next.accuracy > MAX_ACCURACY_METERS) return false
  if (!lastAttempt) return true
  if (next.timestamp <= lastAttempt.timestamp) return false
  return next.timestamp - lastAttempt.timestamp >= sendIntervalMs(failures)
}

// Solo el chofer asignado al reparto puede iniciarlo y enviar su posición.
export function isAssignedDriver(
  driver: { _id: string } | string | null | undefined,
  userId: string | null | undefined,
): boolean {
  if (!driver || !userId) return false
  return (typeof driver === 'string' ? driver : driver._id) === userId
}

/* Obtener nombre del driver */

// --- Persistencia en la pestaña (sessionStorage) para reanudar tras recargar sin duplicar envíos.

type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

const ACTIVE_KEY = 'azahares_gps_active'
const lastAttemptKey = (deliveryId: string) => `azahares_gps_last_${deliveryId}`

function defaultStorage(): StorageLike | null {
  try {
    return typeof sessionStorage === 'undefined' ? null : sessionStorage
  } catch {
    return null
  }
}

export function saveActiveTracking(deliveryId: string, storage: StorageLike | null = defaultStorage()) {
  storage?.setItem(ACTIVE_KEY, deliveryId)
}

export function loadActiveTracking(storage: StorageLike | null = defaultStorage()): string | null {
  return storage?.getItem(ACTIVE_KEY) ?? null
}

export function clearActiveTracking(storage: StorageLike | null = defaultStorage()) {
  storage?.removeItem(ACTIVE_KEY)
}

export function saveLastAttempt(
  deliveryId: string,
  sample: PositionSample,
  storage: StorageLike | null = defaultStorage(),
) {
  storage?.setItem(lastAttemptKey(deliveryId), JSON.stringify(sample))
}

export function loadLastAttempt(
  deliveryId: string,
  storage: StorageLike | null = defaultStorage(),
): PositionSample | null {
  try {
    const raw = storage?.getItem(lastAttemptKey(deliveryId))
    if (!raw) return null
    const sample = JSON.parse(raw) as PositionSample
    return isValidPoint(sample) && Number.isFinite(sample.timestamp) ? sample : null
  } catch {
    return null
  }
}

export function clearLastAttempt(deliveryId: string, storage: StorageLike | null = defaultStorage()) {
  storage?.removeItem(lastAttemptKey(deliveryId))
}
