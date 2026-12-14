import { useCallback, useEffect, useState } from 'react'
import { ApiError } from '@/shared/api'
import { repartoApi } from '../api/reparto.api'
import type { Delivery, DeliveryStatus, DeliveryStop, StopStatus } from '../types'

function stopClientName(stop: DeliveryStop): { name: string; address?: string } {
  return typeof stop.client === 'string' ? { name: stop.client } : stop.client
}

function RepartoPage() {
  const [deliveries, setDeliveries] = useState<Delivery[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [stops, setStops] = useState<DeliveryStop[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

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

  const loadStops = useCallback(async (deliveryId: string) => {
    try {
      setStops(await repartoApi.listStops(deliveryId))
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudieron cargar las paradas')
    }
  }, [])

  async function selectDelivery(id: string) {
    setSelectedId(id)
    await loadStops(id)
  }

  async function changeDeliveryStatus(id: string, status: DeliveryStatus) {
    try {
      await repartoApi.updateStatus(id, status)
      await loadDeliveries()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo actualizar el reparto')
    }
  }

  async function changeStopStatus(id: string, status: StopStatus) {
    try {
      await repartoApi.updateStopStatus(id, status)
      if (selectedId) await loadStops(selectedId)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo actualizar la parada')
    }
  }

  return (
    <section className="page">
      <header className="page-head">
        <h1>Reparto</h1>
        <p>Tus recorridos asignados</p>
      </header>

      {error && <p className="alert">{error}</p>}

      {loading ? (
        <p className="page-loading">Cargando…</p>
      ) : deliveries.length === 0 ? (
        <p className="empty">No tenés repartos asignados todavía.</p>
      ) : (
        <div className="split">
          <ul className="delivery-list">
            {deliveries.map((delivery) => (
              <li
                key={delivery._id}
                className={delivery._id === selectedId ? 'selected' : undefined}
              >
                <button type="button" className="link" onClick={() => selectDelivery(delivery._id)}>
                  <strong>{new Date(delivery.date).toLocaleDateString()}</strong>
                  <span className={`badge badge-${delivery.status.toLowerCase()}`}>
                    {delivery.status}
                  </span>
                </button>
                <div className="delivery-actions">
                  {delivery.status === 'PLANIFICADO' && (
                    <button
                      type="button"
                      onClick={() => changeDeliveryStatus(delivery._id, 'EN_RUTA')}
                    >
                      Iniciar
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
            ))}
          </ul>

          <div className="stops">
            <h2>Paradas</h2>
            {!selectedId ? (
              <p className="empty">Elegí un reparto para ver las paradas.</p>
            ) : stops.length === 0 ? (
              <p className="empty">Este reparto no tiene paradas.</p>
            ) : (
              <ul className="stop-list">
                {stops.map((stop) => {
                  const info = stopClientName(stop)
                  return (
                    <li key={stop._id}>
                      <div>
                        <strong>{info.name}</strong>
                        <span>{info.address ?? 'Sin dirección'}</span>
                      </div>
                      <div className="stop-actions">
                        <span className={`badge badge-${stop.status.toLowerCase()}`}>
                          {stop.status}
                        </span>
                        {stop.status !== 'VISITADO' && (
                          <button type="button" onClick={() => changeStopStatus(stop._id, 'VISITADO')}>
                            Visitar
                          </button>
                        )}
                        {stop.status !== 'OMITIDO' && (
                          <button type="button" onClick={() => changeStopStatus(stop._id, 'OMITIDO')}>
                            Omitir
                          </button>
                        )}
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        </div>
      )}
    </section>
  )
}

export default RepartoPage
