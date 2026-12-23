import type {
  AccountMovementApi,
  ReturnedContainers,
  SaleApi,
} from "../../../shared/api/api";
import type { DayWeek } from "../../../shared/utils/days";

export type Day = DayWeek;

export type PaymentMethod = "efectivo" | "transferencia" | "fiado";

export type VisitStatus =
  | "compro"
  | "no-compro"
  | "no-domicilio"
  | "repasar";

export type VisitType = "Habitual" | "Especial";

export type Client = {
  id: string | number;
  name: string;
  phone: string;
  address: string;
  usualDay: Day;
  specialPrices: Record<string, number>;
  sodaContainers?: number;
  containers12L?: number;
  containers20L?: number;
};

export type ProductDelivery = {
  productId: string;
  name: string;
  price: number;
  outgoing: number;
};

export type Visit = {
  _id?: string;
  clientId: string | number;
  date: string;
  dayVisit: Day;
  visitType?: VisitType;
  deliverySignature: string;
  status: VisitStatus;
  quantities: Record<string, number>;
  subtotals?: Record<string, number>;
  total: number;
  paymentMethod?: PaymentMethod;
  initialPayment?: number;
  debtReference?: string;
  transferAlias?: string;
  returnedContainers?: ReturnedContainers;
  receiptNumber?: number;
  createdAt?: string;
  detail?: string;
};

export type AccountMovement = {
  id: string;
  clientId: string | number;
  date: string;
  type: "deuda" | "pago" | "venta-cobrada";
  amount: number;
  detailProducts?: string[];
  paymentMethod: "efectivo" | "transferencia";
  transferAlias?: string;
  createdAt?: string;
  description: string;
  reference?: string;
};

export type OrderClients = Record<Day, number[]>;

export const CLIENTS_KEY = "agua-y-soda-clientes";
export const DELIVERY_KEY = "agua-y-soda-active-reparto";
export const VISITS_KEY = "agua-y-soda-ventas-visitas";
export const ACCOUNTS_KEY = "agua-y-soda-cuentas";
export const ORDER_CLIENTS_KEY = "agua-y-soda-orden-clientes";

export function readList<T>(key: string): T[] {
  try {
    const data = localStorage.getItem(key);
    if (!data) return [];

    const result: unknown = JSON.parse(data);
    return Array.isArray(result) ? (result as T[]) : [];
  } catch {
    return [];
  }
}

export function saveList<T>(key: string, data: T[]): void {
  localStorage.setItem(key, JSON.stringify(data));
}

export function loadClients(): Client[] {
  return readList<Client>(CLIENTS_KEY);
}

export function loadVisits(): Visit[] {
  return readList<Visit>(VISITS_KEY);
}

export function loadAccounts(): AccountMovement[] {
  return readList<AccountMovement>(ACCOUNTS_KEY);
}

export function loadProducts(): ProductDelivery[] {
  try {
    const data = localStorage.getItem(DELIVERY_KEY);
    if (!data) return [];

    const saved: unknown = JSON.parse(data);

    let items: unknown[];

    if (Array.isArray(saved)) {
      items = saved;
    } else if (
      typeof saved === "object" &&
      saved !== null &&
      "items" in saved &&
      Array.isArray(saved.items)
    ) {
      items = saved.items;
    } else {
      return [];
    }

    return items.map((item) => {
      const product = item as Partial<ProductDelivery>;

      return {
        productId: String(product.productId ?? ""),
        name: String(product.name ?? ""),
        price: Number(product.price) || 0,
        outgoing: Number(product.outgoing) || 0,
      };
    });
  } catch {
    return [];
  }
}

