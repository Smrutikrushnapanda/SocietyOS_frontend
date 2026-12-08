'use client';

import LandingIcon from '../LandingIcon';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import HeroCampus from '../visuals/HeroCampus';
import CountUp from '../motion/CountUp';
import EnquiryForm from './EnquiryForm';
import s from './HeroSection.module.css';

export default function HeroSection() {
  const enquiryDialog = useRef<HTMLDialogElement>(null);
  const previousBodyOverflow = useRef<string | null>(null);
  const [enquiryVersion, setEnquiryVersion] = useState(0);

  useEffect(() => () => {
    if (previousBodyOverflow.current !== null) {
      document.body.style.overflow = previousBodyOverflow.current;
    }
  }, []);

  function openEnquiry() {
    const dialog = enquiryDialog.current;
    if (!dialog || dialog.open) return;
    dialog.showModal();
    previousBodyOverflow.current = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
  }

  function resetEnquiry() {
    if (previousBodyOverflow.current !== null) {
      document.body.style.overflow = previousBodyOverflow.current;
      previousBodyOverflow.current = null;
    }
    setEnquiryVersion(previous => previous + 1);
  }


  return (
    <section className={s.heroSection}>
      <div className={s.heroGrid}>
        {/* Left Column Copy */}
        <div className={s.heroCopy}>
          <div className={s.heroBadge}>
            <span><LandingIcon name="sparkle" /></span> Next-Gen Residential Management
          </div>
          <h1 className={s.heroHeadline}>
            {["Manage", "Your", "Society", "Smarter,"].map((word,i)=><React.Fragment key={word}><span className={s.word} style={{animationDelay: i*80+"ms"}}>{word}</span>{" "}{i===1 || i===3 ? <br/> : null}</React.Fragment>)}
            <span className={s.heroHighlight}>Not Harder</span>
          </h1>
          <p className={s.heroLede}>
            All your society operations — gate access, visitor tracking, automated maintenance dues,
            complaints desk, and committee accounting — on one unified calm platform.
          </p>

          <div className={s.heroCtaRow}>
            <button type="button" className={s.btnPrimary} aria-haspopup="dialog" onClick={openEnquiry}>
              Get Started Free →
            </button>
            <Link href="/admin/login" className={s.btnSecondary}>
              Sign In
            </Link>
          </div>

          <div className={s.heroCheckmarks}>
            <div className={s.checkItem}>
              <span className={s.checkDot}><LandingIcon name="check" /></span>
              <span>No Setup Fees</span>
            </div>
            <div className={s.checkItem}>
              <span className={s.checkDot}><LandingIcon name="check" /></span>
              <span>24h Assisted Onboarding</span>
            </div>
            <div className={s.checkItem}>
              <span className={s.checkDot}><LandingIcon name="check" /></span>
              <span>Trusted by 100+ Societies</span>
            </div>
          </div>
        </div>

        {/* Right Column: Visual illustration with live telemetry chips */}
        <div className={s.heroVisualWrapper}>
          <div className={s.visualCard}>
            <div className={s.imageFrame}>
              <HeroCampus />
            </div>

            {/* Live Telemetry */}
            <div className={s.telemetryRail}>
            <div className={`${s.floatingChip} ${s.chipSolar}`}>
              <div className={`${s.chipIcon} ${s.chipSolarIcon}`}><LandingIcon name="zap" /></div>
              <div>
                <div className={s.chipLabel}>Solar Output</div>
                <div className={s.chipVal}>Generating 28.4 kW</div>
              </div>
            </div>

            <div className={`${s.floatingChip} ${s.chipVisitors}`}>
              <div className={`${s.chipIcon} ${s.chipVisitorsIcon}`}><LandingIcon name="users" /></div>
              <div>
                <div className={s.chipLabel}>Today&apos;s Visitors</div>
                <div className={s.chipVal}>14 Verified</div>
              </div>
            </div>

            <div className={`${s.floatingChip} ${s.chipGate}`}>
              <div className={`${s.chipIcon} ${s.chipGateIcon}`}><LandingIcon name="door" /></div>
              <div>
                <div className={s.chipLabel}>Gate ANPR</div>
                <div className={s.chipVal} style={{ color: '#15803d' }}>
                  ● Barrier Ready
                </div>
              </div>
            </div>

            <div className={`${s.floatingChip} ${s.chipDues}`}>
              <div className={`${s.chipIcon} ${s.chipDuesIcon}`}><LandingIcon name="card" /></div>
              <div>
                <div className={s.chipLabel}>Collections</div>
                <div className={s.chipVal}>92% Collected</div>
              </div>
            </div>
            </div>
          </div>
        </div>
      </div>

      <dialog
        ref={enquiryDialog}
        className={s.enquiryDialog}
        aria-labelledby="hero-enquiry-title"
        aria-describedby="hero-enquiry-description"
        data-lenis-prevent
        onClose={resetEnquiry}
        onClick={event => {
          if (event.target === event.currentTarget) enquiryDialog.current?.close();
        }}
      >
        <div className={s.enquiryContent}>
          <header className={s.enquiryHeader}>
            <div className={s.enquiryIcon}><LandingIcon name="building" size={24} /></div>
            <div>
              <h2 id="hero-enquiry-title">Get started with SocietyOS</h2>
              <p id="hero-enquiry-description">Tell us a little about yourself and your community.</p>
            </div>
            <button type="button" className={s.enquiryClose} aria-label="Close enquiry form" onClick={() => enquiryDialog.current?.close()}><LandingIcon name="x" size={20} /></button>
          </header>
          <EnquiryForm key={enquiryVersion} idPrefix="hero-enquiry" onDone={() => enquiryDialog.current?.close()} />
        </div>
      </dialog>

      {/* Trust Metrics Bar */}
      <div className={s.metricsBar}>
        <div className={s.metricItem}>
          <div className={s.metricIconBox}><LandingIcon name="building" /></div>
          <div>
            <div className={s.metricValue}><CountUp value={1200} suffix="+" /></div>
            <div className={s.metricLabel}>Flats Active</div>
          </div>
        </div>
        <div className={s.metricItem}>
          <div className={s.metricIconBox}><LandingIcon name="shield" /></div>
          <div>
            <div className={s.metricValue}><CountUp value={99.98} decimals={2} suffix="%" /></div>
            <div className={s.metricLabel}>Uptime & Security</div>
          </div>
        </div>
        <div className={s.metricItem}>
          <div className={s.metricIconBox}><LandingIcon name="trendDown" /></div>
          <div>
            <div className={s.metricValue}><CountUp value={40} suffix="%" /></div>
            <div className={s.metricLabel}>Admin Work Saved</div>
          </div>
        </div>
        <div className={s.metricItem}>
          <div className={s.metricIconBox}><LandingIcon name="handshake" /></div>
          <div>
            <div className={s.metricValue}><CountUp value={100} suffix="+" /></div>
            <div className={s.metricLabel}>Societies Trust Us</div>
          </div>
        </div>
      </div>
    </section>
  );
}
