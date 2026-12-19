import { formatCents } from '@/shared/utils'
import type { Purchase } from '../types'

function formatDay(date: string): string {
  return new Date(date).toLocaleDateString('es-AR', {
    timeZone: 'America/Argentina/Buenos_Aires',
  })
}

export function PurchasesTable({ purchases }: { purchases: Purchase[] }) {
  if (purchases.length === 0) {
    return <p className="empty">Todavía no hay compras registradas.</p>
  }

  return (
    <table className="table">
      <thead>
        <tr>
          <th>Fecha</th>
          <th>Proveedor</th>
          <th>Artículos</th>
          <th>Total</th>
          <th>Nota</th>
        </tr>
      </thead>
      <tbody>
        {purchases.map((purchase) => (
          <tr key={purchase._id}>
            <td>{formatDay(purchase.date)}</td>
            <td>{purchase.supplier?.name ?? '—'}</td>
            <td>
              <ul className="order-items">
                {purchase.items.map((item) => (
                  <li key={`${item.articleType}:${item.article}`}>
                    {item.name} × {item.quantity} — {formatCents(item.subtotalCents)}
                  </li>
                ))}
              </ul>
            </td>
            <td>{formatCents(purchase.totalCents)}</td>
            <td>{purchase.notes || '—'}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
