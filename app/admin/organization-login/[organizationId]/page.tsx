import { OrganizationWorkspaceLogin } from '../../../../components/auth/OrganizationWorkspaceLogin';

export default async function OrganizationLoginPage({ params }: { params: Promise<{ organizationId: string }> }) {
  const { organizationId } = await params;
  return <OrganizationWorkspaceLogin organizationId={organizationId} />;
}
