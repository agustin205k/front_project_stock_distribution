import { useCallback, useEffect, useMemo, useState } from 'react'
import { ApiError } from '@/shared/api'
import { clientesApi } from '@/features/clientes/api/clientes.api'
import type { Client, Zone } from '@/features/clientes/types'
import { repartoApi } from '../api/reparto.api'
import { useClientStatus } from '../hooks/useClientStatus'
import { ordersText, previousVisitText } from '../utils/clientStatus'
import { availableDays, zonesForDay, type DeliveryDay } from '../utils/deliveryClients'
import './AddClientToDelivery.css'

// Cantidad máxima de clientes que se listan a la vez (y se consultan al servidor).
const MAX_SHOWN = 50

type Props = {
  deliveryId: string
  // Clientes que ya tienen una parada en este reparto.
  existingClientIds: readonly string[]
  onAdded: () => void | Promise<void>
}

function matches(client: Client, text: string): boolean {
  if (!text) return true
  const haystack = `${client.name} ${client.address ?? ''}`.toLowerCase()
  return haystack.includes(text.toLowerCase())
}

// Permite sumar al reparto clientes de cualquier día. Muestra si ya recibieron una visita en otro
// día o si hicieron pedidos recientes, para decidir antes de agregarlos.
function AddClientToDelivery({ deliveryId, existingClientIds, onAdded }: Props) {
  const [clients, setClients] = useState<Client[]>([])
  const [zones, setZones] = useState<Zone[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [day, setDay] = useState<DeliveryDay | ''>('')
  const [zoneId, setZoneId] = useState('')
  const [search, setSearch] = useState('')
  const [addingId, setAddingId] = useState<string | null>(null)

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

  const days = availableDays(zones)
  const zoneOptions = day ? zonesForDay(zones, day) : zones.filter((zone) => zone.active)

  const candidates = useMemo(() => {
    const existing = new Set(existingClientIds)
    return clients.filter(
      (client) =>
        client.active &&
        !existing.has(client._id) &&
        (!day || !!client.zone?.deliveryDays.includes(day)) &&
        (!zoneId || client.zone?._id === zoneId) &&
        matches(client, search.trim()),
    )
  }, [clients, existingClientIds, day, zoneId, search])

  const shown = useMemo(() => candidates.slice(0, MAX_SHOWN), [candidates])
  const shownIds = useMemo(() => shown.map((client) => client._id), [shown])
  const status = useClientStatus(deliveryId, shownIds)

  function changeDay(next: DeliveryDay | '') {
    setDay(next)
    setZoneId('')
  }

  async function add(client: Client) {
    setAddingId(client._id)
    setError(null)
    try {
      await repartoApi.createStop(deliveryId, { client: client._id })
      await onAdded()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo agregar el cliente')
    } finally {
      setAddingId(null)
    }
  }

  return (
    <details className="add-client">
      <summary>Agregar cliente al reparto</summary>

      <div className="clients-map-filters">
        <label>
          Día de reparto
          <select value={day} onChange={(event) => changeDay(event.target.value as DeliveryDay | '')}>
            <option value="">Todos los días</option>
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
            <option value="">Todos los municipios</option>
            {zoneOptions.map((zone) => (
              <option key={zone._id} value={zone._id}>
                {zone.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Buscar
          <input
            type="search"
            value={search}
            placeholder="Nombre o dirección"
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
      </div>

      {error && <p className="alert">{error}</p>}
      {status.error && <p className="clients-map-summary">No se pudo consultar el estado de los clientes.</p>}

      {loading ? (
        <p className="page-loading">Cargando clientes…</p>
      ) : candidates.length === 0 ? (
        <p className="empty">No hay clientes para agregar con estos filtros.</p>
      ) : (
        <>
          <ul className="add-client-list">
            {shown.map((client) => {
              const visit = status.visits.get(client._id)
              const orders = status.orders.get(client._id)
              return (
                <li key={client._id}>
                  <div>
                    <strong>{client.name}</strong>
                    <span>
                      {client.address ?? 'Sin dirección'}
                      {client.zone && ` · ${client.zone.name}`}
                    </span>
                    {visit && <span className="stop-warning">⚠ {previousVisitText(visit)}</span>}
                    {orders && <span className="add-client-orders">{ordersText(orders)}</span>}
                  </div>
                  <button type="button" onClick={() => add(client)} disabled={addingId !== null}>
                    {addingId === client._id ? 'Agregando…' : 'Agregar'}
                  </button>
                </li>
              )
            })}
          </ul>
          {candidates.length > shown.length && (
            <p className="clients-map-summary">
              Mostrando {shown.length} de {candidates.length}. Usá el buscador para acotar.
            </p>
          )}
        </>
      )}
    </details>
  )
}

export default AddClientToDelivery
