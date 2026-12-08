'use client';

import type { SVGProps } from 'react';

const paths = {
  "sparkle": "M12 2l1.8 6.2L20 10l-6.2 1.8L12 18l-1.8-6.2L4 10l6.2-1.8L12 2z M5 16v4m-2-2h4M20 3v4m-2-2h4",
  "zap": "M13 2 3 14h8l-1 8 11-12h-8l1-8z",
  "users": "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.9M16 3.3a4 4 0 0 1 0 7.4",
  "door": "M4 21h16M6 21V4h12v17M6 4l8-2v19M10.5 12h.01",
  "card": "M3 5h18a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM2 10h20M6 15h3",
  "building": "M3 21h18M5 21V3h14v18M9 7h1m4 0h1M9 11h1m4 0h1M9 15h1m4 0h1M10 21v-3h4v3",
  "shield": "M12 2l8 3v6c0 5-3.5 8.5-8 11-4.5-2.5-8-6-8-11V5l8-3zM8.5 12l2.5 2.5 4.5-5",
  "trendDown": "M3 5v14h18M5 7l5 5 4-4 7 7M16 15h5v-5",
  "handshake": "M2 8l4-3 4 2 3-2 4 1 5 4-4 7-4-1-5 3-6-5-1-6zM10 7l-3 4 3 2 4-3 4 4M11 16l2 2M14 14l3 3",
  "phone": "M7 3h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM10 18h4",
  "mobile": "M7 3h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM9 11l2 2 4-4M10 18h4",
  "chart": "M3 3v18h18M7 16v-5M12 16V6M17 16V9",
  "ticket": "M3 6h18v4a2 2 0 0 0 0 4v4H3v-4a2 2 0 0 0 0-4V6zM13 6v2m0 3v2m0 3v2",
  "activity": "M3 12h4l3-8 4 16 3-8h4",
  "camera": "M3 7h4l2-3h6l2 3h4a1 1 0 0 1 1 1v12H2V8a1 1 0 0 1 1-1zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z",
  "phoneCall": "M6 3h4l1 5-3 2a13 13 0 0 0 6 6l2-3 5 1v4a2 2 0 0 1-2 2C10 20 4 14 4 5a2 2 0 0 1 2-2z",
  "pin": "M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z",
  "mail": "M3 5h18v14H3V5zM3 6l9 7 9-7",
  "package": "M3 7l9-5 9 5v10l-9 5-9-5V7zM3 7l9 5 9-5M12 12v10M7.5 4.5l9 5",
  "guest": "M16 21v-3a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v3M10 10a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM19 7v6m-3-3h6",
  "house": "M3 10l9-7 9 7M5 9v12h14V9M10 21v-6h4v6",
  "bell": "M18 8a6 6 0 0 0-12 0c0 5-2 7-3 8h18c-1-1-3-3-3-8M10 20a2 2 0 0 0 4 0",
  "octagon": "M8 2h8l6 6v8l-6 6H8l-6-6V8l6-6zM12 7v6m0 4h.01",
  "files": "M8 2h9l4 4v14H8V2zM17 2v5h4M5 6H3v16h14M11 11h7m-7 4h7",
  "receipt": "M5 3l3 2 4-2 4 2 3-2v18l-3-2-4 2-4-2-3 2V3zM9 9h6m-6 4h6m-6 4h3",
  "trendUp": "M3 19h18M5 14l5-5 4 4 7-7M16 6h5v5",
  "lock": "M5 11h14v10H5V11zM8 11V7a4 4 0 0 1 8 0v4M12 15v2",
  "megaphone": "M3 10h4l13-6v16L7 14H3v-4zM7 14l2 7h4l-2-5M20 10l2 2-2 2",
  "wrench": "M15 3a6 6 0 0 0-7 8L3 16a3 3 0 0 0 4 4l5-5a6 6 0 0 0 8-7l-4 4-4-4 3-5z",
  "vote": "M4 12h16l2 4v5H2v-5l2-4zM9 3l4 2 3 6-6 3-4-8 3-3zM8 17h8",
  "car": "M3 10l2-6h14l2 6M2 10h20v8H2v-8zM5 18v3m14-3v3M6 14h3m6 0h3",
  "help": "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM9 9a3 3 0 1 1 5 2c-1 1-2 1.5-2 3m0 4h.01",
  "message": "M21 10a8 8 0 0 1-8 8H8l-5 3 1-6a8 8 0 1 1 17-5zM8 10h.01M12 10h.01M16 10h.01",
  "cloudSun": "M8 5a4 4 0 1 1 6 4M8 1v1M2 5l1 1M18 4l-1 1M5 18a4 4 0 0 1 .5-8 6 6 0 0 1 11.5 1 3.5 3.5 0 1 1 1.5 7H5z",
  "heart": "M12 21S3 15 3 8a5 5 0 0 1 9-2 5 5 0 0 1 9 2c0 7-9 13-9 13z",
  "check": "M5 12l4 4L19 6",
  "x": "M6 6l12 12M18 6 6 18"
} as const;

export type LandingIconName = keyof typeof paths;

type Props = Omit<SVGProps<SVGSVGElement>, 'name'> & { name: LandingIconName; size?: number | string };

export default function LandingIcon({ name, size = '1em', ...props }: Props) {
  return (
    <svg data-landing-icon="" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" {...props}>
      <path d={paths[name]} />
    </svg>
  );
}
