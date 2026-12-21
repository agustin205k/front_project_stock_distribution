import type { ContainerLossReason, HeldItemKind } from '../types'

export const LOSS_REASON_LABELS: Record<ContainerLossReason, string> = {
  ROTO: 'Roto',
  PERDIDO: 'Perdido',
  OTRO: 'Otro motivo',
}

export const HELD_KIND_LABELS: Record<HeldItemKind, string> = {
  container: 'Envase',
  product: 'Producto',
}

export function formatDate(iso: string): string {
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString()
}
