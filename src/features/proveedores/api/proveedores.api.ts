import { api } from '@/shared/api'
import type {
  Supplier,
  SupplierAccount,
  SupplierInput,
  SupplierMovement,
  SupplierPaymentInput,
} from '../types'

export const proveedoresApi = {
  list: () => api.get<Supplier[]>('/suppliers'),
  create: (input: SupplierInput) => api.post<Supplier>('/suppliers', input),
  update: (id: string, input: Partial<SupplierInput> & { isActive?: boolean }) =>
    api.patch<Supplier>(`/suppliers/${id}`, input),
  getAccount: (id: string) => api.get<SupplierAccount>(`/suppliers/${id}/account`),
  registerPayment: (id: string, input: SupplierPaymentInput) =>
    api.post<SupplierMovement>(`/suppliers/${id}/payments`, input),
}
