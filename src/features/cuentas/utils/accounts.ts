import type { AccountSale, ClientAccount } from '../types'

// Cuenta de cada cliente a partir de sus boletas, de la más vieja a la más nueva.
// Saldo positivo: el cliente debe. Saldo negativo: tiene plata a favor.
export function buildAccounts(sales: AccountSale[]): ClientAccount[] {
  const accounts = new Map<string, ClientAccount>()
  const byDate = [...sales].sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt))

  for (const sale of byDate) {
    if (!sale.client) continue
    const { _id, name } = sale.client
    const account = accounts.get(_id) ?? { clientId: _id, name, balance: 0, movements: [] }
    account.balance += sale.total - sale.paid
    account.movements.push({
      id: sale._id,
      date: sale.createdAt,
      total: sale.total,
      paid: sale.paid,
      balance: account.balance,
    })
    accounts.set(_id, account)
  }

  return [...accounts.values()].sort(
    (a, b) => b.balance - a.balance || a.name.localeCompare(b.name),
  )
}

export function formatMoney(amount: number): string {
  return amount.toLocaleString('es-AR', {
    style: 'currency',
    currency: 'ARS',
    maximumFractionDigits: 2,
    minimumFractionDigits: 0,
  })
}
