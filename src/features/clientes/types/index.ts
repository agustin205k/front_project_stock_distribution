// Configuración de reparto de un municipio o comuna: qué días se reparte ahí.
// El backend la llama zona; las que no tienen `municipality` son zonas viejas cargadas a mano.
export interface Zone {
  _id: string
  name: string
  municipality?: string | null
  department?: string | null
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
  // Códigos del municipio (IGN) y del departamento (INDEC). El departamento lo calcula el backend.
  municipality?: string | null
  department?: string | null
  zone?: Zone | null
  // Día de la semana en que se le reparte (LUNES, MARTES…), uno solo. El reparto de ese día lo propone.
  deliveryDay?: string | null
  creditLimit: number
  active: boolean
}

export interface ClientInput {
  name: string
  phone?: string
  address?: string
  // null quita la ubicación o el municipio al editar.
  lat?: number | null
  lng?: number | null
  municipality?: string | null
  deliveryDay?: string | null
}

// Anillo de un polígono GeoJSON: puntos [lng, lat]. El primero es el borde; los siguientes, huecos.
type Ring = [number, number][]

export type AreaGeometry =
  | { type: 'Polygon'; coordinates: Ring[] }
  | { type: 'MultiPolygon'; coordinates: Ring[][] }

export interface Department {
  code: string
  name: string
  geometry: AreaGeometry
}

export interface Municipality {
  code: string
  name: string
  kind: 'Municipio' | 'Comuna'
  department: string
  center: [number, number]
  geometry: AreaGeometry
}

// ---------- Envases y productos en poder del cliente ----------

export type ContainerLossReason = 'ROTO' | 'PERDIDO' | 'OTRO'

// Lo que se le presta al cliente: un envase (sifón, bidón) o un producto (por ejemplo un dispenser).
export type HeldItemKind = 'container' | 'product'

// Unidades de un envase o producto que el cliente tiene y debe devolver.
export interface ContainerBalance {
  kind: HeldItemKind
  itemId: string
  name: string
  held: number
}

// Envases o productos que no volvieron y ya no se le piden al cliente, con su motivo.
export interface ContainerException {
  date: string
  kind: HeldItemKind
  itemId: string
  name: string
  quantity: number
  reason: ContainerLossReason | null
  note?: string
}

export interface ClientContainers {
  clientId: string
  name: string
  balances: ContainerBalance[]
  exceptions: ContainerException[]
  lastVisitAt: string | null
}

// Un envase o un producto en una visita (se manda uno de los dos): lo que se deja, lo que vuelve
// y lo que no vuelve.
export interface ContainerVisitItem {
  container?: string
  product?: string
  delivered: number
  returned: number
  missing: number
  missingReason?: ContainerLossReason | null
  note?: string
}

export interface ContainerVisitInput {
  stop?: string | null
  items: ContainerVisitItem[]
}
