import type { DeliverySummary } from '../types'
import './DeliveriesToday.css'

export function DeliveriesToday({ summary }: { summary: DeliverySummary }) {
  return (
    <section className="card" aria-labelledby="deliveries-today">
      <h2 id="deliveries-today">Entregas de hoy</h2>
      {summary.total === 0 ? (
        <p className="empty">Hoy no hay paradas cargadas.</p>
      ) : (
        <>
          <p>
            <strong>{summary.done}</strong> de {summary.total} entregas hechas
          </p>
          <progress
            className="deliveries-progress"
            aria-label="Avance de las entregas"
            max={summary.total}
            value={summary.done}
          />
          <dl className="stats">
            <div className="stat">
              <dt>Pendientes</dt>
              <dd>
                <strong>{summary.pending}</strong>
              </dd>
            </div>
            <div className="stat">
              <dt>Volver más tarde</dt>
              <dd>
                <strong>{summary.revisit}</strong>
              </dd>
            </div>
            <div className="stat">
              <dt>No compraron</dt>
              <dd>
                <strong>{summary.notBought}</strong>
              </dd>
            </div>
          </dl>
        </>
      )}
    </section>
  )
}
