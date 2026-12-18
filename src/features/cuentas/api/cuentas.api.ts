import { api } from '@/shared/api'
import type { AccountSale } from '../types'

export const cuentasApi = {
  listSales: () => api.get<AccountSale[]>('/sales'),
}
