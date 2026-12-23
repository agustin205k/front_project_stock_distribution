import type { DayWeek } from "../utils/days";
export const API_URL =
  import.meta.env.VITE_API_URL ?? "http://localhost:3000";

export type Role = "admin" | "employee";

export type User = {
  id: string;
  name: string;
  email: string;
  role: Role;
};

const TOKEN_KEY = "agua-y-soda-token";
const USER_KEY = "agua-y-soda-user";
const BASE_TOKEN_KEY = "agua-y-soda-token-base";

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function getUser(): User | null {
  const userData = localStorage.getItem(USER_KEY);

  if (!userData) return null;

  try {
    return JSON.parse(userData) as User;
  } catch {
    return null;
  }
}

export function isAdmin(user: User | null): boolean {
  return user?.role === "admin";
}

export function logout(): void {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(BASE_TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

export async function fetchAuth(
  url: string,
  init: RequestInit = {},
): Promise<Response> {
  const token = getToken();
  const headers = new Headers(init.headers);

  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const response = await fetch(url, { ...init, headers }).catch(() => {
    throw new Error("CONEXION");
  });

  if (response.status === 401 && token && token === getToken()) {
    leaveAdmin();
    window.location.assign(getToken() ? "/" : "/login?expired=1");
  }

  return response;
}

export function textOfError(error: unknown, fallback: string): string {
  const message = error instanceof Error ? error.message : "";

  if (message === "CONEXION") return "No se pudo conectar con el servidor.";

  return message && !/^[A-Z-]+$/.test(message) ? message : fallback;
}

function saveSession(token: string, user: User): void {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

async function postPublic(
  path: string,
  body: object,
): Promise<{ status: number; data: Record<string, unknown> }> {
  let response: Response;

  try {
    response = await fetch(`${API_URL}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error("No se pudo conectar con el servidor.");
  }

  const data = (await response.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;

  return { status: response.status, data: data ?? {} };
}

const messageIn = (data: Record<string, unknown>, fallback: string) =>
  typeof data.message === "string" ? data.message : fallback;

export async function checkCredentials(
  email: string,
  password: string,
): Promise<string> {
  const { status, data } = await postPublic("/users/login", {
    email,
    password,
  });

  if (status !== 200 || typeof data.token !== "string") {
    throw new Error(messageIn(data, "No se pudo ingresar."));
  }

  return data.token;
}

export async function enterAdmin(
  email: string,
  password: string,
  code: string,
): Promise<void> {
  const { status, data } = await postPublic("/users/admin-access", {
    email,
    password,
    code,
  });
  const user = data.user as User | undefined;

  if (
    status !== 200 ||
    typeof data.token !== "string" ||
    user?.role !== "admin"
  ) {
    throw new Error(messageIn(data, "No se pudo validar el código."));
  }

  const base = getToken();

  if (base && !isAdmin(getUser())) localStorage.setItem(BASE_TOKEN_KEY, base);

  saveSession(data.token, user);
}

export async function enterDelivery(key: string): Promise<void> {
  const { status, data } = await postPublic("/users/delivery-access", { key });
  const user = data.user as User | undefined;

  if (status !== 200 || typeof data.token !== "string" || !user) {
    throw new Error(messageIn(data, "No se pudo habilitar el celular."));
  }

  saveSession(data.token, user);
}

export async function createDeliveryLink(): Promise<string> {
  const { status, data } = await requestJson(`${API_URL}/users/delivery-link`, {
    method: "POST",
  }).catch(() => {
    throw new Error("No se pudo conectar con el servidor.");
  });
  const { key, message } = (data ?? {}) as { key?: string; message?: string };

  if (status !== 201 || !key) {
    throw new Error(message ?? "No se pudo crear el enlace.");
  }

  return `${window.location.origin}/reparto#${key}`;
}

export async function changeAdminCode(
  password: string,
  code: string,
  token = getToken(),
): Promise<void> {
  const { status, data } = await requestJson(`${API_URL}/users/admin-code`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ password, code }),
  }).catch(() => {
    throw new Error("No se pudo conectar con el servidor.");
  });

  if (status !== 200) {
    const { message } = (data ?? {}) as { message?: string };
    throw new Error(message ?? "No se pudo guardar el código.");
  }
}

export async function createAccount(input: {
  key: string;
  email: string;
  password: string;
}): Promise<void> {
  const { status, data } = await requestJson(`${API_URL}/users/setup`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  }).catch(() => {
    throw new Error("No se pudo conectar con el servidor.");
  });

  if (status !== 200) {
    const { message } = (data ?? {}) as { message?: string };
    throw new Error(message ?? "No se pudo guardar la cuenta.");
  }
}

export async function changeAccount(input: {
  password: string;
  email?: string;
  newPassword?: string;
}): Promise<void> {
  const { status, data } = await requestJson(`${API_URL}/users/account`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  }).catch(() => {
    throw new Error("No se pudo conectar con el servidor.");
  });
  const { email, message } = (data ?? {}) as {
    email?: string;
    message?: string;
  };

  if (status !== 200) {
    throw new Error(message ?? "No se pudo guardar la cuenta.");
  }

  const user = getUser();

  if (user && email) {
    localStorage.setItem(USER_KEY, JSON.stringify({ ...user, email }));
  }
}

