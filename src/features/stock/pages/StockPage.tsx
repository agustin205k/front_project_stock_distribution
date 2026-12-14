import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { ApiError } from '@/shared/api'
import type { Product } from '@/features/productos/types'
import { stockApi } from '../api/stock.api'
import type { InventoryMovement, MovementType } from '../types'

function articleName(article: InventoryMovement['article']): string {
  return typeof article === 'string' ? article : article.name
}

function StockPage() {
  const [movements, setMovements] = useState<InventoryMovement[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [type, setType] = useState<MovementType>('ingreso')
  const [article, setArticle] = useState('')
  const [quantity, setQuantity] = useState('')
  const [reason, setReason] = useState('')
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    try {
      const [movementList, productList] = await Promise.all([
        stockApi.listMovements(),
        stockApi.listProducts(),
      ])
      setMovements(movementList)
      setProducts(productList)
      setError(null)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo cargar el stock')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    try {
      await stockApi.createMovement({
        type,
        articleType: 'product',
        article,
        quantity: Number(quantity),
        reason,
      })
      setArticle('')
      setQuantity('')
      setReason('')
      await load()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo registrar el movimiento')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="page">
      <header className="page-head">
        <h1>Stock</h1>
        <p>Movimientos de inventario</p>
      </header>

      {error && <p className="alert">{error}</p>}

      <form className="card form-grid" onSubmit={handleSubmit}>
        <label>
          Tipo
          <select value={type} onChange={(event) => setType(event.target.value as MovementType)}>
            <option value="ingreso">Ingreso</option>
            <option value="egreso">Egreso</option>
            <option value="ajuste">Ajuste</option>
          </select>
        </label>
        <label>
          Producto
          <select value={article} onChange={(event) => setArticle(event.target.value)} required>
            <option value="">Seleccionar…</option>
            {products.map((product) => (
              <option key={product._id} value={product._id}>
                {product.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Cantidad
          <input
            type="number"
            min="0"
            value={quantity}
            onChange={(event) => setQuantity(event.target.value)}
            required
          />
        </label>
        <label>
          Motivo
          <input value={reason} onChange={(event) => setReason(event.target.value)} />
        </label>
        <button type="submit" disabled={saving}>
          {saving ? 'Registrando…' : 'Registrar movimiento'}
        </button>
      </form>

      {loading ? (
        <p className="page-loading">Cargando…</p>
      ) : (
        <table className="table">
          <thead>
            <tr>
              <th>Fecha</th>
              <th>Tipo</th>
              <th>Artículo</th>
              <th>Cantidad</th>
              <th>Motivo</th>
            </tr>
          </thead>
          <tbody>
            {movements.map((movement) => (
              <tr key={movement._id}>
                <td>{new Date(movement.createdAt).toLocaleString()}</td>
                <td>{movement.type}</td>
                <td>{articleName(movement.article)}</td>
                <td>{movement.quantity}</td>
                <td>{movement.reason ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  )
}

export default StockPage
