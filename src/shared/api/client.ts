const API_BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000'
const TOKEN_KEY = 'azahares_token'
// Sesión de reparto, guardada mientras se usa administración para poder volver.
const BASE_TOKEN_KEY = 'azahares_token_reparto'

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY)
}

export function setToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token)
  } else {
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(BASE_TOKEN_KEY)
  }
}

/** Pasa al token de administración y guarda el de reparto. */
export function enterAdminToken(adminToken: string): void {
  const base = getToken()
  if (base) localStorage.setItem(BASE_TOKEN_KEY, base)
  setToken(adminToken)
}

/** Vuelve al token de reparto. Si no hay, se cierra la sesión. */
export function leaveAdminToken(): void {
  const base = localStorage.getItem(BASE_TOKEN_KEY)
  localStorage.removeItem(BASE_TOKEN_KEY)
  setToken(base)
}

export class ApiError extends Error {
  status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

type RequestOptions = Omit<RequestInit, 'body'> & { body?: unknown }

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { body, headers, ...rest } = options
  const token = getToken()
  // Con FormData (subida de archivos) el navegador arma el Content-Type con su boundary.
  const isForm = body instanceof FormData

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...rest,
    headers: {
      ...(isForm ? {} : { 'Content-Type': 'application/json' }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
  })

  if (response.status === 401) {
    setToken(null)
    window.dispatchEvent(new Event('auth:unauthorized'))
  }

  const text = await response.text()
  const data = text ? JSON.parse(text) : null

  if (!response.ok) {
    const message =
      (data && typeof data === 'object' && 'message' in data && String(data.message)) ||
      `Error ${response.status}`
    throw new ApiError(message, response.status)
  }

  return data as T
}

export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body?: unknown) => request<T>(path, { method: 'POST', body }),
  patch: <T>(path: string, body?: unknown) => request<T>(path, { method: 'PATCH', body }),
  put: <T>(path: string, body?: unknown) => request<T>(path, { method: 'PUT', body }),
  del: <T>(path: string) => request<T>(path, { method: 'DELETE' }),
}
