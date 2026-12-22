import { request } from "../../../shared/api/request";

export const EXPENSE_CATEGORIES = {
  COMBUSTIBLE: "Combustible",
  SERVICIOS: "Servicios",
  EMPLEADOS: "Empleados",
  REPARACIONES: "Reparaciones",
  IMPUESTOS: "Impuestos",
  OTROS: "Otros",
};

export const EXPENSE_PAYMENTS = {
  EFECTIVO: "Efectivo",
  TRANSFERENCIA: "Transferencia",
};

export type ExpenseCategory = keyof typeof EXPENSE_CATEGORIES;
export type ExpensePayment = keyof typeof EXPENSE_PAYMENTS;

export type ExpenseInput = {
  category: ExpenseCategory;
  description: string;
  amountCents: number;
  paymentMethod: ExpensePayment;
};

export type Expense = ExpenseInput & {
  _id: string;
  date: string;
  cancelledAt?: string | null;
};

// El total no incluye los gastos anulados.
export type MonthlyExpenses = {
  month: string;
  totalCents: number;
  expenses: Expense[];
};

// Vendido menos compras y gastos: positivo es ganancia, negativo es pérdida.
export type MonthlyResult = {
  month: string;
  soldCents: number;
  purchasesCents: number;
  expensesCents: number;
  resultCents: number;
};

export function getExpenses(month: string): Promise<MonthlyExpenses> {
  return request(`/settlements/expenses?month=${month}`);
}

export function getMonthlyResult(month: string): Promise<MonthlyResult> {
  return request(`/settlements/results?month=${month}`);
}

export function createExpense(input: ExpenseInput): Promise<Expense> {
  return request("/settlements/expenses", "POST", input);
}

export function cancelExpense(id: string): Promise<Expense> {
  return request(`/settlements/expenses/${id}/cancel`, "POST");
}

// Mes actual en Argentina como AAAA-MM, el formato de <input type="month">.
export function currentMonth(): string {
  return new Date()
    .toLocaleDateString("en-CA", {
      timeZone: "America/Argentina/Buenos_Aires",
    })
    .slice(0, 7);
}
