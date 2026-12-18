export interface Zone {
  _id: string
  name: string
  deliveryDays: string[]
  lat?: number
  lng?: number
  color?: string
  active: boolean
}

export interface Client {
  _id: string
  name: string
  phone?: string
  address?: string
  lat?: number
  lng?: number
  zone?: Zone | null
  creditLimit: number
  active: boolean
}

export interface ClientInput {
  name: string
  phone?: string
  address?: string
  lat?: number
  lng?: number
  zone?: string | null
}
