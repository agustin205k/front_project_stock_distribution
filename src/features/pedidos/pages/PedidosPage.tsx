import { useCallback, useEffect, useState } from 'react'
import { ApiError } from '@/shared/api'
import { clientesApi } from '@/features/clientes/api/clientes.api'
import type { Client } from '@/features/clientes/types'
import { productosApi } from '@/features/productos/api/productos.api'
import type { Product } from '@/features/productos/types'
import { repartoApi } from '@/features/reparto/api/reparto.api'
import type { Delivery, DeliveryStop } from '@/features/reparto/types'
import { pedidosApi } from '../api/pedidos.api'
import { OrdersToAssign } from '../components/OrdersToAssign'
import { PendingOrders } from '../components/PendingOrders'
import type { Order, OrderStatus, PaymentMethod } from '../types'
import { customerLabel, customerPhone, itemLabel, paymentLabel } from '../utils/orders'

interface CartLine {
  product: string
  name: string
  quantity: number
  price: number
}

function PedidosPage() {
  const [orders, setOrders] = useState<Order[]>([])
  const [clients, setClients] = useState<Client[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [deliveries, setDeliveries] = useState<Delivery[]>([])
  const [stops, setStops] = useState<DeliveryStop[][]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [client, setClient] = useState('')
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('EFECTIVO')
  const [productId, setProductId] = useState('')
  const [quantity, setQuantity] = useState('1')
  const [cart, setCart] = useState<CartLine[]>([])
  const [saving, setSaving] = useState(false)
  const [savingId, setSavingId] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const [orderList, clientList, productList, deliveryList] = await Promise.all([
        pedidosApi.list(),
        clientesApi.list(),
        productosApi.list(),
        repartoApi.listDeliveries(),
      ])
      const stopLists = await Promise.all(
        deliveryList.map((delivery) => repartoApi.listStops(delivery._id)),
      )
      setOrders(orderList)
      setClients(clientList)
      setProducts(productList)
      setDeliveries(deliveryList)
      setStops(stopLists)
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
    setSaving(true)
    try {
      await pedidosApi.create({
        client: client || null,
        paymentMethod,
        items: cart.map((line) => ({
          product: line.product,
          quantity: line.quantity,
          price: line.price,
        })),
      })
      setCart([])
      setClient('')
      setPaymentMethod('EFECTIVO')
      await load()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo crear el pedido')
    } finally {
      setSaving(false)
    }
  }

  async function changeStatus(id: string, status: OrderStatus) {
    setSavingId(id)
    try {
      await pedidosApi.updateStatus(id, status)
      await load()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo actualizar el pedido')
    } finally {
      setSavingId(null)
    }
  }

  async function assignToDelivery(order: Order, deliveryId: string) {
    if (!order.client) return
    const position = deliveries.findIndex((delivery) => delivery._id === deliveryId)
    const lastIndex = Math.max(-1, ...(stops[position] ?? []).map((stop) => stop.orderIndex))
    setSavingId(order._id)
    try {
      await pedidosApi.addToDelivery(deliveryId, order.client._id, order._id, lastIndex + 1)
      await load()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo sumar el pedido al reparto')
    } finally {
      setSavingId(null)
    }
  }

  // Si la parada se omitió, el pedido se puede volver a sumar a otro reparto.
  const assigned = new Set(
    stops
      .flat()
      .filter((stop) => stop.status !== 'OMITIDO')
      .map((stop) => stop.order),
  )
  const toAssign = orders.filter(
    (order) => order.status === 'CONFIRMADO' && !assigned.has(order._id),
  )
  const planned = deliveries.filter((delivery) => delivery.status === 'PLANIFICADO')
  const pending = orders.filter((order) => order.status === 'PENDIENTE')
  const handled = orders.filter((order) => order.status !== 'PENDIENTE')

  return (
    <section className="page">
      <header className="page-head">
        <h1>Pedidos</h1>
        <p>{orders.length} registrados</p>
      </header>

      {error && <p className="alert">{error}</p>}

      {!loading && (
        <>
          <PendingOrders orders={pending} savingId={savingId} onChangeStatus={changeStatus} />
          <OrdersToAssign
            orders={toAssign}
            deliveries={planned}
            savingId={savingId}
            onAssign={assignToDelivery}
          />
        </>
      )}

      <div className="card">
        <h2>Nuevo pedido</h2>
        <div className="form-grid">
          <label>
            Cliente
            <select value={client} onChange={(event) => setClient(event.target.value)}>
              <option value="">Mostrador</option>
              {clients.map((item) => (
                <option key={item._id} value={item._id}>
                  {item.name}
                </option>
              ))}
            </select>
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
            </tr>
          </thead>
          <tbody>
            {handled.map((order) => (
              <tr key={order._id}>
                <td>{customerLabel(order)}</td>
                <td>{customerPhone(order) ?? '—'}</td>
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
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  )
}

export default PedidosPage
