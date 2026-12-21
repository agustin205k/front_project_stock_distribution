import { api } from '@/shared/api'
import type {
  CashRegister,
  CloseRegisterInput,
  CurrentCashRegister,
  Expense,
  ExpenseInput,
  MonthlyExpenses,
  MonthlyResult,
} from '../types'

export const cajaApi = {
  list: () => api.get<CashRegister[]>('/settlements/cash-registers'),
  getCurrent: () => api.get<CurrentCashRegister | null>('/settlements/cash-registers/current'),
  open: (delivery: string, openingCashCents: number) =>
    api.post<CashRegister>('/settlements/cash-registers', { delivery, openingCashCents }),
  close: (id: string, input: CloseRegisterInput) =>
    api.post<CashRegister>(`/settlements/cash-registers/${id}/close`, input),

  listExpenses: (month: string) =>
    api.get<MonthlyExpenses>(`/settlements/expenses?month=${month}`),
  createExpense: (input: ExpenseInput) => api.post<Expense>('/settlements/expenses', input),
  cancelExpense: (id: string) => api.post<Expense>(`/settlements/expenses/${id}/cancel`),
  getResult: (month: string) =>
    api.get<MonthlyResult>(`/settlements/results?month=${month}`),
}
