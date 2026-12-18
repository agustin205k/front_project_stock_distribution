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

export type SupplierPaymentMethod = 'EFECTIVO' | 'TRANSFERENCIA'

// Los importes de la cuenta vienen en centavos.
export interface SupplierMovement {
  _id: string
  type: 'cargo' | 'pago'
  amountCents: number
  paymentMethod?: SupplierPaymentMethod
  notes?: string
  date: string
}

// Saldo positivo: se le debe al proveedor. Negativo: hay plata a favor.
export interface SupplierAccount {
  supplier: { _id: string; name: string }
  purchasedCents: number
  paidCents: number
  balanceCents: number
  movements: SupplierMovement[]
}

export interface SupplierPaymentInput {
  amountCents: number
  paymentMethod: SupplierPaymentMethod
  notes?: string
}
