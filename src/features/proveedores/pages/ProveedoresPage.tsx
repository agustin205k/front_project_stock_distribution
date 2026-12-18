import { useCallback, useEffect, useState } from 'react'
import { ApiError } from '@/shared/api'
import { proveedoresApi } from '../api/proveedores.api'
import { SupplierForm } from '../components/SupplierForm'
import { SuppliersTable } from '../components/SuppliersTable'
import type { Supplier, SupplierInput } from '../types'

function ProveedoresPage() {
  const [suppliers, setSuppliers] = useState<Supplier[]>([])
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
    await proveedoresApi.create(input)
    await load()
  }

  return (
    <section className="page">
      <header className="page-head">
        <h1>Proveedores</h1>
        <p>{suppliers.length} registrados</p>
      </header>

      {error && <p className="alert">{error}</p>}

      <SupplierForm onSave={saveSupplier} />

      {loading ? (
        <p className="page-loading">Cargando…</p>
      ) : (
        <SuppliersTable suppliers={suppliers} />
      )}
    </section>
  )
}

export default ProveedoresPage
