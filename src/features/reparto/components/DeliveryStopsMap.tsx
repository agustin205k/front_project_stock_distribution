import { CircleMarker, MapContainer, Marker, Popup, TileLayer, Tooltip } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import type { ClientOrderSummary, PreviousVisit } from '../types'
import { ordersText, previousVisitText, stopClientId } from '../utils/clientStatus'
import { STOP_STATUS_LABELS, type OrderedStop } from '../utils/deliveryStops'
import { numberedIcon } from '../utils/mapIcons'
import { formatDistanceKm } from '../utils/route'
import FitBounds from './FitBounds'
import './DeliveryClientsMap.css'

const DEFAULT_CENTER: [number, number] = [-26.8241, -65.2226]
const DEFAULT_ZOOM = 13

type Props = {
  ordered: OrderedStop[]
  origin: { lat: number; lng: number } | null
  // Última visita completada de cada cliente en otro día, por id de cliente.
  visits?: ReadonlyMap<string, PreviousVisit>
  // Pedidos recientes de cada cliente, por id de cliente.
  orders?: ReadonlyMap<string, ClientOrderSummary>
}

// Mapa de las paradas de un reparto con el mismo orden y numeración que la lista.
// Las paradas completadas u omitidas se muestran como puntos grises sin número; las pospuestas
// («Volver más tarde») siguen numeradas, con otro color, para poder repasarlas.
function DeliveryStopsMap({ ordered, origin, visits, orders }: Props) {
  const located = ordered.filter((item) => item.point)
  const points = [
    ...located.map((item): [number, number] => [item.point!.lat, item.point!.lng]),
    ...(origin ? [[origin.lat, origin.lng] as [number, number]] : []),
  ]

  return (
    <MapContainer center={DEFAULT_CENTER} zoom={DEFAULT_ZOOM} className="clients-map-canvas">
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <FitBounds points={points} />
      {origin && (
        <CircleMarker
          center={[origin.lat, origin.lng]}
          radius={7}
          pathOptions={{ color: '#107317', fillOpacity: 0.9 }}
        >
          <Tooltip>Punto de partida</Tooltip>
        </CircleMarker>
      )}
      {located.map(({ stop, number, distanceKm, point, revisit }) => {
        const client = typeof stop.client === 'string' ? null : stop.client
        const name = client?.name ?? 'Cliente'
        const previousVisit = visits?.get(stopClientId(stop))
        const clientOrders = orders?.get(stopClientId(stop))
        if (number === null) {
          return (
            <CircleMarker
              key={stop._id}
              center={[point!.lat, point!.lng]}
              radius={6}
              pathOptions={{ color: '#506672', fillOpacity: 0.6 }}
            >
              <Tooltip>
                {name} · {STOP_STATUS_LABELS[stop.status]}
                {clientOrders && ` · ${ordersText(clientOrders)}`}
              </Tooltip>
            </CircleMarker>
          )
        }
        return (
          <Marker key={stop._id} position={[point!.lat, point!.lng]} icon={numberedIcon(number, revisit, !!clientOrders)}>
            <Popup>
              <strong>
                {number}. {name}
              </strong>
              {revisit && (
                <>
                  <br />
                  Para repasar: volver más tarde
                </>
              )}
              <br />
              {client?.address ?? 'Sin dirección'}
              {previousVisit && (
                <>
                  <br />⚠ {previousVisitText(previousVisit)}
                </>
              )}
              {clientOrders && (
                <>
                  <br />🛒 {ordersText(clientOrders)}
                </>
              )}
              {distanceKm !== null && (
                <>
                  <br />
                  {formatDistanceKm(distanceKm)} desde el punto anterior
                </>
              )}
            </Popup>
          </Marker>
        )
      })}
    </MapContainer>
  )
}

export default DeliveryStopsMap
