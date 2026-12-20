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
