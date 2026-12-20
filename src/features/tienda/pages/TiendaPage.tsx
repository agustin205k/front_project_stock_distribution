import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { createStoreOrder, listStoreProducts } from '../api/tienda.api'
import { LocationPicker, type Location } from '../components/LocationPicker'
import type { Product, ProductCategory } from '@/features/productos/types'
import type { PaymentMethod } from '@/features/pedidos/types'
import {
  MAX_LENGTH,
  PHONE_ERROR,
  cloudinaryImage,
  missingRequired,
  normalizePhone,
} from '@/shared/utils'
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
  const [customerName, setCustomerName] = useState('')
  const [customerPhone, setCustomerPhone] = useState('')
  const [address, setAddress] = useState('')
  const [location, setLocation] = useState<Location | null>(null)
  const [note, setNote] = useState('')
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('EFECTIVO')
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const [cartOpen, setCartOpen] = useState(false)

  const closeCart = useCallback(() => {
    setCartOpen(false)
    setSuccess(false)
  }, [])

  useEffect(() => {
    if (!cartOpen) return
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') closeCart()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [cartOpen, closeCart])

  useEffect(() => {
    if (!cartOpen) return
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
    }
  }, [cartOpen])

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

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (cartItems.length === 0) {
      setSubmitError('Agregá al menos un producto al pedido')
      return
    }
    const missing = missingRequired([
      ['Nombre', customerName],
      ['Teléfono', customerPhone],
      ['Dirección', address],
    ])
    if (missing) {
      setSubmitError(missing)
      return
    }
    const phone = normalizePhone(customerPhone)
    if (!phone) {
      setSubmitError(PHONE_ERROR)
      return
    }
    setSubmitting(true)
    setSubmitError(null)
    try {
      await createStoreOrder({
        customerName: customerName.trim(),
        customerPhone: phone,
        address: address.trim(),
        ...(location ? { lat: location.lat, lng: location.lng } : {}),
        note: note.trim() || undefined,
        paymentMethod,
        items: cartItems.map((item) => ({
          product: item.product._id,
          quantity: item.quantity,
        })),
      })
      setCart({})
      setCustomerName('')
      setCustomerPhone('')
      setAddress('')
      setLocation(null)
      setNote('')
      setPaymentMethod('EFECTIVO')
      setSuccess(true)
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'No se pudo enviar el pedido')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="store-page">
      <header className="store-header">
        <div className="store-brand">
          <strong>Azahares</strong>
          <span>Agua y soda</span>
        </div>
        <div className="store-header-actions">
          <button
            type="button"
            className="store-cart-btn"
            aria-label={`Carrito, ${cartCount} productos, total $${cartTotal}`}
            title={`Total: $${cartTotal}`}
            onClick={() => setCartOpen(true)}
          >
            <svg
              className="store-cart-icon"
              viewBox="0 0 24 24"
              width="26"
              height="26"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="9" cy="21" r="1" />
              <circle cx="20" cy="21" r="1" />
              <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
            </svg>
            {cartCount > 0 && <span className="store-cart-badge">{cartCount}</span>}
          </button>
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
                      {product.image && (
                        <img
                          className="store-card-image"
                          src={cloudinaryImage(product.image.url, 600)}
                          alt={product.name}
                          loading="lazy"
                        />
                      )}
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

        {cartOpen && (
          <div className="store-modal-overlay" onClick={closeCart}>
            <section
              className="store-modal"
              role="dialog"
              aria-modal="true"
              aria-label="Tu pedido"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="store-modal-header">
                <h2>{success ? 'Pedido recibido' : 'Tu pedido'}</h2>
                <button
                  type="button"
                  className="store-modal-close"
                  aria-label="Cerrar"
                  onClick={closeCart}
                >
                  ×
                </button>
              </div>

              {success ? (
                <div className="store-success">
                  <p>Gracias, recibimos tu pedido. Te vamos a contactar para coordinar la entrega.</p>
                  <button type="button" onClick={closeCart}>
                    Hacer otro pedido
                  </button>
                </div>
              ) : (
                <>
                  {cartItems.length === 0 ? (
                    <p className="empty">Tu carrito está vacío.</p>
                  ) : (
                    <>
                      <ul className="store-order-items">
                        {cartItems.map((item) => (
                          <li key={item.product._id} className="store-order-row">
                            <span className="store-order-name">{item.product.name}</span>
                            <div className="store-qty">
                              <button type="button" onClick={() => changeQty(item.product._id, -1)}>
                                -
                              </button>
                              <span>{item.quantity}</span>
                              <button type="button" onClick={() => changeQty(item.product._id, 1)}>
                                +
                              </button>
                            </div>
                            <span className="store-order-subtotal">
                              ${item.product.price * item.quantity}
                            </span>
                            <button
                              type="button"
                              className="store-remove-btn"
                              onClick={() => removeFromCart(item.product._id)}
                            >
                              Quitar
                            </button>
                          </li>
                        ))}
                      </ul>
                      <p className="store-order-total">
                        Total: <strong>${cartTotal}</strong>
                      </p>
                    </>
                  )}

                  <form className="store-order-form" onSubmit={handleSubmit}>
                    <label>
                      Nombre *
                      <input
                        value={customerName}
                        onChange={(event) => setCustomerName(event.target.value)}
                        maxLength={MAX_LENGTH.name}
                        autoComplete="name"
                        required
                      />
                    </label>
                    <label>
                      Teléfono *
                      <input
                        type="tel"
                        inputMode="tel"
                        placeholder="381 412-3456"
                        value={customerPhone}
                        onChange={(event) => setCustomerPhone(event.target.value)}
                        maxLength={MAX_LENGTH.phone}
                        autoComplete="tel"
                        required
                      />
                    </label>
                    <label>
                      Dirección *
                      <input
                        value={address}
                        onChange={(event) => setAddress(event.target.value)}
                        maxLength={MAX_LENGTH.address}
                        autoComplete="street-address"
                        required
                      />
                    </label>
                    <div className="store-location-field">
                      <span className="store-location-label">Ubicación de entrega (opcional)</span>
                      <LocationPicker value={location} onChange={setLocation} />
                    </div>
                    <label>
                      Nota
                      <input
                        value={note}
                        onChange={(event) => setNote(event.target.value)}
                        maxLength={MAX_LENGTH.text}
                      />
                    </label>
                    <label>
                      Pago
                      <select
                        value={paymentMethod}
                        onChange={(event) => setPaymentMethod(event.target.value as PaymentMethod)}
                      >
                        <option value="EFECTIVO">Efectivo</option>
                        <option value="TRANSFERENCIA">Transferencia</option>
                      </select>
                    </label>
                    {submitError && <p className="alert">{submitError}</p>}
                    <button
                      type="submit"
                      className="store-submit-btn"
                      disabled={submitting || cartItems.length === 0}
                    >
                      {submitting ? 'Enviando…' : 'Confirmar pedido'}
                    </button>
                  </form>
                </>
              )}
            </section>
          </div>
        )}
      </main>

      <footer className="store-footer">
        <div className="store-footer-brand">
          <strong>Azahares</strong>
          <span>Agua y soda a domicilio</span>
        </div>
        <p className="store-footer-copy">© 2026 Azahares</p>
      </footer>
    </div>
  )
}

export default TiendaPage
