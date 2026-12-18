const TIME_ZONE = 'America/Argentina/Buenos_Aires'

// Día en hora de Argentina (AAAA-MM-DD), sin importar la zona horaria del dispositivo.
export function argentinaDay(date: Date | string = new Date()): string {
  return new Date(date).toLocaleDateString('en-CA', { timeZone: TIME_ZONE })
}

export function isToday(date: string, now: Date = new Date()): boolean {
  return argentinaDay(date) === argentinaDay(now)
}

export function longDay(date: Date = new Date()): string {
  return date.toLocaleDateString('es-AR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: TIME_ZONE,
  })
}
