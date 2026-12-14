export interface Zone {
  _id: string
  name: string
  deliveryDays: string[]
  active: boolean
}

export interface Client {
  _id: string
  name: string
  phone?: string
  address?: string
  zone?: Zone | null
  creditLimit: number
  active: boolean
}

export interface ClientInput {
  name: string
  phone?: string
  address?: string
  zone?: string | null
}
