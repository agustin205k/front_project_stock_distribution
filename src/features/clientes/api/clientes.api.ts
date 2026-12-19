import { api } from '@/shared/api'
import type { Client, ClientInput, Zone } from '../types'

export const clientesApi = {
  list: () => api.get<Client[]>('/clients'),
  create: (input: ClientInput) => api.post<Client>('/clients', input),
  remove: (id: string) => api.del<void>(`/clients/${id}`),
  listZones: () => api.get<Zone[]>('/zones'),
}
