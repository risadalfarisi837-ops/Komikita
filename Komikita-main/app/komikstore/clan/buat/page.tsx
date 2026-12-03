'use client';

import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { CLAN_COLORS, COLOR_NAMES, COLOR_ORDER, CREATE_COST, EMBLEM_CHOICES, createClan, crystalOf, fb, myClanId, myLevel, nf } from '@/lib/clan';
import type { JoinMode } from '@/lib/clan';
import { EmblemGlyph } from '@/components/clan/ClanBadge';
import { Back, CSS, Gem, MUTED, Toast } from '@/components/clan/ui';

const FONT = 'Roboto, "Google Sans", system-ui, -apple-system, "Segoe UI", sans-serif';
const CARD_BG = '#26272b';
const LINE = 'rgba(255,255,255,.12)';
const SEL_BG = '#172b45';
const SEL_LINE = '#2f7fe8';

const RULES: { k: JoinMode; t: string; d: string }[] = [
  { k: 'invite', t: 'Persetujuan', d: 'Member mengajukan dulu, petinggi yang menerima.' },
  { k: 'open', t: 'Terbuka', d: 'Siapa pun yang cukup level langsung masuk.' },
  { k: 'closed', t: 'Undangan', d: 'Tidak menerima pengajuan. Masuk lewat undangan.' },
];

const IcoPeople = ({ c }: { c: string }) => (
  <svg width={22} height={22} viewBox="0 0 24 24" fill={c} aria-hidden><circle cx="9" cy="8" r="3.4" /><path d="M2.5 19c0-3.4 2.9-5.4 6.5-5.4s6.5 2 6.5 5.4z" /><circle cx="17" cy="9" r="2.6" /><path d="M16.6 13.8c3-.3 5.4 1.3 5.4 4.2h-5c0-1.7-.5-3.1-1.4-4.2z" /></svg>
);
const IcoDoor = ({ c }: { c: string }) => (
  <svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" aria-hidden><path d="M7 3h10v18H7zM4 21h16" /><circle cx="14" cy="12" r=".9" fill={c} /></svg>
);
const IcoLock = ({ c }: { c: string }) => (
  <svg width={22} height={22} viewBox="0 0 24 24" fill={c} aria-hidden><path d="M7 10V8a5 5 0 0110 0v2h1.2c.9 0 1.8.9 1.8 1.8v8.4c0 .9-.9 1.8-1.8 1.8H5.8C4.9 22 4 21.1 4 20.2v-8.4C4 10.9 4.9 10 5.8 10zm2 0h6V8a3 3 0 00-6 0z" /><circle cx="12" cy="16" r="1.7" fill="#26272b" /></svg>
);
const ICONS = { invite: IcoPeople, open: IcoDoor, closed: IcoLock } as const;

function Head({ children }: { children: ReactNode }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '18px 0 8px', lineHeight: '20px' }}>
      <span style={{ width: 2.5, height: 14, borderRadius: 2, background: '#e53935' }} />
      <span style={{ fontSize: 14, fontWeight: 800, letterSpacing: 1.5, textTransform: 'uppercase' }}>{children}</span>
    </div>
  );
}

