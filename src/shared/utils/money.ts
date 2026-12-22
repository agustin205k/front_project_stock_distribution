// Proveedores y compras guardan los importes en centavos enteros; en
// pantalla se usan pesos.
export function toCents(pesos: string): number {
  return Math.round(Number(pesos) * 100);
}

export function formatCents(cents: number): string {
  return (cents / 100).toLocaleString("es-AR", {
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
