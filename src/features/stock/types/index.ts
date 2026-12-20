export type MovementType = 'ingreso' | 'egreso' | 'ajuste'
export type ArticleType = 'product' | 'container' | 'supply'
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
  gasPerUnit: number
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
  gasPerUnit?: number
  cost?: number
  emptyStock?: number
}

// Datos editables de un envase. El stock no: cambia solo con movimientos de inventario.
export type ContainerUpdate = Partial<Omit<ContainerInput, 'emptyStock'>> & { active?: boolean }

export type TruckAction = 'cargar' | 'descargar'

export type SupplyKind = 'agua' | 'gas'

export interface Supply {
  _id: string
  kind: SupplyKind
  name: string
  unit: 'litros' | 'kg'
  stock: number
  minStock: number
}

export interface FillingResult {
  container: Container
  consumption: { water: number; gas: number }
}
