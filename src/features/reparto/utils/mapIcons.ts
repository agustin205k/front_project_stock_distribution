import L from 'leaflet'

// `revisit` marca las paradas pospuestas («Volver más tarde») con otro color.
// `ordered` agrega una insignia a los clientes con pedidos recientes.
export function numberedIcon(order: number, revisit = false, ordered = false) {
  const className = ['stop-marker', revisit && 'stop-marker-revisit', ordered && 'stop-marker-ordered']
    .filter(Boolean)
    .join(' ')
  return L.divIcon({
    className,
    html: `<span>${order}</span>${ordered ? '<i class="stop-marker-badge">🛒</i>' : ''}`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -14],
  })
}
