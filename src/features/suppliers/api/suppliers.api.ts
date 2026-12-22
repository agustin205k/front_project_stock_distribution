import { request } from "../../../shared/api/request";

export type Supplier = {
  _id: string;
  name: string;
  contactName?: string;
  phone?: string;
  email?: string;
  address?: string;
  productsSupplied: string[];
  isActive: boolean;
};

export type SupplierInput = {
  name: string;
  contactName: string;
  phone: string;
  email: string;
  address: string;
  productsSupplied: string[];
};

export type SupplierPaymentMethod = "EFECTIVO" | "TRANSFERENCIA";

// Los importes de la cuenta vienen en centavos.
export type SupplierMovement = {
  _id: string;
  type: "cargo" | "pago";
  amountCents: number;
  paymentMethod?: SupplierPaymentMethod;
  notes?: string;
  purchase?: {
    invoiceNumber?: string;
    items: Array<{ name: string; quantity: number }>;
  } | null;
  date: string;
};

// Saldo positivo: se le debe al proveedor. Negativo: hay plata a favor.
export type SupplierAccount = {
  purchasedCents: number;
  paidCents: number;
  balanceCents: number;
  movements: SupplierMovement[];
};

export type SupplierPaymentInput = {
  amountCents: number;
  paymentMethod: SupplierPaymentMethod;
  notes?: string;
};

export function getSuppliers(): Promise<Supplier[]> {
  return request("/suppliers");
}

export function createSupplier(input: SupplierInput): Promise<Supplier> {
  return request("/suppliers", "POST", input);
}

export function updateSupplier(
  id: string,
  input: Partial<SupplierInput> & { isActive?: boolean },
): Promise<Supplier> {
  return request(`/suppliers/${id}`, "PATCH", input);
}

export function getSupplierAccount(id: string): Promise<SupplierAccount> {
  return request(`/suppliers/${id}/account`);
}

export function registerSupplierPayment(
  id: string,
  input: SupplierPaymentInput,
): Promise<SupplierMovement> {
  return request(`/suppliers/${id}/payments`, "POST", input);
}
