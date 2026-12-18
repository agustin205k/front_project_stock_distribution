import { useState } from 'react'
import { ApiError } from '@/shared/api'
import { formatCents, toCents } from '@/shared/utils'
import type { Supplier } from '@/features/proveedores/types'
import type { PurchasableArticle, PurchaseInput } from '../types'
import { ARTICLE_GROUPS } from '../utils/articles'
import './PurchaseForm.css'

interface PurchaseFormProps {
  suppliers: Supplier[]
  articles: PurchasableArticle[]
  onSave: (input: PurchaseInput) => Promise<void>
}

interface PurchaseLine {
  article: PurchasableArticle
  quantity: number
  unitCostCents: number
}

function subtotalCents(line: PurchaseLine): number {
  return Math.round(line.quantity * line.unitCostCents)
}

export function PurchaseForm({ suppliers, articles, onSave }: PurchaseFormProps) {
  const [supplier, setSupplier] = useState('')
  const [notes, setNotes] = useState('')
  const [articleKey, setArticleKey] = useState('')
  const [quantity, setQuantity] = useState('')
  const [unitCost, setUnitCost] = useState('')
  const [lines, setLines] = useState<PurchaseLine[]>([])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  // Cada artículo va una sola vez por compra.
  const available = articles.filter(
    (item) => !lines.some((line) => line.article.key === item.key),
  )
  const article = available.find((item) => item.key === articleKey)
  const total = lines.reduce((sum, line) => sum + subtotalCents(line), 0)

  function chooseArticle(key: string) {
    setArticleKey(key)
    const cost = articles.find((item) => item.key === key)?.cost
    setUnitCost(cost ? String(cost) : '')
  }

  function addLine() {
    setMessage(null)
    const amount = Number(quantity)
    const unitCostCents = toCents(unitCost)
    if (!article) {
      setError('Elegí qué compraste')
      return
    }
    // Los insumos (agua, gas) admiten decimales; productos y envases se cuentan enteros.
    if (!(amount > 0) || (article.articleType !== 'supply' && !Number.isInteger(amount))) {
      setError(
        article.articleType === 'supply'
          ? 'La cantidad debe ser mayor a 0'
          : 'La cantidad debe ser un número entero mayor a 0',
      )
      return
    }
    if (unitCostCents < 1) {
      setError('Escribí el costo por unidad')
      return
    }
    setError(null)
    setLines((current) => [...current, { article, quantity: amount, unitCostCents }])
    setArticleKey('')
    setQuantity('')
    setUnitCost('')
  }

  function removeLine(key: string) {
    setLines((current) => current.filter((line) => line.article.key !== key))
  }

  async function handleSave() {
    setSaving(true)
    setError(null)
    setMessage(null)
    try {
      await onSave({
        supplier,
        items: lines.map((line) => ({
          articleType: line.article.articleType,
          article: line.article.id,
          quantity: line.quantity,
          unitCostCents: line.unitCostCents,
        })),
        notes: notes.trim() || undefined,
      })
      setSupplier('')
      setNotes('')
      setLines([])
      setMessage('Compra registrada. Ya se sumó al stock y a la cuenta del proveedor.')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo registrar la compra')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="card">
      <h2>Nueva compra</h2>
      <div className="form-grid">
        <label>
          Proveedor
          <select value={supplier} onChange={(event) => setSupplier(event.target.value)}>
            <option value="">Seleccionar…</option>
            {suppliers.map((item) => (
              <option key={item._id} value={item._id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Nota
          <input
            maxLength={200}
            placeholder="Número de factura, por ejemplo"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
          />
        </label>
      </div>

      <div className="form-grid purchase-line">
        <label>
          Artículo
          <select
            value={article ? articleKey : ''}
            onChange={(event) => chooseArticle(event.target.value)}
          >
            <option value="">Seleccionar…</option>
            {ARTICLE_GROUPS.map((group) => (
              <optgroup key={group.type} label={group.label}>
                {available
                  .filter((item) => item.articleType === group.type)
                  .map((item) => (
                    <option key={item.key} value={item.key}>
                      {item.name}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
        </label>
        <label>
          Cantidad{article && ` (${article.unit})`}
          <input
            type="number"
            min="0"
            step={article?.articleType === 'supply' ? 'any' : '1'}
            value={quantity}
            onChange={(event) => setQuantity(event.target.value)}
          />
        </label>
        <label>
          Costo por unidad ($)
          <input
            type="number"
            min="0"
            step="0.01"
            value={unitCost}
            onChange={(event) => setUnitCost(event.target.value)}
          />
        </label>
        <button type="button" onClick={addLine} disabled={saving}>
          Agregar
        </button>
      </div>

      {error && (
        <p className="alert" role="alert">
          {error}
        </p>
      )}
      {message && <p role="status">{message}</p>}

      {lines.length > 0 && (
        <ul className="cart-list">
          {lines.map((line) => (
            <li key={line.article.key}>
              <span>
                {line.article.name} × {line.quantity} {line.article.unit} —{' '}
                {formatCents(subtotalCents(line))}
              </span>
              <button
                type="button"
                aria-label={`Quitar ${line.article.name}`}
                disabled={saving}
                onClick={() => removeLine(line.article.key)}
              >
                Quitar
              </button>
            </li>
          ))}
        </ul>
      )}

      <footer className="cart-footer">
        <strong>Total: {formatCents(total)}</strong>
        <button
          type="button"
          onClick={handleSave}
          disabled={saving || !supplier || lines.length === 0}
        >
          {saving ? 'Guardando…' : 'Registrar compra'}
        </button>
      </footer>
    </div>
  )
}
