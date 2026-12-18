import { useCallback, useEffect, useState } from 'react'
import { ApiError } from '@/shared/api'
import { repartoApi } from '../api/reparto.api'
import { DeliveryForm } from '../components/DeliveryForm'
import type { Driver } from '../types'

function PlanDeliveryPage() {
  const [drivers, setDrivers] = useState<Driver[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      setDrivers(await repartoApi.listDrivers())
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
        <DeliveryForm drivers={drivers} />
      )}
    </section>
  )
}

export default PlanDeliveryPage
