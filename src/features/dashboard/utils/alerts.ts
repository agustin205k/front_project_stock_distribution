import type { DailyAlert, DailyReport } from '../types'

// Lo que necesita atención hoy, con la pantalla donde se resuelve.
// El backend ya filtra los productos inactivos y los que no tienen stock mínimo.
export function buildAlerts({
  pendingOrders,
  lowStockProducts,
  lowStockSupplies,
}: DailyReport['alerts']): DailyAlert[] {
  const alerts: DailyAlert[] = []

  if (pendingOrders > 0) {
    alerts.push({
      id: 'orders',
      text:
        pendingOrders === 1
          ? 'Hay 1 pedido para confirmar'
          : `Hay ${pendingOrders} pedidos para confirmar`,
      to: '/pedidos',
    })
  }

  for (const product of lowStockProducts) {
    alerts.push({
      id: `product-${product._id}`,
      text: `Queda poco de ${product.name}: ${product.stock} (mínimo ${product.minStock})`,
      to: '/productos',
    })
  }

  for (const supply of lowStockSupplies) {
    alerts.push({
      id: `supply-${supply._id}`,
      text: `Queda poco de ${supply.name}: ${supply.stock} ${supply.unit} (mínimo ${supply.minStock})`,
      to: '/stock',
    })
  }

  return alerts
}