export function leaveAdmin(): void {
  const base = localStorage.getItem(BASE_TOKEN_KEY);
  const user = getUser();

  if (!base || !user) {
    logout();
    return;
  }

  localStorage.removeItem(BASE_TOKEN_KEY);
  saveSession(base, { ...user, role: "employee" });
}

export type Day = DayWeek;

export type VisitStatus =
  | "compro"
  | "no-compro"
  | "no-domicilio"
  | "repasar";

export type VisitType = "Habitual" | "Especial";

export type PaymentMethod = "efectivo" | "transferencia" | "fiado";

export type ClientApi = {
  _id: string;
  name: string;
  phone: string;
  address: string;
  usualDay: Day;
  specialPrices: Record<string, number>;
  sodaContainers?: number;
  containers12L?: number;
  containers20L?: number;
  naturalDispenser?: number;
  hotColdDispenser?: number;
  lat?: number | null;
  lng?: number | null;
  photoUrl?: string | null;
};

export type ProductSaleApi = {
  productId: string;
  name: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
};

export type ReturnedContainers = {
  sodaContainers: number;
  containers12L: number;
  containers20L: number;
};

export type SaleApi = {
  _id: string;
  clientId: string;
  employeeId: string;
  date: string;
  day: Day;
  type: VisitType;
  deliverySignature: string;
  status: VisitStatus;
  products: ProductSaleApi[];
  total: number;
  paymentMethod?: PaymentMethod;
  initialPayment: number;
  debtReference?: string;
  transferAlias?: string;
  returnedContainers?: ReturnedContainers;
  receiptNumber?: number;
  createdAt?: string;
};

export type CreateSaleData = {
  clientId: string;
  date: string;
  day: Day;
  type: VisitType;
  deliverySignature: string;
  status: VisitStatus;
  products: Array<{ productId: string; quantity: number }>;
  paymentMethod?: PaymentMethod;
  initialPayment?: number;
  transferAlias?: string;
  returnedContainers?: ReturnedContainers;
  requestId?: string;
};

export class ErrorSale extends Error {
  readonly detail?: string;

  constructor(code: string, detail?: string) {
    super(code);
    this.name = "ErrorVenta";
    this.detail = detail;
  }
}

async function requestJson(
  url: string,
  init: RequestInit = {},
): Promise<{ status: number; data: unknown }> {
  let response: Response;

  try {
    response = await fetchAuth(url, init);
  } catch {
    throw new Error("CONEXION");
  }

  const data: unknown = await response.json().catch(() => null);

  return { status: response.status, data };
}

export async function getClients(): Promise<ClientApi[]> {
  const { status, data } = await requestJson(`${API_URL}/clients`);

  if (status !== 200 || !Array.isArray(data)) {
    throw new Error("ERROR-SERVIDOR");
  }

  return data as ClientApi[];
}

