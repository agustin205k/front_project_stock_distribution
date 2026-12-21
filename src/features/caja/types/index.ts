import type { Delivery } from '@/features/reparto/types'

// Todos los importes de la caja vienen en centavos.
export interface CashTotals {
  cashTotalCents: number
  transferTotalCents: number
  fiadoTotalCents: number
  totalCents: number
  clientPaymentsCents: number
  supplierPaymentsCents: number
  expensesCents: number
  expectedCashCents: number
}

export interface CashRegister extends CashTotals {
  _id: string
  delivery: string | Pick<Delivery, '_id' | 'date'> | null
  openedAt: string
  closedAt?: string
  openingCashCents: number
  countedCashCents: number
  differenceCents: number
  status: 'ABIERTO' | 'CERRADO'
  notes?: string
}

// La caja abierta con lo que entró y salió hasta ahora (GET /settlements/cash-registers/current).
export interface CurrentCashRegister {
  register: CashRegister
  totals: CashTotals
}

// Conteo de lo que volvió en el camión para un envase.
export interface TruckReturnInput {
  container: string
  full: number
  empty: number
}

export interface CloseRegisterInput {
  countedCashCents: number
  notes?: string
  returns: TruckReturnInput[]
}
