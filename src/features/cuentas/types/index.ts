export type AccountPaymentMethod = 'EFECTIVO' | 'TRANSFERENCIA'

// Saldo positivo: el cliente debe. Negativo: tiene plata a favor.
export interface ClientBalance {
  clientId: string
  name: string
  balance: number
}

export interface AccountMovement {
  id: string
  source: 'venta' | 'movimiento'
  date: string
  total: number
  paid: number
  balance: number
  paymentMethod?: AccountPaymentMethod
  note?: string
}

export interface ClientAccount extends ClientBalance {
  total: number
  paid: number
  movements: AccountMovement[]
}

export type AccountMovementType = 'cargo' | 'pago'

export interface AccountMovementInput {
  type: AccountMovementType
  amount: number
  paymentMethod?: AccountPaymentMethod
  note?: string
}
