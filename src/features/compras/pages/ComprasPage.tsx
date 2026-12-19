import { useCallback, useEffect, useState } from 'react'
import { ApiError } from '@/shared/api'
import { proveedoresApi } from '@/features/proveedores/api/proveedores.api'
import type { Supplier } from '@/features/proveedores/types'
import { stockApi } from '@/features/stock/api/stock.api'
import { comprasApi } from '../api/compras.api'
import { PurchaseForm } from '../components/PurchaseForm'
import { PurchasesTable } from '../components/PurchasesTable'
import type { PurchasableArticle, Purchase, PurchaseInput } from '../types'
import { purchasableArticles } from '../utils/articles'

function ComprasPage() {
  const [purchases, setPurchases] = useState<Purchase[]>([])
  const [suppliers, setSuppliers] = useState<Supplier[]>([])
  const [articles, setArticles] = useState<PurchasableArticle[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const [purchaseList, supplierList, products, containers, supplies] = await Promise.all([
        comprasApi.list(),
        proveedoresApi.list(),
        stockApi.listProducts(),
        stockApi.listContainers(),
        stockApi.listSupplies(),
      ])
      setPurchases(purchaseList)
      setSuppliers(supplierList.filter((supplier) => supplier.isActive))
      setArticles(purchasableArticles(products, containers, supplies))
      setError(null)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudieron cargar las compras')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  async function savePurchase(input: PurchaseInput) {
    await comprasApi.create(input)
    await load()
  }

  return (
    <section className="page">
      <header className="page-head">
        <h1>Compras</h1>
        <p>{purchases.length} registradas</p>
      </header>

      {error && <p className="alert">{error}</p>}

      {loading ? (
        <p className="page-loading">Cargando…</p>
      ) : (
        <>
          <PurchaseForm suppliers={suppliers} articles={articles} onSave={savePurchase} />
          <PurchasesTable purchases={purchases} />
        </>
      )}
    </section>
  )
}

export default ComprasPage
