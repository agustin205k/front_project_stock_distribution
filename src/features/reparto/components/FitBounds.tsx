import { useEffect } from 'react'
import L from 'leaflet'
import { useMap } from 'react-leaflet'

// Ajusta el mapa para que se vean todos los puntos. Solo se reajusta cuando los puntos
// cambian de verdad, no en cada render, para no deshacer el zoom que hizo el usuario.
function FitBounds({ points }: { points: [number, number][] }) {
  const map = useMap()
  const key = JSON.stringify(points)

  useEffect(() => {
    const current = JSON.parse(key) as [number, number][]
    if (current.length === 0) return
    map.fitBounds(L.latLngBounds(current), { padding: [32, 32], maxZoom: 16 })
  }, [map, key])

  return null
}

export default FitBounds
