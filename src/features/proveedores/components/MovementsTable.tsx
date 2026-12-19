import { formatCents } from '@/shared/utils'
import type { SupplierMovement, SupplierPaymentMethod } from '../types'

const PAYMENT_LABELS: Record<SupplierPaymentMethod, string> = {
  EFECTIVO: 'Efectivo',
  TRANSFERENCIA: 'Transferencia',
}

function formatDay(date: string): string {
  return new Date(date).toLocaleDateString('es-AR', {
    timeZone: 'America/Argentina/Buenos_Aires',
  })
}

export function MovementsTable({ movements }: { movements: SupplierMovement[] }) {
  if (movements.length === 0) {
    return <p className="empty">Todavía no hay compras ni pagos.</p>
  }

  return (
    <table className="table">
      <thead>
        <tr>
          <th>Fecha</th>
          <th>Detalle</th>
          <th>Compra</th>
          <th>Pago</th>
        </tr>
      </thead>
      <tbody>
        {movements.map((movement) => (
          <tr key={movement._id}>
            <td>{formatDay(movement.date)}</td>
            <td>
              {movement.notes || (movement.type === 'cargo' ? 'Compra' : 'Pago')}
              {movement.paymentMethod && ` · ${PAYMENT_LABELS[movement.paymentMethod]}`}
            </td>
            <td>{movement.type === 'cargo' ? formatCents(movement.amountCents) : '—'}</td>
            <td>{movement.type === 'pago' ? formatCents(movement.amountCents) : '—'}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
