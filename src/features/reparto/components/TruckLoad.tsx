import { useState, type FormEvent } from 'react'
import { ApiError } from '@/shared/api'
import { stockApi } from '@/features/stock/api/stock.api'
import type { Container } from '@/features/stock/types'
import './PlanDelivery.css'

interface TruckLoadProps {
  containers: Container[]
  onLoaded: () => Promise<void>
}

export function TruckLoad({ containers, onLoaded }: TruckLoadProps) {
  const [quantities, setQuantities] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  const load = containers
    .map((container) => ({ container, quantity: Number(quantities[container._id] ?? 0) }))
    .filter((line) => line.quantity > 0)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setError(null)
    setMessage(null)
    try {
      // De a uno: cada envase que se carga se borra del formulario, así al reintentar no se repite.
      for (const { container, quantity } of load) {
        await stockApi.moveTruck(container._id, 'cargar', quantity)
        setQuantities((current) => ({ ...current, [container._id]: '' }))
      }
      await onLoaded()
      setMessage('Camión cargado. El stock de planta ya está descontado.')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo cargar el camión')
      await onLoaded()
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className="card plan-card" onSubmit={handleSubmit}>
      <h2>Carga del camión</h2>
      {containers.length === 0 ? (
        <p className="empty">No hay envases activos cargados.</p>
      ) : (
        <table className="table truck-load">
          <thead>
            <tr>
              <th>Envase</th>
              <th>Llenos en planta</th>
              <th>En el camión</th>
              <th>Cargar</th>
            </tr>
          </thead>
          <tbody>
            {containers.map((container) => (
              <tr key={container._id}>
                <td>{container.name}</td>
                <td>{container.fullStock}</td>
                <td>{container.truckStock}</td>
                <td>
                  <input
                    type="number"
                    min="0"
                    max={container.fullStock}
                    step="1"
                    aria-label={`Cantidad de ${container.name} para cargar`}
                    value={quantities[container._id] ?? ''}
                    disabled={saving || container.fullStock === 0}
                    onChange={(event) =>
                      setQuantities((current) => ({
                        ...current,
                        [container._id]: event.target.value,
                      }))
                    }
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {error && (
        <p className="alert" role="alert">
          {error}
        </p>
      )}
      {message && <p role="status">{message}</p>}

      <button type="submit" disabled={saving || load.length === 0}>
        {saving ? 'Cargando…' : 'Cargar al camión'}
      </button>
    </form>
  )
}
