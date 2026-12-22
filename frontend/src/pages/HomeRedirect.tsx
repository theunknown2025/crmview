import { Navigate } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext'

export function HomeRedirect() {
  const { user, loading } = useAuth()
  if (loading) return <div className="empty">Chargement…</div>
  if (!user) return <Navigate to="/login" replace />
  if (user.role === 'admin') return <Navigate to="/admin" replace />
  if (user.role === 'formateur') return <Navigate to="/formateur" replace />
  return <Navigate to="/prestataire" replace />
}
