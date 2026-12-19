import { api } from '@/shared/api'
import type { AuthUser, LoginPayload, LoginResponse } from '../types'

export const authApi = {
  login: (payload: LoginPayload) => api.post<LoginResponse>('/auth/login', payload),
  me: () => api.get<AuthUser>('/auth/me'),
}
