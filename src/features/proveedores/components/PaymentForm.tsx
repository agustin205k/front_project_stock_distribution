import { useState, type FormEvent } from 'react'
import { ApiError } from '@/shared/api'
import { toCents } from '@/shared/utils'
import { proveedoresApi } from '../api/proveedores.api'
import type { SupplierPaymentMethod } from '../types'

interface PaymentFormProps {
  supplierId: string
  onPaid: () => Promise<void>
}

export function PaymentForm({ supplierId, onPaid }: PaymentFormProps) {
  const [amount, setAmount] = useState('')
  const [paymentMethod, setPaymentMethod] = useState<SupplierPaymentMethod>('EFECTIVO')
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setError(null)
    try {
      await proveedoresApi.registerPayment(supplierId, {
        amountCents: toCents(amount),
        paymentMethod,
        notes: notes.trim() || undefined,
      })
      setAmount('')
      setNotes('')
      await onPaid()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo registrar el pago')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <h3>Registrar un pago</h3>
      {error && (
        <p className="alert" role="alert">
          {error}
        </p>
      )}
      <div className="form-grid">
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
        <label>
          Medio de pago
          <select
            value={paymentMethod}
            onChange={(event) => setPaymentMethod(event.target.value as SupplierPaymentMethod)}
          >
            <option value="EFECTIVO">Efectivo</option>
            <option value="TRANSFERENCIA">Transferencia</option>
          </select>
        </label>
        <label>
          Detalle
          <input maxLength={200} value={notes} onChange={(event) => setNotes(event.target.value)} />
        </label>
        <button type="submit" disabled={saving}>
          {saving ? 'Guardando…' : 'Registrar pago'}
        </button>
      </div>
    </form>
  )
}
