import {
  buildStatement,
  receiptLabel,
  shortDate,
  type Statement,
  type StatementEntry,
} from "../../../shared/utils/statement";
import {
  debtMovements,
  debtOfVisit,
  type AccountMovement,
  type Visit,
} from "./salesStorage";

type DatedEntry = StatementEntry & { order: string };

function paymentText(method: string | undefined, alias?: string): string {
  if (method === "transferencia") {
    return alias ? `transferencia a ${alias}` : "transferencia";
  }

  return method ?? "";
}

// Cuenta corriente de un cliente. Cada venta va al Debe por el total y lo que
// pagó en el momento al Haber; los cobros de deuda van al Haber. El saldo
// final es el mismo que calcula breakdownDebtClient.
export function clientStatement(
  visits: Visit[],
  movements: AccountMovement[],
): Statement {
  const debts = debtMovements(visits, movements);
  const linked = new Set(debts.values());
  const entries: DatedEntry[] = [];

  for (const visit of visits) {
    if (visit.status !== "compro") continue;

    const total = Number(visit.total) || 0;
    // Lo que quedó debiendo: si hay un movimiento de deuda, manda ese importe.
    const owed = debts.has(visit)
      ? (debts.get(visit)?.amount ?? debtOfVisit(visit))
      : 0;

    entries.push({
      id: `venta-${visit._id ?? `${visit.date}-${visit.deliverySignature}`}`,
      order: `${visit.date}|${visit.createdAt ?? ""}`,
      date: shortDate(visit.date),
      receipt: receiptLabel(visit.receiptNumber),
      detail: `${visit.detail || "Venta"} · ${paymentText(visit.paymentMethod, visit.transferAlias)}`,
      debit: total,
      credit: total - owed,
    });
  }

  for (const movement of movements) {
    // Lo cobrado al vender ya está en la venta.
    if (movement.type === "venta-cobrada" || linked.has(movement)) continue;

    const isPayment = movement.type === "pago";

    entries.push({
      id: movement.id,
      order: `${movement.date}|${movement.createdAt ?? "~"}`,
      date: shortDate(movement.date),
      detail: isPayment
        ? `Pago · ${paymentText(movement.paymentMethod, movement.transferAlias)}`
        : movement.description,
      debit: isPayment ? 0 : movement.amount,
      credit: isPayment ? movement.amount : 0,
    });
  }

  return buildStatement(
    entries.sort((a, b) => (a.order < b.order ? -1 : a.order > b.order ? 1 : 0)),
  );
}
