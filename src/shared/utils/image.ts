/** Tipos que acepta el backend. */
export const IMAGE_ACCEPT = 'image/jpeg,image/png,image/webp'
const ACCEPTED_TYPES = IMAGE_ACCEPT.split(',')

/** Límite del backend por imagen (Vercel rechaza cuerpos de más de 4,5 MB). */
export const IMAGE_MAX_BYTES = 4 * 1024 * 1024

/** Lado más largo con el que se sube: igual al que guarda el backend. */
const MAX_DIMENSION = 1600
/** Por debajo de este peso, una imagen que ya mide 1600 px o menos se sube tal cual. */
const KEEP_ORIGINAL_BYTES = 1.5 * 1024 * 1024

function renameExtension(name: string, type: string): string {
  const extension = type === 'image/jpeg' ? 'jpg' : type.split('/')[1]
  return `${name.replace(/\.[^.]+$/, '')}.${extension}`
}

/**
 * Valida la imagen elegida y, si hace falta, la achica a 1600 px y la
 * recomprime en el navegador. Así la subida es más rápida y casi nunca se
 * acerca al límite del backend. Lanza un Error con un mensaje para el usuario.
 */
export async function prepareImage(file: File): Promise<File> {
  if (!ACCEPTED_TYPES.includes(file.type)) {
    throw new Error('La imagen debe ser JPG, PNG o WebP')
  }

  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file)
  } catch {
    throw new Error('No se pudo leer la imagen')
  }

  const scale = Math.min(1, MAX_DIMENSION / Math.max(bitmap.width, bitmap.height))
  if (scale === 1 && file.size <= KEEP_ORIGINAL_BYTES) {
    bitmap.close()
    return file
  }

  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()

  // WebP conserva la transparencia de los PNG; las fotos JPG siguen en JPG.
  const type = file.type === 'image/jpeg' ? 'image/jpeg' : 'image/webp'
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.85))

  let result = file
  if (blob && ACCEPTED_TYPES.includes(blob.type) && (scale < 1 || blob.size < file.size)) {
    result = new File([blob], renameExtension(file.name, blob.type), { type: blob.type })
  }

  if (result.size > IMAGE_MAX_BYTES) {
    throw new Error('La imagen no puede superar los 4 MB')
  }
  return result
}

/**
 * URL de Cloudinary con el ancho pedido, formato y calidad automáticos
 * (WebP/AVIF si el navegador los soporta). Nunca agranda la imagen.
 * Si la URL no es de Cloudinary, la devuelve sin cambios.
 */
export function cloudinaryImage(url: string, width: number): string {
  return url.includes('/image/upload/')
    ? url.replace('/image/upload/', `/image/upload/f_auto,q_auto,c_limit,w_${width}/`)
    : url
}
