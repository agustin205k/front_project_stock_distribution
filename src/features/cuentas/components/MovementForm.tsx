import { useState, type FormEvent } from 'react'
import { ApiError } from '@/shared/api'
import { cuentasApi } from '../api/cuentas.api'
import type { AccountMovementType, AccountPaymentMethod } from '../types'

interface MovementFormProps {
  clientId: string
  onSaved: () => Promise<void>
}

export function MovementForm({ clientId, onSaved }: MovementFormProps) {
  const [type, setType] = useState<AccountMovementType>('pago')
  const [amount, setAmount] = useState('')
  const [paymentMethod, setPaymentMethod] = useState<AccountPaymentMethod>('EFECTIVO')
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const isPayment = type === 'pago'

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    // Un cargo suelto no tiene boleta que lo explique: se pide el motivo.
    if (!isPayment && !note.trim()) {
      setError('Escribí el motivo del cargo')
      return
    }
    setSaving(true)
    setError(null)
    try {
      await cuentasApi.registerMovement(clientId, {
        type,
        amount: Number(amount),
        paymentMethod: isPayment ? paymentMethod : undefined,
        note: note.trim() || undefined,
      })
      setAmount('')
      setNote('')
      await onSaved()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo guardar el movimiento')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className="account-movement" onSubmit={handleSubmit}>
      {error && (
        <p className="alert" role="alert">
          {error}
        </p>
      )}
      <div className="form-grid">
        <label>
          Movimiento
          <select
            value={type}
            onChange={(event) => setType(event.target.value as AccountMovementType)}
          >
            <option value="pago">Pago del cliente</option>
            <option value="cargo">Cargo (suma a la deuda)</option>
          </select>
        </label>
        <label>
          Importe ($)
          <input
            type="number"
            min="0.01"
            step="0.01"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            required
          />
        </label>
        {isPayment && (
          <label>
            Medio de pago
            <select
              value={paymentMethod}
              onChange={(event) => setPaymentMethod(event.target.value as AccountPaymentMethod)}
            >
              <option value="EFECTIVO">Efectivo</option>
              <option value="TRANSFERENCIA">Transferencia</option>
            </select>
          </label>
        )}
        <label>
          {isPayment ? 'Nota' : 'Motivo'}
          <input maxLength={200} value={note} onChange={(event) => setNote(event.target.value)} />
        </label>
        <button type="submit" disabled={saving}>
          {saving ? 'Guardando…' : isPayment ? 'Registrar pago' : 'Registrar cargo'}
        </button>
      </div>
    </form>
  )
}
