import { api } from '@/shared/api'
import type { DailyReport } from '../types'

export const dashboardApi = {
  // El backend calcula el día en hora de Argentina y resume ventas, paradas y avisos.
  getDaily: () => api.get<DailyReport>('/reports/daily'),
}