export function getDateLocal(): string {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

export function formatPrice(price: number): string {
  return price.toLocaleString("es-AR", {
    style: "currency",
    currency: "ARS",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
}

export function baseVisit(visit: {
  clientId: string | number;
  date: string;
  deliverySignature: string;
}): string {
  return `${String(visit.clientId)}|${visit.date}|${visit.deliverySignature}`;
}

export function keyVisit(visit: {
  clientId: string | number;
  date: string;
  deliverySignature: string;
  _id?: string;
}): string {
  return `${baseVisit(visit)}|${visit._id ?? ""}`;
}

export function combineVisits(
  locals: Visit[],
  remote: Visit[],
): Visit[] {
  const result = new Map<string, Visit>();
  const basesRemote = new Set<string>();

  for (const visit of remote) {
    basesRemote.add(baseVisit(visit));
    result.set(keyVisit(visit), visit);
  }

  for (const visit of locals) {
    const key = keyVisit(visit);

    if (result.has(key)) continue;
    if (!visit._id && basesRemote.has(baseVisit(visit))) continue;

    result.set(key, visit);
  }

  return [...result.values()];
}

export function debtMovements(
  visits: Visit[],
  movements: AccountMovement[],
): Map<Visit, AccountMovement | undefined> {
  const groups = new Map<string, Visit[]>();

  for (const visit of visits) {
    const key = baseVisit(visit);
    const group = groups.get(key);

    if (group) {
      group.push(visit);
    } else {
      groups.set(key, [visit]);
    }
  }

  const oldestFirst = new Set<Visit>();

  for (const group of groups.values()) {
    const sorted = [...group].sort((a, b) => {
      const idA = a._id ?? "";
      const idB = b._id ?? "";

      if (idA === idB) return 0;
      return idA < idB ? -1 : 1;
    });

    if (sorted[0]) {
      oldestFirst.add(sorted[0]);
    }
  }

  const result = new Map<Visit, AccountMovement | undefined>();

  for (const visit of visits) {
    if (visit.status !== "compro") continue;

    const isCredit =
      visit.paymentMethod === "fiado" || Boolean(visit.debtReference);

    if (!isCredit) continue;

    const referenceArrival = `${visit.clientId}-${visit.date}-${visit.deliverySignature}`;

    const registered = movements.find((movement) => {
      if (movement.type !== "deuda") return false;

      if (
        visit._id &&
        movement.reference === `${referenceArrival}-${visit._id}`
      ) {
        return true;
      }

      if (
        movement.reference === referenceArrival &&
        oldestFirst.has(visit)
      ) {
        return true;
      }

      return (
        Boolean(visit.debtReference) &&
        movement.id === visit.debtReference
      );
    });

    result.set(visit, registered);
  }

  return result;
}

export function debtOfVisit(visit: Visit): number {
  const saleTotal = Math.max(0, Number(visit.total) || 0);
  const initialPayment = Math.max(0, Number(visit.initialPayment) || 0);

  return Math.max(0, saleTotal - initialPayment);
}

export function debtsMissing(
  visits: Visit[],
  movements: AccountMovement[],
): number {
  let total = 0;

  for (const [visit, movement] of debtMovements(visits, movements)) {
    if (!movement) total += debtOfVisit(visit);
  }

  return total;
}

export type BreakdownDebtClient = {
  debtMovements: number;
  paid: number;
  missing: number;
  totalDebt: number;
  balance: number;
};

export function breakdownDebtClient(
  visits: Visit[],
  movements: AccountMovement[],
  clientId: string | number,
): BreakdownDebtClient {
  const key = String(clientId);

  const visitsClient = visits.filter(
    (visit) => String(visit.clientId) === key,
  );
  const movementsClient = movements.filter(
    (movement) => String(movement.clientId) === key,
  );

  const debtMovements = movementsClient
    .filter((movement) => movement.type === "deuda")
    .reduce(
      (total, movement) => total + (Number(movement.amount) || 0),
      0,
    );

  const paid = movementsClient
    .filter((movement) => movement.type === "pago")
    .reduce(
      (total, movement) => total + (Number(movement.amount) || 0),
      0,
    );

  const missing = debtsMissing(visitsClient, movementsClient);

  const totalDebt = debtMovements + missing;
  const balance = Math.max(0, Math.round((totalDebt - paid) * 100) / 100);

  return { debtMovements, paid, missing, totalDebt, balance };
}

export function calculateBalanceClient(
  visits: Visit[],
  movements: AccountMovement[],
  clientId: string | number,
): number {
  return breakdownDebtClient(visits, movements, clientId).balance;
}

export function adaptSaleAVisit(sale: SaleApi): Visit {
  const quantities: Record<string, number> = {};
  const subtotals: Record<string, number> = {};

  for (const product of sale.products) {
    quantities[product.productId] = product.quantity;
    subtotals[product.productId] = product.subtotal;
  }

  return {
    _id: sale._id,
    clientId: sale.clientId,
    date: sale.date,
    dayVisit: sale.day,
    visitType: sale.type,
    deliverySignature: sale.deliverySignature,
    status: sale.status,
    quantities,
    subtotals,
    total: sale.total,
    paymentMethod: sale.paymentMethod,
    initialPayment: sale.initialPayment,
    debtReference: sale.debtReference,
    transferAlias: sale.transferAlias,
    returnedContainers: sale.returnedContainers,
    receiptNumber: sale.receiptNumber,
    createdAt: sale.createdAt,
    detail: sale.products
      .map((product) => `${product.name} × ${product.quantity}`)
      .join(", "),
  };
}

export function mirrorClients(clientsApi: Client[]): void {
  try {
    const previous = loadClients();
    const idsApi = new Set(clientsApi.map((client) => String(client.id)));
    const kept = previous.filter(
      (client) => !idsApi.has(String(client.id)),
    );
    saveList(CLIENTS_KEY, [...clientsApi, ...kept]);
  } catch {
  }
}

export function adaptMovementApi(
  doc: AccountMovementApi,
): AccountMovement {
  return {
    id: doc._id,
    clientId: doc.clientId,
    date: doc.date,
    type: doc.type,
    amount: doc.amount,
    paymentMethod: doc.paymentMethod ?? "efectivo",
    transferAlias: doc.transferAlias,
    createdAt: doc.createdAt,
    description: doc.description,
    reference: doc.reference ?? doc.uniqueKey,
  };
}

export function mergeMovements(
  api: AccountMovementApi[],
  locals: AccountMovement[],
): AccountMovement[] {
  const idsApi = new Set(api.map((doc) => doc._id));
  const keysApi = new Set(api.map((doc) => doc.uniqueKey));

  const localsNoDuplicado = locals.filter((local) => {
    if (idsApi.has(local.id)) return false;
    if (local.reference && keysApi.has(local.reference)) return false;
    return true;
  });

  return [...api.map(adaptMovementApi), ...localsNoDuplicado];
}
