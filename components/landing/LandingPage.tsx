'use client';

import React from 'react';
import LandingMotion from './motion/LandingMotion';
import s from './LandingPage.module.css';
import 'lenis/dist/lenis.css';
import Navbar from './sections/Navbar';
import HeroSection from './sections/HeroSection';
import SecuritySection from './sections/SecuritySection';
import MobileAppSection from './sections/MobileAppSection';
import AccountingSection from './sections/AccountingSection';
import OtherFeaturesSection from './sections/OtherFeaturesSection';
import TestimonialsSection from './sections/TestimonialsSection';
import FaqSection from './sections/FaqSection';
import ContactSection from './sections/ContactSection';
import FooterSection from './sections/FooterSection';

export default function LandingPage() {
  return (
    <div className={s.page} data-landing>
      <LandingMotion />
      <Navbar />
      <main>
      <HeroSection />
      <SecuritySection />
      <MobileAppSection />
      <AccountingSection />
      <OtherFeaturesSection />
      <TestimonialsSection />
      <FaqSection />
      <ContactSection />
      </main>
      <FooterSection />
    </div>
  );
}
