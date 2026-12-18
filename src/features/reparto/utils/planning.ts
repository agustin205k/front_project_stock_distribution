const TIME_ZONE = 'America/Argentina/Buenos_Aires'

// Fecha de hoy en Argentina como AAAA-MM-DD, el formato de <input type="date">.
export function todayInputValue(now: Date = new Date()): string {
  return now.toLocaleDateString('en-CA', { timeZone: TIME_ZONE })
}

// Se manda el mediodía de Argentina: con la medianoche UTC el reparto quedaría en el día anterior.
export function deliveryDate(day: string): string {
  return new Date(`${day}T12:00:00-03:00`).toISOString()
}
