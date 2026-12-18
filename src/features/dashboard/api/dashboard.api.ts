import { api } from '@/shared/api'
import type { Sale } from '../types'

export const dashboardApi = {
  listSales: () => api.get<Sale[]>('/sales'),
}
