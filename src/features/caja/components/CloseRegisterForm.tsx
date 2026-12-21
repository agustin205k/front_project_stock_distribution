import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ApiError } from '@/shared/api'
import { toCents } from '@/shared/utils'
import type { Container } from '@/features/stock/types'
import { cajaApi } from '../api/caja.api'
import type { CashRegister } from '../types'

interface CloseRegisterFormProps {
  registerId: string
  deliveryFinished: boolean
  containers: Container[]
  onClosed: (register: CashRegister) => Promise<void>
}

type Count = { full: string; empty: string }

const NO_COUNT: Count = { full: '', empty: '' }

export function CloseRegisterForm({
  registerId,
  deliveryFinished,
  containers,
  onClosed,
}: CloseRegisterFormProps) {
  const [counts, setCounts] = useState<Record<string, Count>>({})
  const [countedCash, setCountedCash] = useState('')
  const [notes, setNotes] = useState('')
  const [asking, setAsking] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const countOf = (id: string): Count => counts[id] ?? NO_COUNT

  function changeCount(id: string, change: Partial<Count>) {
    setCounts((current) => ({ ...current, [id]: { ...(current[id] ?? NO_COUNT), ...change } }))
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setAsking(true)
  }

  async function handleClose() {
    setSaving(true)
    setError(null)
    try {
      const closed = await cajaApi.close(registerId, {
        countedCashCents: toCents(countedCash),
        notes: notes.trim() || undefined,
        // Lo que salió en el camión se cuenta siempre; del resto, solo si volvieron vacíos.
        returns: containers
          .map((container) => ({
            container: container._id,
            full: Number(countOf(container._id).full),
            empty: Number(countOf(container._id).empty),
            loaded: container.truckStock,
          }))
          .filter((line) => line.loaded > 0 || line.empty > 0)
          .map(({ container, full, empty }) => ({ container, full, empty })),
      })
      await onClosed(closed)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo cerrar la caja')
      setAsking(false)
    } finally {
      setSaving(false)
    }
  }

  if (!deliveryFinished) {
    return (
      <section className="card">
        <h2>Cerrar caja</h2>
        <p>
          Para cerrarla, primero hay que finalizar el reparto en <Link to="/reparto">Repartos</Link>.
        </p>
      </section>
    )
  }

  return (
    <form className="card cash-card" onSubmit={handleSubmit}>
      <h2>Cerrar caja</h2>
      <fieldset className="cash-card cash-fields" disabled={asking}>
        {containers.length > 0 && (
          <table className="table">
            <thead>
              <tr>
                <th>Envase</th>
                <th>Salieron llenos</th>
                <th>Volvieron llenos</th>
                <th>Volvieron vacíos</th>
              </tr>
            </thead>
            <tbody>
              {containers.map((container) => (
                <tr key={container._id}>
                  <td>{container.name}</td>
                  <td>{container.truckStock}</td>
                  <td>
                    <input
                      type="number"
                      min="0"
                      max={container.truckStock}
                      step="1"
                      aria-label={`${container.name}: llenos que volvieron`}
                      value={countOf(container._id).full}
                      required={container.truckStock > 0}
                      disabled={container.truckStock === 0}
                      onChange={(event) => changeCount(container._id, { full: event.target.value })}
                    />
                  </td>
                  <td>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      aria-label={`${container.name}: vacíos que volvieron`}
                      value={countOf(container._id).empty}
                      required={container.truckStock > 0}
                      onChange={(event) => changeCount(container._id, { empty: event.target.value })}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <div className="form-grid">
          <label>
            Efectivo contado ($)
            <input
              type="number"
              min="0"
              step="0.01"
              value={countedCash}
              onChange={(event) => setCountedCash(event.target.value)}
              required
            />
          </label>
          <label>
            Nota
            <input maxLength={200} value={notes} onChange={(event) => setNotes(event.target.value)} />
          </label>
        </div>
      </fieldset>

      {error && (
        <p className="alert" role="alert">
          {error}
        </p>
      )}

      {asking ? (
        <div className="cash-actions">
          <span role="status">
            Se devuelven los envases al stock y el reparto queda rendido. No se puede deshacer.
          </span>
          <button type="button" onClick={handleClose} disabled={saving}>
            {saving ? 'Cerrando…' : 'Sí, cerrar caja'}
          </button>
          <button type="button" onClick={() => setAsking(false)} disabled={saving}>
            Volver
          </button>
        </div>
      ) : (
        <div className="cash-actions">
          <button type="submit">Cerrar caja</button>
        </div>
      )}
    </form>
  )
}
