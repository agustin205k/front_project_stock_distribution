export type UserRole = 'admin' | 'repartidor'

export interface AuthUser {
  id: string
  name: string
  email: string
  role: UserRole
  active: boolean
}

export interface LoginPayload {
  email: string
  password: string
}

export interface LoginResponse {
  token: string
  user: AuthUser
}
