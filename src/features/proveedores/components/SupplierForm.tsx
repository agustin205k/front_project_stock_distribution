import { useState, type FormEvent } from 'react'
import { ApiError } from '@/shared/api'
import type { SupplierInput } from '../types'

interface SupplierFormProps {
  onSave: (input: SupplierInput) => Promise<void>
}

export function SupplierForm({ onSave }: SupplierFormProps) {
  const [name, setName] = useState('')
  const [contactName, setContactName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [address, setAddress] = useState('')
  const [products, setProducts] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setError(null)
    try {
      await onSave({
        name: name.trim(),
        contactName: contactName.trim(),
        phone: phone.trim(),
        email: email.trim(),
        address: address.trim(),
        productsSupplied: products
          .split(',')
          .map((product) => product.trim())
          .filter(Boolean),
      })
      setName('')
      setContactName('')
      setPhone('')
      setEmail('')
      setAddress('')
      setProducts('')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo guardar el proveedor')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className="card" onSubmit={handleSubmit}>
      <h2>Nuevo proveedor</h2>
      {error && (
        <p className="alert" role="alert">
          {error}
        </p>
      )}
      <div className="form-grid">
        <label>
          Nombre
          <input value={name} onChange={(event) => setName(event.target.value)} required />
        </label>
        <label>
          Contacto
          <input value={contactName} onChange={(event) => setContactName(event.target.value)} />
        </label>
        <label>
          Teléfono
          <input type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} />
        </label>
        <label>
          Email
          <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} />
        </label>
        <label>
          Dirección
          <input value={address} onChange={(event) => setAddress(event.target.value)} />
        </label>
        <label>
          Qué vende
          <input
            placeholder="Separado por comas: gas, sifones"
            value={products}
            onChange={(event) => setProducts(event.target.value)}
          />
        </label>
        <button type="submit" disabled={saving || !name.trim()}>
          {saving ? 'Guardando…' : 'Agregar proveedor'}
        </button>
      </div>
    </form>
  )
}
