import { api } from '@/shared/api'
import type { Client, ClientContainers, ClientInput, ContainerVisitInput } from '../types'

export const clientesApi = {
  list: () => api.get<Client[]>('/clients'),
  create: (input: ClientInput) => api.post<Client>('/clients', input),
  update: (id: string, input: Partial<ClientInput>) => api.patch<Client>(`/clients/${id}`, input),
  remove: (id: string) => api.del<void>(`/clients/${id}`),
  getContainers: (id: string) => api.get<ClientContainers>(`/clients/${id}/containers`),
  registerContainers: (id: string, input: ContainerVisitInput) =>
    api.post<unknown>(`/clients/${id}/containers`, input),
}
