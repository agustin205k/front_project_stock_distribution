import { useEffect, useMemo, useState } from 'react'
import { repartoApi } from '../api/reparto.api'
import type { ClientOrderSummary, PreviousVisit } from '../types'
import { indexByClient } from '../utils/clientStatus'

const EMPTY_VISITS = new Map<string, PreviousVisit>()
const EMPTY_ORDERS = new Map<string, ClientOrderSummary>()

// Estado de cada cliente respecto del reparto: visita en otro día (últimos 14 días) y pedidos
// recientes. Se consulta de nuevo cuando cambia el reparto o la lista de clientes; si falla, el
// reparto sigue funcionando sin los indicadores.
export function useClientStatus(deliveryId: string | null, clientIds: readonly string[]) {
  const [visits, setVisits] = useState<Map<string, PreviousVisit>>(EMPTY_VISITS)
  const [orders, setOrders] = useState<Map<string, ClientOrderSummary>>(EMPTY_ORDERS)
  const [error, setError] = useState<string | null>(null)

  // Clave estable: evita consultar de nuevo si la lista cambia de identidad pero no de contenido.
  const key = useMemo(() => [...new Set(clientIds)].sort().join(','), [clientIds])

  useEffect(() => {
    if (!deliveryId || key === '') {
      setVisits(EMPTY_VISITS)
      setOrders(EMPTY_ORDERS)
      setError(null)
      return
    }
    let cancelled = false
    const ids = key.split(',')
    Promise.all([
      repartoApi.listPreviousVisits(deliveryId, ids),
      repartoApi.listClientOrders(deliveryId, ids),
    ])
      .then(([visitList, orderList]) => {
        if (cancelled) return
        setVisits(indexByClient(visitList))
        setOrders(indexByClient(orderList))
        setError(null)
      })
      .catch((err) => {
        if (cancelled) return
        setVisits(EMPTY_VISITS)
        setOrders(EMPTY_ORDERS)
        setError(err instanceof Error ? err.message : 'No se pudo cargar el estado de los clientes')
      })
    return () => {
      cancelled = true
    }
  }, [deliveryId, key])

  return { visits, orders, error }
}
