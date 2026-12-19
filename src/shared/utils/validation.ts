/**
 * Largos máximos de los campos de texto. Las notas coinciden con el backend
 * (200); el resto son límites razonables para que nadie pegue textos enormes.
 */
export const MAX_LENGTH = {
  name: 80,
  phone: 30,
  email: 120,
  address: 150,
  text: 200,
} as const

/** Mensaje del teléfono inválido, con un ejemplo del formato esperado. */
export const PHONE_ERROR = 'El teléfono no es válido: escribí característica y número, como 381 412-3456'

/**
 * Revisa que los campos obligatorios no estén vacíos ni tengan solo espacios
 * (el `required` del navegador acepta "   "). Devuelve el mensaje del primero
 * que falte, o null si están todos.
 */
export function missingRequired(fields: Array<[label: string, value: string]>): string | null {
  const missing = fields.find(([, value]) => !value.trim())
  return missing ? `Completá el campo "${missing[0]}"` : null
}
