'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '../../store/useAuthStore';
import { discardLoginSession } from '../../lib/auth/session-client';
import { organizationsApi, type Organization, type PlatformOrganizationAdmin, type OnboardingPayload, type ServicePlan } from '../../lib/api/organizations.api';
import { DataTable, type DataColumn } from '../common/DataTable';
import { OrganizationOnboardingForm, ServiceFields, serviceLabel, dateOnly, daysRemaining, istToday } from './OrganizationOnboardingForm';
import { PlatformIcon } from './PlatformIcon';
import s from './Platform.module.css';

type Filter = 'all' | 'active' | 'inactive' | 'expired';
type Dialog = { type: 'create' } | { type: 'edit' | 'admins' | 'status' | 'service'; organization: Organization } | { type:'password'; organization:Organization; admin:PlatformOrganizationAdmin };
const dateLabel = (date?: string) => date && !Number.isNaN(Date.parse(date)) ? new Intl.DateTimeFormat('en-IN', { day:'numeric', month:'short', year:'numeric' }).format(new Date(date)) : '—';
const failure = (error: unknown) => error instanceof Error ? error.message : 'Something went wrong. Please try again.';
const initials = (name: string) => name.trim().split(/\s+/).slice(0,2).map(part=>part[0]?.toUpperCase()).join('') || 'S';

