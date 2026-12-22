import { request } from "../../../shared/api/request";

// Todos los importes de la caja vienen en centavos.
export type CashTotals = {
  cashTotalCents: number;
  transferTotalCents: number;
  fiadoTotalCents: number;
  totalCents: number;
  clientPaymentsCents: number;
  supplierPaymentsCents: number;
  expensesCents: number;
  transferExpensesCents: number;
  expectedCashCents: number;
};

export type CashRegister = CashTotals & {
  _id: string;
  openedAt: string;
  closedAt?: string;
  openingCashCents: number;
  countedCashCents: number;
  differenceCents: number;
  notes?: string;
};

export type CurrentCashRegister = {
  register: CashRegister;
  totals: CashTotals;
  deliveryInProgress: boolean;
};

export type CloseCashInput = {
  countedCashCents: number;
  notes?: string;
};

export function getCurrentCash(): Promise<CurrentCashRegister | null> {
  return request("/settlements/cash-registers/current");
}

export function getClosedCash(): Promise<CashRegister[]> {
  return request("/settlements/cash-registers");
}

export function openCash(openingCashCents: number): Promise<CashRegister> {
  return request("/settlements/cash-registers", "POST", { openingCashCents });
}

export function closeCash(
  id: string,
  input: CloseCashInput,
): Promise<CashRegister> {
  return request(`/settlements/cash-registers/${id}/close`, "POST", input);
}

// Diferencia entre el efectivo contado y el que tenía que haber.
export function differenceLabel(cents: number, amount: string): string {
  if (cents === 0) return "Sin diferencia";
  return `${cents < 0 ? "Faltan" : "Sobran"} ${amount}`;
}
