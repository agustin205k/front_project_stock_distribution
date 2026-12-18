import { useCallback, useEffect, useState } from 'react'
import { ApiError } from '@/shared/api'
import { cuentasApi } from '../api/cuentas.api'
import type { ClientAccount } from '../types'
import { formatDay, formatMoney, movementLabel } from '../utils/format'
import { Balance } from './Balance'
import { MovementForm } from './MovementForm'
import './AccountDetail.css'

interface AccountDetailProps {
  clientId: string
  name: string
  onChanged: () => Promise<void>
}

export function AccountDetail({ clientId, name, onChanged }: AccountDetailProps) {
  const [account, setAccount] = useState<ClientAccount | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      setAccount(await cuentasApi.get(clientId))
      setError(null)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo cargar la cuenta')
    }
  }, [clientId])

  useEffect(() => {
    load()
  }, [load])

  async function handleSaved() {
    await Promise.all([load(), onChanged()])
  }

  return (
    <section className="card account-detail" aria-labelledby="account-detail">
      <div className="page-head">
        <h2 id="account-detail">Cuenta de {name}</h2>
        {account && <Balance amount={account.balance} />}
      </div>

      {error && (
        <p className="alert" role="alert">
          {error}
        </p>
      )}
      {!account && !error && <p className="page-loading">Cargando…</p>}
      {account && <MovementForm clientId={clientId} onSaved={handleSaved} />}
      {account &&
        (account.movements.length === 0 ? (
          <p className="empty">Todavía no tiene movimientos.</p>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Detalle</th>
                <th>Debe</th>
                <th>Pagó</th>
                <th>Saldo</th>
              </tr>
            </thead>
            <tbody>
              {account.movements.map((movement) => (
                <tr key={movement.id}>
                  <td>{formatDay(movement.date)}</td>
                  <td>{movementLabel(movement)}</td>
                  <td>{movement.total ? formatMoney(movement.total) : '—'}</td>
                  <td>{movement.paid ? formatMoney(movement.paid) : '—'}</td>
                  <td>
                    <Balance amount={movement.balance} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ))}
    </section>
  )
}
