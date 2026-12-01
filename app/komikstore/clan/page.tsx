'use client';

import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { loginWithGoogle } from '@/lib/firebase-client';
import { CLAN_COLORS, CREATE_COST, EMBLEM_COUNT, EMBLEM_RING, createClan, crystalOf, fb, myClanId, myLevel, nf } from '@/lib/clan';
import { ClanRibbon, EmblemDot } from '@/components/clan/ClanBadge';
import { BLUE, CARD, CSS, Gem, MUTED, Search, Sheet, Toast, field } from '@/components/clan/ui';

// Semua ukuran di halaman ini diukur dari screenshot (lebar 1080) lalu diskalakan ke lebar layar,
// jadi proporsinya selalu sama persis di HP mana pun. Angka di u(...) = piksel pada screenshot.
function useU() {
  const [w, setW] = useState(411);
  useEffect(() => {
    const f = () => setW(Math.min(window.innerWidth, 448));
    f();
    window.addEventListener('resize', f);
    return () => window.removeEventListener('resize', f);
  }, []);
  return (n: number) => (w / 1080) * n;
}

function Step({ u, n, title, sub, last, children }: { u: (n: number) => number; n: number; title: string; sub: string; last?: boolean; children?: ReactNode }) {
  return (
    <div style={{ display: 'flex', gap: u(32) }}>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: u(74), flex: '0 0 auto' }}>
        <div style={{ width: u(74), height: u(74), borderRadius: '50%', background: '#2f6fe4', color: '#fff', fontWeight: 800, fontSize: u(34), display: 'flex', alignItems: 'center', justifyContent: 'center', flex: '0 0 auto' }}>{n}</div>
        {!last && <div style={{ width: u(5), flex: 1, background: '#2a4b8f', margin: u(8) + 'px 0 ' + u(-2) + 'px', borderRadius: 3 }} />}
      </div>
      <div style={{ flex: 1, minWidth: 0, paddingBottom: last ? 0 : u(46) }}>
        <div style={{ fontSize: u(40), fontWeight: 800, lineHeight: u(74) + 'px' }}>{title}</div>
        <div style={{ fontSize: u(30), color: MUTED, lineHeight: u(43) + 'px' }}>{sub}</div>
        {children}
      </div>
    </div>
  );
}

const FEATURES = [
  { t: 'Chat clan', s: 'Ngobrol khusus anggota', d: 'M4 4h16v12H8l-4 4zM8 9h8M8 12h5' },
  { t: 'Hall', s: 'Nobar bareng anggota', d: 'M3 5h18v12H3zM9 20h6M10 9l5 3-5 3z' },
  { t: 'Klaim harian', s: 'WibuGem gratis tiap hari', gem: true },
  { t: 'Gacha badge', s: 'Emblem dan warna clan', d: 'M7 5l9 2-2 12-9-2zM17 7l3 1-2 11' },
];

