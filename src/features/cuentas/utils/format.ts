import type { AccountMovement, AccountPaymentMethod } from '../types'

const PAYMENT_LABELS: Record<AccountPaymentMethod, string> = {
  EFECTIVO: 'Efectivo',
  TRANSFERENCIA: 'Transferencia',
}

export function formatMoney(amount: number): string {
  return amount.toLocaleString('es-AR', {
    style: 'currency',
    currency: 'ARS',
    maximumFractionDigits: 2,
    minimumFractionDigits: 0,
  })
}

export function formatDay(date: string): string {
  return new Date(date).toLocaleDateString('es-AR', {
    timeZone: 'America/Argentina/Buenos_Aires',
  })
}

export function movementLabel(movement: AccountMovement): string {
  const kind = movement.source === 'venta' ? 'Venta' : movement.paid > 0 ? 'Pago' : 'Cargo'
  const method = movement.paymentMethod && PAYMENT_LABELS[movement.paymentMethod]
  return [kind, method, movement.note].filter(Boolean).join(' · ')
}
