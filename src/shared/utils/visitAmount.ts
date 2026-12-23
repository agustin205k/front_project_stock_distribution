type VisitWithAmounts = {
  quantities?: Record<string, number>;
  subtotals?: Record<string, number>;
  total?: number;
};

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
