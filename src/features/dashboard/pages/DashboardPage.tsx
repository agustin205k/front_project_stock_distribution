import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ApiError } from '@/shared/api'
import { clientesApi } from '@/features/clientes/api/clientes.api'
import { productosApi } from '@/features/productos/api/productos.api'
import { pedidosApi } from '@/features/pedidos/api/pedidos.api'
import { repartoApi } from '@/features/reparto/api/reparto.api'
import { dashboardApi } from '../api/dashboard.api'
import { SalesToday } from '../components/SalesToday'
import type { SalesSummary } from '../types'
import { isToday, longDay } from '../utils/day'
import { summarizeSales } from '../utils/sales'

interface Summary {
  clients: number
  products: number
  orders: number
  deliveries: number
  salesToday: SalesSummary
}

function DashboardPage() {
  const [summary, setSummary] = useState<Summary | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true

    async function load() {
      try {
        const [clients, products, orders, deliveries, sales] = await Promise.all([
          clientesApi.list(),
          productosApi.list(),
          pedidosApi.list(),
          repartoApi.listDeliveries(),
          dashboardApi.listSales(),
        ])
        if (active) {
          setSummary({
            clients: clients.length,
            products: products.length,
            orders: orders.length,
            deliveries: deliveries.length,
            salesToday: summarizeSales(sales.filter((sale) => isToday(sale.createdAt))),
          })
        }
      } catch (err) {
        if (active) {
          setError(err instanceof ApiError ? err.message : 'No se pudo cargar el resumen')
        }
      }
    }

    load()
    return () => {
      active = false
    }
  }, [])

  return (
    <section className="page">
      <header className="page-head">
        <h1>Dashboard</h1>
        <p>Hoy, {longDay()}</p>
      </header>

      {error && <p className="alert">{error}</p>}

      {summary && <SalesToday summary={summary.salesToday} />}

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
