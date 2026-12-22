// Días de la semana en los que se puede repartir. Se puede salir a repartir
// cualquier día (incluidos lunes y domingo); cada pantalla toma la lista de
// acá, así hay un solo lugar donde cambiarla.

export const DAYS_OF__WEEK = [
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
  "Domingo",
] as const;

export type DayWeek = (typeof DAYS_OF__WEEK)[number];

// Orden del recorrido: una lista de ids de cliente por cada día.
export type OrderByDay = Record<DayWeek, string[]>;

export function orderEmpty(): OrderByDay {
  return Object.fromEntries(
    DAYS_OF__WEEK.map((day) => [day, [] as string[]]),
  ) as OrderByDay;
}

// Arma el orden a partir de lo que haya guardado en el navegador. Los días
// que no estén (por ejemplo, un orden guardado cuando sólo había 5 días)
// quedan vacíos, y los ids se pasan a texto.
export function normalizeOrder(
  saved: Partial<Record<DayWeek, unknown[]>>,
): OrderByDay {
  const order = orderEmpty();

  for (const day of DAYS_OF__WEEK) {
    const ids = saved[day];

    order[day] = Array.isArray(ids) ? ids.map(String) : [];
  }

  return order;
}

// ---------- Días que se pueden crear ----------
// Por defecto se reparte de martes a sábado. Lunes y domingo no aparecen
// hasta que el usuario los crea con el botón "Crear día".

export const DAYS_BASE: DayWeek[] = [
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
];

export const DAYS_OPTIONAL: DayWeek[] = ["Lunes", "Domingo"];

// Dónde se guardan, en este navegador, los días creados.
export const KEY_DAYS_CREATED = "agua-y-soda-dias-creados";

// Dónde se guardan los días de siempre que se dieron de baja (cualquiera).
export const KEY_DAYS_REMOVED = "agua-y-soda-dias-quitados";

// Aviso interno para que las pantallas abiertas se actualicen al crear un día.
export const EVENT_DAYS_CREATED = "agua-y-soda-dias-creados-cambio";

// Días creados, a partir de lo guardado (texto JSON). Ignora cualquier
// valor que no sea uno de los días que se pueden crear.
export function readDaysCreated(raw: string): DayWeek[] {
  try {
    const list: unknown = JSON.parse(raw || "[]");

    return Array.isArray(list)
      ? DAYS_OPTIONAL.filter((day) => list.includes(day))
      : [];
  } catch {
    return [];
  }
}

// Días dados de baja, a partir de lo guardado (texto JSON).
export function readDaysRemoved(raw: string): DayWeek[] {
  try {
    const list: unknown = JSON.parse(raw || "[]");

    return Array.isArray(list)
      ? DAYS_OF__WEEK.filter((day) => list.includes(day))
      : [];
  } catch {
    return [];
  }
}

function readRemovedSaved(): DayWeek[] {
  return readDaysRemoved(localStorage.getItem(KEY_DAYS_REMOVED) ?? "");
}

// Guarda un día nuevo (sólo se agrega; nunca se borra ni se reemplaza lo
// que ya había).
export function createDay(day: DayWeek): void {
  try {
    const removed = readRemovedSaved();

    if (removed.includes(day)) {
      localStorage.setItem(
        KEY_DAYS_REMOVED,
        JSON.stringify(removed.filter((removed) => removed !== day)),
      );
    }

    if (DAYS_OPTIONAL.includes(day)) {
      const current = readDaysCreated(
        localStorage.getItem(KEY_DAYS_CREATED) ?? "",
      );

      if (!current.includes(day)) {
        localStorage.setItem(
          KEY_DAYS_CREATED,
          JSON.stringify([...current, day]),
        );
      }
    }

    window.dispatchEvent(new Event(EVENT_DAYS_CREATED));
  } catch {
    // Sin localStorage no se puede recordar el día creado.
  }
}

// Quita un día creado. Sólo afecta a la lista de días de este navegador:
// no borra clientes, ventas ni repartos (por eso las pantallas sólo ofrecen
// quitar un día que nadie usa). Cualquier día se puede quitar y volver a
// crear.
export function removeDay(day: DayWeek): void {
  try {
    if (DAYS_OPTIONAL.includes(day)) {
      const current = readDaysCreated(
        localStorage.getItem(KEY_DAYS_CREATED) ?? "",
      );

      localStorage.setItem(
        KEY_DAYS_CREATED,
        JSON.stringify(current.filter((created) => created !== day)),
      );
    } else {
      const removed = readRemovedSaved();

      if (!removed.includes(day)) {
        localStorage.setItem(
          KEY_DAYS_REMOVED,
          JSON.stringify([...removed, day]),
        );
      }
    }

    window.dispatchEvent(new Event(EVENT_DAYS_CREATED));
  } catch {
    // Sin localStorage no se puede cambiar la lista.
  }
}

// Días activos, en orden de calendario: los de siempre, los creados y
// cualquiera que ya esté en uso (por ejemplo, un cliente con ese día).
export function combineDays(
  created: DayWeek[],
  inUse: readonly string[],
  removed: readonly string[] = [],
): DayWeek[] {
  const active = new Set<string>([
    ...[...DAYS_BASE, ...created].filter((day) => !removed.includes(day)),
    ...inUse,
  ]);

  return DAYS_OF__WEEK.filter((day) => active.has(day));
}
