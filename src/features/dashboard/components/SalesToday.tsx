import type { SalesSummary } from '../types'
import { formatMoney } from '../utils/sales'

export function SalesToday({ summary }: { summary: SalesSummary }) {
  return (
    <section className="card" aria-labelledby="sales-today">
      <h2 id="sales-today">Ventas de hoy</h2>
      <dl className="stats">
        <div className="stat">
          <dt>Boletas</dt>
          <dd>
            <strong>{summary.tickets}</strong>
          </dd>
        </div>
        <div className="stat">
          <dt>Vendido</dt>
          <dd>
            <strong>{formatMoney(summary.sold)}</strong>
          </dd>
        </div>
        <div className="stat">
          <dt>Cobrado</dt>
          <dd>
            <strong>{formatMoney(summary.collected)}</strong>
          </dd>
        </div>
        <div className="stat">
          <dt>A cuenta</dt>
          <dd>
            <strong>{formatMoney(summary.onAccount)}</strong>
          </dd>
        </div>
      </dl>
    </section>
  )
}
