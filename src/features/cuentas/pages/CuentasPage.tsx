import { useCallback, useEffect, useState } from 'react'
import { ApiError } from '@/shared/api'
import { cuentasApi } from '../api/cuentas.api'
import { AccountDetail } from '../components/AccountDetail'
import { AccountsTable } from '../components/AccountsTable'
import type { ClientBalance } from '../types'
import { formatMoney } from '../utils/format'

function CuentasPage() {
  const [accounts, setAccounts] = useState<ClientBalance[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      setAccounts(await cuentasApi.list())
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

  const selected = accounts.find((account) => account.clientId === selectedId)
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
          <AccountsTable accounts={accounts} selectedId={selectedId} onSelect={setSelectedId} />
        )
      )}

      {selected && (
        <AccountDetail
          key={selected.clientId}
          clientId={selected.clientId}
          name={selected.name}
          onChanged={load}
        />
      )}
    </section>
  )
}

export default CuentasPage
