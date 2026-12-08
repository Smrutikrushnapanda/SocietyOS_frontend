'use client';

import { ProtectedRoute } from '../../components/auth/ProtectedRoute';
import { PlatformDashboard } from '../../components/platform/PlatformDashboard';

export default function SuperAdminPage() {
  return (
    <ProtectedRoute allowedRoles={['SUPER_ADMIN']} loginPath="/super-admin/login">
      <PlatformDashboard />
    </ProtectedRoute>
  );
}
