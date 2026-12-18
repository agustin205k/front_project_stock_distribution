import { useState, type FormEvent } from 'react'
import { ApiError } from '@/shared/api'
import { repartoApi } from '../api/reparto.api'
import type { Driver } from '../types'
import { deliveryDate, todayInputValue } from '../utils/planning'

interface DeliveryFormProps {
  drivers: Driver[]
}

export function DeliveryForm({ drivers }: DeliveryFormProps) {
  const [day, setDay] = useState(todayInputValue)
  const [driver, setDriver] = useState('')
  const [vehicle, setVehicle] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setError(null)
    setMessage(null)
    try {
      await repartoApi.createDelivery({
        driver,
        date: deliveryDate(day),
        vehicle: vehicle.trim() || undefined,
      })
      setDriver('')
      setVehicle('')
      setMessage('Reparto creado.')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo crear el reparto')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className="card" onSubmit={handleSubmit}>
      <h2>Nuevo reparto</h2>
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
        <button type="submit" disabled={saving || !day}>
          {saving ? 'Creando…' : 'Crear reparto'}
        </button>
      </div>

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
