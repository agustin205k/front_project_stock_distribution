import { api } from '@/shared/api'
import type { AccountMovementInput, ClientAccount, ClientBalance } from '../types'

export const cuentasApi = {
  list: () => api.get<ClientBalance[]>('/clients/accounts'),
  get: (clientId: string) => api.get<ClientAccount>(`/clients/${clientId}/account`),
  registerMovement: (clientId: string, input: AccountMovementInput) =>
    api.post<unknown>(`/clients/${clientId}/movements`, input),
}
