'use client';
import { useEffect, useState, type FormEvent } from 'react';
import type { Organization, OnboardingPayload, PlatformOrganizationAdmin, ServicePlan } from '../../lib/api/organizations.api';
import { organizationsApi } from '../../lib/api/organizations.api';
import s from './Platform.module.css';

export const istToday=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
export function daysRemaining(date?:string|null){return date?Math.round((Date.parse(date+'T00:00:00Z')-Date.parse(istToday()+'T00:00:00Z'))/86400000):null;}
export function serviceLabel(org:Organization){const days=daysRemaining(org.serviceEndDate);return !org.isActive?'Inactive':days===null?'Active':days<0?'Expired':days<=30?'Expiring soon':'Active';}
export function dateOnly(date?:string|null){return date?new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(date+'T00:00:00Z')):'Not set';}

export function ServiceFields({plan,end,onPlan,onEnd,min=istToday(),disabled=false}:{plan:ServicePlan;end:string;onPlan:(plan:ServicePlan)=>void;onEnd:(value:string)=>void;min?:string;disabled?:boolean}){
  return <><label>Service duration<select disabled={disabled} value={plan} onChange={e=>onPlan(e.target.value as ServicePlan)}><option value="6_MONTHS">6 months</option><option value="12_MONTHS">1 year</option><option value="CUSTOM">Custom end date</option></select></label>{plan==='CUSTOM'&&<label>Service valid through<input type="date" disabled={disabled} required={!disabled} min={min} value={end} onChange={e=>onEnd(e.target.value)}/></label>}</>;
}
export function OrganizationOnboardingForm({organization,saving,error,onSave,onCancel,legacyAdmins=[],legacyAdminsLoading=false,legacyAdminsError='',onRetryAdmins}:{organization?:Organization;saving:boolean;error:string;onSave:(payload:OnboardingPayload,file?:File)=>Promise<void>;onCancel:()=>void;legacyAdmins?:PlatformOrganizationAdmin[];legacyAdminsLoading?:boolean;legacyAdminsError?:string;onRetryAdmins?:()=>void}){
  const existing=organization?.onboarding;
  const legacy=!!organization&&!existing;
  const [form,setForm]=useState<OnboardingPayload>({name:organization?.name??'',address:organization?.address??'',representativeName:existing?.representativeName??'',representativeRole:existing?.representativeRole??'PRESIDENT',representativeMobile:existing?.representativeMobile??'',representativeEmail:existing?.representativeEmail??'',adminName:existing?.adminName??'',adminMobile:existing?.adminMobile??'',adminUserId:existing?.adminUserId,password:'',servicePlan:organization?.servicePlan??(organization?.serviceEndDate?'CUSTOM':'12_MONTHS'),serviceEndDate:organization?.serviceEndDate??'',extendService:!organization?.serviceEndDate});
  const [same,setSame]=useState(false);
  const [file,setFile]=useState<File>();
  const [localError,setLocalError]=useState('');
  const [showPassword,setShowPassword]=useState(false);
  const [downloading,setDownloading]=useState(false);
  const existingService=!!organization?.serviceEndDate;
  const needsNewAdmin=!organization||(legacy&&!legacyAdminsLoading&&!legacyAdminsError&&legacyAdmins.length===0);
  const adminsBlocked=legacy&&(legacyAdminsLoading||!!legacyAdminsError||(legacyAdmins.length>0&&!form.adminUserId));
  const renewMin=organization?.serviceEndDate&&organization.serviceEndDate>istToday()?organization.serviceEndDate:istToday();
  useEffect(()=>{
    if(legacy&&!legacyAdminsLoading&&legacyAdmins.length===1&&!form.adminUserId){
      const admin=legacyAdmins[0];
      setForm(current=>({...current,adminUserId:admin.userId,adminMobile:admin.phone,adminName:admin.fullName??current.adminName}));
    }
  },[legacy,legacyAdmins,legacyAdminsLoading,form.adminUserId]);
  function selectAdmin(userId:string){
    const admin=legacyAdmins.find(item=>item.userId===userId);
    setSame(false);
    setForm(current=>({...current,adminUserId:admin?.userId,adminMobile:admin?.phone??'',adminName:admin?.fullName??'',password:''}));
  }
  const set=(key:keyof OnboardingPayload,value:string)=>setForm(current=>({...current,[key]:value}));
  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();setLocalError('');
    if(!form.name.trim()||!form.address.trim()){setLocalError('Name and address are required.');return;}
    if(!existing&&!file){setLocalError('Upload an identity document.');return;}
    if(adminsBlocked){setLocalError('Select the organization administrator before saving.');return;}
    const mobile=(value:string)=>value.replace(/\D/g,'').replace(/^91(?=\d{10}$)/,'');
    if(!/^[6-9]\d{9}$/.test(mobile(form.representativeMobile))||!/^[6-9]\d{9}$/.test(mobile(same?form.representativeMobile:form.adminMobile))){setLocalError('Enter valid 10-digit Indian mobile numbers.');return;}
    if(needsNewAdmin&&!form.password){setLocalError('Set an initial administrator password.');return;}
    if(form.extendService&&form.servicePlan==='CUSTOM'&&organization?.serviceEndDate&&(form.serviceEndDate??'')<=organization.serviceEndDate){setLocalError('The new service expiry must be later than the existing expiry.');return;}
    await onSave({...form,adminMobile:same?form.representativeMobile:form.adminMobile},file);
  }
  async function download(){
    if(!organization||!existing||downloading)return;
    setDownloading(true);setLocalError('');
    try{const blob=await organizationsApi.downloadIdentity(organization.id);const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=existing.identityName;a.click();window.setTimeout(()=>URL.revokeObjectURL(url),1000);}
    catch(err){setLocalError(err instanceof Error?err.message:'Unable to download document.');}finally{setDownloading(false);}
  }
  return <form className={s.form} onSubmit={submit}>
    {legacy&&<div className={s.identityBox}><strong>Complete organization profile</strong><small>This organization was created before full onboarding. Existing details are retained; fill in missing information to complete its profile.</small></div>}
    <div className={s.formSection}><h3>01 · Organization details</h3><div className={s.formGrid}>
      <label>Organization name *<input required maxLength={255} value={form.name} onChange={e=>set('name',e.target.value)} placeholder="Emerald Heights"/></label>
      <label>Unique identifier<input readOnly value={organization?.identifier??'SOC-YYYY-##### (automatic)'}/></label>
      <label className={s.fullField}>Full address *<textarea required rows={2} maxLength={2000} value={form.address} onChange={e=>set('address',e.target.value)} placeholder="Street, city, state, PIN code"/></label>
    </div></div>
    <div className={s.formSection}><h3>02 · Society representative</h3><div className={s.formGrid}>
      <label>Representative designation *<select value={form.representativeRole} onChange={e=>set('representativeRole',e.target.value)}><option value="PRESIDENT">President</option><option value="SECRETARY">Secretary</option></select></label>
      <label>Full name *<input required maxLength={150} value={form.representativeName} onChange={e=>set('representativeName',e.target.value)}/></label>
      <label>Mobile number *<input required type="tel" value={form.representativeMobile} onChange={e=>set('representativeMobile',e.target.value)} placeholder="+91 98765 43210"/></label>
      <label>Email address *<input required type="email" maxLength={255} value={form.representativeEmail} onChange={e=>set('representativeEmail',e.target.value)}/></label>
    </div></div>
    <div className={s.formSection}><h3>03 · Identity verification</h3><div className={s.identityBox}><div><strong>{existing?'Identity document received':'Upload identity proof *'}</strong><small>PDF, JPG or PNG · maximum 5 MB. Use masked Aadhaar or another accepted ID. Only Super Admin can access it.</small></div>
    {existing&&<button className={s.secondary} type="button" onClick={()=>void download()} disabled={downloading}>{downloading?'Downloading…':`Download ${existing.identityName}`}</button>}
    <input aria-label="Identity document" type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" required={!existing} onChange={e=>{const next=e.target.files?.[0];setLocalError('');if(next&&(next.size>5*1024*1024||!['application/pdf','image/jpeg','image/png'].includes(next.type))){setLocalError('Choose a PDF, JPG or PNG file up to 5 MB.');e.target.value='';setFile(undefined);}else setFile(next);}}/>
    <small>{existing?'Replace document only if required. Document received does not mean verified.':'Identity proof is required to complete onboarding.'}</small></div></div>
    <div className={s.formSection}><h3>04 · Society administrator</h3>
    {legacy&&legacyAdminsLoading&&<p className={s.help}>Loading existing administrators…</p>}
    {legacy&&legacyAdminsError&&<div role="alert" className={s.error}>{legacyAdminsError} <button type="button" className={s.secondary} onClick={onRetryAdmins}>Retry</button></div>}
    {legacy&&legacyAdmins.length>0&&<label className={s.fullField}>Primary administrator account *<select required value={form.adminUserId??''} onChange={e=>selectAdmin(e.target.value)}><option value="">Select existing administrator</option>{legacyAdmins.map(admin=><option key={admin.userId} value={admin.userId}>{admin.fullName?admin.fullName+' · ':''}{admin.phone}</option>)}</select><small className={s.help}>Link the existing account; other administrators remain assigned.</small></label>}
    <label className={s.checkLine}><input type="checkbox" checked={same} onChange={e=>setSame(e.target.checked)}/> Use representative’s mobile number for login</label>
    <div className={s.formGrid}><label>Administrator name *<input required maxLength={150} value={form.adminName} onChange={e=>set('adminName',e.target.value)}/></label>
    <label>Admin login / WhatsApp mobile *<input type="tel" required readOnly={same} value={same?form.representativeMobile:form.adminMobile} onChange={e=>set('adminMobile',e.target.value)} placeholder="+91 98765 43210"/>{organization&&<small className={s.help}>Changing the login number signs the administrator out of their existing sessions.</small>}</label>
    <label className={s.fullField}>{needsNewAdmin?'Initial password *':'New password (optional)'}<div className={s.passwordRow}><input type={showPassword?'text':'password'} required={needsNewAdmin} minLength={8} maxLength={128} autoComplete="new-password" placeholder={needsNewAdmin?'Minimum 8 characters':'Leave blank to keep current password'} value={form.password} onChange={e=>set('password',e.target.value)}/><button type="button" className={s.secondary} onClick={()=>setShowPassword(!showPassword)}>{showPassword?'Hide':'Show'}</button></div><small className={s.help}>{needsNewAdmin?'At least 8 characters. Share credentials securely.':'The existing password is never displayed. Enter a new password only to reset it and sign the administrator out.'}</small></label>
    </div><p className={s.help}>This mobile receives OTP through the platform’s connected WhatsApp service. No separate WhatsApp account is connected by onboarding.</p></div>
    <div className={s.formSection}><h3>05 · Service validity</h3>
      {existingService&&<label className={s.checkLine}><input type="checkbox" checked={!!form.extendService} onChange={e=>setForm(current=>({...current,extendService:e.target.checked,servicePlan:e.target.checked?current.servicePlan:organization?.servicePlan??'CUSTOM',serviceEndDate:organization?.serviceEndDate??''}))}/> Extend service validity</label>}
      <div className={s.formGrid}>
        <label>Start date (IST)<input readOnly value={organization?.serviceStartDate??(organization?new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(organization.createdAt)):istToday())}/></label>
        {existingService&&<label>Current valid through<input readOnly value={dateOnly(organization?.serviceEndDate)}/></label>}
        <ServiceFields plan={form.servicePlan} end={form.serviceEndDate??''} onPlan={v=>set('servicePlan',v)} onEnd={v=>set('serviceEndDate',v)} min={renewMin} disabled={existingService&&!form.extendService}/>
      </div>
      <p className={s.help}>{existingService&&!form.extendService?'Current service dates will be preserved when you save.':existingService?'The selected duration extends the current expiry, or starts today if the service has expired.':'The society admin is reminded once daily during the final 30 days. Access expires after the last valid day.'}</p>
    </div>
    {(localError||error)&&<div role="alert" className={s.error}>{localError||error}</div>}
    <div className={s.modalActions}><button type="button" className={s.secondary} disabled={saving} onClick={onCancel}>Cancel</button><button type="submit" className={s.primary} disabled={saving||adminsBlocked}>{saving?'Saving…':organization?'Save changes':'Create organization & admin'}</button></div>
  </form>;
}
