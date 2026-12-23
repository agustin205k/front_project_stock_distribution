export function normalizePhone(text: string): string | null {
  let digits = text.replace(/\D/g, '')
  if (digits.startsWith('54')) digits = digits.slice(2)
  if (digits.startsWith('9') && digits.length === 11) digits = digits.slice(1)
  if (digits.startsWith('0')) digits = digits.slice(1)

  if (digits.length === 12) {
    const areaLength = [2, 3, 4].find((length) => digits.startsWith('15', length))
    if (areaLength) digits = digits.slice(0, areaLength) + digits.slice(areaLength + 2)
  }

  return /^[1-9]\d{9}$/.test(digits) ? digits : null
}
