// Deja un WhatsApp de Argentina en 10 dígitos (característica + número): 3814123456.
// Acepta "+54 9 381 412-3456", "0381 15 412 3456" o "381-4123456". Si no es válido devuelve null.
export function normalizePhone(text: string): string | null {
  let digits = text.replace(/\D/g, '')
  if (digits.startsWith('54')) digits = digits.slice(2)
  if (digits.startsWith('9') && digits.length === 11) digits = digits.slice(1)
  if (digits.startsWith('0')) digits = digits.slice(1)

  // El 15 va después de la característica, que tiene de 2 a 4 dígitos.
  if (digits.length === 12) {
    const areaLength = [2, 3, 4].find((length) => digits.startsWith('15', length))
    if (areaLength) digits = digits.slice(0, areaLength) + digits.slice(areaLength + 2)
  }

  return /^[1-9]\d{9}$/.test(digits) ? digits : null
}
