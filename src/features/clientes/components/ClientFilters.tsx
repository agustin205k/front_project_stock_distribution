import type { Zone } from '../types'

interface ClientFiltersProps {
  search: string
  zoneId: string
  zones: Zone[]
  onSearchChange: (search: string) => void
  onZoneChange: (zoneId: string) => void
}

export function ClientFilters({
  search,
  zoneId,
  zones,
  onSearchChange,
  onZoneChange,
}: ClientFiltersProps) {
  return (
    <div className="card form-grid">
      <label>
        Buscar
        <input
          type="search"
          placeholder="Nombre, teléfono o dirección"
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
        />
      </label>
      <label>
        Filtrar por zona
        <select value={zoneId} onChange={(event) => onZoneChange(event.target.value)}>
          <option value="">Todas las zonas</option>
          {zones.map((zone) => (
            <option key={zone._id} value={zone._id}>
              {zone.name}
            </option>
          ))}
        </select>
      </label>
    </div>
  )
}
