import { useState, type FormEvent } from 'react'
import { ApiError } from '@/shared/api'
import { toCents } from '@/shared/utils'
import { cajaApi } from '../api/caja.api'
import type { ExpenseCategory, ExpensePaymentMethod } from '../types'
import { EXPENSE_CATEGORIES } from '../utils/expenses'

export function ExpenseForm({ onSaved }: { onSaved: () => void }) {
  const [category, setCategory] = useState<ExpenseCategory>('COMBUSTIBLE')
  const [description, setDescription] = useState('')
  const [amount, setAmount] = useState('')
  const [paymentMethod, setPaymentMethod] = useState<ExpensePaymentMethod>('EFECTIVO')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setError(null)
    try {
      await cajaApi.createExpense({
        category,
        description: description.trim(),
        amountCents: toCents(amount),
        paymentMethod,
      })
      setDescription('')
      setAmount('')
      onSaved()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo guardar el gasto')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className="card" onSubmit={handleSubmit}>
      <h2>Nuevo gasto</h2>
      {error && (
        <p className="alert" role="alert">
          {error}
        </p>
      )}
      <div className="form-grid">
        <label>
          Categoría
          <select
            value={category}
            onChange={(event) => setCategory(event.target.value as ExpenseCategory)}
          >
            {EXPENSE_CATEGORIES.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Descripción
          <input
            maxLength={200}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            required
          />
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
        <label>
          Medio de pago
          <select
            value={paymentMethod}
            onChange={(event) => setPaymentMethod(event.target.value as ExpensePaymentMethod)}
          >
            <option value="EFECTIVO">Efectivo (sale de la caja abierta)</option>
            <option value="TRANSFERENCIA">Transferencia</option>
          </select>
        </label>
        <button type="submit" disabled={saving || !description.trim()}>
          {saving ? 'Guardando…' : 'Registrar gasto'}
        </button>
      </div>
    </form>
  )
}
