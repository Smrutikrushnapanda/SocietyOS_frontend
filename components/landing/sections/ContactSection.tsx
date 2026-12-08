'use client';

import LandingIcon from '../LandingIcon';

import EnquiryForm from './EnquiryForm';
import s from './ContactSection.module.css';

export default function ContactSection() {

  return (
    <section id="contact" className={s.section}>
      <div className={s.container}>
        <div className={s.grid}>
          {/* Left: Contact Info */}
          <div className={s.infoCol}>
            <div className={s.badge}>
              <span><LandingIcon name="phoneCall" /></span> Get In Touch
            </div>
            <h2 className={s.title}>
              Have Questions? <br />
              <span className={s.highlight}>Let’s Connect</span>
            </h2>
            <p className={s.desc}>
              Request a customized live demo for your RWA committee, or schedule an on-campus security
              assessment. Our team responds within 2 business hours.
            </p>

            <div className={s.contactCards}>
              <div className={s.contactItem}>
                <div className={s.itemIcon}><LandingIcon name="pin" /></div>
                <div>
                  <div className={s.itemTitle}>Office Location</div>
                  <div className={s.itemVal}>Bhubaneswar, Odisha, India</div>
                </div>
              </div>

              <div className={s.contactItem}>
                <div className={s.itemIcon}><LandingIcon name="mail" /></div>
                <div>
                  <div className={s.itemTitle}>Email Address</div>
                  <div className={s.itemVal}>support@societyos.app</div>
                </div>
              </div>

              <div className={s.contactItem}>
                <div className={s.itemIcon}><LandingIcon name="phoneCall" /></div>
                <div>
                  <div className={s.itemTitle}>Direct Phone / WhatsApp</div>
                  <div className={s.itemVal}>+91 73811 42451</div>
                </div>
              </div>
            </div>
          </div>

          {/* Right: Contact Form */}
          <div className={s.formCard}>
            <div className={s.formHeader}>
              <span className={s.formHeaderIcon}><LandingIcon name="building" size={24} /></span>
              <div>
                <h3>Get started with SocietyOS</h3>
                <p>Tell us a little about yourself and your community.</p>
              </div>
            </div>
            <EnquiryForm idPrefix="contact" />
          </div>
        </div>
      </div>
    </section>
  );
}
