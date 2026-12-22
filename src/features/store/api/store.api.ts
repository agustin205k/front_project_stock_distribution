import { API_URL } from "../../../shared/api/api";
import { errorMessage } from "../../../shared/api/request";

export type StoreProduct = {
  _id: string;
  name: string;
  price: number;
  asset?: string;
  imageUrl?: string;
};

export type StorePayment = "EFECTIVO" | "TRANSFERENCIA";

export type StoreOrderInput = {
  customerName: string;
  customerPhone: string;
  address: string;
  lat?: number;
  lng?: number;
  note?: string;
  paymentMethod: StorePayment;
  items: Array<{ product: string; quantity: number }>;
};

// La tienda es pública: no manda la sesión ni redirige al ingreso.
async function storeRequest<T>(path: string, options?: RequestInit): Promise<T> {
  let response: Response;

  try {
    response = await fetch(`${API_URL}/store${path}`, options);
  } catch {
    throw new Error("No se pudo conectar. Revisá tu conexión y probá de nuevo.");
  }

  const data: unknown = await response.json().catch(() => null);

  if (!response.ok) throw new Error(errorMessage(data));

  return data as T;
}

export function getStoreProducts(): Promise<StoreProduct[]> {
  return storeRequest("/products");
}

export function createStoreOrder(input: StoreOrderInput): Promise<unknown> {
  return storeRequest("/orders", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
}
