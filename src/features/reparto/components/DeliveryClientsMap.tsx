import { useCallback, useEffect, useState } from 'react'
import { CircleMarker, MapContainer, Marker, Popup, TileLayer, Tooltip } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import { ApiError } from '@/shared/api'
import { clientesApi } from '@/features/clientes/api/clientes.api'
import type { Client, Zone } from '@/features/clientes/types'
import {
  availableDays,
  clientsForZones,
  dayFromDate,
  hasCoordinates,
  zonesForDay,
  type DeliveryDay,
} from '../utils/deliveryClients'
import { useOrigin } from '../hooks/useOrigin'
import { distanceKm, isValidPoint, sortByProximity } from '../utils/proximity'
import { numberedIcon } from '../utils/mapIcons'
import { formatDistanceKm } from '../utils/route'
import FitBounds from './FitBounds'
import './DeliveryClientsMap.css'

const DEFAULT_CENTER: [number, number] = [-26.8241, -65.2226]
const DEFAULT_ZOOM = 13

function DeliveryClientsMap() {
  const [clients, setClients] = useState<Client[]>([])
  const [zones, setZones] = useState<Zone[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selectedDay, setSelectedDay] = useState<DeliveryDay | null>(null)
  const [zoneId, setZoneId] = useState('')
  const { origin, locating, error: originError, locate: locateMe, clear: clearOrigin } = useOrigin()

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [clientList, zoneList] = await Promise.all([clientesApi.list(), clientesApi.listZones()])
      setClients(clientList)
      setZones(zoneList)
      setError(null)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudieron cargar los clientes')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  // Los días ofrecidos salen de la configuración de las zonas. Si hoy no es un día de reparto,
  // se muestra el primero disponible.
  const days = availableDays(zones)
  const dayValues = days.map((item) => item.value)
  const day: DeliveryDay =
    selectedDay && dayValues.includes(selectedDay)
      ? selectedDay
      : (dayFromDate(new Date(), dayValues) ?? dayValues[0])

  const dayZones = zonesForDay(zones, day)
  const selectedZones = zoneId ? dayZones.filter((zone) => zone._id === zoneId) : dayZones
  const dayClients = clientsForZones(
    clients,
    selectedZones.map((zone) => zone._id),
  )
  const mapped = dayClients.filter(hasCoordinates)
  const unmapped = dayClients.filter((client) => !hasCoordinates(client))

  // Paradas por cercanía: desde el origen si existe; si no, desde la primera con coordenadas.
  const ordered = sortByProximity(mapped, (client) => client, origin)
  const legs = ordered.map((client, index) =>
    isValidPoint(origin) ? distanceKm(index === 0 ? origin : ordered[index - 1], client) : null,
  )
  // Cada `Zone` es la configuración de reparto de un municipio y guarda un punto interior del
  // municipio (lat/lng). Acá se marca ese punto; los clientes (marcadores) son lo que delimita
  // visualmente el recorrido.
  const zoneCenters = selectedZones.flatMap((zone) =>
    isValidPoint(zone)
      ? [{ _id: zone._id, name: zone.name, color: zone.color, lat: zone.lat, lng: zone.lng }]
      : [],
  )
  const points = [
    ...ordered.map((client): [number, number] => [client.lat, client.lng]),
    ...(isValidPoint(origin) ? [[origin.lat, origin.lng] as [number, number]] : []),
  ]

  function changeDay(next: DeliveryDay) {
    setSelectedDay(next)
    setZoneId('')
  }

  return (
    <section className="clients-map">
      <h2>Clientes del día</h2>

      <div className="clients-map-filters">
        <label>
          Día de reparto
          <select value={day} onChange={(event) => changeDay(event.target.value as DeliveryDay)}>
            {days.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Municipio
          <select value={zoneId} onChange={(event) => setZoneId(event.target.value)}>
            <option value="">Todos los municipios del día</option>
            {dayZones.map((zone) => (
              <option key={zone._id} value={zone._id}>
                {zone.name}
              </option>
            ))}
          </select>
        </label>
        <div className="clients-map-origin">
          {origin ? (
            <button type="button" onClick={clearOrigin}>
              Quitar punto de partida
            </button>
          ) : (
            <button type="button" onClick={locateMe} disabled={locating}>
              {locating ? 'Buscando ubicación…' : 'Usar mi ubicación como punto de partida'}
            </button>
          )}
        </div>
      </div>

      {originError && <p className="alert">{originError}</p>}

      {error && (
        <p className="alert">
          {error}{' '}
          <button type="button" onClick={load}>
            Reintentar
          </button>
        </p>
      )}

      {loading ? (
        <p className="page-loading">Cargando clientes…</p>
      ) : error ? null : zones.length === 0 ? (
        <p className="empty">Todavía no hay municipios con días de reparto. Un administrador debe cargarlos en Clientes.</p>
      ) : dayZones.length === 0 ? (
        <p className="empty">No hay municipios con reparto este día.</p>
      ) : dayClients.length === 0 ? (
        <p className="empty">No hay clientes activos en los municipios de este día.</p>
      ) : (
        <>
          <p className="clients-map-summary">
            {mapped.length} de {dayClients.length} clientes ubicados en el mapa
            {isValidPoint(origin) ? ' · ordenados desde tu ubicación' : ' · sin punto de partida'}
          </p>
          <MapContainer center={DEFAULT_CENTER} zoom={DEFAULT_ZOOM} className="clients-map-canvas">
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            <FitBounds points={points} />
            {zoneCenters.map((zone) => (
              <CircleMarker
                key={zone._id}
                center={[zone.lat, zone.lng]}
                radius={8}
                pathOptions={{ color: zone.color ?? '#15618f', fillOpacity: 0.4 }}
              >
                <Tooltip>Centro del municipio {zone.name}</Tooltip>
              </CircleMarker>
            ))}
            {isValidPoint(origin) && (
              <CircleMarker
                center={[origin.lat, origin.lng]}
                radius={7}
                pathOptions={{ color: '#107317', fillOpacity: 0.9 }}
              >
                <Tooltip>Punto de partida</Tooltip>
              </CircleMarker>
            )}
            {ordered.map((client, index) => (
              <Marker key={client._id} position={[client.lat, client.lng]} icon={numberedIcon(index + 1)}>
                <Popup>
                  <strong>
                    {index + 1}. {client.name}
                  </strong>
                  <br />
                  {client.address ?? 'Sin dirección'}
                  {client.phone && (
                    <>
                      <br />
                      {client.phone}
                    </>
                  )}
                  {client.zone && (
                    <>
                      <br />
                      Municipio: {client.zone.name}
                    </>
                  )}
                  {legs[index] !== null && (
                    <>
                      <br />
                      {formatDistanceKm(legs[index])} desde la parada anterior
                    </>
                  )}
                </Popup>
              </Marker>
            ))}
          </MapContainer>

          {ordered.length > 0 && (
            <ol className="clients-map-stops">
              {ordered.map((client, index) => (
                <li key={client._id}>
                  <span className="clients-map-order">{index + 1}</span>
                  <div>
                    <strong>{client.name}</strong>
                    <span>{client.address ?? 'Sin dirección'}</span>
                  </div>
                  {legs[index] !== null && (
                    <span className="clients-map-distance">{formatDistanceKm(legs[index])}</span>
                  )}
                </li>
              ))}
            </ol>
          )}

          {unmapped.length > 0 && (
            <div className="clients-map-missing">
              <h3>Sin ubicación ({unmapped.length})</h3>
              <ul>
                {unmapped.map((client) => (
                  <li key={client._id}>
                    <strong>{client.name}</strong>
                    <span>{client.address ?? 'Sin dirección'}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </section>
  )
}

export default DeliveryClientsMap
