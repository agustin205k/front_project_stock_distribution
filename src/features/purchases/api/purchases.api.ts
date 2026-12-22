import { request } from "../../../shared/api/request";

export type PurchaseItemInput = {
  articleType: "product";
  article: string;
  quantity: number;
  unitCostCents: number;
};

export type PurchaseInput = {
  supplier: string;
  items: PurchaseItemInput[];
  invoiceNumber?: string;
  notes?: string;
};

export type Purchase = {
  _id: string;
  supplier: { _id: string; name: string } | null;
  items: Array<{
    article: string;
    name: string;
    quantity: number;
    subtotalCents: number;
  }>;
  totalCents: number;
  invoiceNumber?: string;
  notes?: string;
  date: string;
};

export type PurchasableProduct = {
  _id: string;
  name: string;
  active: boolean;
};

export function getPurchases(): Promise<Purchase[]> {
  return request("/purchases");
}

export function createPurchase(input: PurchaseInput): Promise<Purchase> {
  return request("/purchases", "POST", input);
}

export function getPurchasableProducts(): Promise<PurchasableProduct[]> {
  return request("/products");
}
