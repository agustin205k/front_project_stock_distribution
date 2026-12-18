import type { Supplier } from '../types'

export function SuppliersTable({ suppliers }: { suppliers: Supplier[] }) {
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
          </tr>
        ))}
      </tbody>
    </table>
  )
}
