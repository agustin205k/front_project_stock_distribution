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

export type OrderByDay = Record<DayWeek, string[]>;

export function orderEmpty(): OrderByDay {
  return Object.fromEntries(
    DAYS_OF__WEEK.map((day) => [day, [] as string[]]),
  ) as OrderByDay;
}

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

export const DAYS_BASE: DayWeek[] = [
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
];

export const DAYS_OPTIONAL: DayWeek[] = ["Lunes", "Domingo"];

export const KEY_DAYS_CREATED = "agua-y-soda-dias-creados";

export const KEY_DAYS_REMOVED = "agua-y-soda-dias-quitados";

export const EVENT_DAYS_CREATED = "agua-y-soda-dias-creados-cambio";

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
  }
}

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
  }
}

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
