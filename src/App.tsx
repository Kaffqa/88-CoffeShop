import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import { getRoleHomePath, type UserRole } from './lib/format';
import { LoginPage } from './pages/LoginPage';
import { BaristaFefoPage } from './pages/barista/FefoPage';
import { BaristaWastePage } from './pages/barista/WastePage';
import { BaristaPromoPage } from './pages/barista/PromoPage';
import { SupervisorDashboardPage } from './pages/supervisor/DashboardPage';
import { SupervisorInventarisPage } from './pages/supervisor/InventarisPage';
import { SupervisorPromoPage } from './pages/supervisor/PromoPage';
import { SupervisorAuditPage } from './pages/supervisor/AuditPage';
import { OwnerDashboardPage } from './pages/owner/DashboardPage';
import { OwnerMonitoringPage } from './pages/owner/MonitoringPage';
import { OwnerLaporanPage } from './pages/owner/LaporanPage';

function ProtectedRoute({
  allowedRoles,
  children,
}: {
  allowedRoles: UserRole[];
  children: React.ReactNode;
}) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAF6F0] flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3 text-[#6E5D50] text-sm">
          <div className="w-8 h-8 rounded-full border-3 border-[#E8DDD0] border-t-[#96591F] animate-spin" />
          <span>Memuat sesi 88-FEFO...</span>
        </div>
      </div>
    );
  }

  if (!user) return <Navigate to="/" replace />;
  if (!allowedRoles.includes(user.role)) {
    return <Navigate to={getRoleHomePath(user.role)} replace />;
  }
  return <>{children}</>;
}

export default function App() {
  const { user } = useAuth();

  return (
    <Routes>
      <Route
        path="/"
        element={user ? <Navigate to={getRoleHomePath(user.role)} replace /> : <LoginPage />}
      />

      {/* Barista (3 Halaman) */}
      <Route
        path="/barista/fefo"
        element={
          <ProtectedRoute allowedRoles={['barista']}>
            <BaristaFefoPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/barista/waste"
        element={
          <ProtectedRoute allowedRoles={['barista']}>
            <BaristaWastePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/barista/promo"
        element={
          <ProtectedRoute allowedRoles={['barista']}>
            <BaristaPromoPage />
          </ProtectedRoute>
        }
      />

      {/* Supervisor (4 Halaman) */}
      <Route
        path="/supervisor/dashboard"
        element={
          <ProtectedRoute allowedRoles={['supervisor']}>
            <SupervisorDashboardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/supervisor/inventaris"
        element={
          <ProtectedRoute allowedRoles={['supervisor']}>
            <SupervisorInventarisPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/supervisor/promo"
        element={
          <ProtectedRoute allowedRoles={['supervisor']}>
            <SupervisorPromoPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/supervisor/audit"
        element={
          <ProtectedRoute allowedRoles={['supervisor']}>
            <SupervisorAuditPage />
          </ProtectedRoute>
        }
      />

      {/* Owner Read-Only (3 Halaman) */}
      <Route
        path="/owner/dashboard"
        element={
          <ProtectedRoute allowedRoles={['owner']}>
            <OwnerDashboardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/owner/monitoring"
        element={
          <ProtectedRoute allowedRoles={['owner']}>
            <OwnerMonitoringPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/owner/laporan"
        element={
          <ProtectedRoute allowedRoles={['owner']}>
            <OwnerLaporanPage />
          </ProtectedRoute>
        }
      />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
