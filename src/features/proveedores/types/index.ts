export interface Supplier {
  _id: string
  name: string
  contactName?: string
  phone?: string
  email?: string
  address?: string
  productsSupplied: string[]
  isActive: boolean
}

export interface SupplierInput {
  name: string
  contactName: string
  phone: string
  email: string
  address: string
  productsSupplied: string[]
}
