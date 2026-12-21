import { useEffect, useState } from 'react'
import { ApiError } from '@/shared/api'
import { Modal } from '@/shared/components'
import { clientesApi } from '../api/clientes.api'
import type { Client, ClientContainers } from '../types'
import { formatDate, HELD_KIND_LABELS, LOSS_REASON_LABELS } from '../utils/containers'

interface ClientContainersModalProps {
  client: Client
  onClose: () => void
}

// Envases y productos (por ejemplo un dispenser) que el cliente tiene por devolver, y los que no
// volvieron, según lo registrado en el reparto.
function ClientContainersModal({ client, onClose }: ClientContainersModalProps) {
  const [data, setData] = useState<ClientContainers | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    clientesApi
      .getContainers(client._id)
      .then((result) => {
        if (active) setData(result)
      })
      .catch((err) => {
        if (active) setError(err instanceof ApiError ? err.message : 'No se pudieron cargar los envases')
      })
    return () => {
      active = false
    }
  }, [client._id])

  const total = data?.balances.reduce((sum, balance) => sum + balance.held, 0) ?? 0

  return (
    <Modal title={`Envases y productos de ${client.name}`} onClose={onClose}>
      {error ? (
        <p className="alert">{error}</p>
      ) : !data ? (
        <p className="page-loading">Cargando…</p>
      ) : (
        <>
          <h3>En su poder (por devolver)</h3>
          {data.balances.length === 0 ? (
            <p className="empty">El cliente no tiene envases ni productos por devolver.</p>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>Envase o producto</th>
                  <th>Tipo</th>
                  <th>Cantidad</th>
                </tr>
              </thead>
              <tbody>
                {data.balances.map((balance) => (
                  <tr key={`${balance.kind}-${balance.itemId}`}>
                    <td>{balance.name}</td>
                    <td>{HELD_KIND_LABELS[balance.kind]}</td>
                    <td>{balance.held}</td>
                  </tr>
                ))}
                <tr className="client-containers-total">
                  <td colSpan={2}>Total</td>
                  <td>{total}</td>
                </tr>
              </tbody>
            </table>
          )}
          {data.lastVisitAt && (
            <p className="client-containers-note">Última visita registrada: {formatDate(data.lastVisitAt)}</p>
          )}

          <h3>Lo que no volvió</h3>
          {data.exceptions.length === 0 ? (
            <p className="empty">Sin envases ni productos rotos o perdidos.</p>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Envase o producto</th>
                  <th>Cantidad</th>
                  <th>Motivo</th>
                </tr>
              </thead>
              <tbody>
                {data.exceptions.map((exception, index) => (
                  <tr key={`${exception.date}-${exception.itemId}-${index}`}>
                    <td>{formatDate(exception.date)}</td>
                    <td>{exception.name}</td>
                    <td>{exception.quantity}</td>
                    <td>
                      {exception.reason ? LOSS_REASON_LABELS[exception.reason] : '—'}
                      {exception.note && ` · ${exception.note}`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </>
      )}
    </Modal>
  )
}

export default ClientContainersModal
