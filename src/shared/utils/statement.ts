export type StatementEntry = {
  id: string;
  date: string;
  receipt?: string;
  detail: string;
  debit: number;
  credit: number;
};

export type StatementLine = StatementEntry & { balance: number };

export type Statement = {
  lines: StatementLine[];
  debit: number;
  credit: number;
  balance: number;
};

const cents = (value: number) => Math.round(value * 100) / 100 || 0;

export function buildStatement(entries: StatementEntry[]): Statement {
  let balance = 0;
  let debit = 0;
  let credit = 0;

  const lines = entries.map((entry) => {
    debit = cents(debit + entry.debit);
    credit = cents(credit + entry.credit);
    balance = cents(balance + entry.debit - entry.credit);

    return { ...entry, balance };
  });

  return { lines, debit, credit, balance };
}

export function receiptLabel(number: number | undefined): string | undefined {
  return number === undefined ? undefined : String(number).padStart(6, "0");
}

export function shortDate(date: string): string {
  return date.split("-").reverse().join("/");
}
