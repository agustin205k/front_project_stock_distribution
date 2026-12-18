import { useState } from 'react'

interface CancelOrderButtonProps {
  disabled: boolean
  onCancel: () => void
}

// Anular no se puede deshacer desde la pantalla: se pide confirmación en el mismo lugar.
export function CancelOrderButton({ disabled, onCancel }: CancelOrderButtonProps) {
  const [asking, setAsking] = useState(false)

  if (!asking) {
    return (
      <button
        type="button"
        className="order-cancel"
        disabled={disabled}
        onClick={() => setAsking(true)}
      >
        Anular
      </button>
    )
  }

  return (
    <>
      <span role="status">¿Anular este pedido?</span>
      <button type="button" className="order-cancel" disabled={disabled} onClick={onCancel}>
        Sí, anular
      </button>
      <button type="button" disabled={disabled} onClick={() => setAsking(false)}>
        No
      </button>
    </>
  )
}
