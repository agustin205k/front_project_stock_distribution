export type DeliveryStatus = 'PLANIFICADO' | 'EN_RUTA' | 'FINALIZADO' | 'RENDIDO'
export type StopStatus = 'PENDIENTE' | 'VISITADO' | 'OMITIDO'

export interface Delivery {
  _id: string
  driver?: { _id: string; name: string; email: string } | string | null
  date: string
  status: DeliveryStatus
  vehicle?: string
}

export interface DeliveryStop {
  _id: string
  client: { _id: string; name: string; address?: string } | string
  order?: string | null
  status: StopStatus
  orderIndex: number
}
