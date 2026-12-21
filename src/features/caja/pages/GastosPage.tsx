import { useEffect, useState } from 'react'
import { ApiError } from '@/shared/api'
import { formatCents } from '@/shared/utils'
import { cajaApi } from '../api/caja.api'
import { ExpenseForm } from '../components/ExpenseForm'
import { ExpensesTable } from '../components/ExpensesTable'
import { MonthlyResultCard } from '../components/MonthlyResultCard'
import type { MonthlyExpenses, MonthlyResult } from '../types'
import { currentMonth, isMonth } from '../utils/expenses'

function GastosPage() {
  const [month, setMonth] = useState(currentMonth)
  const [refreshCount, setRefreshCount] = useState(0)
  const [expenses, setExpenses] = useState<MonthlyExpenses | null>(null)
  const [result, setResult] = useState<MonthlyResult | null>(null)
  const [savingId, setSavingId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!isMonth(month)) return
    // Al cambiar rápido de mes, solo cuenta la última respuesta.
    let active = true

    async function load() {
      try {
        const [monthExpenses, monthResult] = await Promise.all([
          cajaApi.listExpenses(month),
          cajaApi.getResult(month),
        ])
        if (!active) return
        setExpenses(monthExpenses)
        setResult(monthResult)
        setError(null)
      } catch (err) {
        if (!active) return
        setExpenses(null)
        setResult(null)
        setError(err instanceof ApiError ? err.message : 'No se pudieron cargar los gastos')
      }
    }

    load()
    return () => {
      active = false
    }
  }, [month, refreshCount])

  const refresh = () => setRefreshCount((count) => count + 1)

  // Los gastos se guardan con la fecha de hoy: se vuelve al mes actual para verlo en la lista.
  function handleSaved() {
    setMonth(currentMonth())
    refresh()
  }

  async function cancelExpense(id: string) {
    setSavingId(id)
    try {
      await cajaApi.cancelExpense(id)
      refresh()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo anular el gasto')
    } finally {
      setSavingId(null)
    }
  }

  return (
    <section className="page">
      <header className="page-head">
        <h1>Gastos y resultado</h1>
        {expenses && <p>Total del mes: {formatCents(expenses.totalCents)}</p>}
      </header>

      {error && <p className="alert">{error}</p>}

      <ExpenseForm onSaved={handleSaved} />

      <div className="card form-grid">
        <label>
          Mes
          <input
            type="month"
            max={currentMonth()}
            value={month}
            onChange={(event) => setMonth(event.target.value)}
          />
        </label>
      </div>

      {result && <MonthlyResultCard result={result} />}

      {expenses ? (
        <ExpensesTable
          expenses={expenses.expenses}
          savingId={savingId}
          onCancel={cancelExpense}
        />
      ) : (
        !error && <p className="page-loading">Cargando…</p>
      )}
    </section>
  )
}

export default GastosPage
