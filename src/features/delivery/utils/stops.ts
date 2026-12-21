// Paradas del reparto para el mapa: quién va primero, en qué estado está
// cada una y cómo ordenar el recorrido por cercanía. Sólo lee datos: el
// que guarda el orden es quien llama (Ventas).

import type { Stop } from "../components/StopsMap";
import { DAYS_OF__WEEK, type DayWeek } from "../../../shared/utils/days";
import type { Location } from "../../clients/components/LocationPicker";

// Planta (Tafí Viejo): punto de salida cuando no hay otra referencia.
export const PLANT: Location = [-26.74, -65.256];

const ORDER_CLIENTS_KEY = "agua-y-soda-orden-clientes";
const STAGE_KEY = "agua-y-soda-reparto-stage";
const DAY_KEY = "agua-y-soda-reparto-dia";
const DATE_KEY = "agua-y-soda-reparto-fecha";

export const DAYS_OF_DELIVERY = DAYS_OF__WEEK;

export type DayOfDelivery = DayWeek;

type VisitStatus = "compro" | "no-compro" | "no-domicilio" | "repasar";

type ClientBasico = {
  id: string | number;
  name: string;
  address: string;
  usualDay: string;
};

type VisitBasica = {
  clientId: string | number;
  date: string;
  status: VisitStatus;
  deliverySignature?: string;
};

// Orden del recorrido que se arma en Ventas y en Clientes (sólo lectura).
export function orderSavedOfDay(day: string): string[] {
  try {
    const saved = JSON.parse(
      localStorage.getItem(ORDER_CLIENTS_KEY) ?? "{}",
    ) as Record<string, unknown>;
    const ids = saved[day];

    return Array.isArray(ids) ? ids.map(String) : [];
  } catch {
    return [];
  }
}

// Día y fecha del reparto que está en curso en este dispositivo, o null si
// no hay ninguno (usa los mismos datos que ya guarda la pantalla Reparto).
export function deliveryInProgress(): { day: DayOfDelivery; date: string } | null {
  try {
    const stage = localStorage.getItem(STAGE_KEY);
    const day = localStorage.getItem(DAY_KEY);
    const date = localStorage.getItem(DATE_KEY);
    const inProgress =
      stage === "salida" ||
      stage === "visitas" ||
      stage === "llegada" ||
      stage === "reporte";

    if (!inProgress || !date) return null;
    if (!DAYS_OF_DELIVERY.includes(day as DayOfDelivery)) return null;

    return { day: day as DayOfDelivery, date };
  } catch {
    return null;
  }
}

const SPECIAL_KEY = "agua-y-soda-reparto-especiales";

// Clientes especiales (de otro día) que se agregaron al recorrido de un
// reparto. Se guardan por firma de reparto, así un reparto nuevo arranca
// sin ninguno. Sólo se agrega o quita el reparto indicado; los demás
// quedan como estaban.
function readAllSpecial(): Record<string, string[]> {
  try {
    const saved = JSON.parse(
      localStorage.getItem(SPECIAL_KEY) ?? "{}",
    ) as Record<string, unknown>;
    const result: Record<string, string[]> = {};

    for (const [signature, ids] of Object.entries(saved)) {
      if (Array.isArray(ids)) result[signature] = ids.map(String);
    }

    return result;
  } catch {
    return {};
  }
}

export function readSpecial(signature: string): string[] {
  return signature ? (readAllSpecial()[signature] ?? []) : [];
}

export function changeSpecial(
  signature: string,
  clientId: string,
  add: boolean,
): void {
  if (!signature) return;

  try {
    const all = readAllSpecial();
    const current = all[signature] ?? [];
    const fresh = add
      ? [...current.filter((id) => id !== clientId), clientId]
      : current.filter((id) => id !== clientId);

    localStorage.setItem(
      SPECIAL_KEY,
      JSON.stringify({ ...all, [signature]: fresh }),
    );
  } catch {
    // Sin localStorage el cliente igual aparece cuando tenga una visita.
  }
}

type DataStops = {
  clients: ClientBasico[];
  visitas: VisitBasica[];
  locations: Record<string, Location>;
  day: string;
  date: string;
  // Si se indica, sólo cuentan las visitas de ese reparto (un reparto
  // nuevo del mismo día no hereda las visitas del anterior).
  signature?: string;
  // Clientes de otro día que se agregaron a este recorrido.
  extras?: string[];
  // Foto de la casa de cada cliente (por id), si la tiene.
  photos?: Record<string, string>;
  order: string[];
};

// Paradas del día: los clientes cuyo día habitual es `dia`, más cualquiera
// que tenga una visita registrada en `fecha` (clientes especiales). El
// número de cada parada sigue el orden guardado del recorrido.
export function buildStops({
  clients,
  visits,
  locations,
  day,
  date,
  signature,
  extras = [],
  photos = {},
  order,
}: DataStops): Stop[] {
  const visitsOfDate = visits.filter(
    (visit) =>
      visit.date === date &&
      (signature === undefined || visit.deliverySignature === signature),
  );

  function statusOf(clientId: string): Stop["estado"] {
    const statuses = visitsOfDate
      .filter((visit) => String(visit.clientId) === clientId)
      .map((visit) => visit.status);

    if (statuses.includes("compro")) return "entregado";
    if (statuses.includes("repasar")) return "repasar";
    if (statuses.includes("no-compro") || statuses.includes("no-domicilio")) {
      return "no-compra";
    }

    return "pendiente";
  }

  const stops: Stop[] = clients
    .filter(
      (client) =>
        client.usualDay === day ||
        extras.includes(String(client.id)) ||
        visitsOfDate.some(
          (visit) => String(visit.clientId) === String(client.id),
        ),
    )
    .sort((a, b) => {
      const positionA = order.indexOf(String(a.id));
      const positionB = order.indexOf(String(b.id));

      if (positionA === -1 && positionB === -1) {
        return a.name.localeCompare(b.name);
      }
      if (positionA === -1) return 1;
      if (positionB === -1) return -1;

      return positionA - positionB;
    })
    .map((client, index) => ({
      id: String(client.id),
      number: index + 1,
      name: client.name,
      address: client.address,
      status: statusOf(String(client.id)),
      position: locations[String(client.id)] ?? null,
      photoUrl: photos[String(client.id)],
    }));

  // La próxima parada es la primera que todavía no se atendió.
  const next = stops.find((stop) => stop.status === "pendiente");

  if (next) next.next = true;

  return stops;
}

