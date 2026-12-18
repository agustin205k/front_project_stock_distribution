import type { ClientAccount } from '../types'
import { Balance } from './Balance'

export function AccountsTable({ accounts }: { accounts: ClientAccount[] }) {
  if (accounts.length === 0) {
    return <p className="empty">Todavía no hay boletas registradas.</p>
  }

  return (
    <table className="table">
      <thead>
        <tr>
          <th>Cliente</th>
          <th>Boletas</th>
          <th>Saldo</th>
        </tr>
      </thead>
      <tbody>
        {accounts.map((account) => (
          <tr key={account.clientId}>
            <td>{account.name}</td>
            <td>{account.movements.length}</td>
            <td>
              <Balance amount={account.balance} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
