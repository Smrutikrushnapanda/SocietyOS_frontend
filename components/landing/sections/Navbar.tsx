'use client';

import LandingIcon from '../LandingIcon';

import React, { useEffect, useState, useCallback, useRef } from 'react';
import Link from 'next/link';
import apiClient from '../../../lib/api/client';
import s from './Navbar.module.css';

interface WeatherInfo {
  temperature: number;
  condition: string;
  location: string;
}

export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const headerRef = useRef<HTMLElement>(null);
  const menuToggleRef = useRef<HTMLButtonElement>(null);
  const [weather, setWeather] = useState<WeatherInfo>({
    temperature: 28,
    condition: 'Sunny',
    location: 'Bhubaneswar',
  });

  const fetchWeather = useCallback(async () => {
    try {
      const res = await apiClient.get('/weather/current');
      if (res.data?.success && res.data?.data) {
        setWeather({
          temperature: Math.round(res.data.data.temperatureC ?? 28),
          condition: res.data.data.condition ?? 'Clear',
          location: res.data.data.location ?? 'Bhubaneswar',
        });
      }
    } catch {
      // Fallback smoothly
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => { void fetchWeather(); }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchWeather]);

  useEffect(() => {
    if (!menuOpen) return;
    const desktop = window.matchMedia('(min-width: 1051px)');
    const closeOnDesktop = () => { if (desktop.matches) setMenuOpen(false); };
    const closeOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !headerRef.current?.contains(event.target)) setMenuOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
        menuToggleRef.current?.focus();
      }
    };
    desktop.addEventListener('change', closeOnDesktop);
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      desktop.removeEventListener('change', closeOnDesktop);
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [menuOpen]);

  return (
    <header ref={headerRef} className={s.header}>
      <div className={s.headerContainer}>
        <Link href="/" className={s.brand}>
          <div className={s.brandLogo}>S</div>
          <div className={s.brandText}>
            <span className={s.brandTitle}>SocietyOS</span>
            <span className={s.brandSubtitle}>Intelligent Living</span>
          </div>
        </Link>

        <button ref={menuToggleRef} type="button" className={s.menuToggle} aria-expanded={menuOpen} aria-controls="landing-nav" onClick={() => setMenuOpen(open => !open)}>{menuOpen ? "Close" : "Menu"}</button>
        <nav id="landing-nav" className={s.navMenu} data-open={menuOpen} aria-label="Main Navigation" data-lenis-prevent>
          <Link href="#security" className={s.navLink} onClick={() => setMenuOpen(false)}>Security</Link>
          <Link href="#mobile-app" className={s.navLink} onClick={() => setMenuOpen(false)}>Mobile App</Link>
          <Link href="#accounting" className={s.navLink} onClick={() => setMenuOpen(false)}>Accounting</Link>
          <Link href="#features" className={s.navLink} onClick={() => setMenuOpen(false)}>Features</Link>
          <Link href="#testimonials" className={s.navLink} onClick={() => setMenuOpen(false)}>Testimonials</Link>
          <Link href="#faq" className={s.navLink} onClick={() => setMenuOpen(false)}>FAQ</Link>
          <Link href="#contact" className={s.navLink} onClick={() => setMenuOpen(false)}>Contact Us</Link>
        </nav>

        <div className={s.navActions}>
          <div className={s.weatherWidget}>
            <span className={s.weatherDot} />
            <span><LandingIcon name="cloudSun" /> {weather.location} {weather.temperature}°C</span>
          </div>
          <Link href="/login" className={s.btnSignIn}>Sign in</Link>
          <Link href="/admin/login" className={s.btnGetStarted}>
            Get Started →
          </Link>
        </div>
      </div>
    </header>
  );
}
