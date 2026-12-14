export type MovementType = 'ingreso' | 'egreso' | 'ajuste'
export type ArticleType = 'product' | 'container'

export interface InventoryMovement {
  _id: string
  type: MovementType
  articleType: ArticleType
  article: { _id: string; name: string } | string
  quantity: number
  location: string
  reason?: string
  createdAt: string
}

export interface MovementInput {
  type: MovementType
  articleType: ArticleType
  article: string
  quantity: number
  reason?: string
}
