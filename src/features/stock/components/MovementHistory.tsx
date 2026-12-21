import { useScrollAfterRows } from '@/shared/hooks'
import type { ContainerStockKind, InventoryMovement } from '../types'

// Filas visibles antes de que aparezca el scroll.
const VISIBLE_ROWS = 5

const stockLabels: Record<ContainerStockKind, string> = {
  vacio: 'Vacíos',
  lleno: 'Llenos',
  camion: 'Camión',
}

function articleName(article: InventoryMovement['article']): string {
  if (!article) return '(eliminado)'
  return typeof article === 'string' ? article : article.name
}

// En el historial el ajuste guarda la diferencia, así que se muestra con signo.
function movementQuantity(movement: InventoryMovement): string {
  if (movement.type === 'ajuste' && movement.quantity > 0) return `+${movement.quantity}`
  return String(movement.quantity)
}

interface MovementHistoryProps {
  movements: InventoryMovement[]
}

export function MovementHistory({ movements }: MovementHistoryProps) {
  const { wrapperRef, tableRef } = useScrollAfterRows(VISIBLE_ROWS, [movements])

  if (movements.length === 0) {
    return <p className="empty">Todavía no hay movimientos.</p>
  }

  return (
    <div ref={wrapperRef} className="table-scroll">
      <table ref={tableRef} className="table">
        <thead>
          <tr>
            <th>Fecha</th>
            <th>Tipo</th>
            <th>Artículo</th>
            <th>Stock</th>
            <th>Cantidad</th>
            <th>Motivo</th>
          </tr>
        </thead>
        <tbody>
          {movements.map((movement) => (
            <tr key={movement._id}>
              <td>{new Date(movement.createdAt).toLocaleString()}</td>
              <td>{movement.type}</td>
              <td>{articleName(movement.article)}</td>
              <td>{movement.stock ? stockLabels[movement.stock] : '—'}</td>
              <td>{movementQuantity(movement)}</td>
              <td>{movement.reason ?? '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