export async function getClient(id: string): Promise<ClientApi> {
  const { status, data } = await requestJson(`${API_URL}/clients/${id}`);

  if (status === 200 && data && typeof data === "object") {
    return data as ClientApi;
  }

  if (status === 404) {
    throw new Error("CLIENTE-NO-ENCONTRADO");
  }

  throw new Error(
    (data as { message?: string } | null)?.message ?? "ERROR-SERVIDOR",
  );
}

export async function getSalesByClient(
  clientId: string,
): Promise<SaleApi[]> {
  const { status, data } = await requestJson(
    `${API_URL}/sales/client/${clientId}`,
  );

  if (status === 200 && data && typeof data === "object") {
    const { sales } = data as { sales?: unknown };

    if (!Array.isArray(sales)) {
      throw new Error("ERROR-SERVIDOR");
    }

    return sales as SaleApi[];
  }

  throw new Error(
    (data as { message?: string } | null)?.message ?? "ERROR-SERVIDOR",
  );
}

export async function getAllSales(): Promise<SaleApi[]> {
  const { status, data } = await requestJson(`${API_URL}/sales`);

  if (status === 200 && data && typeof data === "object") {
    const { sales } = data as { sales?: unknown };

    if (!Array.isArray(sales)) {
      throw new Error("ERROR-SERVIDOR");
    }

    return sales as SaleApi[];
  }

  if (status === 403) {
    throw new Error("SIN-PERMISO");
  }

  throw new Error(
    (data as { message?: string } | null)?.message ?? "ERROR-SERVIDOR",
  );
}

async function sendSale(
  url: string,
  init: RequestInit,
): Promise<SaleApi> {
  let response: Response;

  try {
    response = await fetchAuth(url, init);
  } catch {
    throw new ErrorSale(
      "CONEXION",
      "No se pudo conectar con el servidor.",
    );
  }

  const body: unknown = await response.json().catch(() => null);
  const data = body as {
    sale?: SaleApi;
    message?: string;
    code?: string;
  } | null;

  if (!response.ok) {
    if (response.status === 409 && !data?.code) {
      throw new ErrorSale("VENTA-DUPLICADA", data?.message);
    }

    throw new ErrorSale(
      data?.code ?? data?.message ?? "ERROR-SERVIDOR",
      data?.message,
    );
  }

  const sale = data?.sale;

  if (!sale?._id) {
    throw new ErrorSale("ERROR-SERVIDOR", data?.message);
  }

  return sale;
}

