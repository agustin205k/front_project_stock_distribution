export type Point = { lat?: number | null; lng?: number | null }

const EARTH_RADIUS_KM = 6371

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180
}

export function isValidPoint(point: Point | null | undefined): point is { lat: number; lng: number } {
  if (!point) return false
  const { lat, lng } = point
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lng) <= 180
  )
}

// Distancia en kilómetros sobre la superficie terrestre (fórmula de Haversine).
// Devuelve null si alguna de las coordenadas no es válida.
export function distanceKm(a: Point | null | undefined, b: Point | null | undefined): number | null {
  if (!isValidPoint(a) || !isValidPoint(b)) return null

  const dLat = toRadians(b.lat - a.lat)
  const dLng = toRadians(b.lng - a.lng)
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(a.lat)) * Math.cos(toRadians(b.lat)) * Math.sin(dLng / 2) ** 2

  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)))
}

// Ordena por vecino más cercano: parte del origen, elige la parada más próxima, luego la más
// próxima a esa, y así hasta terminar. Las paradas sin coordenadas válidas van al final y
// conservan su orden relativo. Si el origen no es válido, se parte de la primera parada
// con coordenadas válidas. No modifica la lista recibida.
export function sortByProximity<T>(
  items: readonly T[],
  getPoint: (item: T) => Point | null | undefined,
  origin?: Point | null,
): T[] {
  const located: { item: T; lat: number; lng: number }[] = []
  const unlocated: T[] = []

  for (const item of items) {
    const point = getPoint(item)
    if (isValidPoint(point)) {
      located.push({ item, lat: point.lat, lng: point.lng })
    } else {
      unlocated.push(item)
    }
  }

  const ordered: T[] = []
  let current: Point | null = isValidPoint(origin) ? origin : null

  while (located.length > 0) {
    let nearest = 0
    if (current) {
      let best = Infinity
      for (let i = 0; i < located.length; i++) {
        const d = distanceKm(current, located[i]) as number
        // Con empate gana la parada que venía primero en la lista.
        if (d < best) {
          best = d
          nearest = i
        }
      }
    }
    const [next] = located.splice(nearest, 1)
    ordered.push(next.item)
    current = next
  }

  return [...ordered, ...unlocated]
}
