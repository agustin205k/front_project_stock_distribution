import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { ApiError } from '@/shared/api'
import { useScrollAfterRows } from '@/shared/hooks'
import { LocationPicker, type Location } from '@/features/tienda/components/LocationPicker'
import { WEEK_DAYS } from '@/features/reparto/utils/deliveryClients'
import { clientesApi } from '../api/clientes.api'
import { zonasApi } from '../api/zonas.api'
import { AreaLayer } from '../components/AreaLayer'
import ClientContainersModal from '../components/ClientContainersModal'
import { ClientFilters } from '../components/ClientFilters'
import type { Client, Department, Municipality } from '../types'
import { departmentName, findArea, municipalityLabel, municipalityName } from '../utils/areas'
import { clientDepartment, filterClients } from '../utils/filterClients'
import { reverseGeocode } from '../utils/reverseGeocode'
import { MAX_LENGTH, missingRequired, normalizePhone } from '@/shared/utils'
import './ClientesPage.css'

function clientLocation(client: Client): Location | null {
  return typeof client.lat === 'number' && typeof client.lng === 'number'
    ? { lat: client.lat, lng: client.lng }
    : null
}

// Nombre del día de reparto del cliente, o "Sin día".
function dayLabel(day: string | null | undefined): string {
  return WEEK_DAYS.find((item) => item.value === day)?.label ?? 'Sin día'
}

function ClientesPage() {
  const [clients, setClients] = useState<Client[]>([])
  const [departments, setDepartments] = useState<Department[]>([])
  const [municipalities, setMunicipalities] = useState<Municipality[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  // Cliente cuyos envases se están viendo en el modal.
  const [containersClient, setContainersClient] = useState<Client | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [address, setAddress] = useState('')
  const [department, setDepartment] = useState('')
  const [municipality, setMunicipality] = useState('')
  const [location, setLocation] = useState<Location | null>(null)
  // Búsqueda de la calle del punto marcado; se cancela si se vuelve a tocar el mapa.
  const geocodeAbort = useRef<AbortController | null>(null)
  const [deliveryDay, setDeliveryDay] = useState('')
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
  function cancelAddressLookup() {
    geocodeAbort.current?.abort()
    geocodeAbort.current = null
  }

  // Cada vez que se marca el mapa, la Dirección se reemplaza por la calle del punto.
  // Después se puede corregir a mano (por ejemplo, la altura).
  async function fillAddressFrom(point: Location) {
    cancelAddressLookup()
    const controller = new AbortController()
    geocodeAbort.current = controller
    const found = await reverseGeocode(point, controller.signal)
    if (controller.signal.aborted) return
    geocodeAbort.current = null
    if (found) setAddress(found.slice(0, MAX_LENGTH.address))
  }

  function handleLocationChange(point: Location | null) {
    setLocation(point)
    if (!point) {
      cancelAddressLookup()
      return
    }
    void fillAddressFrom(point)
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
    setDeliveryDay('')
    cancelAddressLookup()
  }

  function startEdit(client: Client) {
    setEditingId(client._id)
    setName(client.name)
    setPhone(client.phone ?? '')
    setAddress(client.address ?? '')
    setDepartment(clientDepartment(client) ?? '')
    setMunicipality(client.municipality ?? '')
    setLocation(clientLocation(client))
    setDeliveryDay(client.deliveryDay ?? '')
    cancelAddressLookup()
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
        deliveryDay: deliveryDay || null,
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
  // La tabla muestra los primeros 5 clientes y el resto con scroll.
  const { wrapperRef: tableWrapperRef, tableRef } = useScrollAfterRows(5, [visibleClients.length, loading])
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
            placeholder="Se completa al marcar el mapa"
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
        <fieldset className="client-days">
          <legend>Día de reparto</legend>
          <div className="client-days-options">
            {[{ value: '', label: 'Sin día' }, ...WEEK_DAYS].map((day) => (
              <label key={day.value || 'none'} className="client-day">
                <input
                  type="radio"
                  name="deliveryDay"
                  checked={deliveryDay === day.value}
                  onChange={() => setDeliveryDay(day.value)}
                />
                {day.label}
              </label>
            ))}
          </div>
          <p className="client-days-hint">
            {deliveryDay
              ? 'El reparto de ese día lo va a proponer.'
              : 'Sin día de reparto: el reparto no lo va a proponer solo, pero se puede agregar a mano.'}
          </p>
        </fieldset>
        <div className="client-location">
          <LocationPicker
            key={editingId ?? 'new'}
            value={location}
            onChange={handleLocationChange}
            hint="Tocá el mapa para marcar la ubicación de entrega: se eligen solos el departamento y el municipio."
            details={
              <p className="client-location-place">
                <span>
                  <strong>Departamento:</strong> {department ? departmentName(department, departments) : 'Sin elegir'}
                </span>
                <span>
                  <strong>Municipio:</strong>{' '}
                  {municipality ? municipalityName(municipality, municipalities) : 'Sin elegir'}
                </span>
              </p>
            }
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
        <div ref={tableWrapperRef} className="table-scroll">
          <table ref={tableRef} className="table">
            <thead>
              <tr>
                <th>Nombre</th>
                <th>WhatsApp</th>
                <th>Dirección</th>
                <th>Departamento</th>
                <th>Municipio</th>
                <th>Reparto</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {visibleClients.map((client) => (
                <tr key={client._id}>
                  <td>{client.name}</td>
                  <td>{client.phone ?? '—'}</td>
                  <td>{client.address || '—'}</td>
                  <td>{departmentName(clientDepartment(client), departments)}</td>
                  <td>{municipalityName(client.municipality, municipalities)}</td>
                  <td>{dayLabel(client.deliveryDay)}</td>
                  <td className="client-actions">
                    <button type="button" className="client-containers" onClick={() => setContainersClient(client)}>
                      Envases
                    </button>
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
        </div>
      )}

      {containersClient && (
        <ClientContainersModal client={containersClient} onClose={() => setContainersClient(null)} />
      )}
    </section>
  )
}

export default ClientesPage
