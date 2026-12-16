import { useCallback, useState } from 'react'
import { getCurrentPoint } from '../utils/geolocation'

// Punto de partida del recorrido (ubicación del dispositivo), compartido por el mapa de
// clientes del día y el de paradas del reparto.
export function useOrigin() {
  const [origin, setOrigin] = useState<{ lat: number; lng: number } | null>(null)
  const [locating, setLocating] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const locate = useCallback(async () => {
    setLocating(true)
    setError(null)
    try {
      setOrigin(await getCurrentPoint())
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo obtener la ubicación')
    } finally {
      setLocating(false)
    }
  }, [])

  const clear = useCallback(() => setOrigin(null), [])

  return { origin, locating, error, locate, clear, adopt: setOrigin }
}
