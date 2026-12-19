const TIME_ZONE = 'America/Argentina/Buenos_Aires'

// Fecha de un día AAAA-MM-DD a las 12:00 de Argentina, para mostrarlo sin correrse de día.
export function dayToDate(day: string): Date {
  return new Date(`${day}T12:00:00-03:00`)
}

export function longDay(date: Date = new Date()): string {
  return date.toLocaleDateString('es-AR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: TIME_ZONE,
  })
}
