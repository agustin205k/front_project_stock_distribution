import { useEffect, useRef, useState } from 'react'
import { MapContainer, Marker, TileLayer, useMapEvents } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png'
import markerIcon from 'leaflet/dist/images/marker-icon.png'
import markerShadow from 'leaflet/dist/images/marker-shadow.png'
import { reverseGeocode } from '../../../shared/utils/geocode'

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

export type StoreLocation = { lat: number; lng: number }

type StoreLocationPickerProps = {
  value: StoreLocation | null
  onChange: (value: StoreLocation | null) => void
  onAddressChange?: (address: string) => void
}

function ClickHandler({ onChange }: { onChange: (value: StoreLocation) => void }) {
  useMapEvents({
    click(event) {
      onChange({ lat: event.latlng.lat, lng: event.latlng.lng })
    },
  })

  return null
}

function StoreLocationPicker({ value, onChange, onAddressChange }: StoreLocationPickerProps) {
  const [address, setAddress] = useState<string | null>(null)
  const [status, setStatus] = useState<'idle' | 'searching' | 'error'>('idle')
  const requestId = useRef(0)

  useEffect(() => {
    if (!value) {
      setAddress(null)
      setStatus('idle')
      return
    }

    const current = ++requestId.current
    setStatus('searching')

    reverseGeocode(value.lat, value.lng).then((resolved) => {
      if (current !== requestId.current) return

      if (resolved) {
        setAddress(resolved)
        setStatus('idle')
        onAddressChange?.(resolved)
      } else {
        setAddress(null)
        setStatus('error')
      }
    })
  }, [value, onAddressChange])

  return (
    <div className="store-location">
      <p className="store-location-hint">Tocá el mapa para marcar la ubicación de entrega.</p>
      <MapContainer
        center={value ? [value.lat, value.lng] : DEFAULT_CENTER}
        zoom={DEFAULT_ZOOM}
        className="store-map"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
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
      {value && (
        <div className="store-location-address">
          <span>
            {status === 'searching' && 'Buscando la dirección…'}
            {status === 'error' &&
              'No se pudo obtener la dirección del mapa. Escribila en el campo Dirección.'}
            {status === 'idle' && address}
          </span>
          <button type="button" className="store-location-clear" onClick={() => onChange(null)}>
            Quitar ubicación
          </button>
        </div>
      )}
    </div>
  )
}

export default StoreLocationPicker
