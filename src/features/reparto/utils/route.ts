import { distanceKm, isValidPoint } from './proximity'

export interface RoutePosition {
  lat: number
  lng: number
  at: string | number | Date
}

// Por encima de esta velocidad entre dos lecturas se considera un salto de GPS imposible.
export const MAX_PLAUSIBLE_SPEED_KMH = 200
// Movimientos menores a esta distancia respecto del último punto contado se toman como ruido
// del GPS (vehículo quieto) y no suman kilómetros.
export const MIN_STEP_KM = 0.015
// Si esta cantidad de lecturas seguidas son imposibles respecto del punto actual pero coherentes
// entre sí, el punto actual era el atípico: se vuelve a anclar el recorrido en la nueva zona.
export const REANCHOR_AFTER = 3

export interface RouteSummary {
  km: number
  used: number // lecturas válidas que cuentan para el recorrido
  discarded: number // lecturas inválidas o saltos imposibles
}

interface Reading {
  lat: number
  lng: number
  time: number
}

function plausible(a: Reading, b: Reading): boolean {
  const step = distanceKm(a, b) as number
  const hours = (b.time - a.time) / 3_600_000
  return hours > 0 ? step / hours <= MAX_PLAUSIBLE_SPEED_KMH : step <= 0.05
}

// Kilómetros recorridos sumando las distancias entre posiciones consecutivas (ordenadas por hora).
// Descarta coordenadas inválidas y saltos imposibles, ignora el ruido de un vehículo quieto
// y se recupera si la primera lectura (o una racha) era atípica.
export function routeDistanceKm(positions: readonly RoutePosition[]): RouteSummary {
  const sorted = [...positions]
    .map((position) => ({ lat: position.lat, lng: position.lng, time: new Date(position.at).getTime() }))
    .sort((a, b) => a.time - b.time)

  let km = 0
  let used = 0
  let discarded = 0
  let anchor: Reading | null = null
  let suspects: Reading[] = []

  for (const reading of sorted) {
    if (!isValidPoint(reading) || !Number.isFinite(reading.time)) {
      discarded++
      continue
    }
    if (!anchor) {
      anchor = reading
      used++
      continue
    }
    if (plausible(anchor, reading)) {
      suspects = []
      used++
      const step = distanceKm(anchor, reading) as number
      if (step >= MIN_STEP_KM) {
        km += step
        anchor = reading
      }
      continue
    }

    const previous = suspects[suspects.length - 1]
    suspects = previous && plausible(previous, reading) ? [...suspects, reading] : [reading]
    if (suspects.length >= REANCHOR_AFTER) {
      anchor = reading
      used++
      suspects = []
    } else {
      discarded++
    }
  }

  return { km, used, discarded }
}

export function formatDistanceKm(km: number): string {
  return km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(1)} km`
}
