import type { DayWeek } from "../utils/days";
export const API_URL =
  import.meta.env.VITE_API_URL ?? "http://localhost:3000";

// Reparto ("employee") entra con un enlace que crea administración y no pide
// nada. Administración ("admin") entra con email, contraseña y código.
export type Role = "admin" | "employee";

export type User = {
  id: string;
  name: string;
  email: string;
  role: Role;
};

const TOKEN_KEY = "agua-y-soda-token";
const USER_KEY = "agua-y-soda-user";
// Sesión de reparto, guardada mientras se está en administración.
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

  // Sin conexión el navegador da un texto en inglés: se usa el código propio.
  const response = await fetch(url, { ...init, headers }).catch(() => {
    throw new Error("CONEXION");
  });

  // La sesión venció. Si era la de administración se vuelve a la de reparto;
  // si no, hay que habilitar el celular de nuevo. Lo que quedó pendiente de
  // enviar (reparto, cobros) sigue guardado en este dispositivo.
  if (response.status === 401 && token && token === getToken()) {
    leaveAdmin();
    window.location.assign(getToken() ? "/" : "/login?expired=1");
  }

  return response;
}

// Texto para mostrar en pantalla. Los códigos internos ("ERROR-SERVIDOR")
// no se muestran: se usa el texto de respaldo.
export function textOfError(error: unknown, fallback: string): string {
  const message = error instanceof Error ? error.message : "";

  if (message === "CONEXION") return "No se pudo conectar con el servidor.";

  return message && !/^[A-Z-]+$/.test(message) ? message : fallback;
}

function saveSession(token: string, user: User): void {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

// Sin sesión todavía: no pasa por fetchAuth.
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

// Primer paso para entrar a administración. No abre ninguna sesión: devuelve
// un token que sólo se usa para elegir el código si todavía no hay uno.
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

// Segundo paso: los tres datos juntos abren la administración.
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

  // Si el celular ya estaba habilitado para reparto, al salir vuelve ahí.
  const base = getToken();

  if (base && !isAdmin(getUser())) localStorage.setItem(BASE_TOKEN_KEY, base);

  saveSession(data.token, user);
}

// Abre el reparto en este celular con el enlace de un solo uso.
export async function enterDelivery(key: string): Promise<void> {
  const { status, data } = await postPublic("/users/delivery-access", { key });
  const user = data.user as User | undefined;

  if (status !== 200 || typeof data.token !== "string" || !user) {
    throw new Error(messageIn(data, "No se pudo habilitar el celular."));
  }

  saveSession(data.token, user);
}

// Crea el enlace para habilitar un celular de reparto. La clave va después
// del # para que no quede en ningún registro.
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

// Guarda el código que eligió el administrador, confirmado con la contraseña.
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

// Primera vez: elige el email y la contraseña con el enlace de un solo uso.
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

// Cambia el email o la contraseña con los que se ingresa a la app.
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

// Vuelve a la sesión común sin pedir la contraseña de nuevo.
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
  // Ubicación del domicilio (opcional; null en clientes sin ubicación).
  lat?: number | null;
  lng?: number | null;
  // Foto de la casa (Cloudinary); null si todavía no tiene.
  photoUrl?: string | null;
};

export type ProductSaleApi = {
  productId: string;
  name: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
};

// Envases vacíos que devuelve el cliente en una compra.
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
  // Las ventas viejas no tienen número de boleta.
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
  // Clave de idempotencia: un UUID por intento de guardado. Si la
  // request se reintenta, el backend devuelve la venta ya creada.
  requestId?: string;
};

// Error de la API de ventas: `message` es el código interno y
// `detalle` es el mensaje en texto que devolvió el backend.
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

// Todas las visitas y ventas del sistema. Disponible para cualquier
// rol autenticado (nueva política de permisos 2026-11-15); se conserva
// el manejo de 403 como red de seguridad.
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
    // Compatibilidad con respuestas viejas que no traen `codigo`.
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

// Actualizar una visita que todavía no tiene compra registrada.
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

/* =============================================
   STOCK
   ============================================= */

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

// El backend responde 201 (creado) o 200 + yaAplicado (duplicado
// idempotente por solicitudId). Los errores traen el detalle en
// `message` o, si falló express-validator, en `errors[0].msg`.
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

/* =============================================
   CUENTAS — movimientos de deuda / pago
   ============================================= */

export type AccountMovementType = "deuda" | "pago" | "venta-cobrada";

export type AccountPaymentMethod = "efectivo" | "transferencia";

// Forma en que el backend (mongoose) devuelve un movimiento de cuenta.
// Difiere del tipo local `MovimientoCuenta` de ventasStorage.ts: trae
// `_id` (no `id`), `claveUnica`, `usuarioId` y timestamps.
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

// Cuerpo de POST /cuentas. `claveUnica` es la clave de idempotencia:
// el mismo intento de pago debe reenviarla siempre idéntica.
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

// Error de la API de cuentas. `codigo` identifica el tipo de fallo y
// `detalle` es el mensaje que devolvió el backend. `movimiento` sólo
// viene en un conflicto 409 (null si el backend no pudo recuperarlo).
//
// Códigos:
// - CONEXION: la request ni siquiera llegó / no hubo respuesta.
// - SIN-CONFIRMACION: 5xx (el servidor falló: no hay confirmación).
// - CLAVE-UNICA-CONFLICTO: 409 (misma clave con contenido distinto).
// - VALIDACION: 400 (datos rechazados: no se guardó nada).
// - SIN-SESION: 401 · SIN-PERMISO: 403 · ERROR-SERVIDOR: resto.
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

