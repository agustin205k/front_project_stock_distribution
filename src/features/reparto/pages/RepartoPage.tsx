import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ApiError } from '@/shared/api'
import { useAuth } from '@/features/auth'
import { repartoApi } from '../api/reparto.api'
import AddClientToDelivery from '../components/AddClientToDelivery'
import DeliveryClientsMap from '../components/DeliveryClientsMap'
import DeliveryStopsMap from '../components/DeliveryStopsMap'
import DeliveryTrackingPanel from '../components/DeliveryTrackingPanel'
import StopContainersModal from '../components/StopContainersModal'
import { useClientStatus } from '../hooks/useClientStatus'
import { useGpsTracking } from '../hooks/useGpsTracking'
import { useOrigin } from '../hooks/useOrigin'
import type {
  Delivery,
  DeliveryStatus,
  DeliveryStop,
  GpsPosition,
  StopStatus,
} from '../types'
import { LOOKBACK_DAYS, ordersText, previousVisitText, stopClientId } from '../utils/clientStatus'
import { orderDeliveryStops, STOP_STATUS_LABELS } from '../utils/deliveryStops'
import { formatDistanceKm, routeDistanceKm } from '../utils/route'
import {
  clearActiveTracking,
  clearLastAttempt,
  isAssignedDriver,
  loadActiveTracking,
  saveActiveTracking,
} from '../utils/tracking'

// Cada cuánto se revisa si el reparto que se está siguiendo cambió de estado desde otro dispositivo.
const TRACKING_STATUS_POLL_MS = 30_000

function stopClientName(stop: DeliveryStop): { name: string; address?: string } {
  return typeof stop.client === 'string' ? { name: stop.client } : stop.client
}

