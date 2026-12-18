import type { Order, OrderStatus } from '../types'
import { CancelOrderButton } from './CancelOrderButton'
import { OrderCard } from './OrderCard'
import './Orders.css'

interface PendingOrdersProps {
  orders: Order[]
  savingId: string | null
  onChangeStatus: (id: string, status: OrderStatus) => void
}

export function PendingOrders({ orders, savingId, onChangeStatus }: PendingOrdersProps) {
  return (
    <section className="card" aria-labelledby="pending-orders">
      <h2 id="pending-orders">Por confirmar ({orders.length})</h2>
      {orders.length === 0 ? (
        <p className="empty">No hay pedidos esperando confirmación.</p>
      ) : (
        <ul className="order-cards">
          {orders.map((order) => (
            <OrderCard key={order._id} order={order}>
              <button
                type="button"
                disabled={savingId !== null}
                onClick={() => onChangeStatus(order._id, 'CONFIRMADO')}
              >
                {savingId === order._id ? 'Guardando…' : 'Confirmar'}
              </button>
              <CancelOrderButton
                disabled={savingId !== null}
                onCancel={() => onChangeStatus(order._id, 'ANULADO')}
              />
            </OrderCard>
          ))}
        </ul>
      )}
    </section>
  )
}
