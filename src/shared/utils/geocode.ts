const NOMINATIM_REVERSE_URL = 'https://nominatim.openstreetmap.org/reverse'

type ReverseResponse = {
  display_name?: string
}

export async function reverseGeocode(lat: number, lng: number): Promise<string | null> {
  try {
    const params = new URLSearchParams({
      format: 'jsonv2',
      lat: String(lat),
      lon: String(lng),
      zoom: '18',
      'accept-language': 'es',
    })

    const response = await fetch(`${NOMINATIM_REVERSE_URL}?${params.toString()}`)
    if (!response.ok) return null

    const data = (await response.json()) as ReverseResponse
    const displayName = data.display_name?.trim()

    return displayName || null
  } catch {
    return null
  }
}
