import apiClient from './client';

/**
 * Organization as returned by the backend (SUPER_ADMIN platform scope or the
 * caller's own membership for non-SUPER_ADMIN roles).
 */
export interface Organization {
  id: string;
  name: string;
  identifier?: string | null;
  address?: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  serviceStartDate?: string | null;
  serviceEndDate?: string | null;
  servicePlan?: ServicePlan | null;
  onboarding?: OrganizationOnboarding | null;
}

export type ServicePlan = '6_MONTHS'|'12_MONTHS'|'CUSTOM';
export interface OrganizationOnboarding {
  representativeName: string;
  representativeRole: 'PRESIDENT'|'SECRETARY';
  representativeMobile: string;
  representativeEmail: string;
  adminUserId: string;
  adminName: string;
  adminMobile: string;
  identityName: string;
  identitySize: number;
}
export interface OnboardingPayload {
  name: string; address: string; representativeName: string; representativeRole: 'PRESIDENT'|'SECRETARY';
  representativeMobile: string; representativeEmail: string; adminName: string; adminMobile: string;
  password: string; servicePlan: ServicePlan; serviceEndDate?: string;
  adminUserId?: string;
  extendService?: boolean;
}
const platformHeaders = { 'X-Organization-Id': '' };
function onboardingForm(payload: OnboardingPayload, file: File | undefined, create: boolean) {
  const data = new FormData();
  for (const key of ['name','address','representativeName','representativeRole','representativeMobile','representativeEmail','adminName','adminMobile'] as const) data.append(key,payload[key].trim());
  if(!create && payload.adminUserId) data.append('adminUserId',payload.adminUserId);
  if(create || payload.password) data.append('password',payload.password);
  if(create || payload.extendService) {
    data.append('servicePlan',payload.servicePlan);
    if(payload.servicePlan==='CUSTOM'&&payload.serviceEndDate)data.append('serviceEndDate',payload.serviceEndDate);
  }
  if(file)data.append('identity',file);
  return data;
}

export interface PlatformOrganizationAdmin {
  userId: string;
  phone: string;
  assignedAt: string;
  fullName?: string | null;
}

export interface CreateOrganizationPayload {
  name: string;
  identifier?: string;
  address?: string;
}

export interface UpdateOrganizationPayload {
  name?: string;
  identifier?: string;
  address?: string;
  isActive?: boolean;
}

export interface ProvisionAdminPayload {
  phone: string;
  fullName?: string;
  email?: string;
}

export interface ProvisionAdminResult {
  organization_id: string;
  organization_name: string;
  user_id: string;
  phone: string;
  role: string;
  fullName: string | null;
  email: string | null;
}

export const organizationsApi = {
  async getPlatformOrganizations(): Promise<Organization[]> {
    return (await apiClient.get<Organization[]>('/platform/organizations',{headers:platformHeaders})).data;
  },
  async onboardOrganization(payload:OnboardingPayload,file:File) {
    return (await apiClient.post('/platform/organizations',onboardingForm(payload,file,true),{headers:{...platformHeaders,'Content-Type': 'multipart/form-data'}})).data;
  },
  async updateOnboarding(id:string,payload:OnboardingPayload,file?:File) {
    return (await apiClient.patch(`/platform/organizations/${id}`,onboardingForm(payload,file,false),{headers:{...platformHeaders,'Content-Type':'multipart/form-data'}})).data;
  },
  async downloadIdentity(id:string): Promise<Blob> {
    return (await apiClient.get(`/platform/organizations/${id}/identity`,{headers:platformHeaders,responseType:'blob'})).data;
  },
  async resetAdminPassword(id:string,userId:string,password:string) {
    return (await apiClient.patch(`/platform/organizations/${id}/admins/${userId}/password`,{password},{headers:platformHeaders})).data;
  },
  async renewService(id:string,servicePlan:ServicePlan,serviceEndDate?:string) {
    return (await apiClient.patch(`/platform/organizations/${id}/service`,{servicePlan,...(servicePlan==='CUSTOM'?{serviceEndDate}:{})},{headers:platformHeaders})).data;
  },
  async claimServiceReminder() {
    return (await apiClient.post<{show:boolean;daysRemaining:number|null;endDate:string|null}>('/organization-service/reminder')).data;
  },
  async getOrganizations(): Promise<Organization[]> {
    const res = await apiClient.get<Organization[]>('/organizations');
    return res.data;
  },

  async getPlatformAdministrators(id: string): Promise<PlatformOrganizationAdmin[]> {
    const res = await apiClient.get<PlatformOrganizationAdmin[]>(`/organizations/${id}/admins`, { headers: { 'X-Organization-Id': '' } });
    return res.data;
  },

  async getOrganization(id: string): Promise<Organization> {
    const res = await apiClient.get<Organization>(`/organizations/${id}`);
    return res.data;
  },

  async createOrganization(
    payload: CreateOrganizationPayload,
  ): Promise<Organization> {
    const res = await apiClient.post<Organization>('/organizations', payload);
    return res.data;
  },

  async updateOrganization(
    id: string,
    payload: UpdateOrganizationPayload,
  ): Promise<Organization> {
    const res = await apiClient.patch<Organization>(
      `/organizations/${id}`,
      payload,
    );
    return res.data;
  },

  async deleteOrganization(id: string): Promise<Organization> {
    // Backend DELETE deactivates (isActive=false); SUPER_ADMIN only.
    const res = await apiClient.delete<Organization>(`/organizations/${id}`);
    return res.data;
  },

  /**
   * Provision a SOCIETY_ADMIN membership for the target organization.
   * Creates/reuses the auth User from the phone and grants the role in
   * user_roles. SUPER_ADMIN only.
   */
  async provisionAdmin(
    orgId: string,
    payload: ProvisionAdminPayload,
  ): Promise<ProvisionAdminResult> {
    const res = await apiClient.post<ProvisionAdminResult>(
      `/organizations/${orgId}/provision-admin`,
      payload,
    );
    return res.data;
  },
};