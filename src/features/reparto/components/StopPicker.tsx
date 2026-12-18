import type { StopCandidate } from '../types'

interface StopPickerProps {
  candidates: StopCandidate[]
  selected: string[]
  onChange: (selected: string[]) => void
}

export function StopPicker({ candidates, selected, onChange }: StopPickerProps) {
  const allSelected = candidates.every((item) => selected.includes(item.key))

  function toggle(key: string) {
    onChange(
      selected.includes(key) ? selected.filter((item) => item !== key) : [...selected, key],
    )
  }

  if (candidates.length === 0) {
    return <p className="empty">No hay pedidos confirmados ni clientes para visitar ese día.</p>
  }

  return (
    <div className="plan-stops">
      <div className="page-head">
        <h3>Paradas</h3>
        <button
          type="button"
          onClick={() => onChange(allSelected ? [] : candidates.map((item) => item.key))}
        >
          {allSelected ? 'Quitar todas' : 'Elegir todas'}
        </button>
      </div>
      <ul className="stop-list">
        {candidates.map((item) => (
          <li key={item.key}>
            <label className="plan-stop">
              <input
                type="checkbox"
                checked={selected.includes(item.key)}
                onChange={() => toggle(item.key)}
              />
              <span>
                <strong>{item.name}</strong> · {item.address || 'Sin dirección'}
                {item.zone && ` · ${item.zone}`}
              </span>
              {item.orderId && <span className="badge badge-confirmado">Con pedido</span>}
            </label>
          </li>
        ))}
      </ul>
    </div>
  )
}
