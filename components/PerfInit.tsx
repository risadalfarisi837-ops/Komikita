'use client';

import { useEffect } from 'react';
import { applyPerf } from '@/lib/perf';

// Menandai <html data-perf="low|mid|high" /> supaya CSS bisa mematikan efek berat di HP kentang.
export default function PerfInit() {
  useEffect(() => { applyPerf(); }, []);
  return null;
}
