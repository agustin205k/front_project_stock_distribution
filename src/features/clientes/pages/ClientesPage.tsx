import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { ApiError } from '@/shared/api'
import { LocationPicker, type Location } from '@/features/tienda/components/LocationPicker'
import { clientesApi } from '../api/clientes.api'
import { ClientFilters } from '../components/ClientFilters'
import type { Client, Zone } from '../types'
import { filterClients } from '../utils/filterClients'
import { nearestZone } from '../utils/nearestZone'
import { MAX_LENGTH, missingRequired, normalizePhone } from '@/shared/utils'
import './ClientesPage.css'

function ClientesPage() {
  const [clients, setClients] = useState<Client[]>([])
  const [zones, setZones] = useState<Zone[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [address, setAddress] = useState('')
  const [zone, setZone] = useState('')
  const [location, setLocation] = useState<Location | null>(null)
  const [search, setSearch] = useState('')
  const [zoneFilter, setZoneFilter] = useState('')
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    try {
      const [clientList, zoneList] = await Promise.all([
        clientesApi.list(),
        clientesApi.listZones(),
      ])
      setClients(clientList)
      setZones(zoneList)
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

  // Al marcar el mapa se propone la zona más cercana; después se puede cambiar a mano.
  function handleLocationChange(point: Location | null) {
    setLocation(point)
    const suggested = point && nearestZone(point, zones)
    if (suggested) setZone(suggested._id)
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
      whatsapp && clients.find((client) => client.phone && normalizePhone(client.phone) === whatsapp)
    if (repeated) {
      setError(`Ya hay un cliente con ese WhatsApp: ${repeated.name}`)
      return
    }
    setSaving(true)
    setError(null)
    try {
      await clientesApi.create({
        name: name.trim(),
        phone: whatsapp,
        address: address.trim(),
        lat: location?.lat,
        lng: location?.lng,
        zone: zone || null,
      })
      setName('')
      setPhone('')
      setAddress('')
      setZone('')
      setLocation(null)
      await load()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo crear el cliente')
    } finally {
      setSaving(false)
    }
  }

  async function handleRemove(id: string) {
    try {
      await clientesApi.remove(id)
      await load()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo eliminar el cliente')
    }
  }

  const visibleClients = filterClients(clients, search, zoneFilter)

  return (
    <section className="page">
      <header className="page-head">
        <h1>Clientes</h1>
        <p>{clients.length} registrados</p>
      </header>

      {error && <p className="alert">{error}</p>}

      <form className="card form-grid" onSubmit={handleSubmit}>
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
          Zona
          <select value={zone} onChange={(event) => setZone(event.target.value)}>
            <option value="">Sin zona</option>
            {zones.map((item) => (
              <option key={item._id} value={item._id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
        <div className="client-location">
          <LocationPicker value={location} onChange={handleLocationChange} />
        </div>
        <button type="submit" disabled={saving}>
          {saving ? 'Guardando…' : 'Agregar cliente'}
        </button>
      </form>

      <ClientFilters
        search={search}
        zoneId={zoneFilter}
        zones={zones}
        onSearchChange={setSearch}
        onZoneChange={setZoneFilter}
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
              <th>Zona</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {visibleClients.map((client) => (
              <tr key={client._id}>
                <td>{client.name}</td>
                <td>{client.phone ?? '—'}</td>
                <td>{client.address ?? '—'}</td>
                <td>{client.zone?.name ?? '—'}</td>
                <td>
                  <button type="button" onClick={() => handleRemove(client._id)}>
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
