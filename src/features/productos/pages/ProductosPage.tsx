import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { ApiError } from '@/shared/api'
import { productosApi } from '../api/productos.api'
import type { Product, ProductCategory } from '../types'

const categories: ProductCategory[] = ['AGUA', 'SODA', 'DISPENSER', 'OTRO']

function ProductosPage() {
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [category, setCategory] = useState<ProductCategory>('AGUA')
  const [price, setPrice] = useState('')
  const [minStock, setMinStock] = useState('')
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    try {
      setProducts(await productosApi.list())
      setError(null)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudieron cargar los productos')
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
      await productosApi.create({
        name,
        category,
        price: Number(price),
        minStock: minStock ? Number(minStock) : undefined,
      })
      setName('')
      setPrice('')
      setMinStock('')
      await load()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo crear el producto')
    } finally {
      setSaving(false)
    }
  }

  async function handleRemove(id: string) {
    try {
      await productosApi.remove(id)
      await load()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo eliminar el producto')
    }
  }

  return (
    <section className="page">
      <header className="page-head">
        <h1>Productos</h1>
        <p>{products.length} en catálogo</p>
      </header>

      {error && <p className="alert">{error}</p>}

      <form className="card form-grid" onSubmit={handleSubmit}>
        <label>
          Nombre
          <input value={name} onChange={(event) => setName(event.target.value)} required />
        </label>
        <label>
          Categoría
          <select
            value={category}
            onChange={(event) => setCategory(event.target.value as ProductCategory)}
          >
            {categories.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </label>
        <label>
          Precio
          <input
            type="number"
            min="0"
            step="0.01"
            value={price}
            onChange={(event) => setPrice(event.target.value)}
            required
          />
        </label>
        <label>
          Stock mínimo
          <input
            type="number"
            min="0"
            value={minStock}
            onChange={(event) => setMinStock(event.target.value)}
          />
        </label>
        <button type="submit" disabled={saving}>
          {saving ? 'Guardando…' : 'Agregar producto'}
        </button>
      </form>

      {loading ? (
        <p className="page-loading">Cargando…</p>
      ) : (
        <table className="table">
          <thead>
            <tr>
              <th>Nombre</th>
              <th>Categoría</th>
              <th>Precio</th>
              <th>Stock</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {products.map((product) => (
              <tr key={product._id}>
                <td>{product.name}</td>
                <td>{product.category}</td>
                <td>${product.price}</td>
                <td>
                  {product.stock}
                  {product.stock <= product.minStock && product.minStock > 0 && (
                    <span className="badge badge-alert">bajo</span>
                  )}
                </td>
                <td>
                  <button type="button" onClick={() => handleRemove(product._id)}>
                    Eliminar
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  )
}

export default ProductosPage
