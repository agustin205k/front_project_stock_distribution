import { useCallback, useEffect, useMemo, useState } from 'react'
import { repartoApi } from '../api/reparto.api'
import TruckMap from '../components/TruckMap'
import { useLatestPosition } from '../hooks/useLatestPosition'
import type { Delivery } from '../types'
import { formatAge, isPositionStale, positionAgeMs } from '../utils/liveTracking'
import '../components/DeliveryClientsMap.css'

// Cada cuánto se refresca la lista de repartos EN_RUTA (altas y finalizaciones).
const LIST_POLL_MS = 30_000

function driverName(delivery: Delivery): string {
  return typeof delivery.driver === 'object' && delivery.driver ? delivery.driver.name : 'Sin chofer'
}

function TruckTrackingPage() {
  const [deliveries, setDeliveries] = useState<Delivery[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [listError, setListError] = useState<string | null>(null)
  const [now, setNow] = useState(() => Date.now())

  const loadDeliveries = useCallback(async () => {
    try {
      const all = await repartoApi.listDeliveries()
      setDeliveries(all.filter((delivery) => delivery.status === 'EN_RUTA'))
      setListError(null)
    } catch (err) {
      setListError(err instanceof Error ? err.message : 'No se pudieron cargar los repartos')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadDeliveries()
    const timer = window.setInterval(() => void loadDeliveries(), LIST_POLL_MS)
    return () => window.clearInterval(timer)
  }, [loadDeliveries])

  // Reloj para que «hace X» y el aviso de desactualizada avancen entre consultas.
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  // Si el reparto seleccionado deja de estar EN_RUTA, se deselecciona y se detiene su polling.
  const selected = useMemo(
    () => deliveries.find((delivery) => delivery._id === selectedId) ?? null,
    [deliveries, selectedId],
  )
  useEffect(() => {
    if (selectedId && !selected && !loading) setSelectedId(null)
  }, [selectedId, selected, loading])

  const { position, loading: loadingPosition, error, checkedAt } = useLatestPosition(selected?._id ?? null, {
    enabled: selected?.status === 'EN_RUTA',
  })

  const age = position ? positionAgeMs(position, now) : null
  const stale = position ? isPositionStale(position, now) : false
  const speed = position?.speed

  return (
    <section className="page">
      <header className="page-header">
        <h1>Seguimiento del camión</h1>
        <p>Repartos en ruta, con la ubicación actualizada cada 10 segundos</p>
      </header>

      {listError && <p className="alert">{listError}</p>}

      {loading ? (
        <p className="page-loading">Cargando…</p>
      ) : deliveries.length === 0 ? (
        <p className="empty">No hay repartos en ruta en este momento.</p>
      ) : (
        <div className="split">
          <ul className="delivery-list">
            {deliveries.map((delivery) => (
              <li key={delivery._id} className={delivery._id === selectedId ? 'selected' : undefined}>
                <button type="button" className="link" onClick={() => setSelectedId(delivery._id)}>
                  <strong>{driverName(delivery)}</strong>
                  <span>{new Date(delivery.date).toLocaleDateString()}</span>
                  <span className="badge badge-en_ruta">EN RUTA</span>
                </button>
              </li>
            ))}
          </ul>

          <div className="card truck-card">
            {!selected ? (
              <p className="empty">Seleccioná un reparto para ver dónde está el camión.</p>
            ) : (
              <>
                <h2>{driverName(selected)}</h2>

                {error && <p className="alert">{error}</p>}
                {!error && !position && !loadingPosition && checkedAt && (
                  <p className="alert" role="status">
                    Sin GPS disponible: el chofer todavía no envió su ubicación.
                  </p>
                )}
                {position && stale && (
                  <p className="alert" role="status">
                    Ubicación desactualizada: la última señal fue {formatAge(age)}. Se muestra la última
                    posición conocida.
                  </p>
                )}

                <dl className="truck-info">
                  <div>
                    <dt>Última posición</dt>
                    <dd>
                      {position
                        ? `${new Date(position.at).toLocaleTimeString()} (${formatAge(age)})`
                        : loadingPosition
                          ? 'Consultando…'
                          : 'Sin datos'}
                    </dd>
                  </div>
                  <div>
                    <dt>Velocidad</dt>
                    <dd>
                      {position
                        ? typeof speed === 'number'
                          ? `${(speed * 3.6).toFixed(0)} km/h`
                          : 'No informada'
                        : '—'}
                    </dd>
                  </div>
                </dl>

                <TruckMap key={selected._id} position={position} stale={stale} />
              </>
            )}
          </div>
        </div>
      )}
    </section>
  )
}

export default TruckTrackingPage
