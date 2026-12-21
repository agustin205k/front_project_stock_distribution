import { useEffect, useState, type FormEvent } from 'react'
import { ApiError } from '@/shared/api'
import { Modal } from '@/shared/components'
import { clientesApi } from '@/features/clientes/api/clientes.api'
import type { ContainerLossReason, ContainerVisitItem, HeldItemKind } from '@/features/clientes/types'
import { LOSS_REASON_LABELS } from '@/features/clientes/utils/containers'
import { productosApi } from '@/features/productos/api/productos.api'
import { stockApi } from '@/features/stock/api/stock.api'
import './StopContainersModal.css'

interface StopContainersModalProps {
  stopId: string
  clientId: string
  clientName: string
  onClose: () => void
  onSaved: () => void
}

interface Row {
  key: string
  kind: HeldItemKind
  itemId: string
  name: string
  held: number
  delivered: string
  returned: string
  missing: string
  missingReason: ContainerLossReason | ''
  note: string
}

interface ProductOption {
  key: string
  itemId: string
  name: string
}

function newRow(kind: HeldItemKind, itemId: string, name: string, held: number): Row {
  return {
    key: `${kind}:${itemId}`,
    kind,
    itemId,
    name,
    held,
    delivered: '',
    returned: '',
    missing: '',
    missingReason: '',
    note: '',
  }
}

function toCount(value: string): number {
  const number = Number(value)
  return Number.isInteger(number) && number > 0 ? number : 0
}

