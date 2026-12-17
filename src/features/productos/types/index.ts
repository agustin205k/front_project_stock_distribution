export type ProductCategory = 'AGUA' | 'SODA' | 'DISPENSER' | 'OTRO'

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
}

export interface ProductInput {
  name: string
  category: ProductCategory
  price: number
  stock?: number
  minStock?: number
}
