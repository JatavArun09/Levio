import { lazy, type ReactNode } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './auth/useAuth'
import { Layout } from './components/Layout'
import { LoadingPane } from './components/ui'
import { ErrorBoundary } from './lib/ErrorBoundary'
import { LoginPage } from './pages/LoginPage'

const ApprovalsPage = lazy(() => import('./pages/ApprovalsPage').then(m => ({ default: m.ApprovalsPage })))
const ApprovalRulesPage = lazy(() => import('./pages/ApprovalRulesPage').then(m => ({ default: m.ApprovalRulesPage })))
const BalancesPage = lazy(() => import('./pages/BalancesPage').then(m => ({ default: m.BalancesPage })))
const DashboardPage = lazy(() => import('./pages/DashboardPage').then(m => ({ default: m.DashboardPage })))
const HolidaysPage = lazy(() => import('./pages/HolidaysPage').then(m => ({ default: m.HolidaysPage })))
const LeaveTypeManagementPage = lazy(() => import('./pages/LeaveTypeManagementPage').then(m => ({ default: m.LeaveTypeManagementPage })))
const LeaveDelegatesPage = lazy(() => import('./pages/LeaveDelegatesPage').then(m => ({ default: m.LeaveDelegatesPage })))
const LeaveRequestDetailPage = lazy(() => import('./pages/LeaveRequestDetailPage').then(m => ({ default: m.LeaveRequestDetailPage })))
const OrganizationSettingsPage = lazy(() => import('./pages/OrganizationSettingsPage').then(m => ({ default: m.OrganizationSettingsPage })))
const RequestsPage = lazy(() => import('./pages/RequestsPage').then(m => ({ default: m.RequestsPage })))
const ProfilePage = lazy(() => import('./pages/ProfilePage').then(m => ({ default: m.ProfilePage })))
const TeamPage = lazy(() => import('./pages/TeamPage').then(m => ({ default: m.TeamPage })))
const EmployeeDirectoryPage = lazy(() => import('./pages/EmployeeDirectoryPage').then(m => ({ default: m.EmployeeDirectoryPage })))

function RequireAuth({ children }: { children: ReactNode }) {
  const { status } = useAuth()
  if (status === 'loading') return <LoadingPane label="Checking your session…" />
  if (status === 'anonymous') return <Navigate to="/login" replace />
  return <>{children}</>
}

function RequireManager({ children }: { children: ReactNode }) {
  const { isManager } = useAuth()
  if (!isManager) return <Navigate to="/" replace />
  return <>{children}</>
}

function RequireHRAdmin({ children }: { children: ReactNode }) {
  const { isHr } = useAuth()
  if (!isHr) return <Navigate to="/" replace />
  return <>{children}</>
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        element={
          <RequireAuth>
            <Layout />
          </RequireAuth>
        }
      >
        <Route path="/" element={<ErrorBoundary><DashboardPage /></ErrorBoundary>} />
        <Route path="/requests" element={<ErrorBoundary><RequestsPage /></ErrorBoundary>} />
        <Route path="/requests/:id" element={<ErrorBoundary><LeaveRequestDetailPage /></ErrorBoundary>} />
        <Route
          path="/team"
          element={
            <RequireManager>
              <ErrorBoundary><TeamPage /></ErrorBoundary>
            </RequireManager>
          }
        />
        <Route
          path="/approvals"
          element={
            <RequireManager>
              <ErrorBoundary><ApprovalsPage /></ErrorBoundary>
            </RequireManager>
          }
        />
        <Route path="/balances" element={<ErrorBoundary><BalancesPage /></ErrorBoundary>} />
        <Route path="/holidays" element={<ErrorBoundary><HolidaysPage /></ErrorBoundary>} />
        <Route path="/profile" element={<RequireAuth><ErrorBoundary><ProfilePage /></ErrorBoundary></RequireAuth>} />
        <Route
          path="/settings/org"
          element={
            <RequireHRAdmin>
              <ErrorBoundary><OrganizationSettingsPage /></ErrorBoundary>
            </RequireHRAdmin>
          }
        />
        <Route
          path="/settings/employees"
          element={
            <RequireHRAdmin>
              <ErrorBoundary><EmployeeDirectoryPage /></ErrorBoundary>
            </RequireHRAdmin>
          }
        />
        <Route
          path="/settings/leave-types"
          element={
            <RequireHRAdmin>
              <ErrorBoundary><LeaveTypeManagementPage /></ErrorBoundary>
            </RequireHRAdmin>
          }
        />
        <Route
          path="/settings/approval-rules"
          element={
            <RequireHRAdmin>
              <ErrorBoundary><ApprovalRulesPage /></ErrorBoundary>
            </RequireHRAdmin>
          }
        />
        <Route
          path="/settings/delegates"
          element={
            <RequireManager>
              <ErrorBoundary><LeaveDelegatesPage /></ErrorBoundary>
            </RequireManager>
          }
        />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