function formatTime(iso?: string | null): string | null {
  if (!iso) return null
  const date = new Date(iso)
  return Number.isNaN(date.getTime())
    ? null
    : date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

// Hora en que se registró el resultado de la parada, según su estado.
function stopTimeNote(stop: DeliveryStop): string | null {
  if (stop.status === 'VISITADO' || stop.status === 'NO_COMPRO') {
    const time = formatTime(stop.visitedAt)
    return time ? `visita a las ${time}` : null
  }
  if (stop.status === 'VOLVER_MAS_TARDE') {
    const time = formatTime(stop.deferredAt)
    return time ? `pospuesta a las ${time}` : null
  }
  return null
}

function RepartoPage() {
  const { user } = useAuth()
  const [deliveries, setDeliveries] = useState<Delivery[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [stops, setStops] = useState<DeliveryStop[]>([])
  const [positions, setPositions] = useState<GpsPosition[]>([])
  // Reparto cuyo GPS se está enviando. `attempt` reinicia el seguimiento tras un error.
  const [trackingId, setTrackingId] = useState<string | null>(null)
  const [trackingAttempt, setTrackingAttempt] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  // Parada cuyos envases y productos prestados (entregados, devueltos, no devueltos) se registran.
  const [containersStop, setContainersStop] = useState<DeliveryStop | null>(null)

  const positionsRequest = useRef(0)
  const stopsRequest = useRef(0)
  const resumed = useRef(false)
  const adoptedOriginFor = useRef<string | null>(null)

  const { origin, locating, error: originError, locate, clear: clearOrigin, adopt } = useOrigin()

  // Cada posición enviada con éxito se agrega al recorrido en pantalla: no hace falta volver
  // a pedir toda la lista después de cada envío.
  const tracking = useGpsTracking(trackingId, trackingAttempt, (sent) => {
    if (trackingId && trackingId === selectedId) {
      setPositions((current) => [
        ...current,
        { _id: `local-${sent.at}`, delivery: trackingId, lat: sent.lat, lng: sent.lng, at: sent.at, speed: sent.speed },
      ])
    }
  })

  const startTracking = useCallback((id: string) => {
    saveActiveTracking(id)
    setTrackingId(id)
  }, [])

  const stopTracking = useCallback((id: string) => {
    clearActiveTracking()
    clearLastAttempt(id)
    setTrackingId(null)
  }, [])

  const loadDeliveries = useCallback(async () => {
    try {
      setDeliveries(await repartoApi.listDeliveries())
      setError(null)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudieron cargar los repartos')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadDeliveries()
  }, [loadDeliveries])

  // Tras recargar la página, retoma el GPS del reparto que esta pestaña estaba siguiendo,
  // siempre que siga en ruta y sea del usuario. El último intento guardado evita duplicados.
  useEffect(() => {
    if (resumed.current || deliveries.length === 0 || !user) return
    resumed.current = true
    const id = loadActiveTracking()
    if (!id) return
    const delivery = deliveries.find((item) => item._id === id)
    if (delivery && delivery.status === 'EN_RUTA' && isAssignedDriver(delivery.driver, user.id)) {
      startTracking(id)
    } else {
      clearActiveTracking()
    }
  }, [deliveries, user, startTracking])

  // Si el reparto seguido deja de estar en ruta (por ejemplo, se finalizó desde otro
  // dispositivo), se detiene el GPS.
  const trackedStatus = deliveries.find((delivery) => delivery._id === trackingId)?.status
  useEffect(() => {
    if (trackingId && deliveries.length > 0 && trackedStatus !== 'EN_RUTA') stopTracking(trackingId)
  }, [trackingId, trackedStatus, deliveries.length, stopTracking])

  // Mientras hay seguimiento, se revisa el estado de los repartos cada tanto.
  useEffect(() => {
    if (!trackingId) return
    const timer = setInterval(loadDeliveries, TRACKING_STATUS_POLL_MS)
    return () => clearInterval(timer)
  }, [trackingId, loadDeliveries])

  // Si no hay punto de partida, se toma la primera posición del GPS al iniciar el seguimiento
  // (una sola vez por seguimiento, para que el orden de las paradas no cambie mientras se maneja).
  useEffect(() => {
    if (trackingId && tracking.firstPoint && !origin && adoptedOriginFor.current !== trackingId) {
      adoptedOriginFor.current = trackingId
      adopt(tracking.firstPoint)
    }
  }, [trackingId, tracking.firstPoint, origin, adopt])

  const loadStops = useCallback(async (deliveryId: string) => {
    const request = ++stopsRequest.current
    try {
      const data = await repartoApi.listStops(deliveryId)
      if (request === stopsRequest.current) setStops(data)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudieron cargar las paradas')
    }
  }, [])

  // Solo se acepta la respuesta de la última solicitud: al cambiar rápido de reparto no se
  // muestra el recorrido de otro.
  const loadPositions = useCallback(async (deliveryId: string) => {
    const request = ++positionsRequest.current
    try {
      const data = await repartoApi.listPositions(deliveryId)
      if (request === positionsRequest.current) setPositions(data)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo cargar el recorrido')
    }
  }, [])

  // El recorrido se pide al elegir un reparto o cuando cambia su estado; no después de cada envío.
  const selectedStatus = deliveries.find((delivery) => delivery._id === selectedId)?.status
  useEffect(() => {
    if (selectedId) loadPositions(selectedId)
  }, [selectedId, selectedStatus, loadPositions])

  async function selectDelivery(id: string) {
    setSelectedId(id)
    setStops([])
    setPositions([])
    await loadStops(id)
  }

  async function changeDeliveryStatus(id: string, status: DeliveryStatus) {
    try {
      await repartoApi.updateStatus(id, status)
      await loadDeliveries()
      // Al iniciar se activa el GPS; al finalizar se detiene.
      if (status === 'EN_RUTA') {
        startTracking(id)
      } else if (trackingId === id) {
        stopTracking(id)
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo actualizar el reparto')
    }
  }

  async function changeStopStatus(stop: DeliveryStop, status: StopStatus) {
    try {
      await repartoApi.updateStopStatus(stop._id, status)
      // Al completar la visita se registran los envases que se dejaron y los que volvieron.
      if (status === 'VISITADO') setContainersStop(stop)
      if (selectedId) await loadStops(selectedId)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo actualizar la parada')
    }
  }

  const orderedStops = useMemo(() => orderDeliveryStops(stops, origin), [stops, origin])
  const stopClientIds = useMemo(() => stops.map(stopClientId), [stops])
  const clientStatus = useClientStatus(selectedId, stopClientIds)
  // Se pueden sumar clientes mientras el reparto no terminó: el administrador o el chofer asignado.
  const selectedDelivery = deliveries.find((delivery) => delivery._id === selectedId)
  const canAddClients =
    !!selectedDelivery &&
    (selectedDelivery.status === 'PLANIFICADO' || selectedDelivery.status === 'EN_RUTA') &&
    (user?.role === 'admin' || isAssignedDriver(selectedDelivery.driver, user?.id))
  const route = useMemo(() => routeDistanceKm(positions), [positions])
  const revisitCount = orderedStops.filter((item) => item.revisit).length
  const orderedClientsCount = stops.filter((stop) => clientStatus.orders.has(stopClientId(stop))).length
  const previousVisitCount = stops.filter((stop) => clientStatus.visits.has(stopClientId(stop))).length

  return (
    <section className="page">
      <header className="page-head">
        <h1>Reparto</h1>
        <p>Tus recorridos asignados</p>
      </header>

      <DeliveryClientsMap />

      {error && <p className="alert">{error}</p>}

      {trackingId && (
        <DeliveryTrackingPanel
          status={tracking.status}
          message={tracking.message}
          sendError={tracking.sendError}
          sent={tracking.sent}
          speedKmh={tracking.speedKmh}
          onRetry={() => setTrackingAttempt((attempt) => attempt + 1)}
        />
      )}

      {loading ? (
        <p className="page-loading">Cargando…</p>
      ) : deliveries.length === 0 ? (
        <p className="empty">No tenés repartos asignados todavía.</p>
      ) : (
        <div className="split">
          <ul className="delivery-list">
            {deliveries.map((delivery) => {
              // Solo el chofer asignado puede iniciar el reparto y enviar su GPS.
              const canTrack = isAssignedDriver(delivery.driver, user?.id)
              return (
                <li
                  key={delivery._id}
                  className={delivery._id === selectedId ? 'selected' : undefined}
                >
                  <button type="button" className="link" onClick={() => selectDelivery(delivery._id)}>
                    <strong>{new Date(delivery.date).toLocaleDateString()}</strong>
                    <strong>{typeof delivery.driver === 'object'
                  ? delivery.driver?.name
                  : undefined}</strong>
                    <span className={`badge badge-${delivery.status.toLowerCase()}`}>
                      {delivery.status}
                    </span>
                  </button>
                  <div className="delivery-actions">
                    {delivery.status === 'PLANIFICADO' && canTrack && (
                      <button
                        type="button"
                        onClick={() => changeDeliveryStatus(delivery._id, 'EN_RUTA')}
                      >
                        Iniciar reparto
                      </button>
                    )}
                    {delivery.status === 'EN_RUTA' && canTrack && trackingId !== delivery._id && (
                      <button type="button" onClick={() => startTracking(delivery._id)}>
                        Reanudar GPS
                      </button>
                    )}
                    {delivery.status === 'EN_RUTA' && (
                      <button
                        type="button"
                        onClick={() => changeDeliveryStatus(delivery._id, 'FINALIZADO')}
                      >
                        Finalizar
                      </button>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>

          <div className="stops">
            <h2>Paradas</h2>
            {selectedId && canAddClients && (
              <AddClientToDelivery
                deliveryId={selectedId}
                existingClientIds={stopClientIds}
                onAdded={() => loadStops(selectedId)}
              />
            )}
            {selectedId && positions.length > 0 && (
              <p className="clients-map-summary">
                Recorrido: {formatDistanceKm(route.km)} ({route.used} posiciones válidas)
              </p>
            )}
            {!selectedId ? (
              <p className="empty">Elegí un reparto para ver las paradas.</p>
            ) : stops.length === 0 ? (
              <p className="empty">Este reparto no tiene paradas.</p>
            ) : (
              <>
                <div className="clients-map-filters">
                  <div className="clients-map-origin">
                    {origin ? (
                      <button type="button" onClick={clearOrigin}>
                        Quitar punto de partida
                      </button>
                    ) : (
                      <button type="button" onClick={locate} disabled={locating}>
                        {locating ? 'Buscando ubicación…' : 'Usar mi ubicación como punto de partida'}
                      </button>
                    )}
                  </div>
                </div>
                {originError && <p className="alert">{originError}</p>}
                <p className="clients-map-summary">
                  {origin
                    ? 'Paradas pendientes ordenadas por cercanía desde tu punto de partida.'
                    : 'Sin punto de partida: se ordenan por cercanía a partir de la primera parada pendiente del plan, y no se muestran distancias.'}
                </p>
                {revisitCount > 0 && (
                  <p className="stops-revisit-summary" role="status">
                    {revisitCount === 1
                      ? '1 parada para repasar (volver más tarde).'
                      : `${revisitCount} paradas para repasar (volver más tarde).`}
                  </p>
                )}
                {(orderedClientsCount > 0 || previousVisitCount > 0) && (
                  <p className="clients-map-summary" role="status">
                    {orderedClientsCount > 0 &&
                      `🛒 ${orderedClientsCount} con pedidos en los últimos ${LOOKBACK_DAYS} días`}
                    {orderedClientsCount > 0 && previousVisitCount > 0 && ' · '}
                    {previousVisitCount > 0 &&
                      `⚠ ${previousVisitCount} ya visitados en otro día`}
                  </p>
                )}
                {orderedStops.some((item) => item.point) && (
                  <DeliveryStopsMap
                    ordered={orderedStops}
                    origin={origin}
                    visits={clientStatus.visits}
                    orders={clientStatus.orders}
                  />
                )}
                <ul className="stop-list">
                  {orderedStops.map(({ stop, number, distanceKm, point, revisit }) => {
                    const info = stopClientName(stop)
                    const when = stopTimeNote(stop)
                    // El aviso solo importa mientras la parada todavía no se atendió.
                    const previousVisit =
                      stop.status === 'PENDIENTE' || stop.status === 'VOLVER_MAS_TARDE'
                        ? clientStatus.visits.get(stopClientId(stop))
                        : undefined
                    return (
                      <li key={stop._id} className={revisit ? 'stop-revisit' : undefined}>
                        <div>
                          <strong>
                            {number !== null && `${number}. `}
                            {info.name}
                          </strong>
                          <span>
                            {info.address ?? 'Sin dirección'}
                            {!point && ' · Sin ubicación'}
                            {distanceKm !== null && ` · ${formatDistanceKm(distanceKm)}`}
                            {when && ` · ${when}`}
                          </span>
                          {previousVisit && (
                            <span className="stop-warning" role="status">
                              ⚠ {previousVisitText(previousVisit)}
                            </span>
                          )}
                        </div>
                        <div className="stop-actions">
                          {clientStatus.orders.get(stopClientId(stop)) && (
                            <span className="badge badge-ordered">
                              🛒 {ordersText(clientStatus.orders.get(stopClientId(stop))!)}
                            </span>
                          )}
                          <span className={`badge badge-${stop.status.toLowerCase()}`}>
                            {STOP_STATUS_LABELS[stop.status]}
                          </span>
                          {stop.status !== 'VISITADO' && (
                            <button type="button" onClick={() => changeStopStatus(stop, 'VISITADO')}>
                              Visitado (compró)
                            </button>
                          )}
                          {stop.status !== 'NO_COMPRO' && (
                            <button type="button" onClick={() => changeStopStatus(stop, 'NO_COMPRO')}>
                              No compró
                            </button>
                          )}
                          <button type="button" onClick={() => setContainersStop(stop)}>
                            Envases
                          </button>
                          {stop.status !== 'VOLVER_MAS_TARDE' && (
                            <button type="button" onClick={() => changeStopStatus(stop, 'VOLVER_MAS_TARDE')}>
                              Volver más tarde
                            </button>
                          )}
                        </div>
                      </li>
                    )
                  })}
                </ul>
              </>
            )}
          </div>
        </div>
      )}

      {containersStop && (
        <StopContainersModal
          stopId={containersStop._id}
          clientId={stopClientId(containersStop)}
          clientName={stopClientName(containersStop).name}
          onClose={() => setContainersStop(null)}
          onSaved={() => setContainersStop(null)}
        />
      )}
    </section>
  )
}

export default RepartoPage
