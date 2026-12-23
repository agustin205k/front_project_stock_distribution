import {
  ErrorDelivery,
  createDeliveryApi,
  finishDeliveryApi,
  getUser,
  saveDeliveryApi,
  getDeliveryActive,
  type Day,
  type FinishDeliveryData,
  type DeliveryStageGuardable,
  type DeliveryItemApi,
  type DeliveryApi,
} from "../../../shared/api/api";

const DELIVERY_KEY = "agua-y-soda-active-reparto";
const STAGE_KEY = "agua-y-soda-reparto-stage";
const DAY_KEY = "agua-y-soda-reparto-dia";
const DATE_KEY = "agua-y-soda-reparto-fecha";

const SYNC_KEY = "agua-y-soda-reparto-sync";
const BACKUP_KEY = "agua-y-soda-reparto-respaldo";

const STAGES_SAVABLE: string[] = ["salida", "visitas", "llegada", "reporte"];

type StatusSync = {
  uniqueKey: string;
  deliveryId: string | null;
  revision: number;
  changes: number;
  confirmed: number;
  closing: FinishDeliveryData | null;
};

type DeliveryLocal = {
  stage: string;
  day: Day;
  date: string;
  items: DeliveryItemApi[];
};

export type ResultSyncDelivery = {
  changeLocal: boolean;
  pendiente: boolean;
  noConnection: boolean;
  notice: string;
};

function dateLocalToday(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");

  return `${now.getFullYear()}-${month}-${day}`;
}

function readJson<T>(key: string): T | null {
  try {
    const saved = localStorage.getItem(key);

    return saved ? (JSON.parse(saved) as T) : null;
  } catch {
    return null;
  }
}

function readSync(): StatusSync | null {
  const data = readJson<Partial<StatusSync>>(SYNC_KEY);

  if (!data || typeof data.uniqueKey !== "string" || !data.uniqueKey) {
    return null;
  }

  return {
    uniqueKey: data.uniqueKey,
    deliveryId: typeof data.deliveryId === "string" ? data.deliveryId : null,
    revision: Number(data.revision) || 0,
    changes: Number(data.changes) || 0,
    confirmed: Number(data.confirmed) || 0,
    closing: data.closing ?? null,
  };
}

function saveSync(status: StatusSync): void {
  localStorage.setItem(SYNC_KEY, JSON.stringify(status));
}

function hasPending(status: StatusSync | null): boolean {
  return !!status && (status.closing !== null || status.changes !== status.confirmed);
}

function normalizeItem(item: Partial<DeliveryItemApi>): DeliveryItemApi {
  return {
    productId: String(item.productId ?? ""),
    name: String(item.name ?? ""),
    price: Number(item.price) || 0,
    outgoing: Number(item.outgoing) || 0,
    returnedFull: Number(item.returnedFull) || 0,
    returnedEmpty: Number(item.returnedEmpty) || 0,
  };
}

function readLocal(): DeliveryLocal {
  const data = readJson<unknown>(DELIVERY_KEY);
  const list =
    Array.isArray(data) ? data
    : data && typeof data === "object" && Array.isArray((data as { items?: unknown }).items)
      ? (data as { items: unknown[] }).items
      : [];

  return {
    stage: localStorage.getItem(STAGE_KEY) ?? "inicio",
    day: (localStorage.getItem(DAY_KEY) as Day | null) ?? "Martes",
    date: localStorage.getItem(DATE_KEY) ?? dateLocalToday(),
    items: list.map((item) => normalizeItem(item as Partial<DeliveryItemApi>)),
  };
}

function backup(reason: string, content: unknown): void {
  const list = readJson<unknown[]>(BACKUP_KEY) ?? [];

  try {
    localStorage.setItem(
      BACKUP_KEY,
      JSON.stringify([
        ...list,
        { reason, date: new Date().toISOString(), content },
      ]),
    );
  } catch {
  }
}

function adopt(delivery: DeliveryApi): void {
  localStorage.setItem(
    DELIVERY_KEY,
    JSON.stringify(delivery.items.map(normalizeItem)),
  );
  localStorage.setItem(STAGE_KEY, delivery.stage);
  localStorage.setItem(DAY_KEY, delivery.day);
  localStorage.setItem(DATE_KEY, delivery.date);

  saveSync({
    uniqueKey: delivery.uniqueKey,
    deliveryId: delivery._id,
    revision: delivery.revision,
    changes: 0,
    confirmed: 0,
    closing: null,
  });
}

function codeOf(error: unknown): string {
  return error instanceof ErrorDelivery ? error.message : "DESCONOCIDO";
}

function resultEmpty(): ResultSyncDelivery {
  return { changeLocal: false, pendiente: false, noConnection: false, notice: "" };
}