// GET /cuentas/cliente/:clienteId → lista completa de movimientos
// (sin limit: el saldo se calcula con la lista entera).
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

// POST /cuentas — registra un movimiento. 201 (creado) y 200 +
// yaAplicado (duplicado idempotente con la misma clave) son ÉXITO:
// en ambos casos el backend confirma con el `movimiento`. Cualquier
// otra respuesta se lanza como ErrorCuentas con el código correspondiente.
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

  // Conflicto de idempotencia: misma clave con contenido distinto.
  // `movimiento` trae el documento existente para poder compararlo.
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

  // 5xx: el servidor falló. No hay confirmación de guardado (pudo
  // haberse guardado o no): el llamador debe tratarlo como pendiente.
  if (response.status >= 500) {
    throw new ErrorAccounts(
      "SIN-CONFIRMACION",
      dataResp?.message ??
        "El servidor falló: no se recibió confirmación del pago.",
    );
  }

  throw new ErrorAccounts("ERROR-SERVIDOR", dataResp?.message);
}

// GET /cuentas — TODOS los movimientos de cuenta. El backend devuelve la
// lista completa cuando no se envía `limit` (sin paginación), por eso no
// se envía ningún parámetro: el saldo se calcula con la lista entera.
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

// ---------------------------------------------------------------------
// Repartos (P0-1): reparto activo y cierres en MongoDB (`/repartos`).
// ---------------------------------------------------------------------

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
  // Deudas de otros días cobradas durante el reparto (ya en collectedToday).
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

// Cierre con la misma forma que el historial local `agua-y-soda-repartos`.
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

// Error de la API de repartos. `codigo` identifica el tipo de fallo;
// `reparto` sólo viene en un 409 (lo que realmente quedó guardado).
//
// Códigos:
// - CONEXION: la request no llegó / no hubo respuesta.
// - SIN-CONFIRMACION: 5xx (pudo haberse guardado o no).
// - REPARTO-ACTIVO-EXISTENTE · REVISION-DESACTUALIZADA ·
//   REPARTO-FINALIZADO · CIERRE-CONFLICTO · CLAVE-UNICA-CONFLICTO: 409.
// - VALIDACION: 400 · SIN-SESION: 401 · SIN-PERMISO: 403 ·
//   NO-ENCONTRADO: 404 · ERROR-SERVIDOR: resto.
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

// GET /repartos/activo → reparto activo o null.
export async function getDeliveryActive(): Promise<DeliveryApi | null> {
  const { status, body } = await requestDelivery("/deliveries/active");

  if (status === 200 && body && "delivery" in body) {
    return body.delivery ?? null;
  }

  throw errorOfDelivery(status, body);
}

// POST /repartos — crea el reparto activo. 201 y 200 + yaAplicado
// (misma clave) son éxito.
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

// PATCH /repartos/:id — guarda el reparto activo (con revisión).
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

// POST /repartos/:id/finalizar — idempotente (200 + yaAplicado si ya
// estaba cerrado con el mismo contenido).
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

// GET /repartos — cierres históricos (forma del historial local). Se pide
// el máximo: sin `limit` el servidor devuelve sólo los últimos 100.
export async function getClosingsDelivery(): Promise<DeliveryClosingApi[]> {
  const { status, body } = await requestDelivery("/deliveries?limit=1000");

  if (status === 200 && Array.isArray(body?.closings)) {
    return body.closings;
  }

  throw errorOfDelivery(status, body);
}

/* =============================================
   GPS del camión
   ============================================= */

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

// Guarda una posición en el reparto activo. Errores: SIN-SESION,
// REPARTO-NO-ACTIVO (no hay reparto activo), CONEXION, ERROR-SERVIDOR.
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

// Recorrido del reparto activo: la posición más nueva va al final.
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

// Guarda el conjunto completo de precios especiales de un cliente
// (productId -> precio). Errores: SIN-SESION, CLIENTE-NO-ENCONTRADO,
// CONEXION, ERROR-SERVIDOR.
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

// Recorrido de GPS de un reparto cualquiera (por ejemplo uno ya terminado,
// para el historial). La clave es la clave única del reparto (el id de su
// cierre). Errores: SIN-SESION, CONEXION, ERROR-SERVIDOR.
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

// Guarda la ubicación de un cliente (lat y lng van juntas).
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

// Sube (o reemplaza) la foto de la casa de un cliente y devuelve su
// dirección. Errores: SIN-SESION, CLIENTE-NO-ENCONTRADO, IMAGEN-INVALIDA,
// CONEXION, ERROR-SERVIDOR.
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

// Quita la foto de la casa de un cliente.
export async function removePhotoClient(id: string): Promise<void> {
  const { status } = await requestJson(`${API_URL}/clients/${id}/photo`, {
    method: "DELETE",
  });

  if (status === 200) return;
  if (status === 401) throw new Error("SIN-SESION");
  if (status === 404) throw new Error("CLIENTE-NO-ENCONTRADO");

  throw new Error("ERROR-SERVIDOR");
}
