import { useState, type FormEvent } from 'react'
import { ApiError } from '@/shared/api'
import type { Client, Zone } from '@/features/clientes/types'
import type { Order } from '@/features/pedidos/types'
import { repartoApi } from '../api/reparto.api'
import type { Driver, StopCandidate } from '../types'
import { deliveryDate, stopCandidates, todayInputValue } from '../utils/planning'
import { StopPicker } from './StopPicker'
import './PlanDelivery.css'

interface DeliveryFormProps {
  drivers: Driver[]
  orders: Order[]
  clients: Client[]
  zones: Zone[]
  onCreated: () => Promise<void>
}

// Reparto ya creado al que todavía le faltan paradas porque falló la conexión.
interface Unfinished {
  deliveryId: string
  pending: StopCandidate[]
  nextIndex: number
}

export function DeliveryForm({ drivers, orders, clients, zones, onCreated }: DeliveryFormProps) {
  const [day, setDay] = useState(todayInputValue)
  const [driver, setDriver] = useState('')
  const [vehicle, setVehicle] = useState('')
  const [selected, setSelected] = useState<string[]>([])
  const [unfinished, setUnfinished] = useState<Unfinished | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  const candidates = day ? stopCandidates(day, orders, clients, zones) : []
  const chosen = candidates.filter((item) => selected.includes(item.key))
  const ordersWithoutClient = orders.filter((order) => !order.client).length

  // Guarda las paradas en orden. Si una falla, recuerda cuáles faltan para no crear otro reparto.
  async function saveStops({ deliveryId, pending, nextIndex }: Unfinished) {
    for (const [position, stop] of pending.entries()) {
      try {
        await repartoApi.createStop(deliveryId, {
          client: stop.clientId,
          order: stop.orderId,
          orderIndex: nextIndex + position,
        })
      } catch (err) {
        setUnfinished({
          deliveryId,
          pending: pending.slice(position),
          nextIndex: nextIndex + position,
        })
        throw err
      }
    }
    setUnfinished(null)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setError(null)
    setMessage(null)
    try {
      if (unfinished) {
        await saveStops(unfinished)
      } else {
        const delivery = await repartoApi.createDelivery({
          driver,
          date: deliveryDate(day),
          vehicle: vehicle.trim() || undefined,
        })
        await saveStops({ deliveryId: delivery._id, pending: chosen, nextIndex: 0 })
      }
      setDriver('')
      setVehicle('')
      setSelected([])
      setMessage('Reparto creado.')
      await onCreated()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo crear el reparto')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className="card plan-card" onSubmit={handleSubmit}>
      <h2>Nuevo reparto</h2>
      <fieldset className="plan-fields" disabled={saving || unfinished !== null}>
        <div className="form-grid">
          <label>
            Fecha
            <input
              type="date"
              min={todayInputValue()}
              value={day}
              onChange={(event) => setDay(event.target.value)}
              required
            />
          </label>
          <label>
            Chofer
            <select value={driver} onChange={(event) => setDriver(event.target.value)} required>
              <option value="">Seleccionar…</option>
              {drivers.map((item) => (
                <option key={item._id} value={item._id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Vehículo
            <input
              value={vehicle}
              onChange={(event) => setVehicle(event.target.value)}
              placeholder="Patente o nombre"
            />
          </label>
        </div>
        <StopPicker candidates={candidates} selected={selected} onChange={setSelected} />
      </fieldset>

      {ordersWithoutClient > 0 && (
        <p className="plan-note">
          {ordersWithoutClient === 1
            ? 'Hay 1 pedido confirmado sin cliente registrado: no se puede sumar como parada.'
            : `Hay ${ordersWithoutClient} pedidos confirmados sin cliente registrado: no se pueden sumar como paradas.`}
        </p>
      )}
      {unfinished && (
        <p className="alert" role="alert">
          El reparto se creó, pero faltan guardar {unfinished.pending.length} paradas.
        </p>
      )}

      <button type="submit" disabled={saving || !day}>
        {saving
          ? 'Guardando…'
          : unfinished
            ? 'Guardar las paradas que faltan'
            : `Crear reparto con ${chosen.length} ${chosen.length === 1 ? 'parada' : 'paradas'}`}
      </button>

      {drivers.length === 0 && <p className="empty">No hay choferes activos cargados.</p>}
      {error && (
        <p className="alert" role="alert">
          {error}
        </p>
      )}
      {message && <p role="status">{message}</p>}
    </form>
  )
}