export default function ClanIntroPage() {
  const router = useRouter();
  const u = useU();
  const [uid, setUid] = useState('');
  const [me, setMe] = useState({ uid: '', name: '', photo: '' });
  const [crystal, setCrystal] = useState(0);
  const [sheet, setSheet] = useState(false);
  const [name, setName] = useState('');
  const [tag, setTag] = useState('');
  const [emblem, setEmblem] = useState(0);
  const [color, setColor] = useState(0);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [toast, setToast] = useState<{ t: string; k: number } | null>(null);
  const say = (t: string) => setToast({ t, k: Date.now() });

  useEffect(() => {
    let stop = false;
    let off: (() => void) | undefined;
    fb().then(({ auth, db }) => {
      if (stop) return;
      off = auth.onAuthStateChanged(async (u: any) => {
        if (stop) return;
        if (!u) { setUid(''); return; }
        setUid(u.uid);
        setMe({ uid: u.uid, name: String(u.displayName || 'User'), photo: String(u.photoURL || '') });
        const cid = await myClanId(db, u.uid);
        if (stop) return;
        if (cid) {
          // baru balik dari detail (tombol back) -> lanjut mundur, jangan dilempar ke detail lagi
          let back = false;
          try { back = Date.now() - Number(sessionStorage.getItem('clanLeftAt') || 0) < 1000; sessionStorage.removeItem('clanLeftAt'); } catch {}
          if (back) router.back(); else router.replace('/komikstore/clan/detail?id=' + cid);
          return;
        }
        setCrystal(await crystalOf(db, u.uid));
      });
    }).catch(() => {});
    return () => { stop = true; if (off) off(); };
  }, [router]);

  const openCreate = () => {
    if (!uid) { loginWithGoogle().catch(() => say('Login gagal, coba lagi')); return; }
    router.push('/komikstore/clan/buat');
  };

  const submit = async () => {
    if (lock.current) return;
    lock.current = true; setBusy(true);
    try {
      const { db } = await fb();
      const r = await createClan(db, me, await myLevel(db, me.uid), { name, tag, emblem, color });
      if (r.ok && r.id) { router.replace('/komikstore/clan/detail?id=' + r.id); return; }
      say(r.msg || 'Gagal membuat clan');
      setCrystal(await crystalOf(db, me.uid));
    } catch { say('Gagal membuat clan, coba lagi'); }
    lock.current = false; setBusy(false);
  };

  const pal = CLAN_COLORS[color];

  const Pill = ({ children }: { children: ReactNode }) => (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: u(14), height: u(60), padding: '0 ' + u(28) + 'px', borderRadius: 999, border: u(3) + 'px solid rgba(255,255,255,.14)', background: '#202126', fontSize: u(31), fontWeight: 800, whiteSpace: 'nowrap' }}>{children}</span>
  );

  return (
    <div style={{ paddingBottom: u(70) }}>
      <style>{CSS}</style>
      <Toast m={toast} />
      <div style={{ display: 'flex', alignItems: 'center', gap: u(24), padding: 'calc(env(safe-area-inset-top, 0px) + ' + u(24) + 'px) ' + u(30) + 'px 0' }}>
        <button type="button" onClick={() => router.back()} aria-label="Kembali" style={{ width: u(100), height: u(100), display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'transparent', border: 0, color: '#fff', cursor: 'pointer', padding: 0 }}>
          <svg width={u(48)} height={u(48)} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5M11 5l-7 7 7 7" /></svg>
        </button>
        <h1 style={{ fontSize: u(52), fontWeight: 700, margin: 0 }}>Clan</h1>
      </div>

      <div style={{ padding: u(53) + 'px ' + u(42) + 'px 0' }}>
        <h2 style={{ fontSize: u(64), lineHeight: u(80) + 'px', fontWeight: 900, margin: 0, letterSpacing: -0.5 }}>Main bareng,<br />naik level bareng</h2>
        <p style={{ fontSize: u(33), lineHeight: u(55) + 'px', color: '#d6d6da', margin: u(25) + 'px 0 ' + u(45) + 'px' }}>
          Clan adalah tempat berkumpul orang dengan minat, tujuan, dan visi misi yang sama atau hanya ingin wibugem, intinya tempat kumpul orang orang dan bersaing dengan clan lain dengan kebanggaan menjadi clan terbaik
        </p>

        <Step u={u} n={1} title="Gabung clan" sub="Cari clan yang cocok, atau buat sendiri.">
          <div style={{ display: 'flex', gap: u(19), marginTop: u(24) }}>
            {[0, 1, 2, 3].map((i) => <EmblemDot key={i} k={i} ring={EMBLEM_RING[i]} size={u(105)} />)}
          </div>
        </Step>
        <Step u={u} n={2} title="Donasi dan naik level" sub="Gem yang didonasikan dan setiap level yang kamu naikkan jadi XP clan.">
          <div style={{ display: 'flex', gap: u(23), marginTop: u(26), flexWrap: 'wrap' }}>
            <Pill><Gem s={u(30)} />1 gem = 1 XP</Pill>
            <Pill><svg width={u(30)} height={u(30)} viewBox="0 0 24 24" fill="none" stroke="#3ddc84" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round"><path d="M12 20V5M5 12l7-7 7 7" /></svg>1 level = 1 XP</Pill>
          </div>
        </Step>
        <Step u={u} n={3} title="Level dan badge naik" sub="Bentuk badge berubah dengan level clan." last>
          <div style={{ display: 'flex', gap: u(34), marginTop: u(20), alignItems: 'flex-start' }}>
            {[1, 200, 275].map((lv, i) => (
              <div key={lv} style={{ display: 'flex', alignItems: 'center', gap: u(34) }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: u(6) }}>
                  <div style={{ height: u(92), display: 'flex', alignItems: 'flex-end' }}><ClanRibbon emblem={0} color={0} tag="TAGMU" level={lv} height={u(lv === 1 ? 70 : 76)} /></div>
                  <div style={{ fontSize: u(30), fontWeight: 800, color: MUTED, paddingLeft: u(6) }}>Lv {lv}</div>
                </div>
                {i < 2 && <span style={{ color: MUTED, fontSize: u(36), marginBottom: u(46) }}>›</span>}
              </div>
            ))}
          </div>
        </Step>

        <div style={{ marginTop: u(40), background: CARD, border: u(3) + 'px solid rgba(255,255,255,.1)', borderRadius: u(44), padding: u(35) + 'px ' + u(30) + 'px ' + u(32) + 'px' }}>
          <div style={{ fontSize: u(29), fontWeight: 800, letterSpacing: u(3), color: '#4aa3ff', marginBottom: u(27), paddingLeft: u(3) }}>FITUR CLAN</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: u(48) + 'px 0' }}>
            {FEATURES.map((f) => (
              <div key={f.t} style={{ display: 'flex', gap: u(26), alignItems: 'center', minWidth: 0 }}>
                <div style={{ width: u(94), height: u(94), borderRadius: u(28), background: '#1b2f5c', border: u(3) + 'px solid #2d4f9c', display: 'flex', alignItems: 'center', justifyContent: 'center', flex: '0 0 auto' }}>
                  {f.gem ? <Gem s={u(46)} /> : <svg width={u(48)} height={u(48)} viewBox="0 0 24 24" fill="none" stroke="#e8efff" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round"><path d={f.d} /></svg>}
                </div>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: u(34), fontWeight: 800, lineHeight: u(44) + 'px' }}>{f.t}</div>
                  <div style={{ fontSize: u(28), color: MUTED, lineHeight: u(40) + 'px' }}>{f.s}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <button type="button" className="cl-tap" onClick={() => router.push('/komikstore/clan/cari')} style={{ marginTop: u(55), width: '100%', height: u(132), borderRadius: u(44), border: 0, background: BLUE, color: '#fff', fontSize: u(40), fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: u(22), fontFamily: 'inherit', cursor: 'pointer' }}>
          <Search s={u(40)} />Cari Clan
        </button>
        <button type="button" className="cl-tap" onClick={openCreate} style={{ marginTop: u(32), width: '100%', height: u(134), borderRadius: u(44), border: u(3) + 'px solid #2a4b8f', background: '#202126', color: '#fff', fontSize: u(40), fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: u(28), fontFamily: 'inherit', cursor: 'pointer' }}>
          <span style={{ fontSize: u(54), fontWeight: 400, color: '#4aa3ff', lineHeight: 1, marginRight: u(-8) }}>+</span>Buat Clan Baru
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: u(14), height: u(60), padding: '0 ' + u(24) + 'px', borderRadius: 999, background: '#16171b', fontSize: u(36) }}><Gem s={u(30)} />{nf(CREATE_COST)}</span>
        </button>
      </div>

      <Sheet open={sheet} onClose={() => !busy && setSheet(false)} title="Buat Clan Baru">
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 16, minHeight: 56 }}>
          <ClanRibbon emblem={emblem} color={color} tag={tag || 'TAG'} level={1} height={52} />
        </div>
        <label style={{ fontSize: 13, fontWeight: 700, color: MUTED }}>Nama clan</label>
        <input value={name} maxLength={20} onChange={(e) => setName(e.target.value)} placeholder="Contoh: Wibu Keras" style={{ ...field, margin: '6px 0 14px' }} />
        <label style={{ fontSize: 13, fontWeight: 700, color: MUTED }}>Tag (2–4 huruf)</label>
        <input value={tag} maxLength={4} onChange={(e) => setTag(e.target.value.replace(/[^a-zA-Z0-9]/g, '').toUpperCase())} placeholder="WIBU" style={{ ...field, margin: '6px 0 14px', textTransform: 'uppercase' }} />
        <div style={{ fontSize: 13, fontWeight: 700, color: MUTED, marginBottom: 8 }}>Emblem</div>
        <div style={{ display: 'flex', gap: 12, marginBottom: 16 }}>
          {Array.from({ length: EMBLEM_COUNT }, (_, i) => (
            <button key={i} type="button" onClick={() => setEmblem(i)} aria-label={'Emblem ' + (i + 1)} style={{ padding: 3, borderRadius: '50%', border: '2.5px solid ' + (emblem === i ? '#fff' : 'transparent'), background: 'transparent', cursor: 'pointer' }}>
              <EmblemDot k={i} ring={pal.light} size={46} />
            </button>
          ))}
        </div>
        <div style={{ fontSize: 13, fontWeight: 700, color: MUTED, marginBottom: 8 }}>Warna</div>
        <div style={{ display: 'flex', gap: 12, marginBottom: 20 }}>
          {CLAN_COLORS.map((c, i) => (
            <button key={i} type="button" onClick={() => setColor(i)} aria-label={'Warna ' + (i + 1)} style={{ width: 40, height: 40, borderRadius: '50%', background: c.main, border: '3px solid ' + (color === i ? '#fff' : 'rgba(255,255,255,.18)'), cursor: 'pointer' }} />
          ))}
        </div>
        <button type="button" disabled={busy} onClick={submit} className="cl-tap" style={{ width: '100%', height: 56, borderRadius: 18, border: 0, background: BLUE, color: '#fff', fontSize: 18, fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, opacity: busy ? 0.6 : 1, fontFamily: 'inherit', cursor: 'pointer' }}>
          {busy ? 'Membuat...' : <>Buat Clan <Gem s={18} />{nf(CREATE_COST)}</>}
        </button>
        <div style={{ textAlign: 'center', marginTop: 10, fontSize: 13, color: MUTED }}>Saldo kamu: {nf(crystal)} Gem</div>
      </Sheet>
    </div>
  );
}
