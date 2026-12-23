import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { getToken } from '../../../shared/api/api'
import Drawing from '../../../shared/components/Drawing'
import { chooseDrawing, KEY_DRAWINGS, type KeyDrawing } from '../../../shared/utils/drawings'
import { formatPesos } from '../../../shared/utils/money'
import { normalizePhone } from '../../../shared/utils/phone'
import {
  createStoreOrder,
  getStoreProducts,
  type StorePayment,
  type StoreProduct,
} from '../api/store.api'
import StoreLocationPicker, { type StoreLocation } from '../components/StoreLocationPicker'
import '../../../styles/pages/store.css'

const MAX_QUANTITY = 1000

// La categoría sale del dibujo del producto: la base no la guarda aparte.
const CATEGORIES: { label: string; drawings: KeyDrawing[] }[] = [
  { label: 'Agua', drawings: ['agua', 'bidon12', 'bidon20'] },
  { label: 'Soda', drawings: ['soda'] },
  { label: 'Dispensers', drawings: ['natural', 'frio'] },
  { label: 'Otros', drawings: ['gas'] },
]

function drawingOf({ asset, name }: StoreProduct): KeyDrawing {
  return KEY_DRAWINGS.find((key) => key === asset) ?? chooseDrawing(name)
}

type CartItem = { product: StoreProduct; quantity: number }

