import { useCallback, useEffect, useState } from 'react'
import { ApiError } from '@/shared/api'
import { repartoApi } from '@/features/reparto/api/reparto.api'
import type { Delivery } from '@/features/reparto/types'
import { cajaApi } from '../api/caja.api'
import { CurrentRegister } from '../components/CurrentRegister'
import { OpenRegisterForm } from '../components/OpenRegisterForm'
import type { CashRegister, CurrentCashRegister } from '../types'
import { deliveriesWithoutRegister, registerDelivery } from '../utils/registers'
import './CajaPage.css'

interface CashData {
  current: CurrentCashRegister | null
  registers: CashRegister[]
  deliveries: Delivery[]
}

function CajaPage() {
  const [data, setData] = useState<CashData | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const [current, registers, deliveries] = await Promise.all([
        cajaApi.getCurrent(),
        cajaApi.list(),
        repartoApi.listDeliveries(),
      ])
      setData({ current, registers, deliveries })
      setError(null)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo cargar la caja')
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  return (
    <section className="page">
      <header className="page-head">
        <h1>Caja</h1>
        <button type="button" onClick={load}>
          Actualizar
        </button>
      </header>

      {error && <p className="alert">{error}</p>}
      {!data && !error && <p className="page-loading">Cargando…</p>}

      {data &&
        (data.current ? (
          <CurrentRegister
            current={data.current}
            delivery={registerDelivery(data.current.register, data.deliveries)}
          />
        ) : (
          <OpenRegisterForm
            deliveries={deliveriesWithoutRegister(data.deliveries, data.registers)}
            onOpened={load}
          />
        ))}
    </section>
  )
}

export default CajaPage
