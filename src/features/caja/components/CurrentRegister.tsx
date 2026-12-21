import { formatCents } from '@/shared/utils'
import type { Delivery } from '@/features/reparto/types'
import type { CurrentCashRegister } from '../types'
import { deliveryLabel, formatDateTime } from '../utils/registers'

interface CurrentRegisterProps {
  current: CurrentCashRegister
  delivery?: Delivery
}

export function CurrentRegister({ current, delivery }: CurrentRegisterProps) {
  const { register, totals } = current
  const rows = [
    { label: 'Efectivo inicial', cents: register.openingCashCents },
    { label: 'Ventas en efectivo', cents: totals.cashTotalCents },
    { label: 'Cobros a clientes en efectivo', cents: totals.clientPaymentsCents },
    { label: 'Pagos a proveedores en efectivo', cents: totals.supplierPaymentsCents, out: true },
    { label: 'Gastos en efectivo', cents: totals.expensesCents, out: true },
  ]

  return (
    <section className="card cash-card" aria-labelledby="current-register">
      <h2 id="current-register">Caja abierta</h2>
      <p>
        {delivery ? `Reparto ${deliveryLabel(delivery)} · ` : ''}Desde{' '}
        {formatDateTime(register.openedAt)}
      </p>
      <table className="table">
        <tbody>
          {rows.map((row) => (
            <tr key={row.label}>
              <td>{row.label}</td>
              <td>
                {row.out && row.cents > 0 ? '− ' : ''}
                {formatCents(row.cents)}
              </td>
            </tr>
          ))}
          <tr>
            <th scope="row">Efectivo que tiene que haber</th>
            <th>{formatCents(totals.expectedCashCents)}</th>
          </tr>
        </tbody>
      </table>
      <p>
        Además, por transferencia: {formatCents(totals.transferTotalCents)} · Fiado:{' '}
        {formatCents(totals.fiadoTotalCents)}
      </p>
    </section>
  )
}
