// Boleta tal como la devuelve GET /sales (solo los campos que usa la cuenta corriente).
export interface AccountSale {
  _id: string
  client: { _id: string; name: string } | null
  total: number
  paid: number
  createdAt: string
}

export interface AccountMovement {
  id: string
  date: string
  total: number
  paid: number
  balance: number
}

export interface ClientAccount {
  clientId: string
  name: string
  balance: number
  movements: AccountMovement[]
}
