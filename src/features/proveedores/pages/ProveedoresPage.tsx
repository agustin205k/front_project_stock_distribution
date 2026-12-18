import { useCallback, useEffect, useState } from 'react'
import { ApiError } from '@/shared/api'
import { proveedoresApi } from '../api/proveedores.api'
import { SupplierAccountPanel } from '../components/SupplierAccountPanel'
import { SupplierForm } from '../components/SupplierForm'
import { SuppliersTable } from '../components/SuppliersTable'
import type { Supplier, SupplierInput } from '../types'

function ProveedoresPage() {
  const [suppliers, setSuppliers] = useState<Supplier[]>([])
  const [editing, setEditing] = useState<Supplier | null>(null)
  const [accountOf, setAccountOf] = useState<Supplier | null>(null)
  const [savingId, setSavingId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      setSuppliers(await proveedoresApi.list())
      setError(null)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudieron cargar los proveedores')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  async function saveSupplier(input: SupplierInput) {
    if (editing) {
      await proveedoresApi.update(editing._id, input)
      setEditing(null)
    } else {
      await proveedoresApi.create(input)
    }
    await load()
  }

  // La baja no borra: conserva las compras y la cuenta del proveedor.
  async function toggleActive(supplier: Supplier) {
    setSavingId(supplier._id)
    try {
      await proveedoresApi.update(supplier._id, { isActive: !supplier.isActive })
      await load()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo actualizar el proveedor')
    } finally {
      setSavingId(null)
    }
  }

  return (
    <section className="page">
      <header className="page-head">
        <h1>Proveedores</h1>
        <p>{suppliers.length} registrados</p>
      </header>

      {error && <p className="alert">{error}</p>}

      <SupplierForm
        key={editing?._id ?? 'new'}
        supplier={editing ?? undefined}
        onSave={saveSupplier}
        onCancel={editing ? () => setEditing(null) : undefined}
      />

      {loading ? (
        <p className="page-loading">Cargando…</p>
      ) : (
        <SuppliersTable
          suppliers={suppliers}
          savingId={savingId}
          onOpenAccount={setAccountOf}
          onEdit={setEditing}
          onToggleActive={toggleActive}
        />
      )}

      {accountOf && (
        <SupplierAccountPanel
          key={accountOf._id}
          supplier={accountOf}
          onClose={() => setAccountOf(null)}
        />
      )}
    </section>
  )
}

export default ProveedoresPage
