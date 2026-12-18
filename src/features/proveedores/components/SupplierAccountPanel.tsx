import { useCallback, useEffect, useState } from 'react'
import { ApiError } from '@/shared/api'
import { formatCents } from '@/shared/utils'
import { proveedoresApi } from '../api/proveedores.api'
import type { Supplier, SupplierAccount } from '../types'
import { MovementsTable } from './MovementsTable'
import { PaymentForm } from './PaymentForm'
import './SupplierAccountPanel.css'

interface SupplierAccountPanelProps {
  supplier: Supplier
  onClose: () => void
}

export function SupplierAccountPanel({ supplier, onClose }: SupplierAccountPanelProps) {
  const [account, setAccount] = useState<SupplierAccount | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      setAccount(await proveedoresApi.getAccount(supplier._id))
      setError(null)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo cargar la cuenta')
    }
  }, [supplier._id])

  useEffect(() => {
    load()
  }, [load])

  return (
    <section className="card supplier-account" aria-labelledby="supplier-account">
      <div className="page-head">
        <h2 id="supplier-account">Cuenta de {supplier.name}</h2>
        <button type="button" onClick={onClose}>
          Cerrar
        </button>
      </div>

      {error && (
        <p className="alert" role="alert">
          {error}
        </p>
      )}

      {account ? (
        <>
          <dl className="stats">
            <div className="stat">
              <dt>Comprado</dt>
              <dd>
                <strong>{formatCents(account.purchasedCents)}</strong>
              </dd>
            </div>
            <div className="stat">
              <dt>Pagado</dt>
              <dd>
                <strong>{formatCents(account.paidCents)}</strong>
              </dd>
            </div>
            <div className="stat">
              <dt>{account.balanceCents < 0 ? 'A favor' : 'Le debemos'}</dt>
              <dd>
                <strong>{formatCents(Math.abs(account.balanceCents))}</strong>
              </dd>
            </div>
          </dl>
          <PaymentForm supplierId={supplier._id} onPaid={load} />
          <MovementsTable movements={account.movements} />
        </>
      ) : (
        !error && <p className="page-loading">Cargando…</p>
      )}
    </section>
  )
}
