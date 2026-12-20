import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { ApiError } from '@/shared/api'
import { stockApi } from '@/features/stock/api/stock.api'
import type { Container, Supply, SupplyKind } from '@/features/stock/types'

const supplyKinds: SupplyKind[] = ['agua', 'gas']
const supplyLabels: Record<SupplyKind, string> = { agua: 'Agua', gas: 'Gas (CO2)' }

const round = (value: number) => Math.round(value * 1000) / 1000

function errorMessage(err: unknown, fallback: string): string {
  return err instanceof ApiError ? err.message : fallback
}

function ProduccionPage() {
  const [containers, setContainers] = useState<Container[]>([])
  const [supplies, setSupplies] = useState<Supply[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  // Llenado
  const [fillContainer, setFillContainer] = useState('')
  const [fillQuantity, setFillQuantity] = useState('')

  // Carga de insumos
  const [supplyId, setSupplyId] = useState('')
  const [supplyQuantity, setSupplyQuantity] = useState('')
  const [supplyReason, setSupplyReason] = useState('')

  const load = useCallback(async () => {
    try {
      const [containerList, supplyList] = await Promise.all([
        stockApi.listContainers(),
        stockApi.listSupplies(),
      ])
      setContainers(containerList)
      setSupplies(supplyList)
      setError(null)
    } catch (err) {
      setError(errorMessage(err, 'No se pudo cargar la producción'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const water = supplies.find((supply) => supply.kind === 'agua')
  const gas = supplies.find((supply) => supply.kind === 'gas')
  const missingKinds = supplyKinds.filter((kind) => !supplies.some((s) => s.kind === kind))

  const selected = containers.find((container) => container._id === fillContainer)
  const quantityNumber = Number(fillQuantity) || 0
  const neededWater = selected ? round(selected.capacityLiters * quantityNumber) : 0
  const neededGas = selected ? round(selected.gasPerUnit * quantityNumber) : 0

  async function handleCreateSupply(kind: SupplyKind) {
    setSaving(true)
    try {
      await stockApi.createSupply(kind)
      await load()
    } catch (err) {
      setError(errorMessage(err, 'No se pudo registrar el insumo'))
    } finally {
      setSaving(false)
    }
  }

  async function handleLoadSupply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    try {
      const supply = await stockApi.loadSupply(
        supplyId,
        Number(supplyQuantity),
        supplyReason || undefined,
      )
      setNotice(`Se cargaron ${supplyQuantity} ${supply.unit} de ${supply.name.toLowerCase()}`)
      setSupplyQuantity('')
      setSupplyReason('')
      await load()
    } catch (err) {
      setError(errorMessage(err, 'No se pudo cargar el insumo'))
    } finally {
      setSaving(false)
    }
  }

  async function handleFill(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    try {
      const result = await stockApi.fill(fillContainer, Number(fillQuantity))
      const parts = [`${result.consumption.water} L de agua`]
      if (result.consumption.gas > 0) parts.push(`${result.consumption.gas} kg de gas`)
      setNotice(
        `Se llenaron ${fillQuantity} x ${result.container.name}. Se descontaron ${parts.join(' y ')}.`,
      )
      setFillQuantity('')
      setError(null)
      await load()
    } catch (err) {
      setError(errorMessage(err, 'No se pudo registrar el llenado'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="page">
      <header className="page-head">
        <h1>Producción</h1>
        <p>Llenado de envases e insumos</p>
      </header>

      {error && <p className="alert">{error}</p>}
      {notice && <p className="card">{notice}</p>}

      <div className="card stats">
        {supplyKinds.map((kind) => {
          const supply = supplies.find((s) => s.kind === kind)
          return (
            <div className="stat" key={kind}>
              {supplyLabels[kind]}
              {supply ? (
                <strong>
                  {supply.stock} {supply.unit === 'litros' ? 'L' : 'kg'}
                  {supply.minStock > 0 && supply.stock <= supply.minStock && (
                    <span className="badge badge-alert">bajo</span>
                  )}
                </strong>
              ) : (
                <button type="button" disabled={saving} onClick={() => handleCreateSupply(kind)}>
                  Registrar {supplyLabels[kind].toLowerCase()}
                </button>
              )}
            </div>
          )
        })}
      </div>

      {loading ? (
        <p className="page-loading">Cargando…</p>
      ) : (
        <>
          <div className="card">
            <h2>Llenado de envases</h2>
            <form className="form-grid" onSubmit={handleFill}>
              <label>
                Envase
                <select
                  value={fillContainer}
                  onChange={(event) => setFillContainer(event.target.value)}
                  required
                >
                  <option value="">Seleccionar…</option>
                  {containers
                    .filter((container) => container.active)
                    .map((container) => (
                      <option key={container._id} value={container._id}>
                        {container.name} ({container.emptyStock} vacíos)
                      </option>
                    ))}
                </select>
              </label>
              <label>
                Cantidad a llenar (vacíos disponibles: {selected?.emptyStock ?? 0})
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={fillQuantity}
                  onChange={(event) => setFillQuantity(event.target.value)}
                  required
                />
              </label>
              <button type="submit" disabled={saving || missingKinds.includes('agua')}>
                {saving ? 'Registrando…' : 'Registrar llenado'}
              </button>
            </form>
            {selected && quantityNumber > 0 && (
              <p className="page-loading">
                Consumo: {neededWater} L de agua (disponible {water?.stock ?? 0})
                {neededGas > 0 && ` · ${neededGas} kg de gas (disponible ${gas?.stock ?? 0})`}
              </p>
            )}
            {containers.length === 0 && (
              <p className="empty">No hay envases. Crealos desde la sección Stock.</p>
            )}
          </div>

          <div className="card">
            <h2>Cargar insumos</h2>
            <form className="form-grid" onSubmit={handleLoadSupply}>
              <label>
                Insumo
                <select
                  value={supplyId}
                  onChange={(event) => setSupplyId(event.target.value)}
                  required
                >
                  <option value="">Seleccionar…</option>
                  {supplies.map((supply) => (
                    <option key={supply._id} value={supply._id}>
                      {supply.name} ({supply.unit})
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Cantidad
                <input
                  type="number"
                  min="0"
                  step="0.001"
                  value={supplyQuantity}
                  onChange={(event) => setSupplyQuantity(event.target.value)}
                  required
                />
              </label>
              <label>
                Motivo
                <input
                  value={supplyReason}
                  placeholder="Compra, recarga de tubo…"
                  onChange={(event) => setSupplyReason(event.target.value)}
                />
              </label>
              <button type="submit" disabled={saving}>
                Cargar
              </button>
            </form>
          </div>
        </>
      )}
    </section>
  )
}

export default ProduccionPage
