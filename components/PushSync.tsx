'use client';

import { useEffect } from 'react';
import { useFavorites } from '@/lib/store';
import { useSettings } from '@/lib/settings';
import { syncPush } from '@/lib/push';

// Menjaga data di server (preferensi + daftar favorit) tetap sama dengan yang ada di HP.
export default function PushSync() {
  const favorites = useFavorites((s) => s.favorites);
  const chapter = useSettings((s) => s.notifChapter);
  const reply = useSettings((s) => s.notifReply);
  const news = useSettings((s) => s.notifNews);

  useEffect(() => {
    const t = setTimeout(() => {
      syncPush({ chapter, reply, news }, favorites.slice(0, 50).map((f) => f.link));
    }, 3000);
    return () => clearTimeout(t);
  }, [favorites, chapter, reply, news]);

  return null;
}
