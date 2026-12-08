'use client';

import { Component, useCallback, useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import styles from './HeroCampus.module.css';
import {getCampusClock, daylightOptions, seasonOptions, labels, type DaylightChoice, type SeasonChoice} from './campusAtmosphere';

const Campus = dynamic(() => import('./CampusScene'), { ssr: false });
type Mode = 'checking' | 'static' | 'interactive' | 'unsupported';
class SceneBoundary extends Component<{children: ReactNode; onFailure: () => void}, {failed: boolean}> {
  state = {failed: false};
  static getDerivedStateFromError() { return {failed: true}; }
  componentDidCatch() { this.props.onFailure(); }
  render() { return this.state.failed ? null : this.props.children; }
}

export default function HeroCampus() {
  const ref = useRef<HTMLDivElement>(null);
  const displayedAngle = useRef(0);
  const modeRef = useRef<Mode>("checking");
  const drag = useRef<{id: number; x: number; angle: number} | null>(null);
  const [mode, setMode] = useState<Mode>('checking');
  const [visible, setVisible] = useState(false);
  const [ready, setReady] = useState(false);
  const [angle, setAngle] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [autoRotate, setAutoRotate] = useState(false);
  const [activityPaused,setActivityPaused] = useState(false);
  const [clock, setClock] = useState<ReturnType<typeof getCampusClock> | null>(null);
  const [daylightChoice, setDaylightChoice] = useState<DaylightChoice>('auto');
  const [seasonChoice, setSeasonChoice] = useState<SeasonChoice>('auto');
  const daylight = daylightChoice === 'auto' ? clock?.daylight ?? 'day' : daylightChoice;
  const season = seasonChoice === 'auto' ? clock?.season ?? 'winter' : seasonChoice;
  useEffect(() => {
    const update = () => setClock(getCampusClock());
    const first = window.setTimeout(update, 0);
    const interval = window.setInterval(update, 30000);
    document.addEventListener('visibilitychange', update);
    return () => { window.clearTimeout(first); window.clearInterval(interval); document.removeEventListener('visibilitychange', update); };
  }, []);

  useEffect(() => {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const desktop = matchMedia('(min-width: 900px) and (pointer: fine)');
    let supported = false;
    let inView = false;
    try {
      const gl = document.createElement('canvas').getContext('webgl2');
      supported = !!gl;
      gl?.getExtension('WEBGL_lose_context')?.loseContext();
    } catch {}
    const updateMode = () => {
      setReducedMotion(reduced.matches);
      const nextMode = !supported ? "unsupported" : desktop.matches && !reduced.matches ? "interactive" : "static";
      if (modeRef.current !== nextMode) {
        modeRef.current = nextMode;
        setReady(false);
        setAutoRotate(false);
        setMode(nextMode);
      }
    };
    const timer = window.setTimeout(updateMode, 0);
    const updateVisibility = () => setVisible(inView && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      updateVisibility();
    }, { rootMargin: '60px' });
    if (ref.current) observer.observe(ref.current);
    desktop.addEventListener('change', updateMode);
    reduced.addEventListener('change', updateMode);
    document.addEventListener('visibilitychange', updateVisibility);
    return () => {
      window.clearTimeout(timer);
      observer.disconnect();
      desktop.removeEventListener('change', updateMode);
      reduced.removeEventListener('change', updateMode);
      document.removeEventListener('visibilitychange', updateVisibility);
    };
  }, []);

  const onReady = useCallback(() => setReady(true), []);
  const onFailure = useCallback(() => { modeRef.current = 'unsupported'; setMode('unsupported'); setReady(false); }, []);
  const enable = () => { modeRef.current = 'interactive'; setReady(false); setMode('interactive'); };
  const onAngle = useCallback((value: number) => {
    displayedAngle.current = value;
    const degrees = String(Math.round(value * 180 / Math.PI));
    if (ref.current?.dataset.campusAngle !== degrees) ref.current?.setAttribute("data-campus-angle", degrees);
  }, []);
  const rotate = (amount: number) => { setAutoRotate(false); setAngle(value => (autoRotate ? displayedAngle.current : value) + amount); };
  const toggleAutoRotate = () => { if (autoRotate) setAngle(displayedAngle.current); setAutoRotate(!autoRotate); };
  const reset = () => { setAutoRotate(false); setAngle(0); };
  const startDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (!ready || (event.pointerType === 'mouse' && event.button !== 0)) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = {id: event.pointerId, x: event.clientX, angle: displayedAngle.current};
    setAngle(displayedAngle.current);
    setAutoRotate(false);
    setDragging(true);
  };
  const moveDrag = (event: PointerEvent<HTMLDivElement>) => {
    const active = drag.current;
    if (active?.id === event.pointerId) setAngle(active.angle + (event.clientX - active.x) * 0.012);
  };
  const stopDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (drag.current?.id !== event.pointerId) return;
    drag.current = null;
    setDragging(false);
  };

  const interactive = mode === 'interactive';
  const loading = mode === 'checking' || (interactive && !ready);
  return (
    <div ref={ref} className={styles.root} data-campus-mode={mode} data-campus-ready={interactive && ready} data-daylight={daylight} data-season={season} data-campus-activity={activityPaused||reducedMotion?"paused":"playing"}>
      <div className={styles.sky} aria-hidden="true"><span className={styles.celestial}/><span className={styles.cloudOne}/><span className={styles.cloudTwo}/><span className={styles.stars}/></div>
      {(mode === 'static' || mode === 'unsupported') && (
        <Image src="/images/society-campus-front.svg" className={styles.staticImage} alt="Front view of three contemporary apartment towers, landscaped gardens, streetlights and a gated entrance" fill sizes="(max-width: 900px) 100vw, 55vw" style={{objectFit:'contain'}} />
      )}
      {(mode === "static" || mode === "unsupported") && (daylight === "evening" || daylight === "night") && <Image src="/images/society-campus-front-lights.svg" className={styles.staticLights} alt="" fill sizes="(max-width: 900px) 100vw, 55vw" />}
      {loading && <div className={styles.loading} role="status"><span className={styles.loader} aria-hidden="true"/><span>Loading 3D society…</span></div>}
      {interactive && (
        <SceneBoundary onFailure={onFailure}>
          <div className={styles.viewport} data-ready={ready} data-dragging={dragging} aria-label="Interactive 3D residential society" role="group" onPointerDown={startDrag} onPointerMove={moveDrag} onPointerUp={stopDrag} onPointerCancel={stopDrag} onLostPointerCapture={stopDrag}>
            <Campus angle={angle} active={visible || !ready} autoRotate={autoRotate && !reducedMotion} reducedMotion={reducedMotion} onReady={onReady} onFailure={onFailure} onAngle={onAngle} daylight={daylight} season={season} activityPaused={activityPaused} />
          </div>
        </SceneBoundary>
      )}
      {!loading && <div className={styles.atmosphere}>
        <div className={styles.sceneLabel}><span className={styles.sceneDot}/><span>{labels[daylight]} · {labels[season]}</span></div>
        <div className={styles.selects}>
          <label className={styles.selectLabel}><span>Time of day</span><select aria-label="Time of day" value={daylightChoice} onChange={e=>setDaylightChoice(e.target.value as DaylightChoice)}><option value="auto">Auto time</option>{daylightOptions.map(value=><option key={value} value={value}>{labels[value]}</option>)}</select></label>
          <label className={styles.selectLabel}><span>Season</span><select aria-label="Season" value={seasonChoice} onChange={e=>setSeasonChoice(e.target.value as SeasonChoice)}><option value="auto">Auto season</option>{seasonOptions.map(value=><option key={value} value={value}>{labels[value]}</option>)}</select></label>
        </div>
      </div>}
      {!loading && season==='winter' && <div className={styles.mist} aria-hidden="true"/>}
      {!loading && season==='monsoon' && !interactive && <div className={styles.staticRain} aria-hidden="true"/>}
      {interactive && ready && <div className={styles.controls} role="group" aria-label="3D rotation controls">
        <button type="button" onClick={() => rotate(-Math.PI / 4)} aria-label="Rotate left" title="Rotate left">↶</button>
        <button type="button" onClick={() => rotate(Math.PI / 4)} aria-label="Rotate right" title="Rotate right">↷</button>
        {!reducedMotion && <button type="button" onClick={toggleAutoRotate} aria-pressed={autoRotate} title="Auto rotate">{autoRotate ? 'Pause' : 'Auto rotate'}</button>}
        {!reducedMotion && <button type="button" onClick={()=>setActivityPaused(value=>!value)} aria-label={activityPaused?'Resume campus activity':'Pause campus activity'} aria-pressed={activityPaused} title={activityPaused?'Resume campus activity':'Pause campus activity'}>{activityPaused?'▶':'Ⅱ'}</button>}
        <button type="button" onClick={reset} title="Reset view">Reset</button>
        <span className={styles.hint}>Drag to rotate</span>
      </div>}
      {mode === 'static' && <button type="button" className={styles.enable} onClick={enable}>Explore in 3D ↻</button>}
    </div>
  );
}
