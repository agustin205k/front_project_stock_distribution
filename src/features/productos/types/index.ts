export type ProductCategory = 'AGUA' | 'SODA' | 'DISPENSER' | 'OTRO'

export interface PriceChange {
  price: number
  previousPrice: number | null
  changedAt: string
  changedBy?: string | null
}

export interface Product {
  _id: string
  name: string
  category: ProductCategory
  price: number
  cost: number
  stock: number
  minStock: number
  visibleInStore: boolean
  active: boolean
  priceHistory?: PriceChange[]
}

export interface ProductInput {
  name: string
  category: ProductCategory
  price: number
  cost?: number
  stock?: number
  minStock?: number
  visibleInStore?: boolean
  active?: boolean
}