function StorePage() {
  const [products, setProducts] = useState<StoreProduct[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [cart, setCart] = useState<Record<string, CartItem>>({})
  const [customerName, setCustomerName] = useState('')
  const [customerPhone, setCustomerPhone] = useState('')
  const [address, setAddress] = useState('')
  const [location, setLocation] = useState<StoreLocation | null>(null)
  const [note, setNote] = useState('')
  const [paymentMethod, setPaymentMethod] = useState<StorePayment>('EFECTIVO')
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
        const data = await getStoreProducts()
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

  const cartItems = Object.values(cart)
  const cartCount = cartItems.reduce((sum, item) => sum + item.quantity, 0)
  const cartTotal = cartItems.reduce((sum, item) => sum + item.quantity * item.product.price, 0)

  function addToCart(product: StoreProduct) {
    setCart((prev) => {
      const current = prev[product._id]
      const quantity = current ? Math.min(current.quantity + 1, MAX_QUANTITY) : 1
      return { ...prev, [product._id]: { product, quantity } }
    })
  }

  function changeQty(productId: string, delta: number) {
    setCart((prev) => {
      const current = prev[productId]
      if (!current) return prev
      const quantity = current.quantity + delta
      if (quantity < 1 || quantity > MAX_QUANTITY) return prev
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

  // En la tarjeta, al restar el último el producto sale del carrito.
  function removeOne(productId: string) {
    if (cart[productId]?.quantity === 1) removeFromCart(productId)
    else changeQty(productId, -1)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (cartItems.length === 0) {
      setSubmitError('Agregá al menos un producto al pedido')
      return
    }
    if (!customerName.trim() || !address.trim()) {
      setSubmitError('Completá tu nombre y tu dirección')
      return
    }
    const phone = normalizePhone(customerPhone)
    if (!phone) {
      setSubmitError('El teléfono no es válido: escribí característica y número, como 381 412-3456')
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
          <strong>Azahares del Tafí</strong>
          <span>Agua y soda</span>
        </div>
        <div className="store-header-actions">
          <button
            type="button"
            className="store-cart-btn"
            aria-label={`Carrito, ${cartCount} productos, total ${formatPesos(cartTotal)}`}
            title={`Total: ${formatPesos(cartTotal)}`}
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
          <Link to={getToken() ? '/' : '/login'} className="store-login-link">
            {getToken() ? 'Volver al sistema' : 'Ingresar'}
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

        {loading && <p className="store-message">Cargando…</p>}
        {error && <p className="store-alert" role="alert">{error}</p>}
        {!loading && !error && products.length === 0 && (
          <p className="store-message">No hay productos disponibles.</p>
        )}

        {!loading &&
          !error &&
          CATEGORIES.map(({ label, drawings }) => {
            const items = products.filter((product) => drawings.includes(drawingOf(product)))
            if (items.length === 0) return null

            return (
              <section key={label} className="store-section">
                <h2>{label}</h2>
                <div className="store-grid">
                  {items.map((product) => (
                    <article
                      key={product._id}
                      className="store-card"
                    >
                      {product.imageUrl ? (
                        <img
                          className="store-card-image"
                          src={product.imageUrl}
                          alt=""
                          loading="lazy"
                        />
                      ) : (
                        <div className="store-card-image">
                          <Drawing drawing={drawingOf(product)} />
                        </div>
                      )}
                      <div className="store-card-body">
                        <p className="store-category">{label}</p>
                        <h3>{product.name}</h3>
                      </div>
                      <div className="store-card-footer">
                        <div className="store-card-info">
                          <p className="store-price">{formatPesos(product.price)}</p>
                        </div>
                        {cart[product._id] ? (
                          <div className="store-qty store-card-qty">
                            <button
                              type="button"
                              aria-label={`Quitar un ${product.name}`}
                              onClick={() => removeOne(product._id)}
                            >
                              −
                            </button>
                            <span aria-live="polite">{cart[product._id].quantity}</span>
                            <button
                              type="button"
                              aria-label={`Agregar un ${product.name}`}
                              onClick={() => addToCart(product)}
                            >
                              +
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            className="store-add-btn"
                            onClick={() => addToCart(product)}
                          >
                            Agregar
                          </button>
                        )}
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
                    <p className="store-message">Tu carrito está vacío.</p>
                  ) : (
                    <>
                      <ul className="store-order-items">
                        {cartItems.map((item) => (
                          <li key={item.product._id} className="store-order-row">
                            <span className="store-order-name">{item.product.name}</span>
                            <div className="store-qty">
                              <button type="button" aria-label={`Quitar un ${item.product.name}`} onClick={() => changeQty(item.product._id, -1)}>
                                -
                              </button>
                              <span>{item.quantity}</span>
                              <button type="button" aria-label={`Agregar un ${item.product.name}`} onClick={() => changeQty(item.product._id, 1)}>
                                +
                              </button>
                            </div>
                            <span className="store-order-subtotal">
                              {formatPesos(item.product.price * item.quantity)}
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
                        Total: <strong>{formatPesos(cartTotal)}</strong>
                      </p>
                    </>
                  )}

                  <form className="store-order-form" onSubmit={handleSubmit}>
                    <label>
                      Nombre *
                      <input
                        value={customerName}
                        onChange={(event) => setCustomerName(event.target.value)}
                        maxLength={80}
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
                        maxLength={30}
                        autoComplete="tel"
                        required
                      />
                    </label>
                    <label>
                      Dirección *
                      <input
                        value={address}
                        onChange={(event) => setAddress(event.target.value)}
                        maxLength={150}
                        autoComplete="street-address"
                        required
                      />
                    </label>
                    <div className="store-location-field">
                      <span className="store-location-label">Ubicación de entrega (opcional)</span>
                      <StoreLocationPicker value={location} onChange={setLocation} />
                    </div>
                    <label>
                      Nota
                      <input
                        value={note}
                        onChange={(event) => setNote(event.target.value)}
                        maxLength={200}
                      />
                    </label>
                    <label>
                      Pago
                      <select
                        value={paymentMethod}
                        onChange={(event) => setPaymentMethod(event.target.value as StorePayment)}
                      >
                        <option value="EFECTIVO">Efectivo</option>
                        <option value="TRANSFERENCIA">Transferencia</option>
                      </select>
                    </label>
                    {submitError && <p className="store-alert" role="alert">{submitError}</p>}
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
          <strong>Azahares del Tafí</strong>
          <span>Agua y soda a domicilio</span>
        </div>
        <p className="store-footer-copy">© 2026 Azahares del Tafí</p>
      </footer>
    </div>
  )
}

export default StorePage
