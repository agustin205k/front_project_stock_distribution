import type { ReactNode } from 'react'
import type { Order } from '../types'
import {
  customerAddress,
  customerLabel,
  customerPhone,
  itemLabel,
  paymentLabel,
  receivedAt,
} from '../utils/orders'

interface OrderCardProps {
  order: Order
  children: ReactNode
}

export function OrderCard({ order, children }: OrderCardProps) {
  return (
    <li className="order-card">
      <div className="page-head">
        <h3>{customerLabel(order)}</h3>
        <time dateTime={order.createdAt}>{receivedAt(order)}</time>
      </div>
      <p>
        {customerAddress(order) ?? 'Sin dirección'} · {customerPhone(order) ?? 'Sin teléfono'}
      </p>
      <ul className="order-items">
        {order.items.map((item, index) => (
          <li key={`${itemLabel(item)}-${index}`}>
            {itemLabel(item)} × {item.quantity} — ${item.price * item.quantity}
          </li>
        ))}
      </ul>
      {order.note && <p className="order-note">Nota: {order.note}</p>}
      <p>
        <strong>Total: ${order.total}</strong> · {paymentLabel(order.paymentMethod)}
      </p>
      <div className="order-actions">{children}</div>
    </li>
  )
}
