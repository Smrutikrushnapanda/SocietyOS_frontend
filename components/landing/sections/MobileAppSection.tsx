'use client';

import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { gsap } from 'gsap';
import LandingIcon, { type LandingIconName } from '../LandingIcon';
import s from './MobileAppSection.module.css';

type Role = 'resident' | 'guard' | 'admin';
type Screen = 'home' | 'activity' | 'profile';
type Decision = 'pending' | 'approved' | 'declined';
type ScanState = 'idle' | 'scanning' | 'verified' | 'logged';

const roles: { id: Role; title: string; label: string; icon: LandingIconName; description: string; features: string[]; initials: string; greeting: string; context: string }[] = [
  { id: 'resident', title: 'Resident App', label: 'Resident', icon: 'house', description: 'Manage everyday community life from one place.', features: ['Visitor approvals', 'Maintenance & dues', 'Amenity bookings'], initials: 'SP', greeting: 'Smruti Panda', context: 'Greenwood Heights · B-402' },
  { id: 'guard', title: 'Security Guard App', label: 'Guard', icon: 'shield', description: 'A smarter, faster gate experience for the security team.', features: ['Visitor QR scanning', 'Vehicle identification', 'Entry activity'], initials: 'SG', greeting: 'Security Desk', context: 'North Gate · Shift active' },
  { id: 'admin', title: 'Admin & Committee App', label: 'Admin', icon: 'chart', description: 'See community operations and important activity at a glance.', features: ['Collection insights', 'Staff monitoring', 'Society notices'], initials: 'AD', greeting: 'Committee Admin', context: 'Greenwood Heights · Management' },
];

interface ActivityItem { id: number; role: Role; title: string; detail: string }
const initialActivity: ActivityItem[] = [
  { id: 1, role: 'resident', title: 'Maintenance invoice issued', detail: 'December · ₹3,500' },
  { id: 2, role: 'guard', title: 'Courier entry recorded', detail: 'Main gate · Flat A-1103' },
  { id: 3, role: 'admin', title: 'Monthly collection report ready', detail: '86% collected' },
];
const screens: { id: Screen; label: string; icon: LandingIconName }[] = [
  { id: 'home', label: 'Home', icon: 'house' }, { id: 'activity', label: 'Activity', icon: 'activity' }, { id: 'profile', label: 'Profile', icon: 'users' },
];

function DemoStatus({ children, tone = 'green' }: { children: string; tone?: 'green' | 'amber' | 'red' }) {
  return <span className={s.statusChip} data-tone={tone}><i />{children}</span>;
}

