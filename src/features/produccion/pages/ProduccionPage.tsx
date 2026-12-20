import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { ApiError } from '@/shared/api'
import { stockApi } from '@/features/stock/api/stock.api'
import type { Container } from '@/features/stock/types'

function errorMessage(err: unknown, fallback: string): string {
  return err instanceof ApiError ? err.message : fallback
}

function ProduccionPage() {
  const [containers, setContainers] = useState<Container[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  // Llenado
  const [fillContainer, setFillContainer] = useState('')
  const [fillQuantity, setFillQuantity] = useState('')

  const load = useCallback(async () => {
    try {
      const containerList = await stockApi.listContainers()
      setContainers(containerList)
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

  const selected = containers.find((container) => container._id === fillContainer)

  async function handleFill(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    try {
      const result = await stockApi.fill(fillContainer, Number(fillQuantity))
      setNotice(`Se llenaron ${fillQuantity} x ${result.container.name}.`)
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
        <p>Llenado de envases</p>
      </header>

      {error && <p className="alert">{error}</p>}
      {notice && <p className="card">{notice}</p>}

      {loading ? (
        <p className="page-loading">Cargando…</p>
      ) : (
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
            <button type="submit" disabled={saving}>
              {saving ? 'Registrando…' : 'Registrar llenado'}
            </button>
          </form>
          {containers.length === 0 && (
            <p className="empty">No hay envases. Crealos desde la sección Stock.</p>
          )}
        </div>
      )}
    </section>
  )
}

export default ProduccionPage
