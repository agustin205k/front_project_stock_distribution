import { api } from '@/shared/api'
import type { CashRegister, CloseRegisterInput, CurrentCashRegister } from '../types'

export const cajaApi = {
  list: () => api.get<CashRegister[]>('/settlements/cash-registers'),
  getCurrent: () => api.get<CurrentCashRegister | null>('/settlements/cash-registers/current'),
  open: (delivery: string, openingCashCents: number) =>
    api.post<CashRegister>('/settlements/cash-registers', { delivery, openingCashCents }),
  close: (id: string, input: CloseRegisterInput) =>
    api.post<CashRegister>(`/settlements/cash-registers/${id}/close`, input),
}
