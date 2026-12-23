import { API_URL, fetchAuth } from "./api";

type Method = "GET" | "POST" | "PATCH";

export async function request<T>(
  path: string,
  method: Method = "GET",
  body?: unknown,
): Promise<T> {
  let response: Response;

  try {
    response = await fetchAuth(`${API_URL}${path}`, {
      method,
      headers:
        body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new Error("No se pudo conectar con el servidor.");
  }

  const data: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(errorMessage(data));
  }

  return data as T;
}

export function errorMessage(data: unknown): string {
  const { message, details } = (data ?? {}) as {
    message?: string;
    details?: Array<string | { message?: string }>;
  };
  const first = Array.isArray(details) ? details[0] : undefined;
  const detail = typeof first === "string" ? first : first?.message;

  return detail ?? message ?? "Error del servidor. Probá de nuevo.";
}

export function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : "Ocurrió un error inesperado.";
}
