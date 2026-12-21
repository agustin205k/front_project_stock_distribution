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
  returns: TruckReturn[]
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

// Comparación que hace el backend al cerrar: `missing` es lo vendido sin una venta anotada.
export interface TruckReturn {
  container: string
  name: string
  loaded: number
  returnedFull: number
  returnedEmpty: number
  sold: number
  registered: number
  missing: number
}

export type ExpenseCategory =
  | 'COMBUSTIBLE'
  | 'SERVICIOS'
  | 'EMPLEADOS'
  | 'REPARACIONES'
  | 'IMPUESTOS'
  | 'OTROS'

export type ExpensePaymentMethod = 'EFECTIVO' | 'TRANSFERENCIA'

export interface ExpenseInput {
  category: ExpenseCategory
  description: string
  amountCents: number
  paymentMethod: ExpensePaymentMethod
}

export interface Expense extends ExpenseInput {
  _id: string
  date: string
  cancelledAt?: string | null
}

// Gastos de un mes. El total no incluye los anulados.
export interface MonthlyExpenses {
  month: string
  totalCents: number
  expenses: Expense[]
}

// Ganancia (positivo) o pérdida (negativo) del mes: vendido menos compras y gastos.
export interface MonthlyResult {
  month: string
  soldCents: number
  purchasesCents: number
  expensesCents: number
  resultCents: number
}
