export type MovementType = 'ingreso' | 'egreso' | 'ajuste'
export type ArticleType = 'product' | 'container'
export type ContainerStockKind = 'vacio' | 'lleno' | 'camion'

export interface InventoryMovement {
  _id: string
  type: MovementType
  articleType: ArticleType
  article: { _id: string; name: string } | string | null
  stock?: ContainerStockKind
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

export type ContainerType = 'soda' | 'bidon'

export interface Container {
  _id: string
  name: string
  type: ContainerType
  capacityLiters: number
  emptyStock: number
  fullStock: number
  truckStock: number
  cost: number
  active: boolean
}

export interface ContainerInput {
  name: string
  type: ContainerType
  capacityLiters: number
  cost?: number
  emptyStock?: number
}

// Datos editables de un envase. El stock no: cambia solo con movimientos de inventario.
export type ContainerUpdate = Partial<Omit<ContainerInput, 'emptyStock'>> & { active?: boolean }

export type TruckAction = 'cargar' | 'descargar'
