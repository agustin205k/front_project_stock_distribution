import type { TrackingStatus } from '../hooks/useGpsTracking'

type Props = {
  status: TrackingStatus
  message: string | null
  sendError: string | null
  sent: number
  speedKmh: number | null
  onRetry: () => void
}

const LABELS: Record<TrackingStatus, string> = {
  idle: 'Seguimiento detenido',
  starting: 'Buscando señal de GPS…',
  tracking: 'Seguimiento GPS activo',
  denied: 'Permiso de ubicación denegado',
  unavailable: 'GPS no disponible',
  unsupported: 'Ubicación no soportada',
}

function DeliveryTrackingPanel({ status, message, sendError, sent, speedKmh, onRetry }: Props) {
  const failed = status === 'denied' || status === 'unavailable' || status === 'unsupported'

  return (
    <div className="tracking-panel" role="status">
      <strong>{LABELS[status]}</strong>
      {status === 'tracking' && (
        <span>
          {sent} posiciones enviadas
          {speedKmh !== null && ` · ${speedKmh.toFixed(0)} km/h`}
        </span>
      )}
      {message && <span className="alert">{message}</span>}
      {sendError && <span className="alert">{sendError}</span>}
      {failed && status !== 'unsupported' && (
        <button type="button" onClick={onRetry}>
          Reintentar
        </button>
      )}
    </div>
  )
}

export default DeliveryTrackingPanel
