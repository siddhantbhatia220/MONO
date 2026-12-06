/**
 * MONO — Auth Store (Zustand)
 *
 * Frontend session state storing JWT access token and user profile.
 * Persisted to localStorage for continuous authentication.
 */
import { create } from 'zustand'
import { devtools, persist } from 'zustand/middleware'

import { apiClient } from '@/lib/api/apiClient'

export interface AuthUser {
  id: string
  email: string
  name: string
  avatarUrl?: string | null
}

interface AuthState {
  user: AuthUser | null
  token: string | null
  isAuthenticated: boolean

  setAuth: (user: AuthUser, token: string) => void
  login: (email: string, pass: string) => Promise<void>
  register: (email: string, pass: string, name: string) => Promise<void>
  logout: () => void
}

export const useAuthStore = create<AuthState>()(
  devtools(
    persist(
      (set) => ({
        user: null,
        token: null,
        isAuthenticated: false,

        setAuth: (user, token) => set({ user, token, isAuthenticated: true }, false, 'setAuth'),

        login: async (email, password) => {
          const data = await apiClient.post<{
            user: AuthUser
            accessToken?: string
            token?: string
          }>('/auth/login', {
            email,
            password,
          })
          const token = data.accessToken || data.token || ''
          set({ user: data.user, token, isAuthenticated: true }, false, 'login')
        },

        register: async (email, password, name) => {
          const data = await apiClient.post<{
            user: AuthUser
            accessToken?: string
            token?: string
          }>('/auth/register', {
            email,
            password,
            name,
          })
          const token = data.accessToken || data.token || ''
          set({ user: data.user, token, isAuthenticated: true }, false, 'register')
        },

        logout: () => set({ user: null, token: null, isAuthenticated: false }, false, 'logout'),
      }),
      {
        name: 'mono-auth-store',
      }
    ),
    { name: 'MONO/AuthStore' }
  )
)
