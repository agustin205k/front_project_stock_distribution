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
  // Id de MongoDB. Las visitas viejas del espejo pueden no tenerlo.
  _id?: string;
  clientId: string | number;
  date: string;
  dayVisit: Day;
  visitType?: VisitType;
  deliverySignature: string;
  status: VisitStatus;
  quantities: Record<string, number>;
  // Lo realmente cobrado por producto (con precio especial si lo hubo).
  subtotals?: Record<string, number>;
  total: number;
  paymentMethod?: PaymentMethod;
  initialPayment?: number;
  debtReference?: string;
  transferAlias?: string;
  returnedContainers?: ReturnedContainers;
  receiptNumber?: number;
  createdAt?: string;
  // Productos en texto: "Soda × 6, Bidón 20 L × 2".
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

// Clave de la visita dentro de un reparto, sin el _id.
export function baseVisit(visit: {
  clientId: string | number;
  date: string;
  deliverySignature: string;
}): string {
  return `${String(visit.clientId)}|${visit.date}|${visit.deliverySignature}`;
}

// Clave única de una visita. Incluye el _id para que dos visitas del
// mismo reparto no se pisen en el espejo de localStorage.
export function keyVisit(visit: {
  clientId: string | number;
  date: string;
  deliverySignature: string;
  _id?: string;
}): string {
  return `${baseVisit(visit)}|${visit._id ?? ""}`;
}

// Mezcla el espejo local con las visitas que vienen de la API.
// - Para la misma visita (mismo _id) gana la de la API.
// - Una entrada local sin _id sólo se descarta si la API trae una
//   visita con la misma clave base (fue reemplazada por el servidor).
// Nunca reemplaza la lista completa: conserva lo que sólo está local.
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

// Deuda de las ventas fiadas que todavía no tienen movimiento en
// CUENTAS_KEY. Misma fórmula que usaban Ventas y CobrarDeuda:
//   Σ max(0, total − pagoInicial) de las ventas sin movimiento.
//
// Los movimientos viejos usaban la referencia
// `clienteId-fecha-repartoFirma`: sólo puede corresponderle a la visita
// más antigua de esa clave. Los nuevos usan
// `clienteId-fecha-repartoFirma-_id`, uno por venta.
//
// Devuelve, por cada venta fiada, su movimiento de deuda (undefined si no
// tiene). Las ventas que no son fiadas no aparecen.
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

      // Movimiento nuevo: uno por venta (la referencia lleva el _id).
      if (
        visit._id &&
        movement.reference === `${referenceArrival}-${visit._id}`
      ) {
        return true;
      }

      // Movimiento legado: sólo puede ser de la visita más antigua.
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

// Lo que quedó a deber en una venta fiada.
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

// Desglose completo de la deuda de un cliente. Misma fórmula y mismo
// orden de operandos que usaba CobrarDeuda (la referencia visual):
//   saldo = max(0, (Σ deuda_movimientos + deudasFaltantes) − Σ pago_movimientos)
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
  // Se redondea a centavos: sin esto 100,1 + 200,2 da 300,29999… y el
  // formulario de cobro no deja pagar el total.
  const balance = Math.max(0, Math.round((totalDebt - paid) * 100) / 100);

  return { debtMovements, paid, missing, totalDebt, balance };
}

// Saldo pendiente de un cliente. Lo usan la cartilla de Ventas, la
// pantalla de Cobrar deuda y el Dashboard.
export function calculateBalanceClient(
  visits: Visit[],
  movements: AccountMovement[],
  clientId: string | number,
): number {
  return breakdownDebtClient(visits, movements, clientId).balance;
}

// Convierte una venta de la API en el formato Visita que usan las
// pantallas de Ventas / Cobrar deuda / Dashboard.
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

// Escribe la lista de clientes de la API en el espejo de
// localStorage (CLIENTES_KEY), conservando los que sólo existen en
// local. Así la pantalla de Cobrar deuda puede encontrar al cliente
// al llegar por enlace profundo.
export function mirrorClients(clientsApi: Client[]): void {
  try {
    const previous = loadClients();
    const idsApi = new Set(clientsApi.map((client) => String(client.id)));
    const kept = previous.filter(
      (client) => !idsApi.has(String(client.id)),
    );
    saveList(CLIENTS_KEY, [...clientsApi, ...kept]);
  } catch {
    // Si el espejo falla, la pantalla sigue funcionando con la API.
  }
}

/* =============================================
   Movimientos de cuenta: API ↔ local (sin doble conteo)
   ============================================= */

// Documento de la API → MovimientoCuenta (tipo local). `id` pasa a
// ser el `_id` del servidor; `referencia` transporta la `claveUnica`
// para poder deduplicar contra el espejo local. Los campos que la API
// no trae usan defaults seguros.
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

// Combina los movimientos de la API con los locales sin doble
// conteo: gana la API; se descarta todo movimiento local que ya esté
// representado por `_id` o por `claveUnica` (el espejo local guarda
// la clave en `referencia`). Los movimientos históricos locales (sin
// clave de intento) nunca colisionan: conservan sus referencias de
// visita y se cuentan una sola vez. No escribe en localStorage.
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
