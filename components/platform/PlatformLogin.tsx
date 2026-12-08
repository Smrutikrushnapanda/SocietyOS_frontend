'use client';

import { useEffect, useState, type FormEvent } from 'react';
import axios from 'axios';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import apiClient from '../../lib/api/client';
import type { AuthMeResponse } from '../../lib/api/types';
import type { AuthSuccessResponse } from '../../lib/api/auth.api';
import { flushPendingLogout, persistCredential, discardLoginSession } from '../../lib/auth/session-client';
import { sessionHeaders } from '../../lib/auth/session-transport';
import { useAuthStore } from '../../store/useAuthStore';
import { SessionStatus } from '../auth/SessionStatus';
import { PlatformIcon } from './PlatformIcon';
import s from './Platform.module.css';

export function PlatformLogin() {
  const router = useRouter();
  const isHydrated = useAuthStore(state => state.isHydrated);
  const isRestoring = useAuthStore(state => state.isRestoring);
  const sessionError = useAuthStore(state => state.sessionError);
  const isPlatform = useAuthStore(state => state.isAuthenticated && state.roles.includes('SUPER_ADMIN'));
  const hydrate = useAuthStore(state => state.hydrateSession);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => { hydrate(); }, [hydrate]);
  useEffect(() => { if (isHydrated && !isRestoring && isPlatform) router.replace('/super-admin'); }, [isHydrated, isRestoring, isPlatform, router]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !username.trim() || !password) return;
    setBusy(true); setError('');
    let issued = false;
    try {
      await flushPendingLogout();
      const response = await apiClient.post<AuthSuccessResponse>('/auth/super-admin/login', { username: username.trim(), password }, { headers: { 'X-Organization-Id': '' } });
      const session = response.data;
      if (!session?.accessToken) throw new Error('The server did not return a valid session.');
      issued = true;
      const me = await axios.get(`${apiClient.defaults.baseURL}/auth/me`, { headers: { ...sessionHeaders(), Authorization: `Bearer ${session.accessToken}` }, timeout: 15000, withCredentials: true });
      const context: AuthMeResponse = me.data?.data ?? me.data;
      if (!context?.memberships?.some(member => member.role === 'SUPER_ADMIN' && member.organizationId === null)) {
        throw new Error('This account is not a platform administrator.');
      }
      const auth = useAuthStore.getState();
      auth.clearAuth();
      auth.setAuth({ accessToken: session.accessToken, backendUser: context.user, memberships: context.memberships, organizationId: null });
      useAuthStore.getState().setOrganizationId(null);
      await persistCredential(session.refreshToken);
      setPassword('');
      router.replace('/super-admin');
    } catch (err) {
      if (issued) await discardLoginSession().catch(() => {});
      setError(err instanceof Error ? err.message : 'Unable to sign in. Please try again.');
    } finally { setBusy(false); }
  }

  if (!isHydrated || isRestoring || sessionError || isPlatform) return <SessionStatus />;

  return <main className={s.login}>
    <div className={s.loginVisual}>
      <Link href="/" className={s.wordmark}><span className={s.brandMark}>S</span><span>SocietyOS<small>PLATFORM CONTROL</small></span></Link>
      <div className={s.loginPitch}>
        <span className={s.eyebrow}><PlatformIcon name="shield" size={16}/> Restricted access</span>
        <h1>Every community.<br/><em>One control center.</em></h1>
        <p>Manage organizations, oversee access and support thriving communities from a secure, unified platform.</p>
        <div className={s.preview}>
          <div className={s.previewTop}><span className={s.previewDot}/><span>Platform overview</span><PlatformIcon name="shield" size={17}/></div>
          <div className={s.previewCards}>{[['building','Organizations'],['users','Society admins'],['shield','Platform access']].map(([icon,label]) => <div key={label}><PlatformIcon name={icon} size={23}/><div className={s.previewBar}/><small>{label}</small></div>)}</div>
          <div className={s.previewLine}><span className={s.previewDot}/> Organization management <span>Secure</span></div>
        </div>
      </div>
      <div className={s.loginFoot}>SocietyOS · Platform administration</div>
    </div>
    <div className={s.loginSide}>
      <Link href="/" className={s.mobileBrand}><span className={s.brandMark}>S</span> SocietyOS</Link>
      <div className={s.loginCard}>
        <div className={s.loginShield}><PlatformIcon name="lock" size={27}/></div>
        <span className={s.loginKicker}>SUPER ADMIN PORTAL</span>
        <h2>Sign in to your workspace</h2>
        <p>Use your platform administrator credentials to continue.</p>
        <form onSubmit={submit} className={s.form}>
          <label>Username<input autoComplete="username" value={username} onChange={e=>setUsername(e.target.value)} placeholder="Enter administrator username" required maxLength={128} /></label>
          <label>Password<div className={s.passwordWrap}><input autoComplete="current-password" type={visible?'text':'password'} value={password} onChange={e=>setPassword(e.target.value)} placeholder="Enter your password" required maxLength={256}/><button type="button" aria-label={visible?'Hide password':'Show password'} aria-pressed={visible} onClick={()=>setVisible(!visible)}><PlatformIcon name="eye"/></button></div></label>
          {error && <div role="alert" className={s.error}><PlatformIcon name="info" size={17}/>{error}</div>}
          <button className={s.primary} type="submit" disabled={busy}>{busy?'Signing in…':'Sign in securely'}<PlatformIcon name="arrow"/></button>
        </form>
        <div className={s.loginNote}><PlatformIcon name="shield" size={18}/> Authorized platform operators only. Your session is protected by server-side permissions.</div>
        <a className={s.backLink} href="/admin/login">Society administrator sign-in <PlatformIcon name="arrow" size={15}/></a>
      </div>
    </div>
  </main>;
}
