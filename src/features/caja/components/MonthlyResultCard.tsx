import { formatCents } from '@/shared/utils'
import type { MonthlyResult } from '../types'
import './MonthlyResultCard.css'

export function MonthlyResultCard({ result }: { result: MonthlyResult }) {
  return (
    <section className="card" aria-labelledby="monthly-result">
      <h2 id="monthly-result">Resultado del mes</h2>
      <dl className="stats">
        <div className="stat">
          <dt>Vendido</dt>
          <dd>
            <strong>{formatCents(result.soldCents)}</strong>
          </dd>
        </div>
        <div className="stat">
          <dt>Compras</dt>
          <dd>
            <strong>{formatCents(result.purchasesCents)}</strong>
          </dd>
        </div>
        <div className="stat">
          <dt>Gastos</dt>
          <dd>
            <strong>{formatCents(result.expensesCents)}</strong>
          </dd>
        </div>
        <div className={result.resultCents < 0 ? 'stat result-loss' : 'stat result-gain'}>
          <dt>{result.resultCents < 0 ? 'Pérdida' : 'Ganancia'}</dt>
          <dd>
            <strong>{formatCents(Math.abs(result.resultCents))}</strong>
          </dd>
        </div>
      </dl>
    </section>
  )
}
