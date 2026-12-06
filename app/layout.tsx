import type {Metadata, Viewport} from 'next';
import './globals.css';
import Link from 'next/link';
import { Home, Compass, Search, User } from 'lucide-react';

import BottomNav from '@/components/BottomNav';
import { Player as MusikPlayer } from '@/components/music/Player';
import RegisterSW from '@/components/RegisterSW';
import PageScale from '@/components/PageScale';
import GiftWatcher from '@/components/GiftWatcher';
import PresenceTracker from '@/components/PresenceTracker';
import NoPageZoom from '@/components/NoPageZoom';
import { FIT_VIEWPORT_JS } from '@/lib/fitViewport';
import PushSync from '@/components/PushSync';
import PushPrompt from '@/components/PushPrompt';
import PerfInit from '@/components/PerfInit';
import ScrollPause from '@/components/ScrollPause';
import { LevelSheetHost } from '@/components/LevelPill';
import { DialogHost } from '@/components/Dialog';
import ExpPop from '@/components/ExpPop';
import { SITE_URL } from '@/lib/site';


export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: 'Komikita', template: '%s' },
  description: 'Baca komik manga, manhwa, manhua gratis dan lengkap',
  openGraph: {
    title: 'Komikita',
    description: 'Baca komik manga, manhwa, manhua gratis dan lengkap',
    siteName: 'Komikita',
    locale: 'id_ID',
    type: 'website',
    images: [{ url: '/icon-512.png', width: 512, height: 512, alt: 'Komikita' }],
  },
  twitter: { card: 'summary', title: 'Komikita', description: 'Baca komik manga, manhwa, manhua gratis dan lengkap', images: ['/icon-512.png'] },
  manifest: '/manifest.json',
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/icon.png', type: 'image/png' },
    ],
    apple: '/apple-touch-icon.png',
    shortcut: '/favicon.ico',
  },
};

export const viewport: Viewport = { themeColor: '#1B1A20', width: 'device-width', initialScale: 1 };

export default function RootLayout({children}: {children: React.ReactNode}) {
  return (
    <html lang="id">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;500;600;700;800;900&family=Roboto:wght@400;500;700;900&family=Plus+Jakarta+Sans:wght@500;700;800&family=Bangers&family=Comic+Neue:wght@700;900&display=swap" />
      </head>
      <body className="font-sans bg-[#1B1A20] text-white flex flex-col min-h-screen items-center" suppressHydrationWarning>
        <div className="lg-ambient" aria-hidden />
        {/* Pas-kan lebar viewport untuk HP yang lebih lebar dari 448 dp (lihat lib/fitViewport.ts) */}
        <script dangerouslySetInnerHTML={{ __html: FIT_VIEWPORT_JS }} />
        <div className="w-full max-w-md bg-transparent relative z-[1] shadow-sm overflow-x-hidden flex flex-col">
          
          <main className="w-full relative pb-28">
            <PerfInit />
            <ScrollPause />
            <PageScale>{children}</PageScale>
          </main>

          <BottomNav />
          <ExpPop />
          <MusikPlayer />
          <RegisterSW />
          <PushSync />
          <PushPrompt />
          <GiftWatcher />
          <PresenceTracker />
          <NoPageZoom />
          <LevelSheetHost />
          <DialogHost />
        </div>
      </body>
    </html>
  );
}
