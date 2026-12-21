import { useState } from 'react'
import { formatCents } from '@/shared/utils'
import type { Expense } from '../types'
import { categoryLabel, PAYMENT_LABELS } from '../utils/expenses'
import { formatDay } from '../utils/registers'

interface ExpensesTableProps {
  expenses: Expense[]
  savingId: string | null
  onCancel: (id: string) => void
}

export function ExpensesTable({ expenses, savingId, onCancel }: ExpensesTableProps) {
  // Anular no se puede deshacer: el botón pide un segundo clic.
  const [askingId, setAskingId] = useState<string | null>(null)

  if (expenses.length === 0) {
    return <p className="empty">No hay gastos en este mes.</p>
  }

  return (
    <table className="table">
      <thead>
        <tr>
          <th>Fecha</th>
          <th>Categoría</th>
          <th>Descripción</th>
          <th>Pago</th>
          <th>Importe</th>
          <th />
        </tr>
      </thead>
      <tbody>
        {expenses.map((expense) => (
          <tr key={expense._id}>
            <td>{formatDay(expense.date)}</td>
            <td>{categoryLabel(expense.category)}</td>
            <td>{expense.description}</td>
            <td>{PAYMENT_LABELS[expense.paymentMethod]}</td>
            <td>
              {expense.cancelledAt ? (
                <s>{formatCents(expense.amountCents)}</s>
              ) : (
                formatCents(expense.amountCents)
              )}
            </td>
            <td>
              {expense.cancelledAt ? (
                <span className="badge badge-anulado">Anulado</span>
              ) : (
                <button
                  type="button"
                  aria-label={`Anular ${expense.description}`}
                  disabled={savingId !== null}
                  onClick={() =>
                    askingId === expense._id ? onCancel(expense._id) : setAskingId(expense._id)
                  }
                  onBlur={() => setAskingId(null)}
                >
                  {savingId === expense._id
                    ? 'Anulando…'
                    : askingId === expense._id
                      ? '¿Seguro? Anular'
                      : 'Anular'}
                </button>
              )}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
