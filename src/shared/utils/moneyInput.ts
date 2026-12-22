// "30000.5" → "30.000,5"
export function showMoney(value: string): string {
  if (!value) return "";

  const [whole = "", cents] = value.split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+$)/g, ".");

  return cents === undefined ? grouped : `${grouped},${cents}`;
}

// Lo escrito ("30.0000") → "300000". `previous` es lo que se veía antes: un
// punto recién escrito al final es el decimal de los teclados sin coma.
export function cleanMoney(text: string, previous: string): string {
  const isDecimalPoint = text === `${previous}.` && !previous.includes(",");
  const normalized = isDecimalPoint ? `${previous},` : text;
  const comma = normalized.indexOf(",");
  const whole = (comma < 0 ? normalized : normalized.slice(0, comma))
    .replace(/\D/g, "")
    .replace(/^0+(?=\d)/, "")
    .slice(0, 10);

  if (comma < 0) return whole;

  const cents = normalized.slice(comma + 1).replace(/\D/g, "").slice(0, 2);

  return `${whole || "0"}.${cents}`;
}
