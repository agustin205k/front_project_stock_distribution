import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { ApiError } from '@/shared/api'
import { MAX_LENGTH, missingRequired } from '@/shared/utils'
import type { Product } from '@/features/productos/types'
import { stockApi } from '../api/stock.api'
import type {
  Container,
  ContainerStockKind,
  ContainerType,
  InventoryMovement,
  MovementType,
  TruckAction,
} from '../types'

const stockLabels: Record<ContainerStockKind, string> = {
  vacio: 'Vacíos',
  lleno: 'Llenos',
  camion: 'Camión',
}

function articleName(article: InventoryMovement['article']): string {
  if (!article) return '(eliminado)'
  return typeof article === 'string' ? article : article.name
}

function errorMessage(err: unknown, fallback: string): string {
  return err instanceof ApiError ? err.message : fallback
}

function StockPage() {
  const [movements, setMovements] = useState<InventoryMovement[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [containers, setContainers] = useState<Container[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  // Movimiento manual de productos
  const [type, setType] = useState<MovementType>('ingreso')
  const [article, setArticle] = useState('')
  const [quantity, setQuantity] = useState('')
  const [reason, setReason] = useState('')

  // Alta de envase
  const [containerName, setContainerName] = useState('')
  const [containerType, setContainerType] = useState<ContainerType>('soda')
  const [capacity, setCapacity] = useState('')
  const [gasPerUnit, setGasPerUnit] = useState('')

  // Registro de vacíos
  const [emptyContainer, setEmptyContainer] = useState('')
  const [emptyQuantity, setEmptyQuantity] = useState('')
  const [emptyReason, setEmptyReason] = useState('')

  // Camión
  const [truckContainer, setTruckContainer] = useState('')
  const [truckAction, setTruckAction] = useState<TruckAction>('cargar')
  const [truckQuantity, setTruckQuantity] = useState('')

  const load = useCallback(async () => {
    try {
      const [movementList, productList, containerList] = await Promise.all([
        stockApi.listMovements(),
        stockApi.listProducts(),
        stockApi.listContainers(),
      ])
      setMovements(movementList)
      setProducts(productList)
      setContainers(containerList)
      setError(null)
    } catch (err) {
      setError(errorMessage(err, 'No se pudo cargar el stock'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  async function run(action: () => Promise<unknown>, fallback: string): Promise<boolean> {
    setSaving(true)
    try {
      await action()
      await load()
      return true
    } catch (err) {
      setError(errorMessage(err, fallback))
      return false
    } finally {
      setSaving(false)
    }
  }

  async function handleMovement(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const ok = await run(
      () =>
        stockApi.createMovement({
          type,
          articleType: 'product',
          article,
          quantity: Number(quantity),
          reason: reason.trim(),
        }),
      'No se pudo registrar el movimiento',
    )
    if (ok) {
      setArticle('')
      setQuantity('')
      setReason('')
    }
  }

  async function handleCreateContainer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const missing = missingRequired([['Nombre del envase', containerName]])
    if (missing) {
      setError(missing)
      return
    }
    const ok = await run(
      () =>
        stockApi.createContainer({
          name: containerName.trim(),
          type: containerType,
          capacityLiters: Number(capacity),
          gasPerUnit: gasPerUnit === '' ? 0 : Number(gasPerUnit),
        }),
      'No se pudo crear el envase',
    )
    if (ok) {
      setContainerName('')
      setCapacity('')
      setGasPerUnit('')
    }
  }

  async function handleRegisterEmpty(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const ok = await run(
      () =>
        stockApi.registerEmpty(emptyContainer, Number(emptyQuantity), emptyReason.trim() || undefined),
      'No se pudieron registrar los envases vacíos',
    )
    if (ok) {
      setEmptyQuantity('')
      setEmptyReason('')
    }
  }

  async function handleTruck(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const ok = await run(
      () => stockApi.moveTruck(truckContainer, truckAction, Number(truckQuantity)),
      'No se pudo mover el stock del camión',
    )
    if (ok) setTruckQuantity('')
  }

  const totals = containers.reduce(
    (acc, container) => ({
      empty: acc.empty + container.emptyStock,
      full: acc.full + container.fullStock,
      truck: acc.truck + container.truckStock,
    }),
    { empty: 0, full: 0, truck: 0 },
  )

  const selectedTruckContainer = containers.find((c) => c._id === truckContainer)
  const truckAvailable = selectedTruckContainer
    ? truckAction === 'cargar'
      ? selectedTruckContainer.fullStock
      : selectedTruckContainer.truckStock
    : undefined

  const containerOptions = containers.map((container) => (
    <option key={container._id} value={container._id}>
      {container.name}
    </option>
  ))

  return (
    <section className="page">
      <header className="page-head">
        <h1>Stock</h1>
        <p>Envases vacíos, llenos y en el camión</p>
      </header>

      {error && <p className="alert">{error}</p>}

      <div className="card stats">
        <div className="stat">
          Envases vacíos
          <strong>{totals.empty}</strong>
        </div>
        <div className="stat">
          Envases llenos (planta)
          <strong>{totals.full}</strong>
        </div>
        <div className="stat">
          En el camión
          <strong>{totals.truck}</strong>
        </div>
      </div>

      {loading ? (
        <p className="page-loading">Cargando…</p>
      ) : containers.length === 0 ? (
        <p className="empty">Todavía no hay envases registrados. Creá uno abajo.</p>
      ) : (
        <table className="table">
          <thead>
            <tr>
              <th>Envase</th>
              <th>Tipo</th>
              <th>Capacidad</th>
              <th>Vacíos</th>
              <th>Llenos</th>
              <th>Camión</th>
            </tr>
          </thead>
          <tbody>
            {containers.map((container) => (
              <tr key={container._id}>
                <td>
                  {container.name}
                  {!container.active && <span className="badge badge-anulado">inactivo</span>}
                </td>
                <td>{container.type === 'soda' ? 'Soda' : 'Bidón'}</td>
                <td>{container.capacityLiters} L</td>
                <td>{container.emptyStock}</td>
                <td>{container.fullStock}</td>
                <td>{container.truckStock}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <div className="card">
        <h2>Registrar envases vacíos</h2>
        <form className="form-grid" onSubmit={handleRegisterEmpty}>
          <label>
            Envase
            <select
              value={emptyContainer}
              onChange={(event) => setEmptyContainer(event.target.value)}
              required
            >
              <option value="">Seleccionar…</option>
              {containerOptions}
            </select>
          </label>
          <label>
            Cantidad
            <input
              type="number"
              min="1"
              step="1"
              value={emptyQuantity}
              onChange={(event) => setEmptyQuantity(event.target.value)}
              required
            />
          </label>
          <label>
            Motivo
            <input
              value={emptyReason}
              maxLength={MAX_LENGTH.text}
              placeholder="Compra, devolución de clientes…"
              onChange={(event) => setEmptyReason(event.target.value)}
            />
          </label>
          <button type="submit" disabled={saving}>
            Registrar vacíos
          </button>
        </form>
      </div>

      <div className="card">
        <h2>Camión</h2>
        <form className="form-grid" onSubmit={handleTruck}>
          <label>
            Acción
            <select
              value={truckAction}
              onChange={(event) => setTruckAction(event.target.value as TruckAction)}
            >
              <option value="cargar">Cargar llenos al camión</option>
              <option value="descargar">Devolver llenos a planta</option>
            </select>
          </label>
          <label>
            Envase
            <select
              value={truckContainer}
              onChange={(event) => setTruckContainer(event.target.value)}
              required
            >
              <option value="">Seleccionar…</option>
              {containerOptions}
            </select>
          </label>
          <label>
            Cantidad{truckAvailable !== undefined && ` (disponible: ${truckAvailable})`}
            <input
              type="number"
              min="1"
              step="1"
              max={truckAvailable}
              value={truckQuantity}
              onChange={(event) => setTruckQuantity(event.target.value)}
              required
            />
          </label>
          <button type="submit" disabled={saving}>
            {truckAction === 'cargar' ? 'Cargar' : 'Descargar'}
          </button>
        </form>
      </div>

      <div className="card">
        <h2>Nuevo envase</h2>
        <form className="form-grid" onSubmit={handleCreateContainer}>
          <label>
            Nombre
            <input
              value={containerName}
              maxLength={MAX_LENGTH.name}
              placeholder="Sifón 1.5 L"
              onChange={(event) => setContainerName(event.target.value)}
              required
            />
          </label>
          <label>
            Tipo
            <select
              value={containerType}
              onChange={(event) => setContainerType(event.target.value as ContainerType)}
            >
              <option value="soda">Soda</option>
              <option value="bidon">Bidón</option>
            </select>
          </label>
          <label>
            Capacidad (litros)
            <input
              type="number"
              min="0"
              step="0.01"
              value={capacity}
              onChange={(event) => setCapacity(event.target.value)}
              required
            />
          </label>
          <label>
            Gas por unidad (kg)
            <input
              type="number"
              min="0"
              step="0.001"
              value={gasPerUnit}
              placeholder="0 si no lleva gas"
              onChange={(event) => setGasPerUnit(event.target.value)}
            />
          </label>
          <button type="submit" disabled={saving}>
            Crear envase
          </button>
        </form>
      </div>

      <div className="card">
        <h2>Movimiento manual de productos</h2>
        <form className="form-grid" onSubmit={handleMovement}>
          <label>
            Tipo
            <select value={type} onChange={(event) => setType(event.target.value as MovementType)}>
              <option value="ingreso">Ingreso</option>
              <option value="egreso">Egreso</option>
              <option value="ajuste">Ajuste</option>
            </select>
          </label>
          <label>
            Producto
            <select value={article} onChange={(event) => setArticle(event.target.value)} required>
              <option value="">Seleccionar…</option>
              {products.map((product) => (
                <option key={product._id} value={product._id}>
                  {product.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Cantidad
            <input
              type="number"
              min="0"
              value={quantity}
              onChange={(event) => setQuantity(event.target.value)}
              required
            />
          </label>
          <label>
            Motivo
            <input
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              maxLength={MAX_LENGTH.text}
            />
          </label>
          <button type="submit" disabled={saving}>
            {saving ? 'Registrando…' : 'Registrar movimiento'}
          </button>
        </form>
      </div>

      <h2>Historial de movimientos</h2>
      {loading ? (
        <p className="page-loading">Cargando…</p>
      ) : (
        <table className="table">
          <thead>
            <tr>
              <th>Fecha</th>
              <th>Tipo</th>
              <th>Artículo</th>
              <th>Stock</th>
              <th>Cantidad</th>
              <th>Motivo</th>
            </tr>
          </thead>
          <tbody>
            {movements.map((movement) => (
              <tr key={movement._id}>
                <td>{new Date(movement.createdAt).toLocaleString()}</td>
                <td>{movement.type}</td>
                <td>{articleName(movement.article)}</td>
                <td>{movement.stock ? stockLabels[movement.stock] : '—'}</td>
                <td>{movement.quantity}</td>
                <td>{movement.reason ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  )
}

export default StockPage
