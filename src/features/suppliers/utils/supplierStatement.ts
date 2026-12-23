import { formatDay } from "../../../shared/utils/money";
import {
  buildStatement,
  type Statement,
  type StatementEntry,
} from "../../../shared/utils/statement";
import type {
  SupplierAccount,
  SupplierMovement,
  SupplierPaymentMethod,
} from "../api/suppliers.api";

const PAYMENT_LABELS: Record<SupplierPaymentMethod, string> = {
  EFECTIVO: "efectivo",
  TRANSFERENCIA: "transferencia",
};

function detailOf(movement: SupplierMovement): string {
  const { purchase, notes, paymentMethod } = movement;
  const products = purchase?.items
    .map((item) => `${item.name} × ${item.quantity}`)
    .join(", ");
  const note = notes && notes !== "Compra" && notes !== "Pago" ? notes : "";

  return [
    products || (movement.type === "cargo" ? "Compra" : "Pago"),
    paymentMethod && PAYMENT_LABELS[paymentMethod],
    note,
  ]
    .filter(Boolean)
    .join(" · ");
}

export function supplierStatement(account: SupplierAccount): Statement {
  const entries: StatementEntry[] = [...account.movements]
    .reverse()
    .map((movement) => ({
      id: movement._id,
      date: formatDay(movement.date),
      receipt: movement.purchase?.invoiceNumber,
      detail: detailOf(movement),
      debit: movement.type === "cargo" ? movement.amountCents / 100 : 0,
      credit: movement.type === "pago" ? movement.amountCents / 100 : 0,
    }));

  const before =
    account.balanceCents / 100 -
    entries.reduce((sum, entry) => sum + entry.debit - entry.credit, 0);

  if (Math.abs(before) >= 0.01) {
    entries.unshift({
      id: "saldo-anterior",
      date: "",
      detail: "Saldo anterior",
      debit: Math.max(0, before),
      credit: Math.max(0, -before),
    });
  }

  return buildStatement(entries);
}
