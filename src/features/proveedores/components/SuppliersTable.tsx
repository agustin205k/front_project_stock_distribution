import type { Supplier } from '../types'
import './SuppliersTable.css'

interface SuppliersTableProps {
  suppliers: Supplier[]
  savingId: string | null
  onOpenAccount: (supplier: Supplier) => void
  onEdit: (supplier: Supplier) => void
  onToggleActive: (supplier: Supplier) => void
}

export function SuppliersTable({
  suppliers,
  savingId,
  onOpenAccount,
  onEdit,
  onToggleActive,
}: SuppliersTableProps) {
  if (suppliers.length === 0) {
    return <p className="empty">Todavía no hay proveedores registrados.</p>
  }

  return (
    <table className="table">
      <thead>
        <tr>
          <th>Nombre</th>
          <th>Contacto</th>
          <th>Teléfono</th>
          <th>Qué vende</th>
          <th />
        </tr>
      </thead>
      <tbody>
        {suppliers.map((supplier) => (
          <tr key={supplier._id}>
            <td>
              {supplier.name}
              {!supplier.isActive && <span className="badge badge-anulado">Inactivo</span>}
            </td>
            <td>{supplier.contactName || '—'}</td>
            <td>{supplier.phone || '—'}</td>
            <td>{supplier.productsSupplied.join(', ') || '—'}</td>
            <td>
              <button
                type="button"
                className="supplier-action"
                aria-label={`Cuenta de ${supplier.name}`}
                onClick={() => onOpenAccount(supplier)}
              >
                Cuenta
              </button>
              <button
                type="button"
                className="supplier-action"
                aria-label={`Editar ${supplier.name}`}
                onClick={() => onEdit(supplier)}
              >
                Editar
              </button>
              <button
                type="button"
                className={supplier.isActive ? undefined : 'supplier-action'}
                aria-label={`${supplier.isActive ? 'Dar de baja' : 'Reactivar'} ${supplier.name}`}
                disabled={savingId !== null}
                onClick={() => onToggleActive(supplier)}
              >
                {supplier.isActive ? 'Dar de baja' : 'Reactivar'}
              </button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
