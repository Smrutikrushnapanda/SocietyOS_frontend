'use client';

import Image from 'next/image';
import LandingIcon from '../LandingIcon';
import TiltCard from '../motion/TiltCard';
import s from './OtherFeaturesSection.module.css';

const FEATURES = [
  {
    icon: <LandingIcon name="megaphone" />,
    title: 'Digital Notice Board',
    desc: 'Share important announcements, AGM notices and emergency updates with delivery receipts.',
    image: 'notice-board.webp',
  },
  {
    icon: <LandingIcon name="wrench" />,
    title: 'Complaints & Helpdesk',
    desc: 'Raise tickets with photos, assign technicians and track SLA timers and resident feedback.',
    image: 'helpdesk.webp',
  },
  {
    icon: <LandingIcon name="vote" />,
    title: 'Society Polls & Voting',
    desc: 'Make decisions on community rules and budgets with verifiable digital voting for owners.',
    image: 'voting.webp',
  },
  {
    icon: <LandingIcon name="activity" />,
    title: 'Amenity Booking',
    desc: 'Book pools, courts and party halls with clear availability calendars and guest rules.',
    image: 'amenities.webp',
  },
  {
    icon: <LandingIcon name="users" />,
    title: 'Staff & Maid Attendance',
    desc: 'Track staff, drivers and household help with daily check-ins and instant entry alerts.',
    image: 'attendance.webp',
  },
  {
    icon: <LandingIcon name="car" />,
    title: 'Vehicle & Parking Slot Registry',
    desc: 'Manage assigned parking, guest vehicles and unauthorized parking across your community.',
    image: 'parking.webp',
  },
];

export default function OtherFeaturesSection() {
  return (
    <section id="features" className={s.section} aria-labelledby="community-features-heading">
      <div className={s.container}>
        <header className={s.header}>
          <div>
            <div className={s.badge}>
              <LandingIcon name="activity" /> More Powerful Features
            </div>
            <h2 id="community-features-heading" className={s.title}>
              All the Tools You Need <br className={s.titleBreak} />
              <span className={s.highlight}>for a Better Community</span>
            </h2>
          </div>
          <p className={s.subtitle}>
            A complete suite of tools to simplify everyday community management,
            connect residents and help your committee get more done — all in one place.
          </p>
        </header>

        <div className={s.grid} data-reveal-group>
          {FEATURES.map((f) => (
            <TiltCard key={f.title} className={s.card}>
              <div className={s.media} aria-hidden="true">
                <Image
                  src={`/images/${f.image}`}
                  alt=""
                  fill
                  unoptimized
                  sizes="(max-width: 640px) 65vw, (max-width: 1024px) 32vw, 260px"
                  className={s.photo}
                />
              </div>
              <div className={s.content}>
                <div className={s.iconBox} aria-hidden="true">{f.icon}</div>
                <h3 className={s.cardTitle}>{f.title}</h3>
                <p className={s.cardDesc}>{f.desc}</p>
              </div>
            </TiltCard>
          ))}
        </div>
      </div>
    </section>
  );
}
