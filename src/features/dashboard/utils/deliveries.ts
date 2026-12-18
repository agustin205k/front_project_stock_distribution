import type { DeliveryStop } from '@/features/reparto/types'
import type { DeliverySummary } from '../types'

// Las paradas omitidas no se cuentan: no hay que visitarlas.
export function summarizeStops(stops: DeliveryStop[]): DeliverySummary {
  const count = (status: DeliveryStop['status']) =>
    stops.filter((stop) => stop.status === status).length
  return {
    total: stops.length - count('OMITIDO'),
    done: count('VISITADO'),
    pending: count('PENDIENTE'),
    revisit: count('VOLVER_MAS_TARDE'),
    notBought: count('NO_COMPRO'),
  }
}
