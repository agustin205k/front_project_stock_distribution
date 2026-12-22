import type { ReturnedContainers } from "../api/api";
import { chooseDrawing, type KeyDrawing } from "./drawings";

export type ContainerField = keyof ReturnedContainers;

const FIELD_OF_DRAWING: Partial<Record<KeyDrawing, ContainerField>> = {
  soda: "sodaContainers",
  bidon12: "containers12L",
  bidon20: "containers20L",
};

export const CONTAINERS: Array<{
  field: ContainerField;
  name: string;
  drawing: KeyDrawing;
}> = [
  { field: "sodaContainers", name: "Sifón de soda", drawing: "soda" },
  { field: "containers12L", name: "Bidón de 12 L", drawing: "bidon12" },
  { field: "containers20L", name: "Bidón de 20 L", drawing: "bidon20" },
];

// Envase retornable de un producto (null si no lleva). Misma regla que el
// servidor: primero el dibujo elegido y, si no tiene, el nombre.
export function containerOf(
  asset: KeyDrawing | null,
  name: string,
): ContainerField | null {
  return FIELD_OF_DRAWING[asset ?? chooseDrawing(name)] ?? null;
}
