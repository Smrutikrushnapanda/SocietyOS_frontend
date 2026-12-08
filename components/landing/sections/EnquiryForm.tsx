'use client';

import { useState, type FormEvent } from 'react';
import LandingIcon from '../LandingIcon';
import s from './EnquiryForm.module.css';

type EnquiryFormProps = {
  idPrefix: string;
  onDone?: () => void;
};

export default function EnquiryForm({ idPrefix, onDone }: EnquiryFormProps) {
  const fieldId = (name: string) => idPrefix + '-' + name;
  const [enquiry, setEnquiry] = useState({ name: '', mobile: '', email: '', societySize: '', message: '' });
  const [attempted, setAttempted] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const mobile = enquiry.mobile.trim();
  const email = enquiry.email.trim();
  const mobileDigits = mobile.replace(/\D/g, '');
  const errors = {
    name: !enquiry.name.trim() ? 'Enter your full name.' : '',
    contact: !mobile && !email ? 'Enter a mobile number or an email address.' : '',
    mobile: mobile && (!/^\+?[0-9 ()-]+$/.test(mobile) || mobileDigits.length < 7 || mobileDigits.length > 15) ? 'Enter a valid mobile number.' : '',
    email: email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? 'Enter a valid email address.' : '',
    societySize: enquiry.societySize && (!Number.isSafeInteger(Number(enquiry.societySize)) || Number(enquiry.societySize) < 1) ? 'Enter a positive number of flats.' : '',
  };

  function updateEnquiry(field: keyof typeof enquiry, value: string) {
    setEnquiry(previous => ({ ...previous, [field]: value }));
  }

  function submitEnquiry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAttempted(true);
    if (Object.values(errors).some(Boolean)) return;
    setSubmitted(true);
  }

  function finishEnquiry() {
    if (onDone) { onDone(); return; }
    setEnquiry({ name: '', mobile: '', email: '', societySize: '', message: '' });
    setAttempted(false);
    setSubmitted(false);
  }

  return submitted ? (
    <div className={s.enquirySuccess} role="status">
      <span className={s.enquirySuccessIcon}><LandingIcon name="check" size={29} /></span>
      <h3>Your details are ready!</h3>
      <p>This is a UI preview. Your information has not been sent or saved.</p>
      <button type="button" className={s.enquirySubmit} onClick={finishEnquiry}>{onDone ? 'Done' : 'Send another enquiry'}</button>
    </div>
  ) : (
    <form className={s.enquiryForm} noValidate onSubmit={submitEnquiry}>
      <div className={s.enquiryField}>
        <label htmlFor={fieldId('name')}>Full name <span className={s.enquiryRequired}>*</span></label>
        <input id={fieldId('name')} name="name" required autoComplete="name" placeholder="Enter your full name" maxLength={100} value={enquiry.name} onChange={event => updateEnquiry('name', event.target.value)} aria-invalid={attempted && !!errors.name} aria-describedby={attempted && errors.name ? fieldId('name-error') : undefined} />
        {attempted && errors.name && <span id={fieldId('name-error')} className={s.enquiryError} role="alert">{errors.name}</span>}
      </div>
      <div className={s.enquiryField}>
        <label htmlFor={fieldId('size')}>Society size <span className={s.enquiryOptional}>(optional)</span></label>
        <input id={fieldId('size')} name="societySize" type="number" inputMode="numeric" min={1} step={1} placeholder="Number of flats / units" value={enquiry.societySize} onChange={event => updateEnquiry('societySize', event.target.value)} aria-invalid={attempted && !!errors.societySize} aria-describedby={attempted && errors.societySize ? fieldId('size-error') : undefined} />
        {attempted && errors.societySize && <span id={fieldId('size-error')} className={s.enquiryError} role="alert">{errors.societySize}</span>}
      </div>
      <fieldset className={s.enquiryContactGroup} aria-describedby={attempted && errors.contact ? fieldId('contact-error') : undefined}>
        <legend>Contact details <span className={s.enquiryOptional}>(at least one)</span> <span className={s.enquiryRequired}>*</span></legend>
        <div className={s.enquiryContactGrid}>
          <div className={s.enquiryField}>
            <label htmlFor={fieldId('mobile')}>Mobile number</label>
            <input id={fieldId('mobile')} name="mobile" type="tel" autoComplete="tel" placeholder="+91 98765 43210" maxLength={20} value={enquiry.mobile} onChange={event => updateEnquiry('mobile', event.target.value)} aria-invalid={attempted && !!(errors.mobile || errors.contact)} aria-describedby={attempted && errors.mobile ? fieldId('mobile-error') : undefined} />
            {attempted && errors.mobile && <span id={fieldId('mobile-error')} className={s.enquiryError} role="alert">{errors.mobile}</span>}
          </div>
          <div className={s.enquiryField}>
            <label htmlFor={fieldId('email')}>Email address</label>
            <input id={fieldId('email')} name="email" type="email" autoComplete="email" placeholder="you@example.com" maxLength={254} value={enquiry.email} onChange={event => updateEnquiry('email', event.target.value)} aria-invalid={attempted && !!(errors.email || errors.contact)} aria-describedby={attempted && errors.email ? fieldId('email-error') : undefined} />
            {attempted && errors.email && <span id={fieldId('email-error')} className={s.enquiryError} role="alert">{errors.email}</span>}
          </div>
        </div>
        {attempted && errors.contact && <p id={fieldId('contact-error')} className={s.enquiryError} role="alert">{errors.contact}</p>}
      </fieldset>
      <div className={`${s.enquiryField} ${s.enquiryFieldFull}`}>
        <label htmlFor={fieldId('message')}>Message <span className={s.enquiryOptional}>(optional)</span></label>
        <textarea id={fieldId('message')} name="message" rows={2} maxLength={1000} placeholder="Anything you would like us to know?" value={enquiry.message} onChange={event => updateEnquiry('message', event.target.value)} />
      </div>
      <button type="submit" className={s.enquirySubmit}>Submit enquiry →</button>
    </form>
  );
}