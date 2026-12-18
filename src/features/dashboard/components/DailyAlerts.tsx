import { Link } from 'react-router-dom'
import type { DailyAlert } from '../types'
import './DailyAlerts.css'

export function DailyAlerts({ alerts }: { alerts: DailyAlert[] }) {
  return (
    <section className="card" aria-labelledby="daily-alerts">
      <h2 id="daily-alerts">Para atender</h2>
      {alerts.length === 0 ? (
        <p className="empty">Todo en orden.</p>
      ) : (
        <ul className="daily-alerts">
          {alerts.map((alert) => (
            <li key={alert.id}>
              <Link to={alert.to}>{alert.text}</Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
