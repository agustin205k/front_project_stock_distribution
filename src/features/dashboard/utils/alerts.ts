import type { Order } from '@/features/pedidos/types'
import type { Product } from '@/features/productos/types'
import type { Supply } from '@/features/stock/types'
import type { DailyAlert } from '../types'

interface AlertSources {
  orders: Order[]
  products: Product[]
  supplies: Supply[]
}

// Lo que necesita atención hoy, con la pantalla donde se resuelve.
export function buildAlerts({ orders, products, supplies }: AlertSources): DailyAlert[] {
  const alerts: DailyAlert[] = []

  const pending = orders.filter((order) => order.status === 'PENDIENTE').length
  if (pending > 0) {
    alerts.push({
      id: 'orders',
      text: pending === 1 ? 'Hay 1 pedido para confirmar' : `Hay ${pending} pedidos para confirmar`,
      to: '/pedidos',
    })
  }

  // Sin stock mínimo cargado (0) no se avisa.
  for (const product of products) {
    if (product.active && product.minStock > 0 && product.stock < product.minStock) {
      alerts.push({
        id: `product-${product._id}`,
        text: `Queda poco de ${product.name}: ${product.stock} (mínimo ${product.minStock})`,
        to: '/productos',
      })
    }
  }

  for (const supply of supplies) {
    if (supply.minStock > 0 && supply.stock < supply.minStock) {
      alerts.push({
        id: `supply-${supply._id}`,
        text: `Queda poco de ${supply.name}: ${supply.stock} ${supply.unit} (mínimo ${supply.minStock})`,
        to: '/stock',
      })
    }
  }

  return alerts
}
