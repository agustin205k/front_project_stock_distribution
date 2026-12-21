import { formatCents } from '@/shared/utils'
import type { Delivery } from '@/features/reparto/types'
import type { CashRegister } from '../types'

// Diferencia entre el efectivo contado y el que tenía que haber.
export function differenceLabel(cents: number): string {
  if (cents === 0) return 'Sin diferencia'
  return `${cents < 0 ? 'Faltan' : 'Sobran'} ${formatCents(Math.abs(cents))}`
}

const TIME_ZONE = 'America/Argentina/Buenos_Aires'

export function formatDay(date: string): string {
  return new Date(date).toLocaleDateString('es-AR', { timeZone: TIME_ZONE })
}

export function formatDateTime(date: string): string {
  return new Date(date).toLocaleString('es-AR', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: TIME_ZONE,
  })
}

export function deliveryLabel(delivery: Delivery): string {
  const driver = typeof delivery.driver === 'object' ? delivery.driver?.name : undefined
  const day = formatDay(delivery.date)
  return driver ? `${day} — ${driver}` : day
}

// El reparto viene como id o como objeto, según la ruta.
export function registerDelivery(
  register: CashRegister,
  deliveries: Delivery[],
): Delivery | undefined {
  const id = typeof register.delivery === 'object' ? register.delivery?._id : register.delivery
  return deliveries.find((delivery) => delivery._id === id)
}

// Cada reparto tiene una sola caja: se ofrecen los que todavía no tuvieron la suya.
export function deliveriesWithoutRegister(
  deliveries: Delivery[],
  registers: CashRegister[],
): Delivery[] {
  const used = new Set(registers.map((register) => registerDelivery(register, deliveries)?._id))
  return deliveries.filter(
    (delivery) => delivery.status !== 'RENDIDO' && !used.has(delivery._id),
  )
}

// Envases que no coinciden con las ventas registradas durante la caja.
export function missingLabels(register: CashRegister): string[] {
  return register.returns
    .filter((item) => item.missing !== 0)
    .map((item) =>
      item.missing > 0
        ? `${item.missing} ${item.name} sin venta anotada`
        : `${-item.missing} ${item.name} de más en las ventas`,
    )
}
