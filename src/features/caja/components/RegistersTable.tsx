import { formatCents } from '@/shared/utils'
import type { Delivery } from '@/features/reparto/types'
import type { CashRegister } from '../types'
import {
  deliveryLabel,
  differenceLabel,
  formatDateTime,
  missingLabels,
  registerDelivery,
} from '../utils/registers'

interface RegistersTableProps {
  registers: CashRegister[]
  deliveries: Delivery[]
}

export function RegistersTable({ registers, deliveries }: RegistersTableProps) {
  if (registers.length === 0) {
    return <p className="empty">Todavía no hay cajas cerradas.</p>
  }

  return (
    <table className="table">
      <thead>
        <tr>
          <th>Cierre</th>
          <th>Reparto</th>
          <th>Vendido</th>
          <th>Efectivo esperado</th>
          <th>Contado</th>
          <th>Diferencia</th>
          <th>Envases</th>
        </tr>
      </thead>
      <tbody>
        {registers.map((register) => {
          const delivery = registerDelivery(register, deliveries)
          const missing = missingLabels(register)
          return (
            <tr key={register._id}>
              <td>{register.closedAt ? formatDateTime(register.closedAt) : '—'}</td>
              <td>{delivery ? deliveryLabel(delivery) : '—'}</td>
              <td>{formatCents(register.totalCents)}</td>
              <td>{formatCents(register.expectedCashCents)}</td>
              <td>{formatCents(register.countedCashCents)}</td>
              <td>{differenceLabel(register.differenceCents)}</td>
              <td>{missing.length > 0 ? missing.join(', ') : 'Coinciden con las ventas'}</td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}