function fail(
  res: ResultSyncDelivery,
  error: unknown,
): ResultSyncDelivery {
  const code = codeOf(error);

  res.pendiente = hasPending(readSync());

  if (code === "CONEXION" || code === "SIN-CONFIRMACION") {
    res.noConnection = true;
  } else if (code === "SIN-SESION") {
    res.notice =
      "Tu sesión venció: iniciá sesión de nuevo para guardar el reparto en el servidor.";
  } else if (code === "SIN-PERMISO") {
    res.notice = "No tenés permisos para guardar el reparto en el servidor.";
  } else {
    res.notice =
      error instanceof ErrorDelivery && error.detail
        ? error.detail
        : "No se pudo guardar el reparto en el servidor.";
  }

  return res;
}

async function uploadClosing(
  sync: StatusSync,
  local: DeliveryLocal,
  active: DeliveryApi | null,
  res: ResultSyncDelivery,
): Promise<ResultSyncDelivery> {
  const closing = sync.closing as FinishDeliveryData;

  try {
    let id = sync.deliveryId;
    let revision = sync.revision;

    if (!id) {
      if (active && active.uniqueKey !== sync.uniqueKey) {
        throw new ErrorDelivery(
          "REPARTO-ACTIVO-EXISTENTE",
          undefined,
          active,
        );
      }

      const created = await createDeliveryApi({
        uniqueKey: sync.uniqueKey,
        stage: "reporte",
        date: local.date,
        day: local.day,
        items: local.items,
        employee: getUser()?.email,
      });

      id = created.delivery._id;
      revision = created.delivery.revision;
      saveSync({ ...sync, deliveryId: id, revision });
    }

    const finished = await finishDeliveryApi(id, closing);

    saveSync({
      ...(readSync() ?? sync),
      deliveryId: id,
      revision: finished.delivery.revision,
      closing: null,
      confirmed: sync.changes,
    });

    return res;
  } catch (error) {
    const code = codeOf(error);

    if (
      code === "CONEXION" ||
      code === "SIN-CONFIRMACION" ||
      code === "SIN-SESION" ||
      code === "SIN-PERMISO"
    ) {
      return fail(res, error);
    }

    backup(`cierre-no-aceptado:${code}`, { sync, closing, local });
    saveSync({ ...sync, closing: null, confirmed: sync.changes });

    res.notice =
      "El servidor no aceptó el cierre del reparto" +
      (error instanceof ErrorDelivery && error.detail
        ? `: ${error.detail}`
        : ".") +
      " El cierre quedó guardado en este dispositivo.";

    return res;
  }
}

async function run(depth: number): Promise<ResultSyncDelivery> {
  const res = resultEmpty();

  let active: DeliveryApi | null;

  try {
    active = await getDeliveryActive();
  } catch (error) {
    return fail(res, error);
  }

  const sync = readSync();
  const local = readLocal();
  const localActive =
    STAGES_SAVABLE.includes(local.stage) && local.items.length > 0;

  if (sync?.closing) {
    return await uploadClosing(sync, local, active, res);
  }

  if (active) {
    if (sync?.deliveryId === active._id) {
      if (sync.changes === sync.confirmed) {
        if (active.revision !== sync.revision) {
          adopt(active);
          res.changeLocal = true;
        }

        return res;
      }

      return await sendSaved(sync, local, res);
    }

    if (localActive && (!sync?.deliveryId || hasPending(sync))) {
      backup("reparto-local-no-subido", { sync, local });
      res.notice =
        "Ya había un reparto activo creado desde otro dispositivo: se cargó ese. Tu reparto local quedó respaldado en este dispositivo.";
    }

    adopt(active);
    res.changeLocal = true;

    return res;
  }

  if (!localActive) {
    return res;
  }

  const uniqueKey = sync?.uniqueKey ?? createKeyDelivery(local.date);
  const changesOnSend = sync?.changes ?? 1;

  if (!sync) {
    saveSync({
      uniqueKey,
      deliveryId: null,
      revision: 0,
      changes: changesOnSend,
      confirmed: 0,
      closing: null,
    });
  }

  try {
    const created = await createDeliveryApi({
      uniqueKey,
      stage: local.stage as DeliveryStageGuardable,
      date: local.date,
      day: local.day,
      items: local.items,
      employee: getUser()?.email,
    });

    if (created.delivery.status === "finalizado") {
      adopt(created.delivery);
      res.changeLocal = true;
      res.notice = "Este reparto ya estaba finalizado en el servidor.";

      return res;
    }

    const current = readSync();

    saveSync({
      uniqueKey,
      deliveryId: created.delivery._id,
      revision: created.delivery.revision,
      changes: current?.changes ?? changesOnSend,
      confirmed: created.alreadyApplied ? (current?.confirmed ?? 0) : changesOnSend,
      closing: current?.closing ?? null,
    });

    const after = readSync();

    if (created.alreadyApplied && depth < 2 && hasPending(after)) {
      return await run(depth + 1);
    }

    res.pendiente = hasPending(after);

    return res;
  } catch (error) {
    if (
      error instanceof ErrorDelivery &&
      error.message === "REPARTO-ACTIVO-EXISTENTE" &&
      error.delivery
    ) {
      backup("reparto-local-no-subido", { sync, local });
      adopt(error.delivery);
      res.changeLocal = true;
      res.notice =
        "Ya había un reparto activo creado desde otro dispositivo: se cargó ese. Tu reparto local quedó respaldado en este dispositivo.";

      return res;
    }

    return fail(res, error);
  }
}

