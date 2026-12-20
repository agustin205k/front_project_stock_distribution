import type { AreaGeometry, Department, Municipality } from '../types'

type Point = { lat: number; lng: number }

// Ray casting: cuenta cuántos bordes del anillo cruza una línea horizontal desde el punto.
function insideRing({ lat, lng }: Point, ring: [number, number][]): boolean {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]
    const [xj, yj] = ring[j]
    if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) {
      inside = !inside
    }
  }
  return inside
}

function insidePolygon(point: Point, [outer, ...holes]: [number, number][][]): boolean {
  return insideRing(point, outer) && !holes.some((hole) => insideRing(point, hole))
}

function contains(geometry: AreaGeometry, point: Point): boolean {
  return geometry.type === 'Polygon'
    ? insidePolygon(point, geometry.coordinates)
    : geometry.coordinates.some((polygon) => insidePolygon(point, polygon))
}

// Departamento o municipio donde cae el punto, o null si no cae en ninguno.
export function findArea<T extends { geometry: AreaGeometry }>(point: Point, areas: T[]): T | null {
  return areas.find((area) => contains(area.geometry, point)) ?? null
}

export function departmentName(code: string | null | undefined, departments: Department[]): string {
  return departments.find((department) => department.code === code)?.name ?? '—'
}

// "Tafí Viejo" o "Colombres (comuna)".
export function municipalityLabel(municipality: Municipality): string {
  return municipality.kind === 'Comuna' ? `${municipality.name} (comuna)` : municipality.name
}

export function municipalityName(
  code: string | null | undefined,
  municipalities: Municipality[],
): string {
  const municipality = municipalities.find((item) => item.code === code)
  return municipality ? municipalityLabel(municipality) : '—'
}
