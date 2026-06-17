import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider } from '@/context/AuthContext'
import { ProtectedRoute } from '@/components/layout/ProtectedRoute'
import { AppShell } from '@/components/layout/AppShell'
import { LoginPage } from '@/pages/LoginPage'
import { DashboardPage } from '@/pages/DashboardPage'
import { MultasPage } from '@/pages/MultasPage'
import { TratatvaPage } from '@/pages/TratatvaPage'
import { ImportacaoPage } from '@/pages/ImportacaoPage'
import { AdministracaoPage } from '@/pages/AdministracaoPage'
import { PlacasPage } from '@/pages/PlacasPage'

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />

          <Route
            element={
              <ProtectedRoute>
                <AppShell />
              </ProtectedRoute>
            }
          >
            <Route index element={<DashboardPage />} />
            <Route path="multas" element={<MultasPage />} />
            <Route path="multas/:ait" element={<TratatvaPage />} />
            <Route path="placas" element={<PlacasPage />} />
            <Route
              path="importacao"
              element={
                <ProtectedRoute adminOnly>
                  <ImportacaoPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="admin"
              element={
                <ProtectedRoute adminOnly>
                  <AdministracaoPage />
                </ProtectedRoute>
              }
            />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}
