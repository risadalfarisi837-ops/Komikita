'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { useFavorites } from '@/lib/store';
import { useSettings } from '@/lib/settings';
import { enablePush, pushSupported } from '@/lib/push';

// Kartu ajakan "Aktifkan notifikasi?" yang muncul sekali setelah beberapa detik, selama izin notifikasi belum
// pernah dijawab. Kalau dipilih "Nanti", baru ditawarkan lagi 7 hari kemudian.
const K_ASK = 'komikita-push-ask';
const WAIT_MS = 7 * 24 * 3600 * 1000;
const HIDE_ON = ['/chapter', '/admin', '/komikstore/mancing'];

export default function PushPrompt() {
  const path = usePathname() || '';
  const favorites = useFavorites((s) => s.favorites);
  const settings = useSettings();
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    if (!pushSupported() || Notification.permission !== 'default') return;
    let last = 0;
    try { last = Number(localStorage.getItem(K_ASK)) || 0; } catch { /* abaikan */ }
    if (last && Date.now() - last < WAIT_MS) return;
    const t = setTimeout(() => setShow(true), 7000);
    return () => clearTimeout(t);
  }, []);

  const rememberAsk = () => { try { localStorage.setItem(K_ASK, String(Date.now())); } catch { /* abaikan */ } };
  const close = () => setShow(false);
  const later = () => { rememberAsk(); close(); };

  const go = async () => {
    if (busy) return;
    setBusy(true); setMsg('');
    const prefs = { chapter: settings.notifChapter, reply: settings.notifReply, news: settings.notifNews };
    if (!prefs.chapter && !prefs.reply && !prefs.news) {
      prefs.chapter = true; prefs.news = true;
      settings.setSetting('notifChapter', true); settings.setSetting('notifNews', true);
    }
    const r = await enablePush(prefs, favorites.slice(0, 50).map((f) => f.link));
    setBusy(false);
    if (r === 'ok') { setMsg('Notifikasi aktif ✓'); setTimeout(close, 1600); }
    else if (r === 'denied') { rememberAsk(); setMsg('Izin ditolak. Kamu bisa menyalakannya lewat pengaturan browser.'); setTimeout(close, 3500); }
    else setMsg('Gagal mengaktifkan. Coba lagi lewat Pengaturan > Notifikasi.');
  };

  if (!show || HIDE_ON.some((p) => path.startsWith(p))) return null;

  return (
    <div className="pp-card" role="dialog" aria-label="Aktifkan notifikasi" style={{
      position: 'fixed', left: '50%', bottom: 'calc(env(safe-area-inset-bottom, 0px) + 92px)', zIndex: 55,
      width: 'min(424px, calc(100% - 24px))', boxSizing: 'border-box', padding: '14px 14px 12px', borderRadius: 18,
      background: 'linear-gradient(180deg,#34333E,#2A2931)', border: '1px solid rgba(255,255,255,.14)', boxShadow: '0 10px 30px rgba(0,0,0,.5)', color: '#fff',
    }}>
      <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
        <div style={{ flex: '0 0 auto', width: 42, height: 42, borderRadius: 14, background: 'linear-gradient(180deg,#FFDD7E,#E5A91B)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <svg className="pp-bell" width="24" height="24" viewBox="0 0 24 24" fill="#241A02" aria-hidden="true"><path d="M12 22a2.3 2.3 0 0 0 2.3-2.3h-4.6A2.3 2.3 0 0 0 12 22zm7-6.3V11a7 7 0 0 0-5.2-6.8V3.5a1.8 1.8 0 0 0-3.6 0v.7A7 7 0 0 0 5 11v4.7l-1.7 1.7V18h17.4v-.6L19 15.7z" /></svg>
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 15, fontWeight: 800, lineHeight: 1.25 }}>Aktifkan notifikasi?</div>
          <div style={{ fontSize: 12.5, fontWeight: 600, color: '#C4C2D0', lineHeight: 1.4, marginTop: 3 }}>
            Dapat kabar saat chapter baru komik favoritmu rilis dan pengumuman dari Dev, langsung ke HP.
          </div>
        </div>
      </div>
      {msg && <div style={{ fontSize: 12.5, fontWeight: 700, color: msg.includes('✓') ? '#7CE3A1' : '#FFB4B4', marginTop: 10 }}>{msg}</div>}
      <div style={{ display: 'flex', gap: 10, marginTop: 12 }}>
        <button type="button" onClick={later} style={{ flex: '0 0 auto', height: 38, padding: '0 18px', borderRadius: 99, border: '1px solid rgba(255,255,255,.18)', background: 'transparent', color: '#C4C2D0', fontSize: 13.5, fontWeight: 800, cursor: 'pointer' }}>Nanti</button>
        <button type="button" onClick={go} disabled={busy} style={{ flex: 1, height: 38, borderRadius: 99, border: 'none', background: '#3B82F6', color: '#fff', fontSize: 13.5, fontWeight: 800, cursor: busy ? 'default' : 'pointer', opacity: busy ? 0.7 : 1 }}>{busy ? 'Memproses…' : 'Aktifkan'}</button>
      </div>
    </div>
  );
}
