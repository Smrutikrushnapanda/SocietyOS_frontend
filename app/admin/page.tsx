'use client';

import { AdminApp } from '../../components/admin/AdminApp';
import { ProtectedRoute } from '../../components/auth/ProtectedRoute';
import { ServiceRenewalReminder } from '../../components/admin/ServiceRenewalReminder';

export default function AdminPage() {
  return (
    <ProtectedRoute allowedRoles={['SOCIETY_ADMIN']} loginPath="/admin/login">
      <AdminApp />
      <ServiceRenewalReminder />
    </ProtectedRoute>
  );
}
