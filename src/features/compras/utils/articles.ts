import type { Product } from '@/features/productos/types'
import type { ArticleType, Container } from '@/features/stock/types'
import type { PurchasableArticle } from '../types'

export const ARTICLE_GROUPS: { type: ArticleType; label: string }[] = [
  { type: 'product', label: 'Productos' },
  { type: 'container', label: 'Envases vacíos' },
]

export function purchasableArticles(
  products: Product[],
  containers: Container[],
): PurchasableArticle[] {
  return [
    ...products
      .filter((product) => product.active)
      .map((product) => toArticle('product', product, 'unidades', product.cost)),
    ...containers
      .filter((container) => container.active)
      .map((container) => toArticle('container', container, 'unidades', container.cost)),
  ]
}

function toArticle(
  articleType: ArticleType,
  item: { _id: string; name: string },
  unit: string,
  cost?: number,
): PurchasableArticle {
  return {
    key: `${articleType}:${item._id}`,
    articleType,
    id: item._id,
    name: item.name,
    unit,
    cost,
  }
}
