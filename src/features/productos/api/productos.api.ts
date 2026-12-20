import { api } from '@/shared/api'
import type { Product, ProductInput } from '../types'

export interface ProductImageOptions {
  /** Imagen nueva: reemplaza la actual. */
  image?: File | null
  /** Quita la imagen actual al guardar. */
  removeImage?: boolean
}

/**
 * Sin imagen se manda JSON. Con imagen se manda multipart: los datos van como
 * JSON en el campo "data" y el archivo en "image". La imagen se sube recién al
 * guardar el producto, así no quedan imágenes sueltas en Cloudinary.
 */
function productBody(input: object, image?: File | null): object | FormData {
  if (!image) return input
  const form = new FormData()
  form.append('data', JSON.stringify(input))
  form.append('image', image, image.name)
  return form
}

export const productosApi = {
  list: () => api.get<Product[]>('/products'),
  create: (input: ProductInput, image?: File | null) =>
    api.post<Product>('/products', productBody(input, image)),
  update: (id: string, input: Partial<ProductInput>, options: ProductImageOptions = {}) =>
    api.patch<Product>(
      `/products/${id}`,
      productBody(options.removeImage ? { ...input, removeImage: true } : input, options.image),
    ),
  updatePrice: (id: string, price: number) =>
    api.patch<Product>(`/products/${id}/price`, { price }),
  remove: (id: string) => api.del<void>(`/products/${id}`),
}
