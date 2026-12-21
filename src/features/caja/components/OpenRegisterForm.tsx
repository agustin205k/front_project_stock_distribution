import { useState, type FormEvent } from 'react'
import { ApiError } from '@/shared/api'
import { toCents } from '@/shared/utils'
import type { Delivery } from '@/features/reparto/types'
import { cajaApi } from '../api/caja.api'
import { deliveryLabel } from '../utils/registers'

interface OpenRegisterFormProps {
  deliveries: Delivery[]
  onOpened: () => Promise<void>
}

export function OpenRegisterForm({ deliveries, onOpened }: OpenRegisterFormProps) {
  const [delivery, setDelivery] = useState('')
  const [openingCash, setOpeningCash] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setError(null)
    try {
      await cajaApi.open(delivery, toCents(openingCash))
      await onOpened()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo abrir la caja')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className="card" onSubmit={handleSubmit}>
      <h2>Abrir caja</h2>
      {error && (
        <p className="alert" role="alert">
          {error}
        </p>
      )}
      {deliveries.length === 0 ? (
        <p className="empty">No hay repartos sin caja. Planificá uno para poder abrirla.</p>
      ) : (
        <div className="form-grid">
          <label>
            Reparto
            <select value={delivery} onChange={(event) => setDelivery(event.target.value)} required>
              <option value="">Seleccionar…</option>
              {deliveries.map((item) => (
                <option key={item._id} value={item._id}>
                  {deliveryLabel(item)}
                </option>
              ))}
            </select>
          </label>
          <label>
            Efectivo inicial ($)
            <input
              type="number"
              min="0"
              step="0.01"
              value={openingCash}
              onChange={(event) => setOpeningCash(event.target.value)}
              required
            />
          </label>
          <button type="submit" disabled={saving}>
            {saving ? 'Abriendo…' : 'Abrir caja'}
          </button>
        </div>
      )}
    </form>
  )
}