export function PlatformDashboard() {
  const router = useRouter();
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [view, setView] = useState<'overview'|'organizations'>('overview');
  const [dialog, setDialog] = useState<Dialog|null>(null);
  const [servicePlan,setServicePlan]=useState<ServicePlan>('12_MONTHS');
  const [serviceEnd,setServiceEnd]=useState('');
  const [newPassword,setNewPassword]=useState('');
  const [confirmPassword,setConfirmPassword]=useState('');
  const [phone, setPhone] = useState('');
  const [admins, setAdmins] = useState<PlatformOrganizationAdmin[]>([]);
  const [adminsLoading, setAdminsLoading] = useState(false);
  const [adminsError, setAdminsError] = useState('');
  const [saving, setSaving] = useState(false);
  const [dialogError, setDialogError] = useState('');
  const [notice, setNotice] = useState('');
  const [signingOut, setSigningOut] = useState(false);
  const [mobileNav, setMobileNav] = useState(false);
  const user = useAuthStore(state => state.backendUser);
  const listRequest = useRef<Promise<void>|null>(null);
  const adminRequest = useRef(0);
  const modalRef = useRef<HTMLDivElement>(null);

  const reload = useCallback(() => {
    if (listRequest.current) return listRequest.current;
    setLoading(true); setLoadError('');
    const work = organizationsApi.getPlatformOrganizations().then(data=>setOrganizations(Array.isArray(data)?data:[])).catch(error=>setLoadError(failure(error))).finally(()=>{ setLoading(false); listRequest.current=null; });
    listRequest.current = work; return work;
  }, []);
  useEffect(()=>{
    useAuthStore.getState().setOrganizationId(null);
    void reload();
  },[reload]);
  useEffect(()=>{ if (!notice) return; const timer=window.setTimeout(()=>setNotice(''),5000); return ()=>window.clearTimeout(timer); },[notice]);

  const active = organizations.filter(org=>org.isActive&&serviceLabel(org)!=='Expired').length;
  const expired=organizations.filter(org=>serviceLabel(org)==='Expired').length;
  const inactive = organizations.length-active-expired;
  const filtered = useMemo(()=>organizations.filter(org=>filter==='all'||(filter==='active'?org.isActive&&serviceLabel(org)!=='Expired':filter==='expired'?serviceLabel(org)==='Expired':!org.isActive)),[organizations,filter]);
  const recent = useMemo(()=>[...organizations].sort((a,b)=>Date.parse(b.createdAt)-Date.parse(a.createdAt)).slice(0,5),[organizations]);

  function closeDialog() {
    if (saving) return;
    adminRequest.current++;
    setDialog(null); setDialogError(''); setAdminsError('');
  }
  useEffect(()=>{
    if (!dialog) return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    modalRef.current?.querySelector<HTMLElement>('input,button')?.focus();
    function key(event: KeyboardEvent) {
      if (event.key==='Escape' && !saving) { adminRequest.current++; setDialog(null); setDialogError(''); }
      if (event.key==='Tab') {
        const items = Array.from(modalRef.current?.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),textarea:not(:disabled),a[href],select:not(:disabled)')??[]);
        if (!items.length) return;
        if (event.shiftKey && document.activeElement===items[0]) { event.preventDefault(); items.at(-1)?.focus(); }
        else if (!event.shiftKey && document.activeElement===items.at(-1)) { event.preventDefault(); items[0].focus(); }
      }
    }
    document.addEventListener('keydown',key);
    return ()=>{document.removeEventListener('keydown',key);previous?.focus();};
  },[dialog,saving]);

  function openCreate() { setDialogError(''); setDialog({type:'create'}); }
  function openEdit(organization: Organization) {
    adminRequest.current++;
    setAdmins([]);setAdminsError('');setAdminsLoading(false);
    setDialogError('');setDialog({type:'edit',organization});
    if(!organization.onboarding)void loadAdmins(organization);
  }
  async function loadAdmins(organization: Organization) {
    const version=++adminRequest.current; setAdminsLoading(true); setAdminsError('');
    try { const result=await organizationsApi.getPlatformAdministrators(organization.id); if(version===adminRequest.current)setAdmins(result); }
    catch(error){if(version===adminRequest.current)setAdminsError(failure(error));}
    finally { if(version===adminRequest.current)setAdminsLoading(false); }
  }
  function openAdmins(organization: Organization) {
    setAdmins([]);setPhone('');setDialogError('');setDialog({type:'admins',organization});void loadAdmins(organization);
  }
  async function saveOrganization(payload:OnboardingPayload,file?:File) {
    if(!dialog||(dialog.type!=='create'&&dialog.type!=='edit')||saving)return;
    setSaving(true);setDialogError('');
    try{
      if(dialog.type==='create'){if(!file)throw new Error('Identity document required.');await organizationsApi.onboardOrganization(payload,file);}
      else await organizationsApi.updateOnboarding(dialog.organization.id,payload,file);
      setNotice(dialog.type==='create'?'Organization and administrator created.':'Organization details updated.');
      setDialog(null);await reload();
    }catch(error){setDialogError(failure(error));}finally{setSaving(false);}
  }
  function openService(organization:Organization){setServicePlan('12_MONTHS');setServiceEnd('');setDialogError('');setDialog({type:'service',organization});}
  async function saveService(event:FormEvent<HTMLFormElement>){
    event.preventDefault();if(dialog?.type!=='service'||saving)return;
    setSaving(true);setDialogError('');
    try{await organizationsApi.renewService(dialog.organization.id,servicePlan,serviceEnd);setNotice('Service validity updated.');setDialog(null);await reload();}
    catch(error){setDialogError(failure(error));}finally{setSaving(false);}
  }
  function openPassword(organization:Organization,admin:PlatformOrganizationAdmin){setNewPassword('');setConfirmPassword('');setDialogError('');setDialog({type:'password',organization,admin});}
  async function savePassword(event:FormEvent<HTMLFormElement>){
    event.preventDefault();if(dialog?.type!=='password'||saving)return;
    if(newPassword!==confirmPassword){setDialogError('Passwords do not match.');return;}
    setSaving(true);setDialogError('');
    try{await organizationsApi.resetAdminPassword(dialog.organization.id,dialog.admin.userId,newPassword);setNewPassword('');setConfirmPassword('');setNotice('Password updated. Administrator must sign in again.');setDialog(null);}
    catch(error){setDialogError(failure(error));}finally{setSaving(false);}
  }
  async function saveStatus() {
    if(dialog?.type!=='status'||saving)return;
    setSaving(true);setDialogError('');
    try {
      const target=dialog.organization;
      const updated=await organizationsApi.updateOrganization(target.id,{isActive:!target.isActive});
      setOrganizations(current=>current.map(org=>org.id===updated.id?{...org,...updated}:org));
      setNotice(`${updated.name} ${updated.isActive?'activated':'deactivated'}.`);setDialog(null);
    } catch(error){setDialogError(failure(error));}finally{setSaving(false);}
  }
  async function provision(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if(dialog?.type!=='admins'||saving||!dialog.organization.isActive)return;
    const clean=phone.replace(/[\s-]/g,'');
    if(!/^\+?[0-9]{10,15}$/.test(clean)){setDialogError('Enter a valid 10–15 digit phone number.');return;}
    setSaving(true);setDialogError('');
    try {
      const result=await organizationsApi.provisionAdmin(dialog.organization.id,{phone:clean});
      setAdmins(current=>[{userId:result.user_id,phone:result.phone,assignedAt:new Date().toISOString()},...current.filter(item=>item.userId!==result.user_id)]);
      setPhone('');setNotice('Society administrator provisioned successfully.');
    } catch(error){setDialogError(failure(error));}finally{setSaving(false);}
  }
  async function signOut() {
    if(signingOut)return;
    setSigningOut(true);
    await discardLoginSession().catch(()=>useAuthStore.getState().clearAuth());
    router.replace('/super-admin/login');
  }
  function openWorkspace(org: Organization) {
    if(!org.isActive||serviceLabel(org)==='Expired')return;
    // Use full navigation to isolate the platform and society session stores.
    window.location.assign(`/admin/organization-login/${encodeURIComponent(org.id)}`);
  }
  function chooseView(next: 'overview'|'organizations') { setView(next);setMobileNav(false); }

  const columns:DataColumn<Organization>[]=[
    {key:'organization',label:'Organization',value:org=>[org.name,org.identifier,org.address].filter(Boolean).join(' '),render:org=><div className={s.orgCell}><span className={s.orgAvatar}>{initials(org.name)}</span><div><strong>{org.name}</strong><small>{org.identifier||'No identifier'}</small><small>{org.address}</small></div></div>},
    {key:'representative',label:'Representative',value:org=>[org.onboarding?.representativeName,org.onboarding?.representativeMobile,org.onboarding?.representativeEmail].filter(Boolean).join(' '),render:org=>org.onboarding?<div className={s.tableContact}><strong>{org.onboarding.representativeName}</strong><small>{org.onboarding.representativeRole==='PRESIDENT'?'President':'Secretary'} · {org.onboarding.representativeMobile}</small><small>{org.onboarding.representativeEmail}</small></div>:<span className={s.help}>Not recorded</span>},
    {key:'admin',label:'Admin / WhatsApp',value:org=>[org.onboarding?.adminName,org.onboarding?.adminMobile].filter(Boolean).join(' '),render:org=>org.onboarding?<div className={s.tableContact}><strong>{org.onboarding.adminName}</strong><small>+91 {org.onboarding.adminMobile}</small><span className={s.statusActive}>OTP eligible</span></div>:<span className={s.help}>Manage admins</span>},
    {key:'status',label:'Status',value:serviceLabel,render:org=><span className={serviceLabel(org)==='Active'?s.statusActive:serviceLabel(org)==='Expired'?s.statusExpired:s.statusInactive}><span/>{serviceLabel(org)}</span>},
    {key:'validity',label:'Valid through',value:org=>org.serviceEndDate??'',render:org=><div className={s.tableContact}><strong>{dateOnly(org.serviceEndDate)}</strong><small>{org.serviceEndDate?(daysRemaining(org.serviceEndDate)!<0?'Service expired':daysRemaining(org.serviceEndDate)+' days remaining'):'Legacy / no expiry'}</small></div>},
    {key:'created',label:'Created',value:org=>org.createdAt,render:org=>dateLabel(org.createdAt)},
    {key:'actions',label:'Management',value:()=>'',sortable:false,render:org=><div className={s.actions}>
      <button title="Manage administrators and reset passwords" aria-label={`Manage administrators for ${org.name}`} onClick={()=>openAdmins(org)}><PlatformIcon name="users" size={17}/></button>
      <button title="Edit organization" aria-label={`Edit ${org.name}`} onClick={()=>openEdit(org)}><PlatformIcon name="edit" size={17}/></button>
      <button title="Set or extend service validity" aria-label={`Service validity for ${org.name}`} onClick={()=>openService(org)}><PlatformIcon name="calendar" size={17}/></button>
      <button title={org.isActive?'Deactivate':'Activate'} aria-label={`${org.isActive?'Deactivate':'Activate'} ${org.name}`} onClick={()=>{setDialogError('');setDialog({type:'status',organization:org});}}><PlatformIcon name={org.isActive?'pause':'check'} size={17}/></button>
      <button title="Sign in to society workspace" aria-label={`Open ${org.name} workspace`} onClick={()=>openWorkspace(org)} disabled={!org.isActive||serviceLabel(org)==='Expired'}><PlatformIcon name="external" size={17}/></button>
    </div>}
  ];
  const table=<div className={s.panel}>
    <div className={s.panelHeading}><div><h2>Organizations</h2><p>Manage community onboarding, access and service validity.</p></div><button className={s.secondary} onClick={()=>void reload()} disabled={loading}><PlatformIcon name="refresh" size={17}/> Refresh</button></div>
    <div className={s.filters}><div className={s.tabs} aria-label="Filter organizations">{(['all','active','inactive','expired'] as const).map(item=><button key={item} type="button" aria-pressed={filter===item} onClick={()=>setFilter(item)} className={filter===item?s.activeTab:''}>{item[0].toUpperCase()+item.slice(1)} <span>{item==='all'?organizations.length:item==='active'?active:item==='expired'?expired:inactive}</span></button>)}</div></div>
    {loading?<div className={s.empty}><span className={s.spinner}/><h3>Loading organizations</h3></div>:loadError?<div className={s.empty}><h3>Unable to load organizations</h3><p role="alert">{loadError}</p><button className={s.secondary} onClick={()=>void reload()}>Try again</button></div>:<div className={s.platformDataTable}><DataTable rows={filtered} columns={columns} rowKey={org=>org.id} label="organizations" searchPlaceholder="Search name, code, contact or status…" emptyLabel="No organizations match this view."/></div>}
  </div>;

  return <div className={s.dashboard}>
    <aside className={`${s.sidebar} ${mobileNav?s.sidebarOpen:''}`}>
      <div className={s.wordmark}><span className={s.brandMark}>S</span><span>SocietyOS<small>PLATFORM CONTROL</small></span></div>
      <div className={s.sidebarSection}>WORKSPACE</div>
      <nav aria-label="Platform navigation">
        <button onClick={()=>chooseView('overview')} aria-current={view==='overview'?'page':undefined}><PlatformIcon name="grid"/> Overview</button>
        <button onClick={()=>chooseView('organizations')} aria-current={view==='organizations'?'page':undefined}><PlatformIcon name="building"/> Organizations <span>{organizations.length}</span></button>
      </nav>
      <div className={s.sidebarBottom}><div className={s.scopeCard}><PlatformIcon name="shield" size={22}/><strong>Platform administrator</strong><small>Organization-level access is explicitly scoped.</small></div><button onClick={()=>void signOut()} disabled={signingOut} className={s.signout}><PlatformIcon name="logout"/> {signingOut?'Signing out…':'Sign out'}</button></div>
    </aside>
    {mobileNav&&<button className={s.mobileOverlay} aria-label="Close navigation" onClick={()=>setMobileNav(false)}/>}
    <div className={s.workspace}>
      <header className={s.topbar}><div className={s.topbarLeft}><button className={s.mobileMenu} aria-label="Open navigation" onClick={()=>setMobileNav(!mobileNav)}><PlatformIcon name="menu"/></button><span>Platform</span><span className={s.breadcrumbSep}>/</span><strong>{view==='overview'?'Overview':'Organizations'}</strong></div><div className={s.account}><span className={s.liveLabel}><span/> Platform access</span><span className={s.accountAvatar}>SA</span><div><strong>{user?.fullName||'Platform administrator'}</strong><small>Super admin</small></div></div></header>
      <main className={s.main}>
        <div className={s.titleRow}><div><span className={s.kicker}>PLATFORM MANAGEMENT</span><h1>{view==='overview'?'Command center':'Organization management'}</h1><p>{view==='overview'?'A unified overview of your SocietyOS ecosystem.':'Create, configure and support your communities from one place.'}</p></div><button onClick={openCreate} className={s.primary}><PlatformIcon name="plus"/> New organization</button></div>
        <div className={s.metrics}>
          {[{icon:'building',label:'Total organizations',value:organizations.length,sub:'All registered communities',tone:'emerald'},{icon:'check',label:'Active organizations',value:active,sub:'Available for member access',tone:'green'},{icon:'pause',label:'Inactive / expired',value:inactive+expired,sub:`${inactive} inactive · ${expired} expired`,tone:'amber'}].map(metric=><div className={s.metric} key={metric.label}><div className={s.metricHeader}><span className={`${s.metricIcon} ${s[metric.tone]}`}><PlatformIcon name={metric.icon}/></span><span>{metric.label}</span></div><strong>{loading||loadError?'—':metric.value}</strong><small>{metric.sub}</small></div>)}
        </div>
        {view==='overview'&&<div className={s.overviewGrid}>
          <div className={s.panel}><div className={s.panelHeading}><div><h2>Organization health</h2><p>Active, inactive and expired communities</p></div><PlatformIcon name="shield" size={21}/></div><div className={s.health}><div className={s.donut} style={{background:organizations.length?`conic-gradient(#119b74 0% ${active/organizations.length*100}%, #e8b96a ${active/organizations.length*100}% ${(active+inactive)/organizations.length*100}%, #d25b46 ${(active+inactive)/organizations.length*100}% 100%)`:'#e8eeeb'}}><div><strong>{organizations.length&&!loadError?Math.round(active/organizations.length*100):0}%</strong><small>Active</small></div></div><div className={s.healthLegend}><div><span className={s.greenDot}/> Active <strong>{loading||loadError?'—':active}</strong></div><div><span className={s.amberDot}/> Inactive <strong>{loading||loadError?'—':inactive}</strong></div><div><span className={s.expiredDot}/> Expired <strong>{loading||loadError?'—':expired}</strong></div><p>Organization status controls access, without deleting society data.</p></div></div></div>
          <div className={s.panel}><div className={s.panelHeading}><div><h2>Recently added</h2><p>Latest organizations on the platform</p></div><PlatformIcon name="calendar" size={21}/></div><div className={s.recentList}>{loading?<p>Loading…</p>:loadError?<p>Organization data unavailable.</p>:recent.length===0?<p>No organizations to display.</p>:recent.map(org=><div key={org.id}><span className={s.orgAvatar}>{initials(org.name)}</span><div><strong>{org.name}</strong><small>{dateLabel(org.createdAt)}</small></div><span className={org.isActive?s.greenDot:s.amberDot}/></div>)}</div></div>
        </div>}
        {table}
        <footer className={s.footer}><span>SocietyOS Platform · Secure administration</span><span>Organization management</span></footer>
      </main>
    </div>
    {notice&&<div role="status" className={s.toast}><PlatformIcon name="check"/>{notice}<button aria-label="Dismiss notification" onClick={()=>setNotice('')}><PlatformIcon name="close" size={17}/></button></div>}
    {dialog&&<div className={s.modalBackdrop} onMouseDown={e=>{if(e.target===e.currentTarget)closeDialog();}}><div role="dialog" aria-modal="true" aria-labelledby="platform-dialog-title" className={`${s.modal} ${dialog.type==='create'||dialog.type==='edit'?s.wideModal:''}`} ref={modalRef}>
      <div className={s.modalHeading}><span className={s.modalIcon}><PlatformIcon name={dialog.type==='admins'?'users':dialog.type==='status'?'shield':'building'} size={23}/></span><button aria-label="Close dialog" onClick={closeDialog} disabled={saving}><PlatformIcon name="close"/></button></div>
      <h2 id="platform-dialog-title">{dialog.type==='create'?'Create organization':dialog.type==='edit'?'Edit organization':dialog.type==='admins'?'Society administrators':dialog.type==='password'?'Reset administrator password':dialog.type==='service'?'Service validity':dialog.organization.isActive?'Deactivate organization':'Activate organization'}</h2>
      <p>{dialog.type==='create'?'Register a new community on SocietyOS.':dialog.type==='edit'?dialog.organization.name:dialog.type==='admins'?`Manage administrator access for ${dialog.organization.name}.`:dialog.type==='password'?`Set a new password for ${dialog.admin.phone}. Existing sessions will be revoked.`:dialog.type==='service'?`Set or extend service access for ${dialog.organization.name}.`:`${dialog.organization.name} will be ${dialog.organization.isActive?'unavailable for member access until reactivated':'available for member access again'}. Existing data is preserved.`}</p>
      {dialog.type==='create'||dialog.type==='edit'?<OrganizationOnboardingForm key={dialog.type==='edit'?dialog.organization.id:'create'} organization={dialog.type==='edit'?dialog.organization:undefined} legacyAdmins={admins} legacyAdminsLoading={adminsLoading} legacyAdminsError={adminsError} onRetryAdmins={()=>{if(dialog.type==='edit')void loadAdmins(dialog.organization);}} saving={saving} error={dialogError} onSave={saveOrganization} onCancel={closeDialog}/>:
      dialog.type==='service'?<form className={s.form} onSubmit={saveService}><div className={s.identityBox}><strong>Current validity: {dateOnly(dialog.organization.serviceEndDate)}</strong><small>Extensions start from the current expiry, or today if expired. Payments are not linked yet.</small></div><ServiceFields plan={servicePlan} end={serviceEnd} onPlan={setServicePlan} onEnd={setServiceEnd} min={dialog.organization.serviceEndDate&&dialog.organization.serviceEndDate>istToday()?dialog.organization.serviceEndDate:istToday()}/>{dialogError&&<div role="alert" className={s.error}>{dialogError}</div>}<div className={s.modalActions}><button type="button" className={s.secondary} onClick={closeDialog} disabled={saving}>Cancel</button><button type="submit" className={s.primary} disabled={saving}>{saving?'Saving…':'Update validity'}</button></div></form>:
      dialog.type==='password'?<form className={s.form} onSubmit={savePassword}><label>New password<input type="password" autoComplete="new-password" minLength={8} maxLength={128} required value={newPassword} onChange={e=>setNewPassword(e.target.value)}/></label><label>Confirm password<input type="password" autoComplete="new-password" minLength={8} maxLength={128} required value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)}/></label>{dialogError&&<div role="alert" className={s.error}>{dialogError}</div>}<div className={s.modalActions}><button type="button" className={s.secondary} onClick={closeDialog} disabled={saving}>Cancel</button><button className={s.primary} disabled={saving}>{saving?'Updating…':'Reset password'}</button></div></form>:
      dialog.type==='admins'?<><div className={s.adminList}>{adminsLoading?<p>Loading administrators…</p>:adminsError?<div role="alert" className={s.error}>{adminsError}<button className={s.secondary} onClick={()=>void loadAdmins(dialog.organization)}>Retry</button></div>:admins.length===0?<p>No society administrators provisioned.</p>:admins.map(admin=><div key={admin.userId} className={s.adminRow}><span className={s.orgAvatar}><PlatformIcon name="users" size={18}/></span><div><strong>{admin.phone}</strong><small>Assigned {dateLabel(admin.assignedAt)}</small></div><button type="button" className={s.secondary} onClick={()=>openPassword(dialog.organization,admin)}>Reset password</button></div>)}</div><form className={s.form} onSubmit={provision}><label>New administrator phone<input type="tel" value={phone} onChange={e=>setPhone(e.target.value)} placeholder="+91 98765 43210" required disabled={!dialog.organization.isActive||saving||adminsLoading}/></label><small className={s.help}>Grants the existing SOCIETY_ADMIN role in this organization. The administrator can sign in using their phone and existing admin authentication.</small>{dialogError&&<div role="alert" className={s.error}>{dialogError}</div>}{!dialog.organization.isActive&&<p className={s.help}>Activate this organization to provision administrators.</p>}<div className={s.modalActions}><button className={s.secondary} type="button" onClick={closeDialog} disabled={saving}>Close</button><button className={s.primary} type="submit" disabled={saving||adminsLoading||!!adminsError||!dialog.organization.isActive}>{saving?'Provisioning…':'Provision admin'}</button></div></form></>:
      <>{dialogError&&<div role="alert" className={s.error}>{dialogError}</div>}<div className={s.modalActions}><button className={s.secondary} onClick={closeDialog} disabled={saving}>Cancel</button><button className={dialog.organization.isActive?s.danger:s.primary} onClick={()=>void saveStatus()} disabled={saving}>{saving?'Updating…':dialog.organization.isActive?'Deactivate organization':'Activate organization'}</button></div></>}
    </div></div>}
  </div>;
}
