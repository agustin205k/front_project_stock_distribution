import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { listStoreProducts } from '../api/tienda.api'
import type { Product, ProductCategory } from '@/features/productos/types'
import './TiendaPage.css'

const CATEGORY_ORDER: ProductCategory[] = ['AGUA', 'SODA', 'DISPENSER', 'OTRO']

const CATEGORY_LABELS: Record<ProductCategory, string> = {
  AGUA: 'Agua',
  SODA: 'Soda',
  DISPENSER: 'Dispensers',
  OTRO: 'Otros',
}

type CartItem = { product: Product; quantity: number }

function TiendaPage() {
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [cart, setCart] = useState<Record<string, CartItem>>({})

  useEffect(() => {
    let active = true

    async function load() {
      try {
        const data = await listStoreProducts()
        if (!active) return
        setProducts(data)
        setError(null)
      } catch (err) {
        if (!active) return
        setError(err instanceof Error ? err.message : 'No se pudieron cargar los productos')
      } finally {
        if (active) setLoading(false)
      }
    }

    load()

    return () => {
      active = false
    }
  }, [])

  const visibleProducts = products.filter((product) => product.active && product.visibleInStore)
  const cartItems = Object.values(cart)
  const cartCount = cartItems.reduce((sum, item) => sum + item.quantity, 0)
  const cartTotal = cartItems.reduce((sum, item) => sum + item.quantity * item.product.price, 0)

  function addToCart(product: Product) {
    if (product.stock <= 0) return
    setCart((prev) => {
      const current = prev[product._id]
      const quantity = current ? Math.min(current.quantity + 1, product.stock) : 1
      return { ...prev, [product._id]: { product, quantity } }
    })
  }

  function changeQty(productId: string, delta: number) {
    setCart((prev) => {
      const current = prev[productId]
      if (!current) return prev
      const quantity = current.quantity + delta
      if (quantity < 1 || quantity > current.product.stock) return prev
      return { ...prev, [productId]: { ...current, quantity } }
    })
  }

  function removeFromCart(productId: string) {
    setCart((prev) => {
      const next = { ...prev }
      delete next[productId]
      return next
    })
  }

  return (
    <div className="store-page">
      <header className="store-header">
        <div className="store-brand">
          <strong>Azahares</strong>
          <span>Agua y soda</span>
        </div>
        <div className="store-header-actions">
          {cartCount > 0 && (
            <span className="store-cart">
              Carrito ({cartCount}) · ${cartTotal}
            </span>
          )}
          <Link to="/login" className="store-login-link">
            Ingresar
          </Link>
        </div>
      </header>

      <main className="store-main">
        <div className="store-hero">
          <div className="store-title">
            <h1>Nuestros productos</h1>
            <p>Elegí lo que necesitás para tu hogar o negocio</p>
          </div>
        </div>

        {loading && <p className="page-loading">Cargando…</p>}
        {error && <p className="alert">{error}</p>}
        {!loading && !error && visibleProducts.length === 0 && (
          <p className="empty">No hay productos disponibles.</p>
        )}

        {!loading &&
          !error &&
          CATEGORY_ORDER.map((category) => {
            const items = visibleProducts.filter((product) => product.category === category)
            if (items.length === 0) return null

            return (
              <section key={category} className="store-section">
                <h2>{CATEGORY_LABELS[category]}</h2>
                <div className="store-grid">
                  {items.map((product) => (
                    <article
                      key={product._id}
                      className={`store-card store-card--${category.toLowerCase()}`}
                    >
                      <span className="store-card-icon" aria-hidden="true" />
                      <div className="store-card-body">
                        <p className="store-category">{CATEGORY_LABELS[product.category]}</p>
                        <h3>{product.name}</h3>
                      </div>
                      <div className="store-card-footer">
                        <div className="store-card-info">
                          <p className="store-price">${product.price}</p>
                          {product.stock <= 0 && <span className="badge badge-alert">Sin stock</span>}
                          {product.stock > 0 &&
                            product.minStock > 0 &&
                            product.stock <= product.minStock && (
                              <span className="badge badge-alert">Stock bajo</span>
                            )}
                        </div>
                        <button
                          type="button"
                          className="store-add-btn"
                          disabled={product.stock <= 0}
                          onClick={() => addToCart(product)}
                        >
                          Agregar
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            )
          })}
      </main>
    </div>
  )
}

export default TiendaPage
