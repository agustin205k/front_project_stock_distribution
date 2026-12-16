import L from 'leaflet'

// `revisit` marca las paradas pospuestas («Volver más tarde») con otro color.
export function numberedIcon(order: number, revisit = false) {
  return L.divIcon({
    className: revisit ? 'stop-marker stop-marker-revisit' : 'stop-marker',
    html: `<span>${order}</span>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -14],
  })
}
