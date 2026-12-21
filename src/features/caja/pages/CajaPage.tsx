import { useCallback, useEffect, useState } from 'react'
import { ApiError } from '@/shared/api'
import { repartoApi } from '@/features/reparto/api/reparto.api'
import type { Delivery } from '@/features/reparto/types'
import { stockApi } from '@/features/stock/api/stock.api'
import type { Container } from '@/features/stock/types'
import { cajaApi } from '../api/caja.api'
import { CloseRegisterForm } from '../components/CloseRegisterForm'
import { CurrentRegister } from '../components/CurrentRegister'
import { OpenRegisterForm } from '../components/OpenRegisterForm'
import { RegistersTable } from '../components/RegistersTable'
import type { CashRegister, CurrentCashRegister } from '../types'
import { deliveriesWithoutRegister, differenceLabel, registerDelivery } from '../utils/registers'
import './CajaPage.css'

interface CashData {
  current: CurrentCashRegister | null
  registers: CashRegister[]
  deliveries: Delivery[]
  containers: Container[]
}

function CajaPage() {
  const [data, setData] = useState<CashData | null>(null)
  const [closed, setClosed] = useState<CashRegister | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const [current, registers, deliveries, containers] = await Promise.all([
        cajaApi.getCurrent(),
        cajaApi.list(),
        repartoApi.listDeliveries(),
        stockApi.listContainers(),
      ])
      setData({
        current,
        registers,
        deliveries,
        containers: containers.filter((item) => item.active || item.truckStock > 0),
      })
      setError(null)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo cargar la caja')
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  async function handleClosed(register: CashRegister) {
    await load()
    setClosed(register)
  }

  async function handleOpened() {
    setClosed(null)
    await load()
  }

  const delivery = data?.current
    ? registerDelivery(data.current.register, data.deliveries)
    : undefined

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

      {closed && (
        <p className="card" role="status">
          Caja cerrada. {differenceLabel(closed.differenceCents)}.
        </p>
      )}

      {data &&
        (data.current ? (
          <>
            <CurrentRegister current={data.current} delivery={delivery} />
            <CloseRegisterForm
              key={data.current.register._id}
              registerId={data.current.register._id}
              deliveryFinished={delivery?.status === 'FINALIZADO'}
              containers={data.containers}
              onClosed={handleClosed}
            />
          </>
        ) : (
          <OpenRegisterForm
            deliveries={deliveriesWithoutRegister(data.deliveries, data.registers)}
            onOpened={handleOpened}
          />
        ))}

      {data && (
        <>
          <h2>Cajas cerradas</h2>
          <RegistersTable
            registers={data.registers.filter((register) => register.status === 'CERRADO')}
            deliveries={data.deliveries}
          />
        </>
      )}
    </section>
  )
}

export default CajaPage
