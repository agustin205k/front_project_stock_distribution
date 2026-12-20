import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { ApiError } from '@/shared/api'
import { LocationPicker, type Location } from '@/features/tienda/components/LocationPicker'
import { clientesApi } from '../api/clientes.api'
import { zonasApi } from '../api/zonas.api'
import { AreaLayer } from '../components/AreaLayer'
import { ClientFilters } from '../components/ClientFilters'
import type { Client, Department, Municipality } from '../types'
import { departmentName, findArea, municipalityLabel, municipalityName } from '../utils/areas'
import { clientDepartment, filterClients } from '../utils/filterClients'
import { MAX_LENGTH, missingRequired, normalizePhone } from '@/shared/utils'
import './ClientesPage.css'

function clientLocation(client: Client): Location | null {
  return typeof client.lat === 'number' && typeof client.lng === 'number'
    ? { lat: client.lat, lng: client.lng }
    : null
}

function ClientesPage() {
  const [clients, setClients] = useState<Client[]>([])
  const [departments, setDepartments] = useState<Department[]>([])
  const [municipalities, setMunicipalities] = useState<Municipality[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [address, setAddress] = useState('')
  const [department, setDepartment] = useState('')
  const [municipality, setMunicipality] = useState('')
  const [location, setLocation] = useState<Location | null>(null)
  const [search, setSearch] = useState('')
  const [departmentFilter, setDepartmentFilter] = useState('')
  const [municipalityFilter, setMunicipalityFilter] = useState('')
  const [saving, setSaving] = useState(false)
  const formRef = useRef<HTMLFormElement>(null)

  const load = useCallback(async () => {
    try {
      const [clientList, departmentList, municipalityList] = await Promise.all([
        clientesApi.list(),
        zonasApi.listDepartments(),
        zonasApi.listMunicipalities(),
      ])
      setClients(clientList)
      setDepartments(departmentList)
      setMunicipalities(municipalityList)
      setError(null)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudieron cargar los clientes')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const municipalityByCode = (code: string) => municipalities.find((item) => item.code === code)

  // Al marcar el mapa se eligen solos el departamento y el municipio donde cae el punto.
  // Después se pueden cambiar a mano.
  function handleLocationChange(point: Location | null) {
    setLocation(point)
    if (!point) return
    const found = findArea(point, municipalities)
    if (found) {
      setDepartment(found.department)
      setMunicipality(found.code)
      return
    }
    // Zona sin gobierno local (algunas áreas de montaña): solo el departamento.
    const foundDepartment = findArea(point, departments)
    if (foundDepartment) {
      setDepartment(foundDepartment.code)
      setMunicipality('')
    }
  }

  function handleDepartmentChange(code: string) {
    setDepartment(code)
    if (municipalityByCode(municipality)?.department !== code) setMunicipality('')
  }

  function resetForm() {
    setEditingId(null)
    setName('')
    setPhone('')
    setAddress('')
    setDepartment('')
    setMunicipality('')
    setLocation(null)
  }

  function startEdit(client: Client) {
    setEditingId(client._id)
    setName(client.name)
    setPhone(client.phone ?? '')
    setAddress(client.address ?? '')
    setDepartment(clientDepartment(client) ?? '')
    setMunicipality(client.municipality ?? '')
    setLocation(clientLocation(client))
    setError(null)
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const missing = missingRequired([['Nombre', name]])
    if (missing) {
      setError(missing)
      return
    }
    const whatsapp = phone.trim() ? normalizePhone(phone) : undefined
    if (whatsapp === null) {
      setError('El WhatsApp no es válido: escribí característica y número, como 381 412-3456')
      return
    }
    const repeated =
      whatsapp &&
      clients.find(
        (client) =>
          client._id !== editingId && client.phone && normalizePhone(client.phone) === whatsapp,
      )
    if (repeated) {
      setError(`Ya hay un cliente con ese WhatsApp: ${repeated.name}`)
      return
    }
    setSaving(true)
    setError(null)
    try {
      const input = {
        name: name.trim(),
        phone: whatsapp,
        address: address.trim(),
        municipality: municipality || null,
      }
      if (editingId) {
        // Al editar se mandan siempre las coordenadas: null quita la ubicación.
        await clientesApi.update(editingId, {
          ...input,
          lat: location?.lat ?? null,
          lng: location?.lng ?? null,
        })
      } else {
        await clientesApi.create({ ...input, lat: location?.lat, lng: location?.lng })
      }
      resetForm()
      await load()
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : editingId
            ? 'No se pudo actualizar el cliente'
            : 'No se pudo crear el cliente',
      )
    } finally {
      setSaving(false)
    }
  }

  async function handleRemove(client: Client) {
    if (!window.confirm(`¿Eliminar a "${client.name}"?`)) return
    try {
      await clientesApi.remove(client._id)
      if (editingId === client._id) resetForm()
      await load()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo eliminar el cliente')
    }
  }

  const visibleClients = filterClients(clients, search, departmentFilter, municipalityFilter)
  const municipalityOptions = municipalities.filter((item) => item.department === department)

  return (
    <section className="page">
      <header className="page-head">
        <h1>Clientes</h1>
        <p>{clients.length} registrados</p>
      </header>

      {error && <p className="alert">{error}</p>}

      <form ref={formRef} className="card form-grid" onSubmit={handleSubmit}>
        <h2 className="client-form-title">{editingId ? 'Editar cliente' : 'Nuevo cliente'}</h2>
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
          WhatsApp
          <input
            type="tel"
            inputMode="tel"
            placeholder="381 412-3456"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            maxLength={MAX_LENGTH.phone}
          />
        </label>
        <label>
          Dirección
          <input
            value={address}
            onChange={(event) => setAddress(event.target.value)}
            maxLength={MAX_LENGTH.address}
          />
        </label>
        <label>
          Departamento
          <select
            value={department}
            onChange={(event) => handleDepartmentChange(event.target.value)}
          >
            <option value="">Elegir departamento…</option>
            {departments.map((item) => (
              <option key={item.code} value={item.code}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Municipio
          <select
            value={municipality}
            onChange={(event) => setMunicipality(event.target.value)}
            disabled={!department}
          >
            <option value="">{department ? 'Sin municipio' : 'Elegí un departamento'}</option>
            {municipalityOptions.map((item) => (
              <option key={item.code} value={item.code}>
                {municipalityLabel(item)}
              </option>
            ))}
          </select>
        </label>
        <div className="client-location">
          <LocationPicker
            key={editingId ?? 'new'}
            value={location}
            onChange={handleLocationChange}
            hint="Tocá el mapa para marcar la ubicación de entrega: se eligen solos el departamento y el municipio."
          >
            <AreaLayer
              departments={departments}
              municipalities={municipalities}
              department={department}
              municipality={municipality}
            />
          </LocationPicker>
        </div>
        <button type="submit" disabled={saving}>
          {saving ? 'Guardando…' : editingId ? 'Guardar cambios' : 'Agregar cliente'}
        </button>
        {editingId && (
          <button type="button" onClick={resetForm} disabled={saving}>
            Cancelar
          </button>
        )}
      </form>

      <ClientFilters
        search={search}
        departmentCode={departmentFilter}
        municipalityCode={municipalityFilter}
        departments={departments}
        municipalities={municipalities}
        onSearchChange={setSearch}
        onDepartmentChange={setDepartmentFilter}
        onMunicipalityChange={setMunicipalityFilter}
      />

      {loading ? (
        <p className="page-loading">Cargando…</p>
      ) : visibleClients.length === 0 ? (
        <p className="empty">No hay clientes para mostrar.</p>
      ) : (
        <table className="table">
          <thead>
            <tr>
              <th>Nombre</th>
              <th>WhatsApp</th>
              <th>Dirección</th>
              <th>Departamento</th>
              <th>Municipio</th>
              <th>Ubicación</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {visibleClients.map((client) => (
              <tr key={client._id}>
                <td>{client.name}</td>
                <td>{client.phone ?? '—'}</td>
                <td>{client.address ?? '—'}</td>
                <td>{departmentName(clientDepartment(client), departments)}</td>
                <td>{municipalityName(client.municipality, municipalities)}</td>
                <td>{clientLocation(client) ? 'Marcada' : 'Sin marcar'}</td>
                <td>
                  <button type="button" className="client-edit" onClick={() => startEdit(client)}>
                    Editar
                  </button>
                  <button type="button" onClick={() => handleRemove(client)}>
                    Eliminar
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  )
}

export default ClientesPage