export async function createSale(data: CreateSaleData): Promise<SaleApi> {
  return await sendSale(`${API_URL}/sales`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
}

export async function updateSale(
  id: string,
  data: CreateSaleData,
): Promise<SaleApi> {
  return await sendSale(`${API_URL}/sales/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
}

export type SkuStock =
  | "LL-12"
  | "LL-20"
  | "LL-SODA"
  | "VA-12"
  | "VA-20"
  | "VA-SODA"
  | "DSP-NAT"
  | "DSP-FRI";

export type StockMovementType =
  | "ingreso-lleno"
  | "compra-envase"
  | "llenado"
  | "carga-camion"
  | "venta-camion"
  | "recepcion-vacio"
  | "devolucion-lleno"
  | "devolucion-vacio"
  | "entrega-dispenser"
  | "devolucion-dispenser"
  | "baja"
  | "ajuste"
  | "compensatorio";

export type StockCurrent = {
  warehouse: Record<string, number>;
  thresholds: Record<string, number>;
  alerts: Array<{ sku: string; balance: number; threshold: number }>;
  writeOffs: Record<string, number>;
};

export type MovementStock = {
  _id: string;
  date: string;
  type: StockMovementType;
  sku: SkuStock;
  quantity: number;
  origin: string;
  destination: string;
  reason?: string;
  requestId?: string;
};

export type RegisterMovementStockData = {
  type: StockMovementType;
  sku: SkuStock;
  quantity: number;
  reason?: string;
  requestId?: string;
  clientId?: string;
};

export type ResultMovementStock = {
  alreadyApplied: boolean;
  warehouse: Record<string, number>;
  movements: MovementStock[];
};

export async function getStock(): Promise<StockCurrent> {
  const { status, data } = await requestJson(`${API_URL}/inventory`);

  if (status === 200 && data && typeof data === "object") {
    return data as StockCurrent;
  }

  if (status === 401) {
    throw new Error("SIN-SESION");
  }

  throw new Error("ERROR-SERVIDOR");
}

export async function registerMovementStock(
  data: RegisterMovementStockData,
): Promise<ResultMovementStock> {
  const { status, data: body } = await requestJson(
    `${API_URL}/inventory/movements`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    },
  );

  const response = body as {
    message?: string;
    alreadyApplied?: boolean;
    movement?: MovementStock;
    movements?: MovementStock[];
    warehouse?: Record<string, number>;
    errors?: Array<{ msg?: string }>;
  } | null;

  if ((status === 200 || status === 201) && response?.movement) {
    return {
      alreadyApplied: response.alreadyApplied ?? false,
      warehouse: response.warehouse ?? {},
      movements: response.movements ?? [response.movement],
    };
  }

  if (status === 401) {
    throw new Error("SIN-SESION");
  }

  const detail = response?.errors?.[0]?.msg ?? response?.message;

  throw new Error(detail ?? "No se pudo registrar el movimiento.");
}

export type AccountMovementType = "deuda" | "pago" | "venta-cobrada";

export type AccountPaymentMethod = "efectivo" | "transferencia";

export type AccountMovementApi = {
  _id: string;
  clientId: string;
  date: string;
  type: AccountMovementType;
  amount: number;
  paymentMethod?: AccountPaymentMethod;
  transferAlias?: string;
  description: string;
  reference?: string;
  uniqueKey: string;
  userId?: string;
  createdAt?: string;
  updatedAt?: string;
};

export type AccountMovementData = {
  clientId: string;
  date: string;
  type: AccountMovementType;
  amount: number;
  paymentMethod?: AccountPaymentMethod;
  transferAlias?: string;
  description: string;
  reference?: string;
  uniqueKey: string;
};

export type ResultAccountMovement = {
  alreadyApplied: boolean;
  movement: AccountMovementApi;
};

export class ErrorAccounts extends Error {
  readonly detail?: string;
  readonly movement?: AccountMovementApi | null;

  constructor(
    code: string,
    detail?: string,
    movement?: AccountMovementApi | null,
  ) {
    super(code);
    this.name = "ErrorCuentas";
    this.detail = detail;
    this.movement = movement;
  }
}

export async function getMovementsByClient(
  clientId: string,
): Promise<AccountMovementApi[]> {
  let result: { status: number; data: unknown };

  try {
    result = await requestJson(
      `${API_URL}/accounts/client/${encodeURIComponent(clientId)}`,
    );
  } catch {
    throw new ErrorAccounts("CONEXION", "No se pudo conectar con el servidor.");
  }

  const { status, data } = result;

  if (status === 200 && data && typeof data === "object") {
    const { movements } = data as { movements?: unknown };

    if (!Array.isArray(movements)) {
      throw new ErrorAccounts("ERROR-SERVIDOR");
    }

    return movements as AccountMovementApi[];
  }

  if (status === 401) {
    throw new ErrorAccounts("SIN-SESION");
  }

  const body = data as { message?: string } | null;
  throw new ErrorAccounts("ERROR-SERVIDOR", body?.message);
}

export async function registerMovementAccount(
  data: AccountMovementData,
): Promise<ResultAccountMovement> {
  let response: Response;

  try {
    response = await fetchAuth(`${API_URL}/accounts`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
  } catch {
    throw new ErrorAccounts("CONEXION", "No se pudo conectar con el servidor.");
  }

  const body: unknown = await response.json().catch(() => null);
  const dataResp = body as {
    message?: string;
    alreadyApplied?: boolean;
    movement?: AccountMovementApi;
    code?: string;
    errors?: Array<{ msg?: string }>;
  } | null;

  if (
    (response.status === 200 || response.status === 201) &&
    dataResp?.movement
  ) {
    return {
      alreadyApplied: dataResp.alreadyApplied ?? false,
      movement: dataResp.movement,
    };
  }

  if (response.status === 409) {
    throw new ErrorAccounts(
      "CLAVE-UNICA-CONFLICTO",
      dataResp?.message,
      dataResp?.movement ?? null,
    );
  }

  if (response.status === 401) {
    throw new ErrorAccounts("SIN-SESION", dataResp?.message);
  }

  if (response.status === 403) {
    throw new ErrorAccounts("SIN-PERMISO", dataResp?.message);
  }

  if (response.status === 400) {
    throw new ErrorAccounts(
      "VALIDACION",
      dataResp?.errors?.[0]?.msg ?? dataResp?.message,
    );
  }

  if (response.status >= 500) {
    throw new ErrorAccounts(
      "SIN-CONFIRMACION",
      dataResp?.message ??
        "El servidor falló: no se recibió confirmación del pago.",
    );
  }

  throw new ErrorAccounts("ERROR-SERVIDOR", dataResp?.message);
}

export async function getAllMovements(): Promise<
  AccountMovementApi[]
> {
  let result: { status: number; data: unknown };

  try {
    result = await requestJson(`${API_URL}/accounts`);
  } catch {
    throw new ErrorAccounts("CONEXION", "No se pudo conectar con el servidor.");
  }

  const { status, data } = result;

  if (status === 200 && data && typeof data === "object") {
    const { movements } = data as { movements?: unknown };

    if (!Array.isArray(movements)) {
      throw new ErrorAccounts("ERROR-SERVIDOR");
    }

    return movements as AccountMovementApi[];
  }

  if (status === 401) {
    throw new ErrorAccounts("SIN-SESION");
  }

  const body = data as { message?: string } | null;
  throw new ErrorAccounts("ERROR-SERVIDOR", body?.message);
}

export type DeliveryStageGuardable =
  | "salida"
  | "visitas"
  | "llegada"
  | "reporte";

export type DeliveryItemApi = {
  productId: string;
  name: string;
  price: number;
  outgoing: number;
  returnedFull: number;
  returnedEmpty: number;
  sold?: number;
  registeredSold?: number;
  soldByReturn?: number;
  difference?: number;
  amount?: number;
};

export type PaymentMethodTotalsApi = {
  efectivo: number;
  transferencia: number;
  fiado: number;
  noMethod: number;
  collectedToday: number;
  toCollect: number;
  grandTotal: number;
  debtCollected?: number;
};

export type DeliveryApi = {
  _id: string;
  uniqueKey: string;
  status: "active" | "finalizado";
  stage: DeliveryStageGuardable | "finalizado";
  date: string;
  day: Day;
  items: DeliveryItemApi[];
  revision: number;
  employee: string;
};

export type DeliveryClosingApi = {
  id: string;
  date: string;
  day: Day;
  employee: string;
  items: DeliveryItemApi[];
  saleTotal: number;
  paymentMethodTotals: PaymentMethodTotalsApi;
  hasDifferences: boolean;
  differenceReason: string;
  differenceDetail: string;
};

export type CreateDeliveryData = {
  uniqueKey: string;
  stage: DeliveryStageGuardable;
  date: string;
  day: Day;
  items: DeliveryItemApi[];
  employee?: string;
};

export type SaveDeliveryData = {
  revision: number;
  stage: DeliveryStageGuardable;
  date: string;
  day: Day;
  items: DeliveryItemApi[];
};

export type FinishDeliveryData = {
  items: DeliveryItemApi[];
  saleTotal: number;
  paymentMethodTotals: PaymentMethodTotalsApi;
  hasDifferences: boolean;
  differenceReason?: string;
  differenceDetail?: string;
};

export class ErrorDelivery extends Error {
  readonly detail?: string;
  readonly delivery?: DeliveryApi | null;

  constructor(code: string, detail?: string, delivery?: DeliveryApi | null) {
    super(code);
    this.name = "ErrorReparto";
    this.detail = detail;
    this.delivery = delivery;
  }
}

type BodyDelivery = {
  message?: string;
  code?: string;
  alreadyApplied?: boolean;
  delivery?: DeliveryApi | null;
  closings?: DeliveryClosingApi[];
  errors?: Array<{ msg?: string }>;
} | null;

async function requestDelivery(
  route: string,
  init: RequestInit = {},
): Promise<{ status: number; body: BodyDelivery }> {
  let response: Response;

  try {
    response = await fetchAuth(`${API_URL}${route}`, init);
  } catch {
    throw new ErrorDelivery("CONEXION", "No se pudo conectar con el servidor.");
  }

  const body = (await response.json().catch(() => null)) as BodyDelivery;

  return { status: response.status, body };
}

function errorOfDelivery(status: number, body: BodyDelivery): ErrorDelivery {
  if (status === 409) {
    return new ErrorDelivery(
      body?.code ?? "CONFLICTO",
      body?.message,
      body?.delivery ?? null,
    );
  }

  if (status === 401) return new ErrorDelivery("SIN-SESION", body?.message);
  if (status === 403) return new ErrorDelivery("SIN-PERMISO", body?.message);
  if (status === 404) return new ErrorDelivery("NO-ENCONTRADO", body?.message);

  if (status === 400) {
    return new ErrorDelivery(
      "VALIDACION",
      body?.errors?.[0]?.msg ?? body?.message,
    );
  }

  if (status >= 500) {
    return new ErrorDelivery(
      "SIN-CONFIRMACION",
      body?.message ?? "El servidor falló: no se recibió confirmación.",
    );
  }

  return new ErrorDelivery("ERROR-SERVIDOR", body?.message);
}

function inJson(data: unknown): RequestInit {
  return {
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  };
}

export async function getDeliveryActive(): Promise<DeliveryApi | null> {
  const { status, body } = await requestDelivery("/deliveries/active");

  if (status === 200 && body && "delivery" in body) {
    return body.delivery ?? null;
  }

  throw errorOfDelivery(status, body);
}

export async function createDeliveryApi(
  data: CreateDeliveryData,
): Promise<{ delivery: DeliveryApi; alreadyApplied: boolean }> {
  const { status, body } = await requestDelivery("/deliveries", {
    method: "POST",
    ...inJson(data),
  });

  if ((status === 200 || status === 201) && body?.delivery) {
    return { delivery: body.delivery, alreadyApplied: body.alreadyApplied ?? false };
  }

  throw errorOfDelivery(status, body);
}

export async function saveDeliveryApi(
  id: string,
  data: SaveDeliveryData,
): Promise<DeliveryApi> {
  const { status, body } = await requestDelivery(
    `/deliveries/${encodeURIComponent(id)}`,
    { method: "PATCH", ...inJson(data) },
  );

  if (status === 200 && body?.delivery) {
    return body.delivery;
  }

  throw errorOfDelivery(status, body);
}

export async function finishDeliveryApi(
  id: string,
  data: FinishDeliveryData,
): Promise<{ delivery: DeliveryApi; alreadyApplied: boolean }> {
  const { status, body } = await requestDelivery(
    `/deliveries/${encodeURIComponent(id)}/finish`,
    { method: "POST", ...inJson(data) },
  );

  if (status === 200 && body?.delivery) {
    return { delivery: body.delivery, alreadyApplied: body.alreadyApplied ?? false };
  }

  throw errorOfDelivery(status, body);
}

export async function getClosingsDelivery(): Promise<DeliveryClosingApi[]> {
  const { status, body } = await requestDelivery("/deliveries?limit=1000");

  if (status === 200 && Array.isArray(body?.closings)) {
    return body.closings;
  }

  throw errorOfDelivery(status, body);
}

export type GpsPositionApi = {
  lat: number;
  lng: number;
  precision: number | null;
  speed: number | null;
  recordedAt: string;
};

export type RouteActiveApi = {
  uniqueKey: string | null;
  positions: GpsPositionApi[];
};

export type PositionDataTruck = {
  lat: number;
  lng: number;
  precision?: number | null;
  speed?: number | null;
  recordedAt?: string;
};

export async function sendGpsPosition(
  data: PositionDataTruck,
): Promise<void> {
  const { status } = await requestJson(`${API_URL}/gps/positions`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });

  if (status === 201) return;
  if (status === 401) throw new Error("SIN-SESION");
  if (status === 409) throw new Error("REPARTO-NO-ACTIVO");

  throw new Error("ERROR-SERVIDOR");
}

export async function getRouteActive(
  limit = 300,
): Promise<RouteActiveApi> {
  const { status, data } = await requestJson(
    `${API_URL}/gps/active?limit=${limit}`,
  );

  if (status === 200 && data && typeof data === "object") {
    const { uniqueKey, positions } = data as Partial<RouteActiveApi>;

    return {
      uniqueKey: uniqueKey ?? null,
      positions: Array.isArray(positions) ? positions : [],
    };
  }

  if (status === 401) throw new Error("SIN-SESION");

  throw new Error("ERROR-SERVIDOR");
}

export async function updateSpecialPrices(
  id: string,
  prices: Record<string, number>,
): Promise<Record<string, number>> {
  const { status, data } = await requestJson(`${API_URL}/clients/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ specialPrices: prices }),
  });

  if (status === 200 && data && typeof data === "object") {
    const { client } = data as { client?: ClientApi };

    return client?.specialPrices ?? prices;
  }

  if (status === 401) throw new Error("SIN-SESION");
  if (status === 404) throw new Error("CLIENTE-NO-ENCONTRADO");

  throw new Error("ERROR-SERVIDOR");
}

