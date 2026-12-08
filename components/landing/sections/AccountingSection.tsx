'use client';

import LandingIcon, { type LandingIconName } from '../LandingIcon';
import CountUp from '../motion/CountUp';
import s from './AccountingSection.module.css';

const ACCOUNTING_POINTS: { icon: LandingIconName; title: string; desc: string }[] = [
  {
    icon: 'receipt',
    title: 'Automated Dues Generation',
    desc: 'Configure sq. ft rates, flat formula fees, and auto-dispatch digital invoices with WhatsApp notifications.',
  },
  {
    icon: 'card',
    title: 'Integrated Payment Gateway (UPI / Cards)',
    desc: 'Residents pay instantly via QR, Google Pay, or Credit Cards with zero manual ledger reconciliation.',
  },
  {
    icon: 'trendUp',
    title: 'Society Expense Tracking & Vouchers',
    desc: 'Log generator diesel expenses, security agency payments, and maintenance costs with committee approval.',
  },
  {
    icon: 'files',
    title: 'Comprehensive Financial Reports',
    desc: 'One-click balance sheets, income vs. expense statements, defaulter summaries, and Excel audit sheets.',
  },
  {
    icon: 'lock',
    title: 'Tamper-proof Audit Logs',
    desc: 'Every fee modification, waiver, or ledger update is stamped with the committee member’s digital signature.',
  },
];

const METRICS: { label: string; value: string; detail: string; icon: LandingIconName; tone: string }[] = [
  { label: 'Pending arrears', value: '₹1,96,920', detail: '42 flats pending', icon: 'receipt', tone: 'amber' },
  { label: 'Society expenses', value: '₹7,12,000', detail: 'This month', icon: 'card', tone: 'rose' },
  { label: 'Sinking reserve', value: '₹54,20,000', detail: 'Reserve fund', icon: 'shield', tone: 'green' },
];

const dueAmount = 1442000;
const collectedAmount = 1245080;
const expenseAmount = 712000;
const collectedPercent = Math.round(collectedAmount / dueAmount * 100);
const CASH_FLOW = [
  { label: 'Maintenance collections', value: '₹12,45,080', ratio: collectedAmount / dueAmount * 100, tone: 'collection' },
  { label: 'Monthly expenses', value: '₹7,12,000', ratio: expenseAmount / dueAmount * 100, tone: 'expense' },
];

export default function AccountingSection() {
  return (
    <section id="accounting" className={s.section} aria-labelledby="accounting-title">
      <div className={s.container}>
        <header className={s.sectionHeader}>
          <div>
            <div className={s.badge}><LandingIcon name="chart" size={14} /> Transparent &amp; Simple</div>
            <h2 id="accounting-title" className={s.title}>Easy Accounting &amp;<br className={s.titleBreak} /><span>Financial Management</span></h2>
          </div>
          <p className={s.desc}>Eliminate paper receipts and manual spreadsheets. Track maintenance collections, vendor payments, and society reserves in one clear audit dashboard.</p>
        </header>

        <div className={s.grid}>
          <div className={s.dashboard} aria-label="Illustrative society financial dashboard">
            <div className={s.dashboardHeader}>
              <div className={s.dashboardIdentity}>
                <div className={s.dashboardLogo}><LandingIcon name="chart" size={24} /></div>
                <div><span className={s.dashboardEyebrow}>SOCIETYOS FINANCE</span><h3>Financial overview</h3></div>
              </div>
              <div className={s.monthChip}><LandingIcon name="receipt" size={15} /> October 2026</div>
            </div>

            <div className={s.dashboardBody}>
              <div className={s.collectionPanel}>
                <div className={s.collectionInfo}>
                  <span className={s.panelLabel}><span className={s.statusDot} /> Maintenance collections</span>
                  <span className={s.balance}>₹12,45,080</span>
                  <span className={s.totalDues}>of ₹14,42,000 total dues</span>
                  <div className={s.progressTrack} role="progressbar" aria-label="Maintenance dues collected" aria-valuenow={collectedPercent} aria-valuemin={0} aria-valuemax={100}>
                    <div data-chart-bar style={{ width: collectedPercent + '%' }} />
                  </div>
                  <div className={s.progressLegend}><span><i /> Collected</span><span><i /> Outstanding</span></div>
                </div>
                <div className={s.gauge}>
                  <svg viewBox="0 0 120 120" className={s.gaugeSvg} aria-hidden="true">
                    <defs><linearGradient id="accounting-gauge-green" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#035f4f" /><stop offset="100%" stopColor="#36b58c" /></linearGradient></defs>
                    <circle cx="60" cy="60" r="49" fill="none" stroke="#dcebe4" strokeWidth="10" />
                    <circle data-chart-ring cx="60" cy="60" r="49" fill="none" stroke="url(#accounting-gauge-green)" strokeWidth="10" strokeLinecap="round" pathLength="100" strokeDasharray={collectedPercent + ' 100'} transform="rotate(-90 60 60)" />
                  </svg>
                  <div className={s.gaugeCenter}><strong><CountUp value={collectedPercent} suffix="%" /></strong><small>Collected</small></div>
                </div>
              </div>

              <div className={s.metricGrid} data-reveal-group>
                {METRICS.map(metric => (
                  <div className={s.metric} data-tone={metric.tone} key={metric.label}>
                    <span className={s.metricIcon}><LandingIcon name={metric.icon} size={17} /></span>
                    <span className={s.metricLabel}>{metric.label}</span>
                    <strong className={s.metricValue}>{metric.value}</strong>
                    <small>{metric.detail}</small>
                  </div>
                ))}
              </div>

              <div className={s.cashFlow}>
                <div className={s.cashFlowHeader}>
                  <div><span className={s.panelLabel}>MONTHLY PERFORMANCE</span><h4>Collections vs. expenses</h4></div>
                  <span className={s.chartLabel}>October</span>
                </div>
                <div className={s.chartRows} aria-label="Collections and expense comparison; scale based on total monthly dues">
                  {CASH_FLOW.map(item => (
                    <div className={s.chartRow} data-tone={item.tone} key={item.label}>
                      <div className={s.chartRowLabel}><span>{item.label}</span><strong>{item.value}</strong></div>
                      <div className={s.chartTrack} aria-hidden="true"><div data-chart-bar style={{ width: item.ratio + '%' }} /></div>
                    </div>
                  ))}
                </div>
                <div className={s.chartScale}><span>₹0</span><span>₹7.21L</span><span>₹14.42L</span></div>
              </div>

              <div className={s.dashboardFooter}><span><LandingIcon name="shield" size={16} /> Audit-ready financial view</span><span className={s.demoTag}><i /> Sample data</span></div>
            </div>
          </div>

          <div className={s.capabilities}>
            <div className={s.capabilityHeading}>
              <span className={s.capabilityEyebrow}>BUILT FOR COMMITTEES</span>
              <h3>Every rupee accounted for.</h3>
              <p>Manage the complete financial workflow, from dues to audit reports.</p>
            </div>
            <div className={s.pointsList} data-reveal-group>
              {ACCOUNTING_POINTS.map(point => (
                <div key={point.title} className={s.pointItem}>
                  <div className={s.pointIcon}><LandingIcon name={point.icon} size={21} /></div>
                  <div className={s.pointCopy}>
                    <h4>{point.title}</h4>
                    <p>{point.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
