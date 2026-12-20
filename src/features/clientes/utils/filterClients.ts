import type { Client } from '../types'

// Sin tildes ni mayúsculas, para que "nunez" encuentre a "Núñez".
function plain(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
}

// Departamento del cliente: el que calculó el backend o, en clientes viejos, el de su zona.
export function clientDepartment(client: Client): string | null {
  return client.department ?? client.zone?.department ?? null
}

export function filterClients(
  clients: Client[],
  search: string,
  departmentCode = '',
  municipalityCode = '',
): Client[] {
  const text = plain(search.trim())
  return clients.filter(
    (client) =>
      (!departmentCode || clientDepartment(client) === departmentCode) &&
      (!municipalityCode || client.municipality === municipalityCode) &&
      plain(`${client.name} ${client.phone ?? ''} ${client.address ?? ''}`).includes(text),
  )
}
