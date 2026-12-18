import type { ArticleType } from '@/features/stock/types'

export interface PurchaseItemInput {
  articleType: ArticleType
  article: string
  quantity: number
  unitCostCents: number
}

export interface PurchaseItem extends PurchaseItemInput {
  name: string
  subtotalCents: number
}

export interface PurchaseInput {
  supplier: string
  items: PurchaseItemInput[]
  notes?: string
}

export interface Purchase {
  _id: string
  supplier: { _id: string; name: string } | null
  items: PurchaseItem[]
  totalCents: number
  notes?: string
  date: string
}

// Algo que se puede comprar: producto, envase vacío o insumo.
export interface PurchasableArticle {
  key: string
  articleType: ArticleType
  id: string
  name: string
  unit: string
  cost?: number
}
