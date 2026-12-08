'use client';

import { useEffect, useState } from 'react';
import { useAuthStore } from '../../store/useAuthStore';
import { organizationsApi } from '../../lib/api/organizations.api';
import s from './ServiceRenewalReminder.module.css';

const todayIST = () => new Intl.DateTimeFormat('en-CA', {timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
type Reminder = Awaited<ReturnType<typeof organizationsApi.claimServiceReminder>>;
const pending = new Map<string,Promise<Reminder>>();
const consumed = new Set<string>();

export function ServiceRenewalReminder() {
  const org = useAuthStore(state=>state.organizationId);
  const user = useAuthStore(state=>state.backendUser?.id);
  const admin = useAuthStore(state=>state.roles.includes('SOCIETY_ADMIN'));
  const [day,setDay]=useState(todayIST);
  const [notice,setNotice]=useState<{key:string;days:number;end:string}|null>(null);
  useEffect(()=>{
    const refresh=()=>setDay(todayIST());
    const timer=window.setInterval(refresh,30000);
    window.addEventListener('focus',refresh);
    return()=>{window.clearInterval(timer);window.removeEventListener('focus',refresh);};
  },[]);
  useEffect(()=>{
    if(!org||!user||!admin)return;
    const key=org+':'+user+':'+day;
    if(consumed.has(key))return;
    let cancelled=false;
    let request=pending.get(key);
    if(!request){
      request=organizationsApi.claimServiceReminder();
      pending.set(key,request);
      request.catch(()=>pending.delete(key));
    }
    request.then(result=>{
      if(cancelled||consumed.has(key))return;
      consumed.add(key);
      pending.delete(key);
      if(result.show&&result.daysRemaining!==null&&result.endDate)setNotice({key,days:result.daysRemaining,end:result.endDate});
    }).catch(()=>{/* Offline or unauthorized: do not display unverified renewal data. */});
    return()=>{cancelled=true;};
  },[org,user,admin,day]);
  const visible=notice&&notice.key===org+':'+user+':'+day;
  useEffect(()=>{
    if(!visible)return;
    const close=(event:KeyboardEvent)=>{if(event.key==='Escape')setNotice(null);};
    window.addEventListener('keydown',close);
    return()=>window.removeEventListener('keydown',close);
  },[visible]);
  if(!visible||!notice)return null;
  return <div className={s.backdrop} onMouseDown={event=>{if(event.target===event.currentTarget)setNotice(null);}}>
    <section className={s.dialog} role="dialog" aria-modal="true" aria-labelledby="service-reminder-title">
      <div className={s.eyebrow}><span/> SOCIETYOS SERVICE</div>
      <button className={s.close} aria-label="Close renewal reminder" onClick={()=>setNotice(null)}>×</button>
      <div className={s.count}>{notice.days===0?'Today':notice.days}</div>
      <h2 id="service-reminder-title">{notice.days===0?'Your service expires today':`${notice.days} day${notice.days===1?'':'s'} to go`}</h2>
      <p>Your society’s service is valid through <strong>{new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(notice.end+'T00:00:00Z'))}</strong> (IST).</p>
      <p>Contact your SocietyOS platform administrator to extend your service and avoid interruption.</p>
      <button autoFocus className={s.primary} onClick={()=>setNotice(null)}>Got it</button>
      <small>This reminder appears at most once a day.</small>
    </section>
  </div>;
}
