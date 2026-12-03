'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

// Fitur gelar/lencana dihapus: arahkan kembali ke ranking.
export default function LencanaRemoved() {
  const router = useRouter();
  useEffect(() => { router.replace('/ranking'); }, [router]);
  return null;
}
