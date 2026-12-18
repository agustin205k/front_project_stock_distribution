import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ApiError } from '@/shared/api'
import { clientesApi } from '@/features/clientes/api/clientes.api'
import { productosApi } from '@/features/productos/api/productos.api'
import { pedidosApi } from '@/features/pedidos/api/pedidos.api'
import { repartoApi } from '@/features/reparto/api/reparto.api'
import { stockApi } from '@/features/stock/api/stock.api'
import { dashboardApi } from '../api/dashboard.api'
import { DailyAlerts } from '../components/DailyAlerts'
import { DeliveriesToday } from '../components/DeliveriesToday'
import { SalesToday } from '../components/SalesToday'
import type { DailyAlert, DeliverySummary, SalesSummary } from '../types'
import { buildAlerts } from '../utils/alerts'
import { isToday, longDay } from '../utils/day'
import { summarizeStops } from '../utils/deliveries'
import { summarizeSales } from '../utils/sales'

interface Summary {
  clients: number
  products: number
  orders: number
  deliveries: number
  salesToday: SalesSummary
  stopsToday: DeliverySummary
  alerts: DailyAlert[]
}

function DashboardPage() {
  const [summary, setSummary] = useState<Summary | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const [refreshCount, setRefreshCount] = useState(0)

  useEffect(() => {
    let active = true

    async function load() {
      try {
        const [clients, products, orders, deliveries, sales, supplies] = await Promise.all([
          clientesApi.list(),
          productosApi.list(),
          pedidosApi.list(),
          repartoApi.listDeliveries(),
          dashboardApi.listSales(),
          stockApi.listSupplies(),
        ])
        const stops = await Promise.all(
          deliveries
            .filter((delivery) => isToday(delivery.date))
            .map((delivery) => repartoApi.listStops(delivery._id)),
        )
        if (active) {
          setError(null)
          setSummary({
            clients: clients.length,
            products: products.length,
            orders: orders.length,
            deliveries: deliveries.length,
            salesToday: summarizeSales(sales.filter((sale) => isToday(sale.createdAt))),
            stopsToday: summarizeStops(stops.flat()),
            alerts: buildAlerts({ orders, products, supplies }),
          })
        }
      } catch (err) {
        if (active) {
          setError(err instanceof ApiError ? err.message : 'No se pudo cargar el resumen')
        }
      } finally {
        if (active) setRefreshing(false)
      }
    }

    load()
    return () => {
      active = false
    }
  }, [refreshCount])

  function refresh() {
    setRefreshing(true)
    setRefreshCount((count) => count + 1)
  }

  return (
    <section className="page">
      <header className="page-head">
        <h1>Dashboard</h1>
        <p>Hoy, {longDay()}</p>
        <button type="button" onClick={refresh} disabled={refreshing}>
          {refreshing ? 'Actualizando…' : 'Actualizar'}
        </button>
      </header>

      {error && <p className="alert">{error}</p>}

      {summary && (
        <>
          <SalesToday summary={summary.salesToday} />
          <DeliveriesToday summary={summary.stopsToday} />
          <DailyAlerts alerts={summary.alerts} />
        </>
      )}

      <div className="stats">
        <Link to="/clientes" className="stat card">
          <span>Clientes</span>
          <strong>{summary?.clients ?? '—'}</strong>
        </Link>
        <Link to="/productos" className="stat card">
          <span>Productos</span>
          <strong>{summary?.products ?? '—'}</strong>
        </Link>
        <Link to="/pedidos" className="stat card">
          <span>Pedidos</span>
          <strong>{summary?.orders ?? '—'}</strong>
        </Link>
        <Link to="/reparto" className="stat card">
          <span>Repartos</span>
          <strong>{summary?.deliveries ?? '—'}</strong>
        </Link>
      </div>
    </section>
  )
}

export default DashboardPage
