import type { Order, PaymentMethod } from '../types'

const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  EFECTIVO: 'Efectivo',
  TRANSFERENCIA: 'Transferencia',
  FIADO: 'Fiado',
}

export function paymentLabel(method?: PaymentMethod): string {
  return method ? PAYMENT_LABELS[method] : '—'
}

export function itemLabel(item: Order['items'][number]): string {
  return typeof item.product === 'string' ? item.product : item.product.name
}

export function customerLabel(order: Order): string {
  return order.client?.name ?? order.customerName ?? 'Mostrador'
}

export function customerPhone(order: Order): string | undefined {
  return order.client?.phone || order.customerPhone || undefined
}

export function customerAddress(order: Order): string | undefined {
  return order.client?.address || order.address || undefined
}

export function receivedAt(order: Order): string {
  return new Date(order.createdAt).toLocaleString('es-AR', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'America/Argentina/Buenos_Aires',
  })
}
