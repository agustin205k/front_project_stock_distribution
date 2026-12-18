import { useState } from 'react'
import type { Delivery } from '@/features/reparto/types'
import type { Order } from '../types'
import { OrderCard } from './OrderCard'
import './Orders.css'

interface OrdersToAssignProps {
  orders: Order[]
  deliveries: Delivery[]
  savingId: string | null
  onAssign: (order: Order, deliveryId: string) => void
}

function deliveryLabel(delivery: Delivery): string {
  const day = new Date(delivery.date).toLocaleDateString('es-AR', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'America/Argentina/Buenos_Aires',
  })
  const driver = typeof delivery.driver === 'object' ? delivery.driver?.name : undefined
  return driver ? `${day} — ${driver}` : day
}

export function OrdersToAssign({ orders, deliveries, savingId, onAssign }: OrdersToAssignProps) {
  const [chosen, setChosen] = useState<Record<string, string>>({})

  return (
    <section className="card" aria-labelledby="orders-to-assign">
      <h2 id="orders-to-assign">Confirmados sin reparto ({orders.length})</h2>
      {orders.length === 0 ? (
        <p className="empty">Todos los pedidos confirmados ya están en un reparto.</p>
      ) : (
        <ul className="order-cards">
          {orders.map((order) => (
            <OrderCard key={order._id} order={order}>
              {!order.client ? (
                <p>Sin cliente registrado: no se puede sumar a un reparto.</p>
              ) : deliveries.length === 0 ? (
                <p>No hay repartos planificados.</p>
              ) : (
                <>
                  <select
                    aria-label={`Reparto para el pedido de ${order.client.name}`}
                    value={chosen[order._id] ?? ''}
                    onChange={(event) =>
                      setChosen((current) => ({ ...current, [order._id]: event.target.value }))
                    }
                  >
                    <option value="">Elegir reparto…</option>
                    {deliveries.map((delivery) => (
                      <option key={delivery._id} value={delivery._id}>
                        {deliveryLabel(delivery)}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={savingId !== null || !chosen[order._id]}
                    onClick={() => onAssign(order, chosen[order._id])}
                  >
                    {savingId === order._id ? 'Guardando…' : 'Sumar al reparto'}
                  </button>
                </>
              )}
            </OrderCard>
          ))}
        </ul>
      )}
    </section>
  )
}
