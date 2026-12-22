// Proveedores, compras, caja y gastos guardan los importes en centavos enteros; en
// pantalla se usan pesos.
export function toCents(pesos: string): number {
  return Math.round(Number(pesos) * 100);
}

export function formatCents(cents: number): string {
  // "|| 0" evita que un cero negativo se muestre como "-$ 0".
  return (cents / 100 || 0).toLocaleString("es-AR", {
    style: "currency",
    currency: "ARS",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
}

export function formatDay(date: string): string {
  return new Date(date).toLocaleDateString("es-AR", {
    timeZone: "America/Argentina/Buenos_Aires",
  });
}

export function formatPesos(pesos: number): string {
  return formatCents(Math.round(pesos * 100));
}

export function formatDateTime(date: string): string {
  return new Date(date).toLocaleString("es-AR", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Argentina/Buenos_Aires",
  });
}