// Envases y productos prestados (por ejemplo un dispenser) de la visita: lo que se deja, lo que
// devuelve y lo que no vuelve, con su motivo.
function StopContainersModal({ stopId, clientId, clientName, onClose, onSaved }: StopContainersModalProps) {
  const [rows, setRows] = useState<Row[] | null>(null)
  // Otros productos que se le pueden prestar y todavía no están en la lista.
  const [productOptions, setProductOptions] = useState<ProductOption[]>([])
  const [productToAdd, setProductToAdd] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let active = true
    Promise.all([stockApi.listContainers(), productosApi.list(), clientesApi.getContainers(clientId)])
      .then(([containers, products, current]) => {
        if (!active) return
        const held = new Map(
          current.balances.map((balance) => [`${balance.kind}:${balance.itemId}`, balance.held]),
        )
        const heldOf = (kind: HeldItemKind, id: string) => held.get(`${kind}:${id}`) ?? 0
        // Los envases activos y los dispensers, más lo que el cliente todavía tiene aunque esté inactivo.
        const containerRows = containers
          .filter((container) => container.active || heldOf('container', container._id) > 0)
          .map((container) =>
            newRow('container', container._id, container.name, heldOf('container', container._id)),
          )
        const listed = products.filter(
          (product) =>
            (product.active && product.category === 'DISPENSER') || heldOf('product', product._id) > 0,
        )
        const productRows = listed.map((product) =>
          newRow('product', product._id, product.name, heldOf('product', product._id)),
        )
        setRows([...containerRows, ...productRows])
        setProductOptions(
          products
            .filter((product) => product.active && !listed.includes(product))
            .map((product) => ({ key: `product:${product._id}`, itemId: product._id, name: product.name })),
        )
      })
      .catch((err) => {
        if (active) setError(err instanceof ApiError ? err.message : 'No se pudieron cargar los envases')
      })
    return () => {
      active = false
    }
  }, [clientId])

  function updateRow(key: string, changes: Partial<Row>) {
    setRows((current) => current?.map((row) => (row.key === key ? { ...row, ...changes } : row)) ?? null)
  }

  function addProduct() {
    const option = productOptions.find((item) => item.key === productToAdd)
    if (!option) return
    setRows((current) => [...(current ?? []), newRow('product', option.itemId, option.name, 0)])
    setProductOptions((current) => current.filter((item) => item.key !== option.key))
    setProductToAdd('')
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!rows) return
    const items: ContainerVisitItem[] = rows
      .map((row) => ({
        ...(row.kind === 'product' ? { product: row.itemId } : { container: row.itemId }),
        delivered: toCount(row.delivered),
        returned: toCount(row.returned),
        missing: toCount(row.missing),
        missingReason: row.missingReason || null,
        note: row.note.trim() || undefined,
      }))
      .filter((item) => item.delivered + item.returned + item.missing > 0)

    if (items.length === 0) {
      setError('Indicá al menos un envase o producto entregado, devuelto o que no volvió.')
      return
    }
    const withoutReason = rows.find((row) => toCount(row.missing) > 0 && !row.missingReason)
    if (withoutReason) {
      setError(`Indicá por qué no volvieron los ${withoutReason.name}.`)
      return
    }
    const tooMany = rows.find((row) => toCount(row.returned) + toCount(row.missing) > row.held)
    if (tooMany) {
      setError(`El cliente tiene ${tooMany.held} ${tooMany.name}: no puede devolver ni perder más que eso.`)
      return
    }

    setSaving(true)
    setError(null)
    try {
      await clientesApi.registerContainers(clientId, { stop: stopId, items })
      onSaved()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo guardar la visita')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal title={`Envases y productos de ${clientName}`} onClose={onClose}>
      {!rows ? (
        error ? <p className="alert">{error}</p> : <p className="page-loading">Cargando…</p>
      ) : (
        <form onSubmit={handleSubmit} className="stop-containers">
          <p className="stop-containers-hint">
            Envases y productos prestados, como un dispenser. Lo que devuelve y lo que no vuelve sale de
            lo que el cliente ya tenía; lo que le dejás se devuelve en una próxima visita.
          </p>
          {rows.map((row) => {
            const missing = toCount(row.missing)
            const left = row.held - toCount(row.returned) - missing
            return (
              <fieldset key={row.key} className="stop-container">
                <legend>
                  {row.name} <span>· {row.kind === 'product' ? 'producto' : 'envase'} · tiene {row.held}</span>
                </legend>
                <div className="stop-container-fields">
                  <label>
                    {row.kind === 'container' ? 'Entregados (llenos)' : 'Entregados'}
                    <input
                      type="number"
                      min={0}
                      step={1}
                      inputMode="numeric"
                      value={row.delivered}
                      onChange={(event) => updateRow(row.key, { delivered: event.target.value })}
                    />
                  </label>
                  <label>
                    {row.kind === 'container' ? 'Devueltos (vacíos)' : 'Devueltos'}
                    <input
                      type="number"
                      min={0}
                      max={row.held}
                      step={1}
                      inputMode="numeric"
                      value={row.returned}
                      onChange={(event) => updateRow(row.key, { returned: event.target.value })}
                    />
                  </label>
                  <label>
                    No volvieron
                    <input
                      type="number"
                      min={0}
                      max={row.held}
                      step={1}
                      inputMode="numeric"
                      value={row.missing}
                      onChange={(event) => updateRow(row.key, { missing: event.target.value })}
                    />
                  </label>
                  {missing > 0 && (
                    <>
                      <label>
                        Motivo
                        <select
                          value={row.missingReason}
                          onChange={(event) =>
                            updateRow(row.key, {
                              missingReason: event.target.value as ContainerLossReason | '',
                            })
                          }
                          required
                        >
                          <option value="">Elegí un motivo</option>
                          {Object.entries(LOSS_REASON_LABELS).map(([value, label]) => (
                            <option key={value} value={value}>
                              {label}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="stop-container-note">
                        Detalle (opcional)
                        <input
                          type="text"
                          maxLength={300}
                          placeholder="Ej.: se cayó del camión"
                          value={row.note}
                          onChange={(event) => updateRow(row.key, { note: event.target.value })}
                        />
                      </label>
                    </>
                  )}
                </div>
                <p className={left < 0 ? 'stop-container-left stop-container-over' : 'stop-container-left'}>
                  {left < 0
                    ? `Supera los ${row.held} que tiene el cliente`
                    : `Le quedan ${left + toCount(row.delivered)} por devolver después de esta visita`}
                </p>
              </fieldset>
            )
          })}
          {rows.length === 0 && (
            <p className="empty">No hay envases cargados. Se crean desde Stock.</p>
          )}
          {productOptions.length > 0 && (
            <div className="stop-container-add">
              <label>
                Prestar otro producto
                <select value={productToAdd} onChange={(event) => setProductToAdd(event.target.value)}>
                  <option value="">Elegí un producto</option>
                  {productOptions.map((option) => (
                    <option key={option.key} value={option.key}>
                      {option.name}
                    </option>
                  ))}
                </select>
              </label>
              <button type="button" onClick={addProduct} disabled={!productToAdd}>
                Agregar
              </button>
            </div>
          )}
          {error && <p className="alert">{error}</p>}
          <div className="modal-actions">
            <button type="button" className="stop-containers-cancel" onClick={onClose}>
              Cancelar
            </button>
            <button type="submit" disabled={saving}>
              {saving ? 'Guardando…' : 'Guardar envases'}
            </button>
          </div>
        </form>
      )}
    </Modal>
  )
}

export default StopContainersModal
