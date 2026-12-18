import { useCallback, useEffect, useState } from 'react'
import { ApiError } from '@/shared/api'
import { clientesApi } from '@/features/clientes/api/clientes.api'
import type { Client } from '@/features/clientes/types'
import { cuentasApi } from '../api/cuentas.api'
import { AccountDetail } from '../components/AccountDetail'
import { AccountsTable } from '../components/AccountsTable'
import type { ClientBalance } from '../types'
import { formatMoney } from '../utils/format'

function CuentasPage() {
  const [accounts, setAccounts] = useState<ClientBalance[]>([])
  const [clients, setClients] = useState<Client[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const [accountList, clientList] = await Promise.all([cuentasApi.list(), clientesApi.list()])
      setAccounts(accountList)
      setClients(clientList)
      setError(null)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudieron cargar las cuentas')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const selected = clients.find((client) => client._id === selectedId)
  const owed = accounts.reduce((sum, account) => sum + Math.max(0, account.balance), 0)

  return (
    <section className="page">
      <header className="page-head">
        <h1>Cuentas corrientes</h1>
        {!loading && !error && <p>Total por cobrar: {formatMoney(owed)}</p>}
      </header>

      {error && <p className="alert">{error}</p>}

      {loading ? (
        <p className="page-loading">Cargando…</p>
      ) : (
        !error && (
          <>
            <div className="card form-grid">
              <label>
                Abrir la cuenta de
                <select
                  value={selectedId ?? ''}
                  onChange={(event) => setSelectedId(event.target.value || null)}
                >
                  <option value="">Seleccionar cliente…</option>
                  {clients.map((client) => (
                    <option key={client._id} value={client._id}>
                      {client.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <AccountsTable accounts={accounts} selectedId={selectedId} onSelect={setSelectedId} />
          </>
        )
      )}

      {selected && (
        <AccountDetail
          key={selected._id}
          clientId={selected._id}
          name={selected.name}
          onChanged={load}
        />
      )}
    </section>
  )
}

export default CuentasPage
