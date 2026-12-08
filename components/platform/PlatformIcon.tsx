import type { ReactNode } from 'react';

const paths: Record<string, ReactNode> = {
  grid: <><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></>,
  building: <><rect x="4" y="3" width="11" height="18" rx="1.5"/><path d="M15 10h4a1 1 0 0 1 1 1v10H4M8 7h3M8 11h3M8 15h3M9.5 21v-3M17 14h1M17 17h1"/></>,
  shield: <><path d="m12 3 8 3v5c0 4.6-3.1 7.7-8 10-4.9-2.3-8-5.4-8-10V6z"/><path d="m9 12 2 2 4-4"/></>,
  users: <><circle cx="9" cy="8" r="3"/><path d="M3 21v-2a6 6 0 0 1 12 0v2M16 5a3 3 0 0 1 0 6M17 15a5 5 0 0 1 4 5"/></>,
  plus: <path d="M12 5v14M5 12h14"/>,
  search: <><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/></>,
  check: <path d="m5 12 4 4L19 6"/>,
  pause: <><circle cx="12" cy="12" r="9"/><path d="M10 8v8M14 8v8"/></>,
  refresh: <><path d="M20 11a8 8 0 1 0-2.3 6M20 4v7h-7"/></>,
  arrow: <path d="M5 12h14m-6-6 6 6-6 6"/>,
  external: <><path d="M13 5h6v6m0-6-9 9M18 14v5H5V6h5"/></>,
  edit: <><path d="m14 5 5 5M4 20l4-.8 12-12-4-4-12 12z"/></>,
  logout: <><path d="M10 4H5v16h5m5-12 4 4-4 4m-6-4h10"/></>,
  close: <path d="m6 6 12 12M18 6 6 18"/>,
  lock: <><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/></>,
  eye: <><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/></>,
  info: <><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7h.01"/></>,
  calendar: <><rect x="4" y="5" width="16" height="16" rx="2"/><path d="M8 3v4M16 3v4M4 10h16"/></>,
  menu: <path d="M4 6h16M4 12h16M4 18h16"/>,
};

export function PlatformIcon({ name, size = 20 }: { name: string; size?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{paths[name] || paths.info}</svg>;
}
