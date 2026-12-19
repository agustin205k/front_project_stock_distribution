import { useEffect, useRef } from 'react'
import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import type { LatestPosition } from '../types'
import './DeliveryClientsMap.css'
import './TruckTracking.css'

const DEFAULT_CENTER: [number, number] = [-26.8241, -65.2226]
const DEFAULT_ZOOM = 13
const FOLLOW_ZOOM = 15

type Props = {
  position: LatestPosition | null
  stale: boolean
}

function truckIcon(stale: boolean) {
  return L.divIcon({
    className: stale ? 'truck-marker truck-marker-stale' : 'truck-marker',
    html: '<span>🚚</span>',
    iconSize: [34, 34],
    iconAnchor: [17, 17],
    popupAnchor: [0, -17],
  })
}

// Centra el mapa en el camión la primera vez que aparece y después solo lo acompaña si se sale
// de la vista, sin deshacer el zoom ni el desplazamiento que haya hecho el usuario.
function FollowTruck({ lat, lng }: { lat: number; lng: number }) {
  const map = useMap()
  const centered = useRef(false)
  useEffect(() => {
    if (!centered.current) {
      map.setView([lat, lng], FOLLOW_ZOOM)
      centered.current = true
    } else if (!map.getBounds().contains([lat, lng])) {
      map.panTo([lat, lng])
    }
  }, [map, lat, lng])
  return null
}

// Se monta con `key` = id del reparto para que cada camión seleccionado empiece centrado.
function TruckMap({ position, stale }: Props) {
  return (
    <MapContainer center={DEFAULT_CENTER} zoom={DEFAULT_ZOOM} className="clients-map-canvas">
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      {position && (
        <>
          <FollowTruck lat={position.lat} lng={position.lng} />
          <Marker position={[position.lat, position.lng]} icon={truckIcon(stale)}>
            <Popup>
              {stale ? 'Última ubicación conocida' : 'Ubicación actual'}
              <br />
              {new Date(position.at).toLocaleTimeString()}
            </Popup>
          </Marker>
        </>
      )}
    </MapContainer>
  )
}

export default TruckMap
