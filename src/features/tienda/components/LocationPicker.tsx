import type { ReactNode } from 'react'
import { MapContainer, Marker, TileLayer, useMapEvents } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png'
import markerIcon from 'leaflet/dist/images/marker-icon.png'
import markerShadow from 'leaflet/dist/images/marker-shadow.png'

const locationIcon = L.icon({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  tooltipAnchor: [16, -28],
  shadowSize: [41, 41],
})

const DEFAULT_CENTER: [number, number] = [-26.8241, -65.2226]
const DEFAULT_ZOOM = 13

export type Location = { lat: number; lng: number }

type LocationPickerProps = {
  value: Location | null
  onChange: (value: Location | null) => void
  hint?: string
  // Capas extra dentro del mapa, por ejemplo los límites de los departamentos.
  children?: ReactNode
  // Texto debajo del mapa y arriba de las coordenadas, por ejemplo el lugar elegido.
  details?: ReactNode
}

function ClickHandler({ onChange }: { onChange: (value: Location) => void }) {
  useMapEvents({
    click(event) {
      onChange({ lat: event.latlng.lat, lng: event.latlng.lng })
    },
  })

  return null
}

export function LocationPicker({
  value,
  onChange,
  hint = 'Tocá el mapa para marcar la ubicación de entrega.',
  children,
  details,
}: LocationPickerProps) {
  return (
    <div className="store-location">
      <p className="store-location-hint">{hint}</p>
      <MapContainer
        center={value ? [value.lat, value.lng] : DEFAULT_CENTER}
        zoom={DEFAULT_ZOOM}
        className="store-map"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {children}
        <ClickHandler onChange={onChange} />
        {value && (
          <Marker
            position={[value.lat, value.lng]}
            icon={locationIcon}
            draggable
            eventHandlers={{
              dragend(event) {
                const marker = event.target as L.Marker
                const latlng = marker.getLatLng()
                onChange({ lat: latlng.lat, lng: latlng.lng })
              },
            }}
          />
        )}
      </MapContainer>
      {details}
      {value && (
        <div className="store-location-coords">
          <span>
            {value.lat.toFixed(6)}, {value.lng.toFixed(6)}
          </span>
          <button type="button" className="store-location-clear" onClick={() => onChange(null)}>
            Quitar ubicación
          </button>
        </div>
      )}
    </div>
  )
}