async function sendSaved(
  sync: StatusSync,
  local: DeliveryLocal,
  res: ResultSyncDelivery,
): Promise<ResultSyncDelivery> {
  if (!sync.deliveryId || !STAGES_SAVABLE.includes(local.stage)) {
    saveSync({ ...sync, confirmed: sync.changes });

    return res;
  }

  const changesOnSend = sync.changes;

  try {
    const saved = await saveDeliveryApi(sync.deliveryId, {
      revision: sync.revision,
      stage: local.stage as DeliveryStageGuardable,
      date: local.date,
      day: local.day,
      items: local.items,
    });

    const current = readSync() ?? sync;

    saveSync({
      ...current,
      revision: saved.revision,
      confirmed: changesOnSend,
    });

    res.pendiente = current.changes !== changesOnSend;

    return res;
  } catch (error) {
    if (error instanceof ErrorDelivery && error.delivery) {
      if (
        error.message === "REVISION-DESACTUALIZADA" ||
        error.message === "REPARTO-FINALIZADO"
      ) {
        backup(`descartado:${error.message}`, { sync, local });
        adopt(error.delivery);
        res.changeLocal = true;
        res.notice =
          error.message === "REPARTO-FINALIZADO"
            ? "Este reparto ya fue finalizado desde otro dispositivo. Tus últimos cambios quedaron respaldados en este dispositivo."
            : "El reparto se modificó desde otro dispositivo: se cargó la versión guardada. Tus últimos cambios quedaron respaldados en este dispositivo.";

        return res;
      }
    }

    return fail(res, error);
  }
}

export function createKeyDelivery(date: string): string {
  return `${date}-${crypto.randomUUID()}`;
}

function createKeyDeliveryNew(date: string): string {
  return `${date}-v2-${crypto.randomUUID()}`;
}

function jumpOfKey(key: string): string {
  return key.match(/-v2-([0-9a-f]{8})/i)?.[1] ?? "";
}

function buildSignature(
  items: Array<{ productId: string | number; outgoing: number }>,
  jump: string,
): string {
  const base = items
    .map((item) => `${String(item.productId)}:${item.outgoing}`)
    .sort()
    .join("|");

  if (!base) return "";

  return jump ? `${jump}|${base}` : base;
}

export function signatureOfDelivery(
  items: Array<{ productId: string | number; outgoing: number }>,
): string {
  return buildSignature(items, jumpOfKey(readSync()?.uniqueKey ?? ""));
}

export function signatureOfClosing(
  uniqueKey: string,
  items: Array<{ productId: string | number; outgoing: number }>,
): string {
  return buildSignature(items, jumpOfKey(uniqueKey));
}

export function startSyncDelivery(date: string): string {
  const uniqueKey = createKeyDeliveryNew(date);

  saveSync({
    uniqueKey,
    deliveryId: null,
    revision: 0,
    changes: 0,
    confirmed: 0,
    closing: null,
  });

  return uniqueKey;
}

export function uniqueKeyDelivery(): string | null {
  return readSync()?.uniqueKey ?? null;
}

export function markChangeDelivery(): void {
  const sync = readSync();

  if (!sync) {
    saveSync({
      uniqueKey: createKeyDelivery(readLocal().date),
      deliveryId: null,
      revision: 0,
      changes: 1,
      confirmed: 0,
      closing: null,
    });

    return;
  }

  saveSync({ ...sync, changes: sync.changes + 1 });
}

export function registerClosingPending(closing: FinishDeliveryData): void {
  const sync = readSync();

  if (!sync) {
    saveSync({
      uniqueKey: createKeyDelivery(readLocal().date),
      deliveryId: null,
      revision: 0,
      changes: 1,
      confirmed: 0,
      closing,
    });

    return;
  }

  saveSync({ ...sync, changes: sync.changes + 1, closing });
}

export function hasPendingDelivery(): boolean {
  return hasPending(readSync());
}

export function hasClosingPendingDelivery(): boolean {
  return readSync()?.closing != null;
}

export function forgetSyncDelivery(): void {
  localStorage.removeItem(SYNC_KEY);
}

let string: Promise<unknown> = Promise.resolve();

export function syncDelivery(): Promise<ResultSyncDelivery> {
  const execution = string.then(
    () => run(0),
    () => run(0),
  );

  string = execution.catch(() => undefined);

  return execution;
}
