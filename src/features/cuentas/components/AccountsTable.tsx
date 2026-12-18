import type { ClientAccount } from '../types'
import { Balance } from './Balance'
import './AccountsTable.css'

interface AccountsTableProps {
  accounts: ClientAccount[]
  selectedId: string | null
  onSelect: (clientId: string | null) => void
}

export function AccountsTable({ accounts, selectedId, onSelect }: AccountsTableProps) {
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
          <th />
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
            <td>
              <button
                type="button"
                className="account-toggle"
                aria-expanded={account.clientId === selectedId}
                aria-label={`Movimientos de ${account.name}`}
                onClick={() => onSelect(account.clientId === selectedId ? null : account.clientId)}
              >
                {account.clientId === selectedId ? 'Ocultar' : 'Ver movimientos'}
              </button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
