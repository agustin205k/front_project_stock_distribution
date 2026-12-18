import type { ClientAccount } from '../types'
import { formatMoney } from '../utils/accounts'
import { Balance } from './Balance'
import './AccountDetail.css'

function formatDay(date: string): string {
  return new Date(date).toLocaleDateString('es-AR', {
    timeZone: 'America/Argentina/Buenos_Aires',
  })
}

export function AccountDetail({ account }: { account: ClientAccount }) {
  return (
    <section className="card account-detail" aria-labelledby="account-detail">
      <h2 id="account-detail">Movimientos de {account.name}</h2>
      <table className="table">
        <thead>
          <tr>
            <th>Fecha</th>
            <th>Compró</th>
            <th>Pagó</th>
            <th>Saldo</th>
          </tr>
        </thead>
        <tbody>
          {account.movements.map((movement) => (
            <tr key={movement.id}>
              <td>{formatDay(movement.date)}</td>
              <td>{formatMoney(movement.total)}</td>
              <td>{formatMoney(movement.paid)}</td>
              <td>
                <Balance amount={movement.balance} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}
