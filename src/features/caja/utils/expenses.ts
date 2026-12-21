import type { ExpenseCategory, ExpensePaymentMethod } from '../types'

export const EXPENSE_CATEGORIES: { value: ExpenseCategory; label: string }[] = [
  { value: 'COMBUSTIBLE', label: 'Combustible' },
  { value: 'SERVICIOS', label: 'Servicios' },
  { value: 'EMPLEADOS', label: 'Empleados' },
  { value: 'REPARACIONES', label: 'Reparaciones' },
  { value: 'IMPUESTOS', label: 'Impuestos' },
  { value: 'OTROS', label: 'Otros' },
]

export const PAYMENT_LABELS: Record<ExpensePaymentMethod, string> = {
  EFECTIVO: 'Efectivo',
  TRANSFERENCIA: 'Transferencia',
}

export function categoryLabel(category: ExpenseCategory): string {
  return EXPENSE_CATEGORIES.find((item) => item.value === category)?.label ?? category
}

// Mes actual en Argentina como AAAA-MM, el formato de <input type="month">.
export function currentMonth(now: Date = new Date()): string {
  return now
    .toLocaleDateString('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' })
    .slice(0, 7)
}

export function isMonth(text: string): boolean {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(text)
}
