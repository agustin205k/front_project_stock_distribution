import type { Department, Municipality } from '../types'
import { municipalityLabel } from '../utils/areas'

interface ClientFiltersProps {
  search: string
  departmentCode: string
  municipalityCode: string
  departments: Department[]
  municipalities: Municipality[]
  onSearchChange: (search: string) => void
  onDepartmentChange: (code: string) => void
  onMunicipalityChange: (code: string) => void
}

export function ClientFilters({
  search,
  departmentCode,
  municipalityCode,
  departments,
  municipalities,
  onSearchChange,
  onDepartmentChange,
  onMunicipalityChange,
}: ClientFiltersProps) {
  const municipalityOptions = municipalities.filter(
    (municipality) => municipality.department === departmentCode,
  )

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
        Filtrar por departamento
        <select
          value={departmentCode}
          onChange={(event) => {
            onDepartmentChange(event.target.value)
            onMunicipalityChange('')
          }}
        >
          <option value="">Todos los departamentos</option>
          {departments.map((department) => (
            <option key={department.code} value={department.code}>
              {department.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Filtrar por municipio
        <select
          value={municipalityCode}
          onChange={(event) => onMunicipalityChange(event.target.value)}
          disabled={!departmentCode}
        >
          <option value="">
            {departmentCode ? 'Todos los municipios' : 'Elegí un departamento'}
          </option>
          {municipalityOptions.map((municipality) => (
            <option key={municipality.code} value={municipality.code}>
              {municipalityLabel(municipality)}
            </option>
          ))}
        </select>
      </label>
    </div>
  )
}