const tileBase = (sel: boolean): CSSProperties => ({
  flex: '0 0 72px', width: 72, height: 79, borderRadius: 18, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', alignItems: 'center', paddingTop: sel ? 11 : 12,
  background: sel ? SEL_BG : CARD_BG, border: sel ? '2px solid ' + SEL_LINE : '1px solid ' + LINE, color: '#fff', fontFamily: 'inherit', cursor: 'pointer',
});
const tileLabel: CSSProperties = { marginTop: 9, maxWidth: '100%', boxSizing: 'border-box', padding: '0 4px', fontSize: 11, lineHeight: '14px', fontWeight: 400, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' };

export default function BuatClanPage() {
  const router = useRouter();
  const [me, setMe] = useState({ uid: '', name: '', photo: '' });
  const [crystal, setCrystal] = useState(0);
  const [name, setName] = useState('');
  const [tag, setTag] = useState('');
  const [emblem, setEmblem] = useState(EMBLEM_CHOICES[0].k);
  const [color, setColor] = useState(0);
  const [join, setJoin] = useState<JoinMode>('invite');
  const [minLv, setMinLv] = useState(50);
  const [agree, setAgree] = useState(false);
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
        if (!u) { router.replace('/komikstore/clan'); return; }
        setMe({ uid: u.uid, name: String(u.displayName || 'User'), photo: String(u.photoURL || '') });
        const cid = await myClanId(db, u.uid);
        if (stop) return;
        if (cid) { router.replace('/komikstore/clan/detail?id=' + cid); return; }
        setCrystal(await crystalOf(db, u.uid));
      });
    }).catch(() => {});
    return () => { stop = true; if (off) off(); };
  }, [router]);

  const cleanName = name.trim().replace(/\s+/g, ' ');
  const msg = cleanName.length < 3 ? (cleanName ? 'Nama clan minimal 3 huruf' : 'Isi nama clan dulu')
    : tag.length < 2 ? 'Isi tag badge dulu (2–4 huruf)'
    : !agree ? 'Centang review nama clan dulu'
    : crystal < CREATE_COST ? 'Wibugem kamu kurang'
    : '';
  const ready = !msg && !busy;

  const submit = async () => {
    if (!ready || lock.current) return;
    lock.current = true; setBusy(true);
    try {
      const { db } = await fb();
      const r = await createClan(db, me, await myLevel(db, me.uid), { name: cleanName, tag, emblem, color, join, minLevel: minLv });
      if (r.ok && r.id) { router.replace('/komikstore/clan/detail?id=' + r.id); return; }
      say(r.msg || 'Gagal membuat clan');
      setCrystal(await crystalOf(db, me.uid));
    } catch { say('Gagal membuat clan, coba lagi'); }
    lock.current = false; setBusy(false);
  };

  const pal = CLAN_COLORS[color];
  const grad = (i: number) => `linear-gradient(90deg, ${CLAN_COLORS[i].main}, ${CLAN_COLORS[i].light} 140%)`;
  const input: CSSProperties = { width: '100%', height: 45, boxSizing: 'border-box', borderRadius: 14, border: '1px solid ' + LINE, background: CARD_BG, color: '#fff', fontSize: 15, fontFamily: 'inherit', padding: '0 13px', outline: 'none', margin: '6px 0 0', display: 'block' };
  const step = (d: number) => setMinLv((v) => Math.min(999, Math.max(1, v + d)));

  return (
    <div style={{ paddingBottom: 40, fontFamily: FONT }}>
      <style>{CSS}</style>
      <Toast m={toast} />
      <div style={{ display: 'flex', alignItems: 'center', gap: 3, padding: '48px 6px 0' }}>
        <Back onClick={() => router.back()} />
        <h1 style={{ fontSize: 22, fontWeight: 700, margin: 0 }}>Buat Clan</h1>
      </div>

      <div style={{ padding: '0 16px' }}>
        {/* Pratinjau badge */}
        <div style={{ marginTop: 7, height: 120, borderRadius: 27, border: '1px solid rgba(110,170,255,.18)', background: 'radial-gradient(70% 90% at 50% 45%, rgba(47,134,240,.38) 0%, rgba(47,134,240,0) 100%), #16202e', display: 'flex', flexDirection: 'column', alignItems: 'center', boxSizing: 'border-box', paddingTop: 28 }}>
          <svg width={126} height={51} viewBox="0 0 126 51" aria-hidden style={{ display: 'block' }}>
            <defs>
              <linearGradient id="pvg" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor={pal.main} /><stop offset="1" stopColor={pal.light} stopOpacity=".9" /></linearGradient>
            </defs>
            <path d="M30 4.7H121a4.5 4.5 0 014.5 4.5V37.5a4.5 4.5 0 01-4.5 4.5H30z" fill="url(#pvg)" />
            <text x="81" y="30" textAnchor="middle" fontSize="18" fontWeight="900" fill="#fff" style={{ letterSpacing: 0.5 }}>{tag || 'TAG'}</text>
            <g transform="translate(25.5 25.5)">
              <circle r="24" fill={pal.dark} stroke={pal.light} strokeWidth="3" />
              <g transform="scale(.8)"><EmblemGlyph k={emblem} /></g>
            </g>
          </svg>
          <div style={{ marginTop: 'auto', marginBottom: 11, fontSize: 12, lineHeight: '16px', color: '#9aa7b8' }}>Pratinjau badge</div>
        </div>

        {/* Nama clan */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 17, lineHeight: '20px' }}>
          <span style={{ fontSize: 14, fontWeight: 800 }}>Nama clan</span>
          <span style={{ fontSize: 13, fontWeight: 700, color: MUTED }}>{name.length}/16</span>
        </div>
        <input value={name} maxLength={16} onChange={(e) => setName(e.target.value)} placeholder="Contoh: Neet Family" style={input} />

        {/* Tag badge */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 13, lineHeight: '20px' }}>
          <span style={{ fontSize: 14, fontWeight: 800 }}>Tag badge</span>
          <span style={{ fontSize: 13, fontWeight: 700, color: MUTED }}>{tag.length}/4</span>
        </div>
        <input value={tag} maxLength={4} onChange={(e) => setTag(e.target.value.replace(/[^a-zA-Z0-9]/g, '').toUpperCase())} placeholder="WIBU" style={{ ...input, fontSize: 16, fontWeight: 800, letterSpacing: 1.5, textTransform: 'uppercase' }} />
        <div style={{ marginTop: 6.5, fontSize: 12, lineHeight: '16px', color: MUTED }}>Tampil di badge clan, maksimal 4 huruf.</div>

        {/* Emblem */}
        <Head>Emblem</Head>
        <div style={{ display: 'flex', gap: 8, overflowX: 'auto', scrollbarWidth: 'none' }}>
          {EMBLEM_CHOICES.map((e) => (
            <button key={e.k} type="button" onClick={() => setEmblem(e.k)} style={tileBase(emblem === e.k)}>
              <svg width={34} height={34} viewBox="-17 -17 34 34" aria-hidden><EmblemGlyph k={e.k} /></svg>
              <span style={tileLabel}>{e.name}</span>
            </button>
          ))}
        </div>

        {/* Warna */}
        <Head>Warna</Head>
        <div style={{ display: 'flex', gap: 8, overflowX: 'auto', scrollbarWidth: 'none' }}>
          {COLOR_ORDER.map((i) => (
            <button key={i} type="button" onClick={() => setColor(i)} style={{ ...tileBase(color === i), paddingTop: color === i ? 17 : 18 }}>
              <span style={{ width: 42, height: 23, borderRadius: 6, background: grad(i), display: 'block' }} />
              <span style={{ ...tileLabel, marginTop: 14 }}>{COLOR_NAMES[i]}</span>
            </button>
          ))}
        </div>

        {/* Aturan bergabung */}
        <Head>Aturan bergabung</Head>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
          {RULES.map((r) => {
            const sel = join === r.k;
            const Ico = ICONS[r.k];
            return (
              <button key={r.k} type="button" onClick={() => setJoin(r.k)} style={{ display: 'flex', alignItems: 'center', gap: 12, textAlign: 'left', width: '100%', boxSizing: 'border-box', borderRadius: 20, padding: sel ? '10px 10px 9px 11px' : '11px 11px 10px 12px', background: sel ? SEL_BG : CARD_BG, border: sel ? '2px solid ' + SEL_LINE : '1px solid ' + LINE, color: '#fff', fontFamily: 'inherit', cursor: 'pointer' }}>
                <span style={{ flex: '0 0 22px', display: 'flex' }}><Ico c={sel ? '#4aa3ff' : '#a0a0a8'} /></span>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: 'block', fontSize: 15, lineHeight: '18px', fontWeight: 700 }}>{r.t}</span>
                  <span style={{ display: 'block', fontSize: 12, lineHeight: '16px', color: MUTED, marginTop: 1 }}>{r.d}</span>
                </span>
                {sel && (
                  <span style={{ flex: '0 0 19px', width: 19, height: 19, borderRadius: 6, background: '#2f7fe8', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <svg width={13} height={13} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 12.5l5 5L20 6.5" /></svg>
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Level minimal */}
        <div style={{ marginTop: 12, minHeight: 67, boxSizing: 'border-box', borderRadius: 20, border: '1px solid ' + LINE, background: CARD_BG, display: 'flex', alignItems: 'center', padding: '10px 10px 10px 12px', gap: 8 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 15, fontWeight: 700, lineHeight: '18px' }}>Level minimal</div>
            <div style={{ fontSize: 12, lineHeight: '16px', color: MUTED, marginTop: 2 }}>User di bawah level ini tidak bisa bergabung.</div>
          </div>
          <div style={{ flex: '0 0 auto', display: 'flex', alignItems: 'center' }}>
            <button type="button" aria-label="Kurangi" onClick={() => step(-10)} style={{ width: 34, height: 34, borderRadius: '50%', border: '1.5px solid #55575e', background: 'transparent', color: '#c4c4ca', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0 }}>
              <svg width={14} height={14} viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" aria-hidden><path d="M5 12h14" /></svg>
            </button>
            <span style={{ width: 58, textAlign: 'center', fontSize: 19, fontWeight: 800 }}>{minLv}</span>
            <button type="button" aria-label="Tambah" onClick={() => step(10)} style={{ width: 34, height: 34, borderRadius: '50%', border: '1.5px solid #55575e', background: 'transparent', color: '#fff', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0 }}>
              <svg width={14} height={14} viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" aria-hidden><path d="M5 12h14M12 5v14" /></svg>
            </button>
          </div>
        </div>

        {/* Review nama clan */}
        <button type="button" onClick={() => setAgree((a) => !a)} style={{ marginTop: 12, width: '100%', boxSizing: 'border-box', textAlign: 'left', borderRadius: 20, border: '1px solid ' + LINE, background: CARD_BG, color: '#fff', fontFamily: 'inherit', cursor: 'pointer', display: 'flex', alignItems: 'flex-start', gap: 12, padding: '11px 11px 11px 12px' }}>
          <span style={{ flex: '0 0 21px', width: 21, height: 21, marginTop: 0, borderRadius: 7, boxSizing: 'border-box', border: agree ? '2px solid #2f7fe8' : '2px solid #55575e', background: agree ? '#2f7fe8' : 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            {agree && <svg width={13} height={13} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 12.5l5 5L20 6.5" /></svg>}
          </span>
          <span style={{ flex: 1, minWidth: 0 }}>
            <span style={{ display: 'block', fontSize: 15, lineHeight: '18px', fontWeight: 700 }}>Review Nama Clan</span>
            <span style={{ display: 'block', fontSize: 12, lineHeight: '15.6px', color: '#b4b4bc', marginTop: 4 }}>Nama clan akan direview oleh admin dan jika mengandung unsur pelanggaran seperti Pornografi, Rasisme, Penyamaran Admin dan sejenisnya, akan dilakukan tindakan pemblokiran kepada pengguna dan penghapusan clan tersebut.</span>
          </span>
        </button>

        {/* Biaya & saldo */}
        <div style={{ marginTop: 17, height: 65.5, boxSizing: 'border-box', borderRadius: 20, border: '1px solid ' + LINE, background: CARD_BG, display: 'flex', alignItems: 'stretch', padding: '0 0 0 0' }}>
          {[['Biaya buat clan', nf(CREATE_COST)], ['Wibugem kamu', nf(crystal)]].map(([l, v], i) => (
            <div key={l} style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '0 12px', position: 'relative' }}>
              {i === 1 && <span aria-hidden style={{ position: 'absolute', left: 0, top: 12, bottom: 12, width: 1, background: LINE }} />}
              <span style={{ fontSize: 12, lineHeight: '16px', color: MUTED }}>{l}</span>
              <span style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 3, fontSize: 19, lineHeight: '24px', fontWeight: 800 }}><Gem s={17} />{v}</span>
            </div>
          ))}
        </div>

        <button type="button" disabled={!ready} onClick={submit} className="cl-tap" style={{ marginTop: 12, width: '100%', height: 49.5, borderRadius: 20, border: 0, background: ready ? '#2f6fe4' : '#35363b', color: ready ? '#fff' : '#8e9099', fontSize: 18, fontWeight: 800, fontFamily: 'inherit', cursor: ready ? 'pointer' : 'default', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
          {busy ? 'Membuat...' : msg || <>Buat Clan <Gem s={18} />{nf(CREATE_COST)}</>}
        </button>
      </div>
    </div>
  );
}
