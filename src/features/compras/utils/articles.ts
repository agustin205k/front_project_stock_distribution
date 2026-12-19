import type { Product } from '@/features/productos/types'
import type { ArticleType, Container, Supply } from '@/features/stock/types'
import type { PurchasableArticle } from '../types'

export const ARTICLE_GROUPS: { type: ArticleType; label: string }[] = [
  { type: 'product', label: 'Productos' },
  { type: 'container', label: 'Envases vacíos' },
  { type: 'supply', label: 'Insumos' },
]

export function purchasableArticles(
  products: Product[],
  containers: Container[],
  supplies: Supply[],
): PurchasableArticle[] {
  return [
    ...products
      .filter((product) => product.active)
      .map((product) => toArticle('product', product, 'unidades', product.cost)),
    ...containers
      .filter((container) => container.active)
      .map((container) => toArticle('container', container, 'unidades', container.cost)),
    ...supplies.map((supply) => toArticle('supply', supply, supply.unit)),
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
