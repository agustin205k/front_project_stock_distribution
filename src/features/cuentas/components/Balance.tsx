import { formatMoney } from '../utils/accounts'

export function Balance({ amount }: { amount: number }) {
  if (amount === 0) return <span>Al día</span>
  return (
    <span className={amount > 0 ? 'badge badge-anulado' : 'badge badge-confirmado'}>
      {amount > 0 ? 'Debe' : 'A favor'} {formatMoney(Math.abs(amount))}
    </span>
  )
}
