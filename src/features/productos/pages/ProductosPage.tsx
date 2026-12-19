import { useCallback, useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { ApiError } from '@/shared/api'
import {
  IMAGE_ACCEPT,
  MAX_LENGTH,
  cloudinaryImage,
  missingRequired,
  prepareImage,
} from '@/shared/utils'
import { productosApi } from '../api/productos.api'
import type { Product, ProductCategory, ProductInput } from '../types'
import './ProductosPage.css'

const categories: ProductCategory[] = ['AGUA', 'SODA', 'DISPENSER', 'OTRO']

const currency = new Intl.NumberFormat('es-AR', {
  style: 'currency',
  currency: 'ARS',
  maximumFractionDigits: 2,
})

function formatPrice(value: number): string {
  return currency.format(value)
}

function errorMessage(err: unknown, fallback: string): string {
  return err instanceof ApiError ? err.message : fallback
}

function ProductosPage() {
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [search, setSearch] = useState('')

  // Formulario de alta / edición
  const [editingId, setEditingId] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [category, setCategory] = useState<ProductCategory>('AGUA')
  const [price, setPrice] = useState('')
  const [cost, setCost] = useState('')
  const [stock, setStock] = useState('')
  const [minStock, setMinStock] = useState('')
  const [visibleInStore, setVisibleInStore] = useState(true)
  const [active, setActive] = useState(true)

  // Imagen: se elige un archivo local y se sube recién al guardar el producto.
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const [removeImage, setRemoveImage] = useState(false)
  const [preparingImage, setPreparingImage] = useState(false)

  // Libera la vista previa local cuando cambia o se desmonta la página.
  useEffect(() => {
    return () => {
      if (imagePreview) URL.revokeObjectURL(imagePreview)
    }
  }, [imagePreview])

  // Cambio rápido de precio desde la tabla
  const [priceEditId, setPriceEditId] = useState<string | null>(null)
  const [newPrice, setNewPrice] = useState('')

  const load = useCallback(async () => {
    try {
      setProducts(await productosApi.list())
      setError(null)
    } catch (err) {
      setError(errorMessage(err, 'No se pudieron cargar los productos'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  function clearImageSelection() {
    setImageFile(null)
    setImagePreview(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  function resetImage() {
    clearImageSelection()
    setRemoveImage(false)
  }

  async function handleImageChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return
    setPreparingImage(true)
    try {
      const prepared = await prepareImage(file)
      setImageFile(prepared)
      setImagePreview(URL.createObjectURL(prepared))
      setRemoveImage(false)
      setError(null)
    } catch (err) {
      clearImageSelection()
      setError(err instanceof Error ? err.message : 'No se pudo usar la imagen')
    } finally {
      setPreparingImage(false)
    }
  }

  function resetForm() {
    resetImage()
    setEditingId(null)
    setName('')
    setCategory('AGUA')
    setPrice('')
    setCost('')
    setStock('')
    setMinStock('')
    setVisibleInStore(true)
    setActive(true)
  }

  function startEdit(product: Product) {
    resetImage()
    setEditingId(product._id)
    setName(product.name)
    setCategory(product.category)
    setPrice(String(product.price))
    setCost(String(product.cost ?? 0))
    setStock(String(product.stock))
    setMinStock(String(product.minStock))
    setVisibleInStore(product.visibleInStore)
    setActive(product.active)
    setPriceEditId(null)
    setError(null)
    setNotice(null)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const missing = missingRequired([['Nombre', name]])
    if (missing) {
      setError(missing)
      return
    }
    setSaving(true)
    const payload: ProductInput = {
      name: name.trim(),
      category,
      price: Number(price),
      cost: cost === '' ? undefined : Number(cost),
      stock: stock === '' ? undefined : Number(stock),
      minStock: minStock === '' ? undefined : Number(minStock),
      visibleInStore,
      active,
    }
    try {
      if (editingId) {
        await productosApi.update(editingId, payload, { image: imageFile, removeImage })
        setNotice(`Producto "${payload.name}" actualizado`)
      } else {
        await productosApi.create(payload, imageFile)
        setNotice(`Producto "${payload.name}" creado`)
      }
      resetForm()
      setError(null)
      await load()
    } catch (err) {
      setError(
        errorMessage(
          err,
          editingId ? 'No se pudo actualizar el producto' : 'No se pudo crear el producto',
        ),
      )
    } finally {
      setSaving(false)
    }
  }

  function startPriceEdit(product: Product) {
    setPriceEditId(product._id)
    setNewPrice(String(product.price))
  }

  async function handlePriceSave(product: Product) {
    const value = Number(newPrice)
    if (newPrice === '' || Number.isNaN(value) || value < 0) {
      setError('Ingresá un precio válido')
      return
    }
    setSaving(true)
    try {
      await productosApi.updatePrice(product._id, value)
      setNotice(`Precio de "${product.name}": ${formatPrice(product.price)} → ${formatPrice(value)}`)
      setPriceEditId(null)
      setError(null)
      await load()
    } catch (err) {
      setError(errorMessage(err, 'No se pudo actualizar el precio'))
    } finally {
      setSaving(false)
    }
  }

  async function handleRemove(product: Product) {
    if (!window.confirm(`¿Eliminar "${product.name}"?`)) return
    try {
      await productosApi.remove(product._id)
      if (editingId === product._id) resetForm()
      await load()
    } catch (err) {
      setError(errorMessage(err, 'No se pudo eliminar el producto'))
    }
  }

  const editingProduct = products.find((product) => product._id === editingId)
  const history = [...(editingProduct?.priceHistory ?? [])].reverse().slice(0, 10)
  // Vista previa: la imagen nueva elegida o, si no se va a quitar, la actual.
  const currentImage = editingProduct?.image && !removeImage ? editingProduct.image.url : null
  const shownImage = imagePreview ?? (currentImage ? cloudinaryImage(currentImage, 320) : null)
  const term = search.trim().toLowerCase()
  const filtered = term
    ? products.filter(
        (product) =>
          product.name.toLowerCase().includes(term) ||
          product.category.toLowerCase().includes(term),
      )
    : products

  return (
    <section className="page">
      <header className="page-head">
        <h1>Productos</h1>
        <p>{products.length} en catálogo</p>
      </header>

      {error && <p className="alert">{error}</p>}
      {notice && <p className="card">{notice}</p>}

      <div className="card">
        <h2>{editingId ? `Editar producto` : 'Nuevo producto'}</h2>
        <form className="form-grid" onSubmit={handleSubmit}>
          <label>
            Nombre
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={MAX_LENGTH.name}
              required
            />
          </label>
          <label>
            Categoría
            <select
              value={category}
              onChange={(event) => setCategory(event.target.value as ProductCategory)}
            >
              {categories.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </label>
          <label>
            Precio de venta
            <input
              type="number"
              min="0"
              step="0.01"
              value={price}
              onChange={(event) => setPrice(event.target.value)}
              required
            />
          </label>
          <label>
            Costo
            <input
              type="number"
              min="0"
              step="0.01"
              value={cost}
              onChange={(event) => setCost(event.target.value)}
            />
          </label>
          <label>
            {editingId ? 'Stock' : 'Stock inicial'}
            <input
              type="number"
              min="0"
              step="1"
              value={stock}
              onChange={(event) => setStock(event.target.value)}
            />
          </label>
          <label>
            Stock mínimo
            <input
              type="number"
              min="0"
              step="1"
              value={minStock}
              onChange={(event) => setMinStock(event.target.value)}
            />
          </label>
          <label>
            Visible en tienda
            <select
              value={visibleInStore ? 'si' : 'no'}
              onChange={(event) => setVisibleInStore(event.target.value === 'si')}
            >
              <option value="si">Sí</option>
              <option value="no">No</option>
            </select>
          </label>
          <label>
            Estado
            <select
              value={active ? 'activo' : 'inactivo'}
              onChange={(event) => setActive(event.target.value === 'activo')}
            >
              <option value="activo">Activo</option>
              <option value="inactivo">Inactivo</option>
            </select>
          </label>
          <div className="product-image-field">
            <label>
              Imagen
              <input
                ref={fileInputRef}
                type="file"
                accept={IMAGE_ACCEPT}
                onChange={handleImageChange}
                disabled={saving || preparingImage}
              />
            </label>
            <p className="product-image-hint">
              JPG, PNG o WebP. Se achica a 1600 px y se sube al guardar el producto.
            </p>
            {preparingImage && <p className="product-image-hint">Preparando imagen…</p>}
            {shownImage && (
              <div className="product-image-preview">
                <img src={shownImage} alt="Vista previa del producto" />
                <button
                  type="button"
                  onClick={imageFile ? clearImageSelection : () => setRemoveImage(true)}
                  disabled={saving}
                >
                  {imageFile ? 'Descartar imagen nueva' : 'Quitar imagen'}
                </button>
              </div>
            )}
            {removeImage && (
              <p className="product-image-hint">
                La imagen se quitará al guardar.{' '}
                <button type="button" onClick={() => setRemoveImage(false)} disabled={saving}>
                  Deshacer
                </button>
              </p>
            )}
          </div>
          <button type="submit" disabled={saving || preparingImage}>
            {saving ? 'Guardando…' : editingId ? 'Guardar cambios' : 'Agregar producto'}
          </button>
          {editingId && (
            <button type="button" onClick={resetForm} disabled={saving}>
              Cancelar
            </button>
          )}
        </form>

        {editingId && history.length > 0 && (
          <>
            <h2>Historial de precios</h2>
            <table className="table">
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Precio anterior</th>
                  <th>Precio nuevo</th>
                </tr>
              </thead>
              <tbody>
                {history.map((change) => (
                  <tr key={change.changedAt}>
                    <td>{new Date(change.changedAt).toLocaleString()}</td>
                    <td>
                      {change.previousPrice === null ? 'Alta' : formatPrice(change.previousPrice)}
                    </td>
                    <td>{formatPrice(change.price)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </div>

      <input
        type="search"
        placeholder="Buscar por nombre o categoría…"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />

      {loading ? (
        <p className="page-loading">Cargando…</p>
      ) : filtered.length === 0 ? (
        <p className="empty">No hay productos{term && ' que coincidan con la búsqueda'}.</p>
      ) : (
        <table className="table">
          <thead>
            <tr>
              <th>Nombre</th>
              <th>Categoría</th>
              <th>Precio</th>
              <th>Costo</th>
              <th>Stock</th>
              <th>Tienda</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {filtered.map((product) => (
              <tr key={product._id}>
                <td>
                  <div className="product-name-cell">
                    {product.image ? (
                      <img
                        className="product-thumb"
                        src={cloudinaryImage(product.image.url, 96)}
                        alt=""
                        width={40}
                        height={40}
                        loading="lazy"
                      />
                    ) : (
                      <span className="product-thumb product-thumb--empty" aria-hidden="true" />
                    )}
                    <span>
                      {product.name}
                      {!product.active && <span className="badge badge-anulado">inactivo</span>}
                    </span>
                  </div>
                </td>
                <td>{product.category}</td>
                <td>
                  {priceEditId === product._id ? (
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={newPrice}
                      autoFocus
                      onChange={(event) => setNewPrice(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') handlePriceSave(product)
                        if (event.key === 'Escape') setPriceEditId(null)
                      }}
                    />
                  ) : (
                    formatPrice(product.price)
                  )}
                </td>
                <td>{formatPrice(product.cost ?? 0)}</td>
                <td>
                  {product.stock}
                  {product.stock <= product.minStock && product.minStock > 0 && (
                    <span className="badge badge-alert">bajo</span>
                  )}
                </td>
                <td>{product.visibleInStore ? 'Sí' : 'No'}</td>
                <td>
                  {priceEditId === product._id ? (
                    <>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => handlePriceSave(product)}
                      >
                        Guardar
                      </button>
                      <button type="button" onClick={() => setPriceEditId(null)}>
                        Cancelar
                      </button>
                    </>
                  ) : (
                    <>
                      <button type="button" onClick={() => startPriceEdit(product)}>
                        Precio
                      </button>
                      <button type="button" onClick={() => startEdit(product)}>
                        Editar
                      </button>
                      <button type="button" onClick={() => handleRemove(product)}>
                        Eliminar
                      </button>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  )
}

export default ProductosPage
