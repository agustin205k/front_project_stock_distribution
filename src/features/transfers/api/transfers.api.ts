import { request } from "../../../shared/api/request";

export type TransferAlias = { _id: string; alias: string; holder?: string };

// Lo que entró a un alias en un día, en pesos. alias null: no se indicó.
export type TransferIncome = {
  alias: string | null;
  date: string;
  total: number;
  count: number;
};

export function getAliases(): Promise<TransferAlias[]> {
  return request("/transfer-aliases");
}

export function createAlias(
  alias: string,
  holder: string,
): Promise<TransferAlias> {
  return request("/transfer-aliases", "POST", {
    alias: alias.trim(),
    holder: holder.trim() || undefined,
  });
}

export function deactivateAlias(id: string): Promise<TransferAlias> {
  return request(`/transfer-aliases/${id}/deactivate`, "POST");
}

export function getTransferIncome(
  from: string,
  to: string,
): Promise<TransferIncome[]> {
  return request(`/transfer-aliases/income?from=${from}&to=${to}`);
}