export async function getRouteOfDelivery(
  uniqueKey: string,
  limit = 5000,
): Promise<RouteActiveApi> {
  const { status, data } = await requestJson(
    `${API_URL}/gps/delivery/${encodeURIComponent(uniqueKey)}?limit=${limit}`,
  );

  if (status === 200 && data && typeof data === "object") {
    const { positions } = data as Partial<RouteActiveApi>;

    return {
      uniqueKey,
      positions: Array.isArray(positions) ? positions : [],
    };
  }

  if (status === 401) throw new Error("SIN-SESION");

  throw new Error("ERROR-SERVIDOR");
}

export async function updateLocationClient(
  id: string,
  location: [number, number],
): Promise<void> {
  const { status } = await requestJson(`${API_URL}/clients/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ lat: location[0], lng: location[1] }),
  });

  if (status === 200) return;
  if (status === 401) throw new Error("SIN-SESION");
  if (status === 404) throw new Error("CLIENTE-NO-ENCONTRADO");

  throw new Error("ERROR-SERVIDOR");
}

export async function uploadPhotoClient(
  id: string,
  file: File,
): Promise<string> {
  const form = new FormData();

  form.append("image", file);

  const { status, data } = await requestJson(`${API_URL}/clients/${id}/photo`, {
    method: "PUT",
    body: form,
  });

  if (status === 200 && data && typeof data === "object") {
    const { client } = data as { client?: ClientApi };

    if (client?.photoUrl) return client.photoUrl;

    throw new Error("ERROR-SERVIDOR");
  }

  if (status === 401) throw new Error("SIN-SESION");
  if (status === 404) throw new Error("CLIENTE-NO-ENCONTRADO");
  if (status === 400) throw new Error("IMAGEN-INVALIDA");

  throw new Error("ERROR-SERVIDOR");
}

export async function removePhotoClient(id: string): Promise<void> {
  const { status } = await requestJson(`${API_URL}/clients/${id}/photo`, {
    method: "DELETE",
  });

  if (status === 200) return;
  if (status === 401) throw new Error("SIN-SESION");
  if (status === 404) throw new Error("CLIENTE-NO-ENCONTRADO");

  throw new Error("ERROR-SERVIDOR");
}
