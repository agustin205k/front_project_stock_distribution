import { sendGpsPosition } from "../../../shared/api/api";

export type StatusGps =
  | "apagado"
  | "buscando"
  | "enviando"
  | "sin-permiso"
  | "sin-reparto"
  | "error";

const KEY_ON = "agua-y-soda-gps-emite";

const INTERVAL_MIN_MS = 10_000;
const DISTANCE_MIN_M = 15;
const HEARTBEAT_MS = 60_000;
const PRECISION_MAX_M = 200;

let status: StatusGps = "apagado";
let idWatch: number | null = null;
let lastEnviada: { lat: number; lng: number; t: number } | null = null;
let sending = false;
let lockScreen: WakeLockSentinel | null = null;

const listeners = new Set<() => void>();

function changeStatus(fresh: StatusGps): void {
  if (status === fresh) return;

  status = fresh;
  listeners.forEach((listener) => listener());
}

export function statusGps(): StatusGps {
  return status;
}

export function subscribeGps(listener: () => void): () => void {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

export function gpsAvailable(): boolean {
  return typeof navigator !== "undefined" && "geolocation" in navigator;
}

function meters(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const radius = 6371000;
  const rad = (degrees: number) => (degrees * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;

  return 2 * radius * Math.asin(Math.sqrt(h));
}

async function requestLockScreen(): Promise<void> {
  try {
    if (
      idWatch !== null &&
      document.visibilityState === "visible" &&
      navigator.wakeLock
    ) {
      lockScreen = await navigator.wakeLock.request("screen");
    }
  } catch {
  }
}

function onReturnAVer(): void {
  if (document.visibilityState === "visible") {
    void requestLockScreen();
  }
}

async function onReceivePosition(position: GeolocationPosition): Promise<void> {
  const { latitude, longitude, accuracy, speed } = position.coords;
  const now = Date.now();

  if (accuracy > PRECISION_MAX_M && lastEnviada) return;
  if (sending) return;

  const point = { lat: latitude, lng: longitude };
  const fromLast = lastEnviada ? now - lastEnviada.t : Infinity;

  const hasQueSend =
    lastEnviada === null ||
    fromLast >= HEARTBEAT_MS ||
    (fromLast >= INTERVAL_MIN_MS &&
      meters(lastEnviada, point) >= DISTANCE_MIN_M);

  if (!hasQueSend) return;

  sending = true;

  try {
    await sendGpsPosition({
      lat: Number(latitude.toFixed(6)),
      lng: Number(longitude.toFixed(6)),
      precision: Math.round(accuracy),
      speed:
        speed !== null && speed >= 0 ? Number((speed * 3.6).toFixed(1)) : null,
      recordedAt: new Date(position.timestamp).toISOString(),
    });

    lastEnviada = { ...point, t: now };
    changeStatus("enviando");
  } catch (error) {
    const message = error instanceof Error ? error.message : "";

    if (message === "REPARTO-NO-ACTIVO") {
      turnOffGps();
      changeStatus("sin-reparto");
    } else if (message === "SIN-SESION") {
      turnOffGps();
    } else {
      changeStatus("error");
    }
  } finally {
    sending = false;
  }
}

function onFail(error: GeolocationPositionError): void {
  if (error.code === error.PERMISSION_DENIED) {
    turnOffGps();
    changeStatus("sin-permiso");
    return;
  }

  changeStatus("buscando");
}

function start(): void {
  if (idWatch !== null || !gpsAvailable()) return;

  changeStatus("buscando");

  idWatch = navigator.geolocation.watchPosition(
    (position) => {
      void onReceivePosition(position);
    },
    onFail,
    { enableHighAccuracy: true, maximumAge: 5000, timeout: 30000 },
  );

  document.addEventListener("visibilitychange", onReturnAVer);
  void requestLockScreen();
}

export function turnOnGps(): void {
  if (!gpsAvailable()) return;

  try {
    localStorage.setItem(KEY_ON, "1");
  } catch {
  }

  lastEnviada = null;
  start();
}

export function turnOffGps(): void {
  if (idWatch !== null) {
    navigator.geolocation.clearWatch(idWatch);
    idWatch = null;
  }

  document.removeEventListener("visibilitychange", onReturnAVer);
  void lockScreen?.release().catch(() => undefined);
  lockScreen = null;

  try {
    localStorage.removeItem(KEY_ON);
  } catch {
  }

  changeStatus("apagado");
}

export function resumeGpsSiCorresponde(): void {
  try {
    if (localStorage.getItem(KEY_ON) === "1") {
      start();
    }
  } catch {
  }
}