type VisitHistory = VisitBasica & { _id?: string };

// Cuántos metros alrededor de un cliente cuentan como "el camión pasó".
const RADIUS_STEP_GPS_M = 60;

// Distancia real en metros entre dos puntos (fórmula de haversine).
function metersBetween(a: Location, b: Location): number {
  const earthRadius = 6371000;
  const rad = (degrees: number) => (degrees * Math.PI) / 180;
  const dLat = rad(b[0] - a[0]);
  const dLng = rad(b[1] - a[1]);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLng / 2) ** 2;

  return 2 * earthRadius * Math.asin(Math.sqrt(h));
}

type DataStopsHistory = {
  clients: ClientBasico[];
  // Visitas de ese reparto (ya filtradas por fecha y reparto).
  visitas: VisitHistory[];
  locations: Record<string, Location>;
  day: string;
  // Puntos por los que pasó el camión (vacío si no hay recorrido de GPS).
  positions: Location[];
  // Foto de la casa de cada cliente (por id), si la tiene.
  photos?: Record<string, string>;
};

// Paradas de un reparto ya hecho: los clientes visitados van primero,
// numerados en el orden en que se los visitó (la hora sale del _id de la
// visita); después los del día que no se visitaron. "pendiente" acá
// significa que no se visitó.
export function buildStopsHistory({
  clients,
  visits,
  locations,
  day,
  positions,
  photos = {},
}: DataStopsHistory): Stop[] {
  const sorted = [...visits].sort((a, b) =>
    String(a._id ?? "").localeCompare(String(b._id ?? "")),
  );

  const orderOfVisit: string[] = [];

  for (const visit of sorted) {
    const id = String(visit.clientId);

    if (!orderOfVisit.includes(id)) orderOfVisit.push(id);
  }

  function statusOf(clientId: string): Stop["estado"] {
    const statuses = visits
      .filter((visit) => String(visit.clientId) === clientId)
      .map((visit) => visit.status);

    if (statuses.includes("compro")) return "entregado";
    if (statuses.includes("repasar")) return "repasar";
    if (statuses.includes("no-compro") || statuses.includes("no-domicilio")) {
      return "no-compra";
    }

    return "pendiente";
  }

  return clients
    .filter(
      (client) =>
        client.usualDay === day ||
        orderOfVisit.includes(String(client.id)),
    )
    .sort((a, b) => {
      const positionA = orderOfVisit.indexOf(String(a.id));
      const positionB = orderOfVisit.indexOf(String(b.id));

      if (positionA === -1 && positionB === -1) {
        return a.name.localeCompare(b.name);
      }
      if (positionA === -1) return 1;
      if (positionB === -1) return -1;

      return positionA - positionB;
    })
    .map((client, index) => {
      const position = locations[String(client.id)] ?? null;

      return {
        id: String(client.id),
        number: index + 1,
        name: client.name,
        address: client.address,
        status: statusOf(String(client.id)),
        position,
        photoUrl: photos[String(client.id)],
        stepGps:
          positions.length > 0 && position !== null
            ? positions.some(
                (point) => metersBetween(point, position) <= RADIUS_STEP_GPS_M,
              )
            : undefined,
      };
    });
}

// Distancia aproximada (misma cuenta que la demo; sirve para comparar
// cuál queda más cerca, no para medir kilómetros).
function distance(a: Location, b: Location): number {
  return Math.hypot(a[0] - b[0], (a[1] - b[1]) * 0.893);
}

// Ordena siempre hacia el cliente más cercano al anterior. Los que no
// tienen ubicación quedan al final, en su orden actual.
function nearestNeighbor(
  stops: Stop[],
  from: Location,
): { sorted: Stop[]; last: Location } {
  const withPosition = stops.filter((stop) => stop.position !== null);
  const noPosition = stops.filter((stop) => stop.position === null);
  const sorted: Stop[] = [];
  let current = from;

  while (withPosition.length > 0) {
    withPosition.sort(
      (a, b) =>
        distance(current, a.position as Location) -
        distance(current, b.position as Location),
    );

    const chosen = withPosition.shift() as Stop;

    sorted.push(chosen);
    current = chosen.position as Location;
  }

  return { sorted: [...sorted, ...noPosition], last: current };
}

// Nuevo orden del recorrido (ids de cliente): primero lo que ya se atendió
// (queda como estaba), después las pendientes de la más cercana a la más
// lejana a partir de `inicio`, y al final las que hay que volver a pasar.
export function sortByProximity(
  stops: Stop[],
  start: Location,
): string[] {
  const served = stops.filter(
    (stop) => stop.status === "entregado" || stop.status === "no-compra",
  );
  const pending = stops.filter((stop) => stop.status === "pendiente");
  const review = stops.filter((stop) => stop.status === "repasar");

  const first = nearestNeighbor(pending, start);
  const last = nearestNeighbor(review, first.last);

  return [...served, ...first.sorted, ...last.sorted].map(
    (stop) => stop.id,
  );
}
