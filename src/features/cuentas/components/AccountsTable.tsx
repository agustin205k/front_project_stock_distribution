import type { ClientBalance } from '../types'
import { Balance } from './Balance'
import './AccountsTable.css'

interface AccountsTableProps {
  accounts: ClientBalance[]
  selectedId: string | null
  onSelect: (clientId: string | null) => void
}

export function AccountsTable({ accounts, selectedId, onSelect }: AccountsTableProps) {
  if (accounts.length === 0) {
    return <p className="empty">Todavía no hay cuentas con movimientos.</p>
  }

  return (
    <table className="table">
      <thead>
        <tr>
          <th>Cliente</th>
          <th>Saldo</th>
          <th />
        </tr>
      </thead>
      <tbody>
        {accounts.map((account) => (
          <tr key={account.clientId}>
            <td>{account.name}</td>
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
