import { useCallback, useEffect, useState } from 'react'
import { ApiError } from '@/shared/api'
import { clientesApi } from '@/features/clientes/api/clientes.api'
import type { Client, Zone } from '@/features/clientes/types'
import { pedidosApi } from '@/features/pedidos/api/pedidos.api'
import type { Order } from '@/features/pedidos/types'
import { stockApi } from '@/features/stock/api/stock.api'
import type { Container } from '@/features/stock/types'
import { repartoApi } from '../api/reparto.api'
import { DeliveryForm } from '../components/DeliveryForm'
import { TruckLoad } from '../components/TruckLoad'
import type { Driver } from '../types'
import { unassignedOrders } from '../utils/planning'

function PlanDeliveryPage() {
  const [drivers, setDrivers] = useState<Driver[]>([])
  const [orders, setOrders] = useState<Order[]>([])
  const [clients, setClients] = useState<Client[]>([])
  const [zones, setZones] = useState<Zone[]>([])
  const [containers, setContainers] = useState<Container[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const [driverList, orderList, clientList, zoneList, deliveries, containerList] = await Promise.all([
        repartoApi.listDrivers(),
        pedidosApi.list(),
        clientesApi.list(),
        clientesApi.listZones(),
        repartoApi.listDeliveries(),
        stockApi.listContainers(),
      ])
      const stops = await Promise.all(
        deliveries.map((delivery) => repartoApi.listStops(delivery._id)),
      )
      setDrivers(driverList)
      setOrders(unassignedOrders(orderList, stops.flat()))
      setClients(clientList)
      setZones(zoneList)
      setContainers(containerList.filter((container) => container.active))
      setError(null)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudieron cargar los datos')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  return (
    <section className="page">
      <header className="page-head">
        <h1>Planificar reparto</h1>
        <p>Armá el recorrido antes de salir</p>
      </header>

      {error && <p className="alert">{error}</p>}

      {loading ? (
        <p className="page-loading">Cargando…</p>
      ) : (
        <>
          <DeliveryForm
            drivers={drivers}
            orders={orders}
            clients={clients}
            zones={zones}
            onCreated={load}
          />
          <TruckLoad containers={containers} onLoaded={load} />
        </>
      )}
    </section>
  )
}

export default PlanDeliveryPage
