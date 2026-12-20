import { useMemo } from 'react'
import { Polygon } from 'react-leaflet'
import type { LatLngTuple, PathOptions } from 'leaflet'
import type { AreaGeometry, Department, Municipality } from '../types'

// GeoJSON guarda [lng, lat]; Leaflet espera [lat, lng].
function toLatLngs(geometry: AreaGeometry): LatLngTuple[][] | LatLngTuple[][][] {
  const ring = (points: [number, number][]) => points.map(([lng, lat]): LatLngTuple => [lat, lng])
  return geometry.type === 'Polygon'
    ? geometry.coordinates.map(ring)
    : geometry.coordinates.map((polygon) => polygon.map(ring))
}

const DEPARTMENT_STYLE: PathOptions = { color: '#506672', weight: 1.5, dashArray: '4', fillOpacity: 0 }
const MUNICIPALITY_STYLE: PathOptions = { color: '#15618f', weight: 1, fillOpacity: 0.04 }
const SELECTED_STYLE: PathOptions = { color: '#15618f', weight: 2.5, fillOpacity: 0.18 }

interface AreaLayerProps {
  departments: Department[]
  municipalities: Municipality[]
  department?: string
  municipality?: string
}

// Límites dentro de un mapa de react-leaflet: todos los departamentos, los municipios del
// departamento elegido y, resaltado, el municipio elegido. No captan clics, así el clic llega
// al mapa y se puede marcar un punto encima.
export function AreaLayer({ departments, municipalities, department, municipality }: AreaLayerProps) {
  const departmentShapes = useMemo(
    () => departments.map((item) => ({ code: item.code, positions: toLatLngs(item.geometry) })),
    [departments],
  )
  const municipalityShapes = useMemo(
    () =>
      municipalities.map((item) => ({
        code: item.code,
        department: item.department,
        positions: toLatLngs(item.geometry),
      })),
    [municipalities],
  )

  return (
    <>
      {departmentShapes.map((shape) => (
        <Polygon
          key={`d-${shape.code}`}
          positions={shape.positions}
          interactive={false}
          pathOptions={DEPARTMENT_STYLE}
        />
      ))}
      {municipalityShapes
        .filter((shape) => shape.department === department || shape.code === municipality)
        .map((shape) => (
          <Polygon
            key={`m-${shape.code}`}
            positions={shape.positions}
            interactive={false}
            pathOptions={shape.code === municipality ? SELECTED_STYLE : MUNICIPALITY_STYLE}
          />
        ))}
    </>
  )
}
