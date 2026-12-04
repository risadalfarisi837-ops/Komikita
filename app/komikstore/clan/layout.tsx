import type { ReactNode } from 'react';


export default function ClanLayout({ children }: { children: ReactNode }) {
  return (
    <div className={'fixed inset-0 overflow-y-auto overflow-x-hidden text-white  font-mont'} style={{ background: '#17181c', overscrollBehavior: 'contain' }}>
      <div className="max-w-md mx-auto min-h-full relative">{children}</div>
    </div>
  );
}