export default function MobileAppSection() {
  const [role, setRole] = useState<Role>('resident');
  const [screen, setScreen] = useState<Screen>('home');
  const [paid, setPaid] = useState(false);
  const [visitor, setVisitor] = useState<Decision>('pending');
  const [passCreated, setPassCreated] = useState(false);
  const [booked, setBooked] = useState(false);
  const [scan, setScan] = useState<ScanState>('idle');
  const [noticeSent, setNoticeSent] = useState(false);
  const [reviewed, setReviewed] = useState(false);
  const [activity, setActivity] = useState<ActivityItem[]>(initialActivity);
  const [toast, setToast] = useState('');
  const nextActivityId = useRef(4);
  const stageRef = useRef<HTMLDivElement>(null);
  const floatRef = useRef<HTMLDivElement>(null);
  const phoneRef = useRef<HTMLDivElement>(null);
  const screenRef = useRef<HTMLDivElement>(null);
  const selected = roles.find(item => item.id === role)!;
  const roleActivity = activity.filter(item => item.role === role);

  function record(title: string, detail: string) {
    const id = nextActivityId.current++;
    setActivity(previous => [{ id, role, title, detail }, ...previous].slice(0, 18));
    setToast(title);
  }

  function chooseRole(next: Role) { setRole(next); setScreen('home'); setToast(''); }

  function resetDemo() {
    setPaid(false); setVisitor('pending'); setPassCreated(false); setBooked(false);
    setScan('idle'); setNoticeSent(false); setReviewed(false); setActivity(initialActivity);
    nextActivityId.current = 4; setScreen('home'); setToast('Demo reset');
  }

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(''), 2800);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (scan !== 'scanning') return;
    const timer = window.setTimeout(() => { setScan('verified'); setToast('Demo QR pass verified'); }, 1050);
    return () => window.clearTimeout(timer);
  }, [scan]);

  useEffect(() => {
    const floating = floatRef.current, phone = phoneRef.current, stage = stageRef.current;
    if (!floating || !phone || !stage) return;
    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const tween = gsap.to(floating, { y: -7, duration: 2.9, repeat: -1, yoyo: true, ease: 'sine.inOut' });
      const observer = new IntersectionObserver(([entry]) => tween.paused(!entry.isIntersecting), { threshold: 0.12 });
      observer.observe(stage);
      return () => { observer.disconnect(); tween.kill(); gsap.killTweensOf(phone); };
    });
    return () => mm.revert();
  }, []);

  useEffect(() => {
    const content = screenRef.current;
    if (!content) return;
    content.scrollTop = 0;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const animation = gsap.fromTo(content, { opacity: 0.3, y: 9 }, { opacity: 1, y: 0, duration: 0.34, ease: 'power2.out', clearProps: 'transform,opacity' });
    return () => { animation.kill(); gsap.set(content, { clearProps: 'transform,opacity' }); };
  }, [role, screen]);

  function tilt(event: PointerEvent<HTMLDivElement>) {
    const phone = phoneRef.current;
    if (!phone || event.pointerType !== 'mouse' || !window.matchMedia('(prefers-reduced-motion: no-preference) and (pointer: fine)').matches) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - 0.5, y = (event.clientY - rect.top) / rect.height - 0.5;
    gsap.to(phone, { rotationY: -9 + x * 12, rotationX: 3 - y * 8, duration: 0.55, ease: 'power2.out', overwrite: 'auto' });
  }

  function restoreTilt() {
    if (!phoneRef.current || !window.matchMedia('(prefers-reduced-motion: no-preference) and (pointer: fine)').matches) return;
    gsap.to(phoneRef.current, { rotationY: -9, rotationX: 3, duration: 0.7, ease: 'power3.out', overwrite: 'auto' });
  }

  return (
    <section id="mobile-app" className={s.section}>
      <div className={s.container}>
        <div className={s.header}>
          <div className={s.badge}><LandingIcon name="phone" size={15} /> Mobile Applications</div>
          <h2 className={s.title}>One Community. <span>Every Role.</span></h2>
          <p className={s.subtitle}>Explore how SocietyOS brings residents, security teams and committee members together in a seamless mobile experience.</p>
        </div>

        <div className={s.experience}>
          <div className={s.rolePanel}>
            <div className={s.panelEyebrow}><span /> EXPLORE THE EXPERIENCE</div>
            <h3 className={s.panelTitle}>Your society, in your pocket.</h3>
            <p className={s.panelDescription}>Select a role, then tap the phone to try a few everyday workflows.</p>
            <div className={s.roleList} aria-label="Choose an app preview">
              {roles.map(item => (
                <button key={item.id} type="button" aria-pressed={role === item.id} onClick={() => chooseRole(item.id)} className={s.roleCard} data-active={role === item.id}>
                  <span className={s.roleIcon}><LandingIcon name={item.icon} size={22} /></span>
                  <span className={s.roleCopy}><span className={s.roleTitle}>{item.title}</span><span className={s.roleDescription}>{item.description}</span></span>
                  <span className={s.roleIndicator}><LandingIcon name={role === item.id ? 'check' : 'door'} size={15} /></span>
                </button>
              ))}
            </div>
            <div className={s.selectedFeatures}>
              <div className={s.featureHeading}><LandingIcon name={selected.icon} size={17} /> {selected.label} experience</div>
              {selected.features.map(feature => <div className={s.featureRow} key={feature}><span><LandingIcon name="check" size={13} /></span>{feature}</div>)}
            </div>
            <div className={s.disclaimer}><LandingIcon name="lock" size={17} /> A safe, interactive product demo. No login, payments or real visitor data are required.</div>
          </div>

          <div className={s.stage} ref={stageRef} onPointerMove={tilt} onPointerLeave={restoreTilt}>
            <div className={s.stageTop}><div className={s.liveTag}><span /> LIVE UI DEMO</div><button type="button" className={s.resetButton} onClick={resetDemo}>Reset demo</button></div>
            <div className={s.orbitOne} aria-hidden="true" /><div className={s.orbitTwo} aria-hidden="true" />
            <div className={s.sparkOne} aria-hidden="true" /><div className={s.sparkTwo} aria-hidden="true" />
            <div className={s.deviceShadow} aria-hidden="true" />
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                inset: '8% 1% 6%',
                zIndex: 0,
                pointerEvents: 'none',
                backgroundImage: "url('/images/mobile-leaves.webp')",
                backgroundRepeat: 'no-repeat',
                backgroundPosition: 'center',
                backgroundSize: 'contain',
                filter: 'hue-rotate(65deg) saturate(.85) brightness(1.12)',
                opacity: .90,
              }}
            />
            <div className={s.floatingCard + ' ' + s.floatLeft} aria-hidden="true"><span><LandingIcon name={selected.icon} size={18} /></span><div><strong>{selected.label} mode</strong><small>Connected experience</small></div></div>
            <div className={s.floatingCard + ' ' + s.floatRight} aria-hidden="true"><span><LandingIcon name="shield" size={18} /></span><div><strong>Smart & secure</strong><small>Role-based access</small></div></div>
            <div className={s.deviceMount} ref={floatRef}>
              <div className={s.phoneFrame} ref={phoneRef} aria-label="Interactive Android phone preview">
                <div className={s.sideRail} aria-hidden="true"><i /><i /></div>
                <div className={s.phoneScreen}>
                  <div className={s.statusBar} aria-hidden="true">
                    <span>9:41</span><div className={s.cameraHole} />
                    <div className={s.statusSymbols}><span className={s.signalBars}><i /><i /><i /><i /></span><span className={s.wifi} /><span className={s.battery}><i /></span></div>
                  </div>
                  <div className={s.appHeader}>
                    <div className={s.avatar}>{selected.initials}</div>
                    <div className={s.headerProfile}><strong>{selected.greeting}</strong><small>{selected.context}</small></div>
                    <button className={s.bellButton} type="button" aria-label="Show activity" onClick={() => setScreen('activity')}><LandingIcon name="bell" size={17} /><i /></button>
                  </div>
                  <div className={s.roleTabs} aria-label="Change preview role">
                    {roles.map(item => <button type="button" key={item.id} data-active={role === item.id} aria-pressed={role === item.id} onClick={() => chooseRole(item.id)}>{item.label}</button>)}
                  </div>

                  <div className={s.screenBody} ref={screenRef} aria-label={selected.label + ' ' + screen + ' preview'}>
                    {screen === 'home' && role === 'resident' && (
                      <>
                        <div className={s.screenHeading}><div><small>YOUR DASHBOARD</small><h4>Welcome home</h4></div><DemoStatus>Demo</DemoStatus></div>
                        <div className={s.balanceCard}>
                          <div className={s.balanceTop}><span><LandingIcon name="receipt" size={15} /> Maintenance balance</span><LandingIcon name="card" size={23} /></div>
                          <div className={s.balanceValue}>{paid ? '₹0' : '₹3,500'}</div>
                          <div className={s.balanceBottom}><small>{paid ? 'Payment recorded in demo' : 'Due this month'}</small><button type="button" className={s.whiteButton} disabled={paid} onClick={() => { setPaid(true); record('Demo payment recorded', 'Maintenance · ₹3,500'); }}>{paid ? 'Paid' : 'Simulate pay'}</button></div>
                        </div>
                        <div className={s.appCard}>
                          <div className={s.cardTop}><div className={s.appIcon}><LandingIcon name="package" size={19} /></div><div className={s.cardText}><strong>Visitor request</strong><small>Delivery partner · B-402</small></div><DemoStatus tone={visitor === 'pending' ? 'amber' : visitor === 'declined' ? 'red' : 'green'}>{visitor === 'pending' ? 'Pending' : visitor === 'approved' ? 'Allowed' : 'Declined'}</DemoStatus></div>
                          {visitor === 'pending' && <div className={s.actionRow}><button type="button" className={s.primaryButton} onClick={() => { setVisitor('approved'); record('Visitor approved', 'Delivery partner · B-402'); }}><LandingIcon name="check" size={14} /> Allow</button><button type="button" className={s.dangerButton} onClick={() => { setVisitor('declined'); record('Visitor declined', 'Delivery partner · B-402'); }}><LandingIcon name="x" size={14} /> Decline</button></div>}
                        </div>
                        <div className={s.quickGrid}>
                          <button type="button" disabled={passCreated} onClick={() => { setPassCreated(true); record('Guest pass created', 'Demo QR pass · Today'); }}><LandingIcon name="ticket" size={21} /><strong>{passCreated ? 'Pass created' : 'Guest pass'}</strong><small>{passCreated ? 'Ready in activity' : 'Pre-approve a guest'}</small></button>
                          <button type="button" disabled={booked} onClick={() => { setBooked(true); record('Clubhouse booked', 'Demo booking · Tomorrow, 6 PM'); }}><LandingIcon name="activity" size={21} /><strong>{booked ? 'Booked' : 'Book amenity'}</strong><small>{booked ? 'Tomorrow, 6 PM' : 'Clubhouse slot'}</small></button>
                        </div>
                      </>
                    )}

                    {screen === 'home' && role === 'guard' && (
                      <>
                        <div className={s.screenHeading}><div><small>GATE CONTROL</small><h4>North entrance</h4></div><DemoStatus>On duty</DemoStatus></div>
                        <div className={s.scanCard}>
                          <div className={s.scanWindow} data-scanning={scan === 'scanning'}><i/><i/><i/><i/><LandingIcon name={scan === 'verified' || scan === 'logged' ? 'check' : 'camera'} size={34} />{scan === 'scanning' && <span className={s.scanLine} />}</div>
                          <strong>{scan === 'idle' ? 'Visitor QR check' : scan === 'scanning' ? 'Verifying demo pass…' : scan === 'verified' ? 'Pass verified' : 'Entry recorded'}</strong>
                          <small>{scan === 'verified' ? 'Guest · Flat A-1103' : scan === 'logged' ? 'Demo visitor entry complete' : 'Simulate a guest pass scan'}</small>
                          <button type="button" className={s.whiteButton} disabled={scan === 'scanning'} onClick={() => {
                            if (scan === 'verified') { setScan('logged'); record('Guest entry recorded', 'North gate · A-1103'); }
                            else if (scan === 'logged') setScan('idle'); else setScan('scanning');
                          }}>{scan === 'idle' ? 'Simulate scan' : scan === 'scanning' ? 'Scanning…' : scan === 'verified' ? 'Log entry' : 'Scan next visitor'}</button>
                        </div>
                        <div className={s.appCard}><div className={s.cardTop}><div className={s.appIcon}><LandingIcon name="car" size={19} /></div><div className={s.cardText}><strong>OD 02 AB 1234</strong><small>Resident vehicle · Sample</small></div><DemoStatus>Verified</DemoStatus></div></div>
                        <div className={s.appCard}><div className={s.cardTop}><div className={s.appIcon}><LandingIcon name="files" size={19} /></div><div className={s.cardText}><strong>Gate activity</strong><small>{roleActivity.length} demo records</small></div><button className={s.textButton} type="button" onClick={() => setScreen('activity')}>View</button></div></div>
                      </>
                    )}

                    {screen === 'home' && role === 'admin' && (
                      <>
                        <div className={s.screenHeading}><div><small>COMMUNITY OVERVIEW</small><h4>Management</h4></div><DemoStatus>Demo</DemoStatus></div>
                        <div className={s.collectionCard}>
                          <span>Monthly collections</span><div className={s.collectionNumber}><strong>₹12.45L</strong><span>86% collected</span></div>
                          <div className={s.chartBars} aria-label="Sample collection trend">{[44, 61, 54, 81, 68, 91].map((value, index) => <div key={index}><i style={{ height: value + '%' }} /><small>{['J','F','M','A','M','J'][index]}</small></div>)}</div>
                          <button className={s.primaryButton} type="button" disabled={reviewed} onClick={() => { setReviewed(true); record('Collections reviewed', 'Demo monthly report · 86%'); }}>{reviewed ? 'Report reviewed' : 'Review collections'}</button>
                        </div>
                        <div className={s.appCard}><div className={s.cardTop}><div className={s.appIcon}><LandingIcon name="users" size={19} /></div><div className={s.cardText}><strong>Staff on duty</strong><small>14 of 16 · Sample data</small></div><DemoStatus>Active</DemoStatus></div><div className={s.progress}><i style={{ width: '87.5%' }} /></div></div>
                        <div className={s.appCard}><div className={s.cardTop}><div className={s.appIcon}><LandingIcon name="megaphone" size={19} /></div><div className={s.cardText}><strong>Society notice</strong><small>Water maintenance reminder</small></div></div><button type="button" className={s.primaryButton} disabled={noticeSent} onClick={() => { setNoticeSent(true); record('Demo notice published', 'Water maintenance reminder'); }}>{noticeSent ? 'Published' : 'Simulate publish'}</button></div>
                      </>
                    )}

                    {screen === 'activity' && (
                      <>
                        <div className={s.screenHeading}><div><small>DEMO HISTORY</small><h4>Recent activity</h4></div><DemoStatus>Live</DemoStatus></div>
                        {roleActivity.map(item => <div className={s.appCard} key={item.id}><div className={s.cardTop}><div className={s.appIcon}><LandingIcon name="check" size={18} /></div><div className={s.cardText}><strong>{item.title}</strong><small>{item.detail}</small></div></div></div>)}
                        <button type="button" className={s.secondaryButton} onClick={() => setScreen('home')}>Back to dashboard</button>
                      </>
                    )}
                    {screen === 'profile' && (
                      <>
                        <div className={s.screenHeading}><div><small>SAMPLE ACCOUNT</small><h4>Profile</h4></div></div>
                        <div className={s.profileCard}><div className={s.profileAvatar}>{selected.initials}</div><strong>{selected.greeting}</strong><span>{selected.context}</span><DemoStatus>Demo account</DemoStatus></div>
                        <div className={s.appCard}><div className={s.cardTop}><div className={s.appIcon}><LandingIcon name="lock" size={19} /></div><div className={s.cardText}><strong>Role-based access</strong><small>{selected.label} preview only</small></div></div></div>
                        <button type="button" className={s.secondaryButton} onClick={resetDemo}>Reset all demo actions</button>
                      </>
                    )}
                  </div>

                  {toast && <div className={s.toast} role="status"><LandingIcon name="check" size={15} /> {toast}</div>}
                  <div className={s.bottomNav} aria-label="Demo app navigation">
                    {screens.map(item => <button key={item.id} type="button" aria-pressed={screen === item.id} data-active={screen === item.id} onClick={() => setScreen(item.id)}><LandingIcon name={item.icon} size={19} /><span>{item.label}</span></button>)}
                  </div>
                  <div className={s.gestureBar} aria-hidden="true"><span /></div>
                </div>
              </div>
            </div>
            <div className={s.stageBottom}><LandingIcon name="mobile" size={15} /> Android-style interactive preview <span>·</span> Tap any action</div>
          </div>
        </div>
      </div>
    </section>
  );
}
