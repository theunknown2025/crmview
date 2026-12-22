import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { pb, getCurrentUser } from '@/lib/pocketbase'
import type { AppUser, UserRole } from '@/types'

interface AuthContextValue {
  user: AppUser | null
  loading: boolean
  login: (email: string, password: string) => Promise<void>
  logout: () => void
  hasRole: (...roles: UserRole[]) => boolean
  refresh: () => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AppUser | null>(null)
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(() => {
    setUser(getCurrentUser())
  }, [])

  useEffect(() => {
    refresh()
    setLoading(false)
    return pb.authStore.onChange(() => {
      setUser(getCurrentUser())
    })
  }, [refresh])

  const login = useCallback(async (email: string, password: string) => {
    const auth = await pb.collection('users').authWithPassword(email, password)
    if (auth.record.active === false) {
      pb.authStore.clear()
      throw new Error('Compte désactivé. Contactez l’administrateur.')
    }
    setUser(getCurrentUser())
  }, [])

  const logout = useCallback(() => {
    pb.authStore.clear()
    setUser(null)
  }, [])

  const hasRole = useCallback(
    (...roles: UserRole[]) => (user ? roles.includes(user.role) : false),
    [user],
  )

  const value = useMemo(
    () => ({ user, loading, login, logout, hasRole, refresh }),
    [user, loading, login, logout, hasRole, refresh],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth doit être utilisé dans AuthProvider')
  return ctx
}
