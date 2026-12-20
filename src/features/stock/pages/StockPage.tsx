import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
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
import './StockPage.css'

const stockLabels: Record<ContainerStockKind, string> = {
  vacio: 'Vacíos',
  lleno: 'Llenos',
  camion: 'Camión',
}

function articleName(article: InventoryMovement['article']): string {
  if (!article) return '(eliminado)'
  return typeof article === 'string' ? article : article.name
}

const movementHints: Record<MovementType, string> = {
  ingreso: 'Suma unidades al stock: devoluciones, conteos que dieron de más…',
  egreso: 'Resta unidades del stock: roturas, vencimientos, pérdidas, consumo interno…',
  ajuste: 'Deja el stock en lo que dio el conteo físico. En el historial queda la diferencia.',
}

// En el historial el ajuste guarda la diferencia, así que se muestra con signo.
function movementQuantity(movement: InventoryMovement): string {
  if (movement.type === 'ajuste' && movement.quantity > 0) return `+${movement.quantity}`
  return String(movement.quantity)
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

  // Alta y edición de envase
  const [editingContainer, setEditingContainer] = useState<string | null>(null)
  const [containerName, setContainerName] = useState('')
  const [containerType, setContainerType] = useState<ContainerType>('soda')
  const [capacity, setCapacity] = useState('')
  const [gasPerUnit, setGasPerUnit] = useState('')
  const [cost, setCost] = useState('')
  const containerFormRef = useRef<HTMLFormElement>(null)

  // Registro de vacíos
  const [emptyContainer, setEmptyContainer] = useState('')
  const [emptyQuantity, setEmptyQuantity] = useState('')
  const [emptyReason, setEmptyReason] = useState('')

  // Camión
  const [truckContainer, setTruckContainer] = useState('')
  const [truckAction, setTruckAction] = useState<TruckAction>('cargar')
  const [truckQuantity, setTruckQuantity] = useState('')
  const [truckEmpty, setTruckEmpty] = useState('')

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
    // El producto queda elegido para ver su stock actualizado.
    if (ok) {
      setQuantity('')
      setReason('')
    }
  }

  const selectedProduct = products.find((product) => product._id === article)

  function resetContainerForm() {
    setEditingContainer(null)
    setContainerName('')
    setContainerType('soda')
    setCapacity('')
    setGasPerUnit('')
    setCost('')
  }

  function startEditContainer(container: Container) {
    setEditingContainer(container._id)
    setContainerName(container.name)
    setContainerType(container.type)
    setCapacity(String(container.capacityLiters))
    setGasPerUnit(String(container.gasPerUnit))
    setCost(String(container.cost))
    setError(null)
    containerFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  async function handleSaveContainer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const missing = missingRequired([['Nombre del envase', containerName]])
    if (missing) {
      setError(missing)
      return
    }
    const input = {
      name: containerName.trim(),
      type: containerType,
      capacityLiters: Number(capacity),
      gasPerUnit: gasPerUnit === '' ? 0 : Number(gasPerUnit),
      cost: cost === '' ? 0 : Number(cost),
    }
    const ok = await run(
      () =>
        editingContainer
          ? stockApi.updateContainer(editingContainer, input)
          : stockApi.createContainer(input),
      editingContainer ? 'No se pudo guardar el envase' : 'No se pudo crear el envase',
    )
    if (ok) resetContainerForm()
  }

  async function toggleContainerActive(container: Container) {
    // Al desactivarlo deja de ofrecerse para llenar, comprar, cargar o registrar vacíos;
    // su stock y su historial se conservan.
    if (
      container.active &&
      !window.confirm(
        `¿Desactivar "${container.name}"? Dejará de aparecer en producción, compras y reparto.`,
      )
    ) {
      return
    }
    const ok = await run(
      () => stockApi.updateContainer(container._id, { active: !container.active }),
      container.active ? 'No se pudo desactivar el envase' : 'No se pudo reactivar el envase',
    )
    if (ok && editingContainer === container._id) resetContainerForm()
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
    if (unloading && Number(truckQuantity || 0) + Number(truckEmpty || 0) < 1) {
      setError('Indicá cuántos envases llenos o vacíos vuelven en el camión')
      return
    }
    const ok = await run(
      () =>
        stockApi.moveTruck(
          truckContainer,
          truckAction,
          Number(truckQuantity || 0),
          unloading ? Number(truckEmpty || 0) : 0,
        ),
      'No se pudo mover el stock del camión',
    )
    if (ok) {
      setTruckQuantity('')
      setTruckEmpty('')
    }
  }

  const totals = containers.reduce(
    (acc, container) => ({
      empty: acc.empty + container.emptyStock,
      full: acc.full + container.fullStock,
      truck: acc.truck + container.truckStock,
    }),
    { empty: 0, full: 0, truck: 0 },
  )

  const unloading = truckAction === 'descargar'
  const selectedTruckContainer = containers.find((c) => c._id === truckContainer)
  // Lo que queda en el camión después de descontar lo que se indica que vuelve.
  const truckLeft = selectedTruckContainer
    ? selectedTruckContainer.truckStock - Number(truckQuantity || 0) - Number(truckEmpty || 0)
    : undefined
  const truckAvailable = selectedTruckContainer
    ? truckAction === 'cargar'
      ? selectedTruckContainer.fullStock
      : selectedTruckContainer.truckStock
    : undefined

  const optionFor = (container: Container) => (
    <option key={container._id} value={container._id}>
      {container.name}
    </option>
  )
  const activeContainers = containers.filter((container) => container.active)
  // Un envase inactivo con stock en el camión todavía tiene que poder bajarse a planta.
  const truckContainers = containers.filter(
    (container) => container.active || (unloading && container.truckStock > 0),
  )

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
              <th>Acciones</th>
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
                <td>
                  <button
                    type="button"
                    className="stock-edit"
                    disabled={saving}
                    onClick={() => startEditContainer(container)}
                  >
                    Editar
                  </button>
                  <button
                    type="button"
                    className={container.active ? undefined : 'stock-activate'}
                    disabled={saving}
                    onClick={() => toggleContainerActive(container)}
                  >
                    {container.active ? 'Desactivar' : 'Reactivar'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <section className="stock-group">
        <header className="stock-group-head">
          <h2>Gestión de envases</h2>
          <p>Alta de los tipos de envase y carga de envases vacíos en la planta.</p>
        </header>
        <div className="stock-group-cards">
          <div className="card">
            <h3>{editingContainer ? 'Editar envase' : 'Nuevo envase'}</h3>
            <form ref={containerFormRef} className="form-grid" onSubmit={handleSaveContainer}>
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
              <label>
                Costo por unidad ($)
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={cost}
                  placeholder="0"
                  onChange={(event) => setCost(event.target.value)}
                />
              </label>
              <button type="submit" disabled={saving}>
                {editingContainer ? 'Guardar cambios' : 'Crear envase'}
              </button>
              {editingContainer && (
                <button type="button" disabled={saving} onClick={resetContainerForm}>
                  Cancelar
                </button>
              )}
            </form>
          </div>

          <div className="card">
            <h3>Registrar envases vacíos</h3>
            <form className="form-grid" onSubmit={handleRegisterEmpty}>
              <label>
                Envase
                <select
                  value={emptyContainer}
                  onChange={(event) => setEmptyContainer(event.target.value)}
                  required
                >
                  <option value="">Seleccionar…</option>
                  {activeContainers.map(optionFor)}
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
        </div>
      </section>

      <section className="stock-group">
        <header className="stock-group-head">
          <h2>Movimiento de productos</h2>
          <p>Carga y descarga del camión, y correcciones manuales del stock de productos.</p>
        </header>
        <div className="stock-group-cards">
          <div className="card">
            <h3>Camión</h3>
            <form className="form-grid" onSubmit={handleTruck}>
              <label>
                Acción
                <select
                  value={truckAction}
                  onChange={(event) => setTruckAction(event.target.value as TruckAction)}
                >
                  <option value="cargar">Cargar llenos al camión</option>
                  <option value="descargar">Descargar lo que vuelve (llenos y vacíos)</option>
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
                  {truckContainers.map(optionFor)}
                </select>
              </label>
              {unloading ? (
                <>
                  <label>
                    Llenos que vuelven
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={truckQuantity}
                      placeholder="0"
                      onChange={(event) => setTruckQuantity(event.target.value)}
                    />
                  </label>
                  <label>
                    Vacíos que vuelven
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={truckEmpty}
                      placeholder="0"
                      onChange={(event) => setTruckEmpty(event.target.value)}
                    />
                  </label>
                  {selectedTruckContainer && (
                    <p className={`stock-hint${truckLeft !== undefined && truckLeft < 0 ? ' is-error' : ''}`}>
                      En el camión: {selectedTruckContainer.truckStock}. Los llenos suman a llenos y los
                      vacíos a vacíos; cada vacío es un lleno que se entregó.{' '}
                      {truckLeft !== undefined && truckLeft < 0
                        ? `Se indican ${-truckLeft} envases de más.`
                        : `Quedan en el camión: ${truckLeft}.`}
                    </p>
                  )}
                </>
              ) : (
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
              )}
              <button type="submit" disabled={saving}>
                {unloading ? 'Descargar' : 'Cargar'}
              </button>
            </form>
          </div>

          <div className="card">
            <h3>Movimiento manual de productos</h3>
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
                {type === 'ajuste' ? 'Stock contado' : 'Cantidad'}
                {selectedProduct && ` (stock actual: ${selectedProduct.stock})`}
                <input
                  type="number"
                  min={type === 'ajuste' ? 0 : 1}
                  step="1"
                  max={type === 'egreso' ? selectedProduct?.stock : undefined}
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
              <p className="stock-hint">{movementHints[type]}</p>
              <button type="submit" disabled={saving}>
                {saving ? 'Registrando…' : 'Registrar movimiento'}
              </button>
            </form>
          </div>
        </div>
      </section>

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
                <td>{movementQuantity(movement)}</td>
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
