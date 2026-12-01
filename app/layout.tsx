import type {Metadata} from 'next';
import './globals.css';
import { Plus_Jakarta_Sans } from 'next/font/google';
import Link from 'next/link';
import { Home, Compass, Search, User } from 'lucide-react';

import BottomNav from '@/components/BottomNav';
import RegisterSW from '@/components/RegisterSW';
import PageScale from '@/components/PageScale';
import GiftWatcher from '@/components/GiftWatcher';
import PresenceTracker from '@/components/PresenceTracker';
import NoPageZoom from '@/components/NoPageZoom';
import PerfInit from '@/components/PerfInit';
import ScrollPause from '@/components/ScrollPause';
import { LevelSheetHost } from '@/components/LevelPill';
import { DialogHost } from '@/components/Dialog';

const jakarta = Plus_Jakarta_Sans({ subsets: ['latin'], weight: ['500', '700', '800'], display: 'swap', variable: '--font-jakarta' });

export const metadata: Metadata = {
  title: 'Komikita',
  description: 'Baca komik manga, manhwa, manhua gratis dan lengkap',
  manifest: '/manifest.json',
  themeColor: '#1B1A20',
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/icon.png', type: 'image/png' },
    ],
    apple: '/apple-touch-icon.png',
    shortcut: '/favicon.ico',
  },
};

export default function RootLayout({children}: {children: React.ReactNode}) {
  return (
    <html lang="id" className={jakarta.variable}>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Montserrat:wght@500;600;700;800&display=swap" />
      </head>
      <body className="font-sans bg-[#1B1A20] text-white flex flex-col min-h-screen items-center" suppressHydrationWarning>
        <div className="w-full max-w-md bg-[#1B1A20] relative shadow-sm overflow-x-hidden flex flex-col">
          
          <main className="w-full relative pb-28">
            <PerfInit />
            <ScrollPause />
            <PageScale>{children}</PageScale>
          </main>

          <BottomNav />
          <RegisterSW />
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
