import type { Metadata, Viewport } from 'next';
import LandingPage from '../components/landing/LandingPage';

export const metadata: Metadata = {
  title: 'SocietyOS — Intelligent Living',
  description: 'Manage your society smarter with gate security, visitor tracking, maintenance dues, complaints and accounting.',
  icons: {icon: [{url:'/images/societyos-icon.svg',type:'image/svg+xml'},{url:'/images/societyos-icon-32.png',sizes:'32x32'}],apple:'/images/societyos-apple.png'},
  openGraph: {title:'SocietyOS — Intelligent Living',description:'Manage your society smarter, not harder.',images:[{url:'/images/societyos-og.png',width:1200,height:630,alt:'SocietyOS residential society management platform'}],type:'website'},
};
export const viewport: Viewport = {width:'device-width',initialScale:1,userScalable:true};
export default function HomePage() {
  return <LandingPage />;
}
