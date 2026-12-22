type VisitWithAmounts = {
  quantities?: Record<string, number>;
  // Lo realmente cobrado por producto (con precio especial si lo hubo).
  subtotals?: Record<string, number>;
  total?: number;
};

// Lo cobrado por un producto en una venta. Si la venta no guardó el detalle
// (ventas viejas) y tiene un solo producto, es el total de la venta; si no,
// cantidad por precio de lista.
export function amountOfProduct(
  visit: VisitWithAmounts,
  productId: string,
  listPrice: number,
): number {
  const quantity = Number(visit.quantities?.[productId]) || 0;

  if (quantity <= 0) return 0;

  const subtotal = visit.subtotals?.[productId];

  if (typeof subtotal === "number") return subtotal;

  const withQuantity = Object.values(visit.quantities ?? {}).filter(
    (value) => Number(value) > 0,
  );

  if (withQuantity.length === 1) return Number(visit.total) || 0;

  return quantity * listPrice;
}

// Precio por unidad que se cobró de verdad.
export function chargedUnitPrice(
  visit: VisitWithAmounts,
  productId: string,
  listPrice: number,
): number {
  const quantity = Number(visit.quantities?.[productId]) || 0;

  return quantity > 0
    ? amountOfProduct(visit, productId, listPrice) / quantity
    : listPrice;
}
