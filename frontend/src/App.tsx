import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from '@/context/AuthContext'
import { ProtectedRoute } from '@/components/ProtectedRoute'
import { AppLayout } from '@/layouts/AppLayout'
import { LoginPage } from '@/pages/LoginPage'
import { HomeRedirect } from '@/pages/HomeRedirect'
import { AdminDashboard } from '@/pages/admin/AdminDashboard'
import { PrestatairesPage } from '@/pages/admin/PrestatairesPage'
import { ApprovalsPage } from '@/pages/admin/ApprovalsPage'
import { PrestationElementsPage } from '@/pages/admin/PrestationElementsPage'
import { VerificateurPage } from '@/pages/admin/VerificateurPage'
import { PrestataireDashboard } from '@/pages/prestataire/PrestataireDashboard'
import { PersonnelPage } from '@/pages/prestataire/PersonnelPage'
import { CrmNewPage } from '@/pages/prestataire/CrmNewPage'
import { CrmListPage } from '@/pages/prestataire/CrmListPage'
import { PmoListsPage } from '@/pages/prestataire/PmoListsPage'
import { PmoSuiviPage } from '@/pages/prestataire/PmoSuiviPage'
import { GroupsPage } from '@/pages/prestataire/GroupsPage'
import { ModulesPage } from '@/pages/prestataire/ModulesPage'
import { DispatchingPage } from '@/pages/prestataire/DispatchingPage'
import { PlanningPage } from '@/pages/prestataire/PlanningPage'
import { ReportingPage } from '@/pages/prestataire/ReportingPage'
import { PrestationPage } from '@/pages/prestataire/PrestationPage'
import {
  FormateurHome,
  FormateurPlanning,
  FormateurPresences,
} from '@/pages/formateur/FormateurPages'

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/" element={<HomeRedirect />} />

          <Route
            element={
              <ProtectedRoute roles={['admin']}>
                <AppLayout />
              </ProtectedRoute>
            }
          >
            <Route path="/admin" element={<AdminDashboard />} />
            <Route path="/admin/prestataires" element={<PrestatairesPage />} />
            <Route path="/admin/approbations" element={<Navigate to="/admin/approbations/crm" replace />} />
            <Route path="/admin/approbations/:section" element={<ApprovalsPage />} />
            <Route path="/admin/prestations" element={<PrestationElementsPage />} />
            <Route path="/admin/verificateur" element={<VerificateurPage />} />
          </Route>

          <Route
            element={
              <ProtectedRoute roles={['prestataire']}>
                <AppLayout />
              </ProtectedRoute>
            }
          >
            <Route path="/prestataire" element={<PrestataireDashboard />} />
            <Route path="/prestataire/personnel" element={<PersonnelPage />} />
            <Route path="/prestataire/crm/nouveau" element={<CrmNewPage />} />
            <Route path="/prestataire/crm" element={<CrmListPage />} />
            <Route path="/prestataire/pmo" element={<PmoListsPage />} />
            <Route path="/prestataire/pmo/suivi" element={<PmoSuiviPage />} />
            <Route path="/prestataire/formation/groupes" element={<GroupsPage />} />
            <Route path="/prestataire/formation/modules" element={<ModulesPage />} />
            <Route path="/prestataire/formation/dispatching" element={<DispatchingPage />} />
            <Route path="/prestataire/formation/planning" element={<PlanningPage />} />
            <Route path="/prestataire/reporting" element={<ReportingPage />} />
            <Route path="/prestataire/prestation" element={<PrestationPage />} />
          </Route>

          <Route
            element={
              <ProtectedRoute roles={['formateur']}>
                <AppLayout />
              </ProtectedRoute>
            }
          >
            <Route path="/formateur" element={<FormateurHome />} />
            <Route path="/formateur/planning" element={<FormateurPlanning />} />
            <Route path="/formateur/presences" element={<FormateurPresences />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}
