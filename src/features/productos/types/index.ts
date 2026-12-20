export type ProductCategory = 'AGUA' | 'SODA' | 'DISPENSER' | 'OTRO'

export interface PriceChange {
  price: number
  previousPrice: number | null
  changedAt: string
  changedBy?: string | null
}

export interface ProductImage {
  url: string
  publicId: string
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
  image?: ProductImage | null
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
