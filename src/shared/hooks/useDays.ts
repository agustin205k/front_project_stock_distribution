import { useMemo, useSyncExternalStore } from "react";
import {
  KEY_DAYS_CREATED,
  KEY_DAYS_REMOVED,
  DAYS_OF__WEEK,
  EVENT_DAYS_CREATED,
  combineDays,
  createDay,
  readDaysCreated,
  readDaysRemoved,
  removeDay,
  type DayWeek,
} from "../utils/days";

function subscribe(notify: () => void): () => void {
  window.addEventListener("storage", notify);
  window.addEventListener(EVENT_DAYS_CREATED, notify);

  return () => {
    window.removeEventListener("storage", notify);
    window.removeEventListener(EVENT_DAYS_CREATED, notify);
  };
}

// Lo guardado, tal cual (un texto): así el valor es estable mientras no
// cambie y React sólo vuelve a dibujar cuando se crea un día.
function instant(): string {
  try {
    return `${localStorage.getItem(KEY_DAYS_CREATED) ?? ""}|${localStorage.getItem(KEY_DAYS_REMOVED) ?? ""}`;
  } catch {
    return "";
  }
}

// Días de reparto disponibles en esta pantalla y los que todavía se pueden
// crear. `enUso` suma días que ya tienen datos aunque no se hayan creado
// en este dispositivo (por ejemplo, un cliente cargado con "Lunes").
export function useDays(inUse: readonly string[] = []): {
  days: DayWeek[];
  // Los que se pueden crear todavía y los que se crearon (y se pueden quitar).
  missing: DayWeek[];
  // Los días activos (todos se pueden quitar).
  created: DayWeek[];
  create: (day: DayWeek) => void;
  remove: (day: DayWeek) => void;
} {
  const raw = useSyncExternalStore(subscribe, instant, () => "");
  const inUseKey = inUse.join("|");

  const days = useMemo(() => {
    const [createdRaw = "", removedRaw = ""] = raw.split("|");

    return combineDays(
      readDaysCreated(createdRaw),
      inUseKey ? inUseKey.split("|") : [],
      readDaysRemoved(removedRaw),
    );
  }, [raw, inUseKey]);

  const missing = useMemo(
    () => DAYS_OF__WEEK.filter((day) => !days.includes(day)),
    [days],
  );

  const created = days;

  return { days, missing, created, create: createDay, remove: removeDay };
}
