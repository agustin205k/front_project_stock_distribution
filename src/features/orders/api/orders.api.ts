import { request } from "../../../shared/api/request";

export const ORDER_PAYMENTS = {
  EFECTIVO: "Efectivo",
  TRANSFERENCIA: "Transferencia",
  FIADO: "Fiado",
};

export type OrderPayment = keyof typeof ORDER_PAYMENTS;
export type OrderStatus = "PENDIENTE" | "CONFIRMADO" | "ENTREGADO" | "ANULADO";

export type Order = {
  _id: string;
  client?: {
    _id: string;
    name: string;
    phone?: string;
    address?: string;
  } | null;
  customerName?: string;
  customerPhone?: string;
  address?: string;
  lat?: number;
  lng?: number;
  origin?: "TIENDA_WEB";
  // Los pedidos viejos pueden no tener guardado el nombre del producto.
  items: Array<{
    product: string;
    name?: string;
    quantity: number;
    price: number;
  }>;
  total: number;
  status: OrderStatus;
  paymentMethod?: OrderPayment;
  note?: string;
  createdAt: string;
};

export type OrderInput = {
  client: string | null;
  items: Array<{ product: string; quantity: number }>;
  paymentMethod: OrderPayment;
  note?: string;
};

export type OrderProduct = {
  _id: string;
  name: string;
  price: number;
  active: boolean;
};

export type OrderClient = {
  _id: string;
  name: string;
  phone?: string;
  address?: string;
  specialPrices?: Record<string, number>;
};

export function getOrders(): Promise<Order[]> {
  return request("/orders");
}

export function createOrder(input: OrderInput): Promise<Order> {
  return request("/orders", "POST", input);
}

export function changeOrderStatus(
  id: string,
  status: OrderStatus,
): Promise<Order> {
  return request(`/orders/${id}/status`, "PATCH", { status });
}

export function getOrderProducts(): Promise<OrderProduct[]> {
  return request("/products");
}

export function getOrderClients(): Promise<OrderClient[]> {
  return request("/clients");
}

export function customerName(order: Order): string {
  return order.client?.name ?? order.customerName ?? "Mostrador";
}
