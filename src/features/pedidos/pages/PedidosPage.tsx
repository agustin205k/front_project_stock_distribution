import { useCallback, useEffect, useState } from 'react'
import { ApiError } from '@/shared/api'
import { clientesApi } from '@/features/clientes/api/clientes.api'
import type { Client } from '@/features/clientes/types'
import { productosApi } from '@/features/productos/api/productos.api'
import type { Product } from '@/features/productos/types'
import { pedidosApi } from '../api/pedidos.api'
import type { Order, OrderStatus, PaymentMethod } from '../types'

interface CartLine {
  product: string
  name: string
  quantity: number
  price: number
}

function itemLabel(item: Order['items'][number]): string {
  return typeof item.product === 'string' ? item.product : item.product.name
}

const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  EFECTIVO: 'Efectivo',
  TRANSFERENCIA: 'Transferencia',
  FIADO: 'Fiado',
}

function paymentLabel(method?: PaymentMethod): string {
  return method ? PAYMENT_LABELS[method] : '—'
}

function PedidosPage() {
  const [orders, setOrders] = useState<Order[]>([])
  const [clients, setClients] = useState<Client[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [client, setClient] = useState('')
  const [customerPhone, setCustomerPhone] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editPhone, setEditPhone] = useState('')
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('EFECTIVO')
  const [productId, setProductId] = useState('')
  const [quantity, setQuantity] = useState('1')
  const [cart, setCart] = useState<CartLine[]>([])
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    try {
      const [orderList, clientList, productList] = await Promise.all([
        pedidosApi.list(),
        clientesApi.list(),
        productosApi.list(),
      ])
      setOrders(orderList)
      setClients(clientList)
      setProducts(productList)
      setError(null)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudieron cargar los pedidos')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  function addLine() {
    const product = products.find((item) => item._id === productId)
    if (!product) return
    const qty = Number(quantity)
    if (!qty || qty < 1) return
    setCart((prev) => [
      ...prev,
      { product: product._id, name: product.name, quantity: qty, price: product.price },
    ])
    setProductId('')
    setQuantity('1')
  }

  function removeLine(index: number) {
    setCart((prev) => prev.filter((_, position) => position !== index))
  }

  const total = cart.reduce((sum, line) => sum + line.price * line.quantity, 0)

  async function handleCreate() {
    if (cart.length === 0) {
      setError('Agregá al menos un producto al pedido')
      return
    }
    if (!customerPhone.trim()) {
      setError('Ingresá el teléfono del cliente')
      return
    }
    setSaving(true)
    try {
      await pedidosApi.create({
        client: client || null,
        customerPhone: customerPhone.trim(),
        paymentMethod,
        items: cart.map((line) => ({
          product: line.product,
          quantity: line.quantity,
          price: line.price,
        })),
      })
      setCart([])
      setClient('')
      setCustomerPhone('')
      setPaymentMethod('EFECTIVO')
      await load()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo crear el pedido')
    } finally {
      setSaving(false)
    }
  }

  async function changeStatus(id: string, status: OrderStatus) {
    try {
      await pedidosApi.updateStatus(id, status)
      await load()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo actualizar el pedido')
    }
  }

  async function savePhone(id: string) {
    if (!editPhone.trim()) {
      setError('Ingresá el teléfono del cliente')
      return
    }
    try {
      await pedidosApi.updatePhone(id, editPhone.trim())
      setEditingId(null)
      await load()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo actualizar el teléfono')
    }
  }

  return (
    <section className="page">
      <header className="page-head">
        <h1>Pedidos</h1>
        <p>{orders.length} registrados</p>
      </header>

      {error && <p className="alert">{error}</p>}

      <div className="card">
        <h2>Nuevo pedido</h2>
        <div className="form-grid">
          <label>
            Cliente
            <select
              value={client}
              onChange={(event) => {
                const id = event.target.value
                setClient(id)
                setCustomerPhone(clients.find((item) => item._id === id)?.phone ?? '')
              }}
            >
              <option value="">Mostrador</option>
              {clients.map((item) => (
                <option key={item._id} value={item._id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Teléfono *
            <input
              value={customerPhone}
              onChange={(event) => setCustomerPhone(event.target.value)}
              required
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
          <label>
            Producto
            <select value={productId} onChange={(event) => setProductId(event.target.value)}>
              <option value="">Seleccionar…</option>
              {products.map((item) => (
                <option key={item._id} value={item._id}>
                  {item.name} — ${item.price}
                </option>
              ))}
            </select>
          </label>
          <label>
            Cantidad
            <input
              type="number"
              min="1"
              value={quantity}
              onChange={(event) => setQuantity(event.target.value)}
            />
          </label>
          <button type="button" onClick={addLine}>
            Agregar
          </button>
        </div>

        {cart.length > 0 && (
          <ul className="cart-list">
            {cart.map((line, index) => (
              <li key={`${line.product}-${index}`}>
                <span>
                  {line.name} × {line.quantity} — ${line.price * line.quantity}
                </span>
                <button type="button" onClick={() => removeLine(index)}>
                  Quitar
                </button>
              </li>
            ))}
          </ul>
        )}

        <footer className="cart-footer">
          <strong>Total: ${total}</strong>
          <button type="button" onClick={handleCreate} disabled={saving}>
            {saving ? 'Creando…' : 'Crear pedido'}
          </button>
        </footer>
      </div>

      {loading ? (
        <p className="page-loading">Cargando…</p>
      ) : (
        <table className="table">
          <thead>
            <tr>
              <th>Cliente</th>
              <th>Celular</th>
              <th>Productos</th>
              <th>Total</th>
              <th>Pago</th>
              <th>Estado</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {orders.map((order) => (
              <tr key={order._id}>
                <td>{order.client?.name ?? order.customerName ?? 'Mostrador'}</td>
                <td>
                  {editingId === order._id ? (
                    <>
                      <input
                        className="phone-edit"
                        aria-label="Teléfono"
                        value={editPhone}
                        onChange={(event) => setEditPhone(event.target.value)}
                        required
                      />
                      <button type="button" onClick={() => savePhone(order._id)}>
                        Guardar
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(null)
                          setEditPhone('')
                        }}
                      >
                        Cancelar
                      </button>
                    </>
                  ) : (
                    <>
                      <span>{order.customerPhone || order.client?.phone || '—'}</span>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(order._id)
                          setEditPhone(order.customerPhone || order.client?.phone || '')
                        }}
                      >
                        Editar
                      </button>
                    </>
                  )}
                </td>
                <td>
                  <ul className="order-items">
                    {order.items.map((item, index) => (
                      <li key={`${itemLabel(item)}-${index}`}>
                        {itemLabel(item)} × {item.quantity} — ${item.price * item.quantity}
                      </li>
                    ))}
                  </ul>
                </td>
                <td>${order.total}</td>
                <td>{paymentLabel(order.paymentMethod)}</td>
                <td>
                  <span className={`badge badge-${order.status.toLowerCase()}`}>{order.status}</span>
                </td>
                <td>
                  {order.status === 'PENDIENTE' && (
                    <>
                      <button type="button" onClick={() => changeStatus(order._id, 'CONFIRMADO')}>
                        Confirmar
                      </button>
                      <button type="button" onClick={() => changeStatus(order._id, 'ANULADO')}>
                        Anular
                      </button>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  )
}

export default PedidosPage
