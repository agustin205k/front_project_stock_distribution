import { api } from '@/shared/api'
import type { Department, Municipality } from '../types'

export const zonasApi = {
  listDepartments: () => api.get<Department[]>('/departments'),
  listMunicipalities: () => api.get<Municipality[]>('/departments/municipalities'),
}
