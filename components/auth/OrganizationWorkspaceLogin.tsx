'use client';

import { useEffect, useState, type FormEvent } from 'react';
import axios from 'axios';
import { useRouter } from 'next/navigation';
import apiClient from '../../lib/api/client';
import type { AuthMeResponse } from '../../lib/api/types';
import type { AuthSuccessResponse } from '../../lib/api/auth.api';
import { flushPendingLogout, persistCredential, discardLoginSession } from '../../lib/auth/session-client';
import { sessionHeaders } from '../../lib/auth/session-transport';
import { useAuthStore } from '../../store/useAuthStore';
import { PlatformIcon } from '../platform/PlatformIcon';
import s from '../platform/Platform.module.css';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function OrganizationWorkspaceLogin({ organizationId }: { organizationId: string }) {
  const router = useRouter();
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const hydrate = useAuthStore(state => state.hydrateSession);
  const isRestoring = useAuthStore(state => state.isRestoring);
  const isHydrated = useAuthStore(state => state.isHydrated);
  const validTarget = uuid.test(organizationId);
  useEffect(() => { hydrate(); }, [hydrate]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !validTarget || !phone.trim() || !password || isRestoring || !isHydrated) return;
    setBusy(true); setError('');
    let issued = false;
    try {
      await flushPendingLogout();
      const mobileNumber = phone.replace(/[\s()-]/g, '');
      const response = await apiClient.post<AuthSuccessResponse>('/auth/login', { mobileNumber, password, organizationId }, { headers: { 'X-Organization-Id': '' } });
      const session = response.data;
      if (!session?.accessToken) throw new Error('The server did not return a valid session.');
      issued = true;
      const me = await axios.get(`${apiClient.defaults.baseURL}/auth/me`, {
        headers: { ...sessionHeaders(), Authorization: `Bearer ${session.accessToken}`, 'X-Organization-Id': organizationId },
        timeout: 15000, withCredentials: true,
      });
      const context: AuthMeResponse = me.data?.data ?? me.data;
      if (!context?.memberships?.some(member => member.role === 'SOCIETY_ADMIN' && member.organizationId === organizationId) ||
          context.memberships.some(member => member.role === 'SUPER_ADMIN' && member.organizationId === null)) {
        throw new Error('This account is not an administrator of the selected organization.');
      }
      const auth = useAuthStore.getState();
      auth.clearAuth();
      auth.setAuth({ accessToken: session.accessToken, backendUser: context.user, memberships: context.memberships, organizationId });
      useAuthStore.getState().setOrganizationId(organizationId);
      await persistCredential(session.refreshToken);
      setPassword('');
      router.replace('/admin');
    } catch (err) {
      if (issued) await discardLoginSession().catch(() => {});
      setError(err instanceof Error ? err.message : 'Unable to sign in. Please try again.');
    } finally { setBusy(false); }
  }

  return <main className={s.login}>
    <div className={s.loginVisual}>
      <a href="/super-admin" className={s.wordmark}><span className={s.brandMark}>S</span><span>SocietyOS<small>ORGANIZATION WORKSPACE</small></span></a>
      <div className={s.loginPitch}>
        <span className={s.eyebrow}><PlatformIcon name="shield" size={16}/> Separate authorization</span>
        <h1>Your community.<br/><em>Your credentials.</em></h1>
        <p>Each organization has its own protected administrator workspace. Platform administrator access does not grant access to its private business data.</p>
        <div className={s.preview}><div className={s.previewTop}><span className={s.previewDot}/> Secure organization sign-in <PlatformIcon name="lock" size={18}/></div><div className={s.previewLine}><span className={s.previewDot}/> Verified society administrator membership required</div></div>
      </div>
      <div className={s.loginFoot}>SocietyOS · Organization administration</div>
    </div>
    <div className={s.loginSide}>
      <a href="/super-admin" className={s.mobileBrand}><span className={s.brandMark}>S</span> SocietyOS</a>
      <div className={s.loginCard}>
        <div className={s.loginShield}><PlatformIcon name="lock" size={27}/></div>
        <span className={s.loginKicker}>SOCIETY ADMIN PORTAL</span>
        <h2>Organization administrator sign-in</h2>
        <p>Enter the selected organization's own administrator phone number and password. Your Super Admin credentials cannot be used here.</p>
        {!validTarget ? <div role="alert" className={s.error}>Invalid organization selection. Return to platform management and select an active organization.</div> : <form onSubmit={submit} className={s.form}>
          <label>Administrator phone number<input type="tel" autoComplete="username" value={phone} onChange={e=>setPhone(e.target.value)} placeholder="Enter administrator mobile number" required maxLength={20}/></label>
          <label>Password<div className={s.passwordWrap}><input autoComplete="current-password" type={visible?'text':'password'} value={password} onChange={e=>setPassword(e.target.value)} placeholder="Enter society admin password" required maxLength={128}/><button type="button" aria-label={visible?'Hide password':'Show password'} aria-pressed={visible} onClick={()=>setVisible(!visible)}><PlatformIcon name="eye"/></button></div></label>
          {error&&<div role="alert" className={s.error}><PlatformIcon name="info" size={17}/>{error}</div>}
          <button className={s.primary} type="submit" disabled={busy||isRestoring||!isHydrated}>{busy?'Signing in…':'Sign in to organization'}<PlatformIcon name="arrow"/></button>
        </form>}
        <div className={s.loginNote}><PlatformIcon name="shield" size={18}/> A fresh password sign-in is required even if you have an existing admin session. Passwords are verified by the backend and are never visible to the platform dashboard.</div>
        <a href="/super-admin" className={s.backLink}>Return to Super Admin <PlatformIcon name="arrow" size={15}/></a>
      </div>
    </div>
  </main>;
}
