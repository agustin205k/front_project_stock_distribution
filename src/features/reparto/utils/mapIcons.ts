import L from 'leaflet'

export function numberedIcon(order: number) {
  return L.divIcon({
    className: 'stop-marker',
    html: `<span>${order}</span>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -14],
  })
}
