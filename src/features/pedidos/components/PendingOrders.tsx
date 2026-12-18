import type { Order, OrderStatus } from '../types'
import { OrderCard } from './OrderCard'
import './Orders.css'

interface PendingOrdersProps {
  orders: Order[]
  onChangeStatus: (id: string, status: OrderStatus) => void
}

export function PendingOrders({ orders, onChangeStatus }: PendingOrdersProps) {
  return (
    <section className="card" aria-labelledby="pending-orders">
      <h2 id="pending-orders">Por confirmar ({orders.length})</h2>
      {orders.length === 0 ? (
        <p className="empty">No hay pedidos esperando confirmación.</p>
      ) : (
        <ul className="order-cards">
          {orders.map((order) => (
            <OrderCard key={order._id} order={order}>
              <button type="button" onClick={() => onChangeStatus(order._id, 'CONFIRMADO')}>
                Confirmar
              </button>
              <button
                type="button"
                className="order-cancel"
                onClick={() => onChangeStatus(order._id, 'ANULADO')}
              >
                Anular
              </button>
            </OrderCard>
          ))}
        </ul>
      )}
    </section>
  )
}
