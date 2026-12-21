import type { Location } from '@/features/tienda/components/LocationPicker'

// Geocodificación inversa con Nominatim (OpenStreetMap): de coordenadas a "calle altura".
// La localidad no va: el municipio ya se muestra aparte.
// Sus reglas de uso piden como máximo una consulta por segundo: se consulta solo al marcar el mapa.
const NOMINATIM_URL = 'https://nominatim.openstreetmap.org/reverse'

interface NominatimAddress {
  road?: string
  pedestrian?: string
  house_number?: string
  neighbourhood?: string
  suburb?: string
}

// "Belgrano 99". Sin calle, el barrio si lo hay.
export function formatAddress(address: NominatimAddress): string | null {
  const street = address.road ?? address.pedestrian
  if (street) return [street, address.house_number].filter(Boolean).join(' ')
  return address.neighbourhood ?? address.suburb ?? null
}

// Dirección aproximada del punto, o null si no se encontró o el servicio no respondió.
export async function reverseGeocode(point: Location, signal?: AbortSignal): Promise<string | null> {
  const params = new URLSearchParams({
    lat: String(point.lat),
    lon: String(point.lng),
    format: 'jsonv2',
    zoom: '18',
    addressdetails: '1',
    'accept-language': 'es',
  })
  try {
    const response = await fetch(`${NOMINATIM_URL}?${params}`, { signal })
    if (!response.ok) return null
    const data = (await response.json()) as { address?: NominatimAddress }
    return data.address ? formatAddress(data.address) : null
  } catch {
    return null
  }
}
