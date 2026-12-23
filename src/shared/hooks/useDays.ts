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

function instant(): string {
  try {
    return `${localStorage.getItem(KEY_DAYS_CREATED) ?? ""}|${localStorage.getItem(KEY_DAYS_REMOVED) ?? ""}`;
  } catch {
    return "";
  }
}

export function useDays(inUse: readonly string[] = []): {
  days: DayWeek[];
  missing: DayWeek[];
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
