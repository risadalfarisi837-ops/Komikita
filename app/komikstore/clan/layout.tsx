import type { ReactNode } from 'react';
import { Montserrat } from 'next/font/google';

const mont = Montserrat({ subsets: ['latin'], weight: ['400', '500', '600', '700', '800', '900'], display: 'swap' });

export default function ClanLayout({ children }: { children: ReactNode }) {
  return (
    <div className={'fixed inset-0 overflow-y-auto overflow-x-hidden text-white ' + mont.className} style={{ background: '#17181c', overscrollBehavior: 'contain' }}>
      <div className="max-w-md mx-auto min-h-full relative">{children}</div>
    </div>
  );
}
