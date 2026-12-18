import type { Client } from '../types'

// Sin tildes ni mayúsculas, para que "nunez" encuentre a "Núñez".
function plain(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
}

export function filterClients(clients: Client[], search: string, zoneId: string): Client[] {
  const text = plain(search.trim())
  return clients.filter(
    (client) =>
      (!zoneId || client.zone?._id === zoneId) &&
      plain(`${client.name} ${client.phone ?? ''} ${client.address ?? ''}`).includes(text),
  )
}
