'use client';
import ComicToast from '@/components/ComicToast';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ArrowRight, ArrowUp, CalendarCheck, Check, Coins, Eye, EyeOff, Fish, Info, Lock, ShoppingBag, Target } from 'lucide-react';
import { getFirebase } from '@/lib/firebase-client';
import WallpaperVideo from '@/components/WallpaperVideo';
import { WALLPAPER_CATALOG, RARITY_STYLE, RARITY_INFO, RARITIES, RATES, COST_1, COST_10, TOKEN_DUP, TOKEN_PRICE, rollMany, type Rarity } from '@/lib/wallpapers';

// Background gambar diam saja (webp -> gradien). SVG lama sengaja tidak dipakai karena animasinya ikut jalan.
const wpBg = (key: string) => {
  const w = WALLPAPER_CATALOG[key];
  if (!w) return '';
  return w.url ? 'url(' + w.url + ') center/cover, ' + w.grad : w.grad;
};

const rank = (k: string) => RARITIES.indexOf(WALLPAPER_CATALOG[k].rarity);
// Urut dari rarity terbaik, untuk panel info
const INFO_ORDER = [...RARITIES].reverse().map((r) => ({ r, keys: Object.keys(WALLPAPER_CATALOG).filter((k) => WALLPAPER_CATALOG[k].rarity === r && !WALLPAPER_CATALOG[k].eksklusif) }));

// Bonus EXP & warna header per rarity untuk daftar koleksi
const SEC: Record<Rarity, { bonus: number; border: string; bg: string }> = {
  Mythic:    { bonus: 25, border: '#ec4899', bg: '#3b0f3a' },
  Legendary: { bonus: 20, border: '#fbbf24', bg: '#2a2312' },
  Epic:      { bonus: 15, border: '#a855f7', bg: '#211a37' },
  Rare:      { bonus: 10, border: '#2f9bff', bg: '#172033' },
  Normal:    { bonus: 5,  border: '#ffffff', bg: '#161b28' },
};
const SEC_ORDER = [...RARITIES].reverse();

function SecHead({ title, pill, border, bg, pillBg }: { title: string; pill: string; border: string; bg: string; pillBg?: string }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl px-4 py-2.5" style={{ border: '1.5px solid ' + border, background: bg }}>
      <span className="h-8 w-1.5 shrink-0 rounded-full" style={{ background: border }} />
      <h2 className="text-[17px] font-extrabold">{title}</h2>
      <span className="ml-auto whitespace-nowrap rounded-xl px-3 py-1 text-[12.5px] font-extrabold" style={{ border: '1.5px solid ' + (pillBg ? 'rgba(255,255,255,.55)' : border), background: pillBg || 'transparent' }}>{pill}</span>
    </div>
  );
}

function Gem({ size = 24, dim = false }: { size?: number; dim?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" style={{ opacity: dim ? 0.8 : 1, flexShrink: 0 }}>
      <polygon points="6,2 18,2 22,9 12,22 2,9" fill="#3b9cff" />
      <polygon points="6,2 12,9 2,9" fill="#8fd0ff" />
      <polygon points="18,2 22,9 12,9" fill="#5db4ff" />
      <polygon points="2,9 12,9 12,22" fill="#2f7fe0" />
      <polygon points="22,9 12,9 12,22" fill="#1f63c4" />
      <polygon points="6,2 18,2 12,9" fill="#b9e3ff" />
    </svg>
  );
}

const BTN = {
  blue: {
    border: '#34a2f5',
    face: 'linear-gradient(180deg,#6eaeed 0%,#75bdef 8%,#8fcdfd 36%,#96d3ff 50%,#8cc6eb 55%,#6e9dbc 66%,#547388 80%,#323e4d 93%,#2f3a48 100%)',
    text: '#12305a',
    pill: 'rgba(38,52,72,.82)',
  },
  gold: {
    border: '#d99a2b',
    face: 'linear-gradient(180deg,#d9a24a 0%,#e3b25c 8%,#eec064 36%,#f7d97f 50%,#e3ca7a 55%,#bea366 66%,#8c7d53 80%,#5c523a 93%,#554c36 100%)',
    text: '#4a2f0a',
    pill: 'rgba(52,44,34,.82)',
  },
};

// Tombol Summon: tinggi 65px, muka gradien terang -> gelap, garis dalam, pill harga di bawah (diukur dari tampilan acuan)
function SummonBtn({ kind, label, cost, onClick, disabled, dim, locked }: { kind: 'blue' | 'gold'; label: string; cost: number; onClick: () => void; disabled: boolean; dim: boolean; locked: boolean }) {
  const c = BTN[kind];
  return (
    <button onClick={onClick} disabled={disabled}
      className="relative h-[65px] w-full overflow-hidden rounded-[13px] active:scale-95 transition-transform"
      style={{ border: '2px solid ' + c.border, background: c.face, filter: locked ? 'saturate(.5) brightness(.78)' : dim ? 'brightness(.6) saturate(.9)' : 'none' }}>
      <span className="pointer-events-none absolute inset-[3px] rounded-[9px]" style={{ border: '1.5px solid rgba(255,255,255,.5)' }} />
      <span className="absolute inset-x-0 top-[6px] block whitespace-nowrap text-center text-[20px] font-extrabold leading-6" style={{ color: c.text }}>{label}</span>
      <span className="absolute left-[14px] right-[14px] top-[36px] flex h-[19px] items-center justify-center gap-1 rounded-full text-[13px] font-extrabold leading-none text-white"
        style={{ background: c.pill, border: '1.5px solid rgba(255,255,255,.35)' }}><Gem size={12} />{cost}</span>
    </button>
  );
}

type Hit = { key: string; isNew: boolean; dup?: number };

// bintang 4 sudut (cekung) untuk banner & percikan
const star4 = (x: number, y: number, r: number) =>
  `M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}Z`;

const BURST: [number, number, number, number][] = [
  [425, 165, 40, 0], [610, 160, 30, 0.1], [640, 335, 44, 0.2], [370, 330, 26, 0.3], [575, 108, 22, 0.35],
  [455, 410, 30, 0.45], [668, 245, 34, 0.15], [338, 235, 28, 0.25], [530, 430, 24, 0.4], [480, 118, 26, 0.05],
];

// bintang 4 sudut gemuk (sama bentuknya dengan bintang biru di ilustrasi banner)
const starFat = (cx: number, cy: number, r: number) =>
  `M${cx} ${cy - r}C${cx + 0.117 * r} ${cy - 0.317 * r} ${cx + 0.317 * r} ${cy - 0.117 * r} ${cx + r} ${cy}` +
  `C${cx + 0.317 * r} ${cy + 0.117 * r} ${cx + 0.117 * r} ${cy + 0.317 * r} ${cx} ${cy + r}` +
  `C${cx - 0.117 * r} ${cy + 0.317 * r} ${cx - 0.317 * r} ${cy + 0.117 * r} ${cx - r} ${cy}` +
  `C${cx - 0.317 * r} ${cy - 0.117 * r} ${cx - 0.117 * r} ${cy - 0.317 * r} ${cx} ${cy - r}Z`;

// Banner = ilustrasi diam (public/banner/gacha-komikita.jpg). Efek bintang membesar + percikan hanya muncul saat opening.
function Banner({ opening }: { opening: boolean }) {
  return (
    <div className="relative h-full w-full">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/banner/gacha-komikita.jpg" alt="" draggable={false} className="block h-full w-full select-none object-cover" />
      {opening && (
        <svg viewBox="0 0 996 560" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full" aria-hidden="true">
          <defs>
            <radialGradient id="gbGlow" cx="50%" cy="50%" r="50%"><stop offset="0" stopColor="#ffffff" stopOpacity="0.95" /><stop offset="1" stopColor="#bcd6ff" stopOpacity="0" /></radialGradient>
          </defs>
          <circle cx="497" cy="267" r="210" fill="url(#gbGlow)" className="kgs" style={{ animation: 'kgOrb .6s ease-in-out infinite' }} />
          <g className="kgs" style={{ animation: 'kgBig .9s ease-in-out infinite' }}>
            <path d={starFat(497, 267, 40)} fill="#2f8bff" stroke="#e8f2ff" strokeWidth="4" strokeLinejoin="round" />
          </g>
          {BURST.map(([x, y, r, d], i) => (
            <path key={i} d={star4(x, y, r)} fill="#fff" className="kgs" style={{ opacity: 0, animation: 'kgBurst 1.1s ease-out ' + d + 's infinite' }} />
          ))}
        </svg>
      )}
    </div>
  );
}

// medan percikan di layar hasil (posisi tetap, bukan acak, supaya konsisten)
const FIELD = (() => {
  let seed = 7;
  const rnd = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
  return Array.from({ length: 26 }, (_, i) => ({ x: rnd() * 100, y: rnd() * 100, t: i % 3, d: rnd() * 3, c: ['#9fc5ff', '#ffe9a8', '#ffffff', '#7ee0ff'][i % 4] }));
})();

const PILL: Record<Rarity, { bg: string; fg: string }> = {
  Normal: { bg: '#ffffff', fg: '#111827' },
  Rare: { bg: '#2f9bff', fg: '#ffffff' },
  Epic: { bg: '#a855f7', fg: '#ffffff' },
  Legendary: { bg: '#fbbf24', fg: '#3b2a00' },
  Mythic: { bg: '#ec4899', fg: '#ffffff' },
};

function RevealCard({ it }: { it: Hit }) {
  const w = WALLPAPER_CATALOG[it.key];
  return (
    <div className="absolute inset-0 overflow-hidden" style={{ background: '#15161b', animation: 'kgFade .25s ease-out' }}>
      <div className="absolute inset-0" style={{ background: wpBg(it.key), animation: 'kgImg .9s ease-out .4s both' }} />
      <WallpaperVideo wpKey={it.key} style={{ animation: 'kgImg .9s ease-out .4s both' }} />
      <div className="absolute inset-0" style={{ background: 'linear-gradient(90deg,rgba(0,0,0,.6),rgba(0,0,0,.15) 62%,transparent)' }} />
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden="true">
        {FIELD.map((f, i) => (
          f.t === 0
            ? <path key={i} d={`M${f.x - 1.3} ${f.y}h2.6M${f.x} ${f.y - 1.9}v3.8`} stroke={f.c} strokeWidth=".35" fill="none" className="kgs" style={{ animation: 'kgTw ' + (2 + f.d) + 's ease-in-out ' + f.d + 's infinite' }} />
            : f.t === 1
              ? <circle key={i} cx={f.x} cy={f.y} r=".7" fill={f.c} className="kgs" style={{ animation: 'kgTw ' + (2.4 + f.d) + 's ease-in-out ' + f.d + 's infinite' }} />
              : <path key={i} d={`M${f.x} ${f.y}l2.4 -1.1`} stroke={f.c} strokeWidth=".3" strokeLinecap="round" className="kgs" style={{ animation: 'kgTw ' + (2.8 + f.d) + 's ease-in-out ' + f.d + 's infinite' }} />
        ))}
      </svg>
      <div className="absolute bottom-[14%] left-4 right-4" style={{ animation: 'kgRise .45s ease-out .15s both' }}>
        <div className="flex items-center gap-1.5">
          <span className="rounded-full px-3 py-[3px] text-[12px] font-extrabold" style={{ background: PILL[w.rarity].bg, color: PILL[w.rarity].fg }}>{w.rarity}</span>
          {it.isNew && <span className="rounded-full bg-rose-500 px-2 py-[3px] text-[11px] font-extrabold">BARU</span>}
          {it.dup ? <span className="rounded-full bg-amber-400 px-2 py-[3px] text-[11px] font-extrabold text-black">+{it.dup} Token</span> : null}
        </div>
        <p className="mt-2 text-[24px] font-extrabold leading-tight" style={{ textShadow: '0 2px 8px rgba(0,0,0,.6)' }}>{w.nama}</p>
        <span className="mt-2 inline-block rounded-xl border-[1.5px] border-white/70 bg-black/35 px-3 py-1 text-[12.5px] font-extrabold">+{SEC[w.rarity].bonus}% EXP saat dipakai</span>
      </div>
    </div>
  );
}

// Bonus EXP sesuai tampilan (hanya wallpaper yang sedang dipakai yang memberi bonus)
const EXP_BONUS: { name: string; pct: number; color: string; bg: string; border: string }[] = [
  { name: 'Mythic', pct: 25, color: '#f5d0fe', bg: '#3b0f3a', border: '#ec4899' },
  { name: 'Legendary', pct: 20, color: '#fde68a', bg: '#3d3208', border: '#f5b301' },
  { name: 'Epic', pct: 15, color: '#e9d5ff', bg: '#2a1a5e', border: '#7c3aed' },
  { name: 'Rare', pct: 10, color: '#cfe6ff', bg: '#0f2a52', border: '#2f81f7' },
  { name: 'Normal', pct: 5, color: '#ffffff', bg: '#0b0d14', border: '#ffffff' },
];
const bonusPill = (b: (typeof EXP_BONUS)[number]) => (
  <span className="rounded-lg border-[1.5px] px-2.5 py-0.5 text-[13px] font-extrabold" style={{ color: b.color, background: b.bg, borderColor: b.border }}>{b.name}</span>
);

const KFX = `
@keyframes kgFade{from{opacity:0}to{opacity:1}}
@keyframes kgImg{from{opacity:0}to{opacity:1}}
@keyframes kgRise{from{opacity:0;transform:translate3d(0,8px,0)}to{opacity:1;transform:none}}
@keyframes kgPop{0%{opacity:0;transform:translate3d(0,14px,0) scale(.92)}100%{opacity:1;transform:none}}
@keyframes kgTw{0%,100%{opacity:.25}50%{opacity:1}}
@keyframes kgBreathe{0%,100%{transform:scale(1)}50%{transform:scale(1.06)}}
@keyframes kgBig{0%,100%{transform:scale(1.25)}50%{transform:scale(1.9)}}
@keyframes kgOrb{0%,100%{opacity:.7}50%{opacity:1}}
@keyframes kgBurst{0%{transform:scale(0) rotate(0);opacity:0}35%{opacity:1}100%{transform:scale(1.2) rotate(70deg);opacity:0}}
.kgs{transform-box:fill-box;transform-origin:center}
@media (prefers-reduced-motion:reduce){.kgs{animation:none!important}}
`;

const FX_MS: Record<Rarity, number> = { Normal: 1900, Rare: 1900, Epic: 2300, Legendary: 2700, Mythic: 3200 };
const COOLDOWN = 4; // detik jeda setelah summon, seperti di tampilan acuan

export default function GachaWallpaperPage() {
  const router = useRouter();
  const [fb, setFb] = useState<any>(null);
  const [uid, setUid] = useState('');
  const [ready, setReady] = useState(false);
  const [d, setD] = useState<any>({});
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState('');
  const [result, setResult] = useState<{ key: string; isNew: boolean; dup?: number }[] | null>(null);
  const [opening, setOpening] = useState(false);
  const [shown, setShown] = useState<Hit | null>(null);
  const [cool, setCool] = useState(0);
  const [gem, setGem] = useState(false);
  const [lockedOn, setLockedOn] = useState(false);
  const [search, setSearch] = useState('');
  const [info, setInfo] = useState(false);
  const [shop, setShop] = useState(false);
  const [gain, setGain] = useState(0);
  const [showTop, setShowTop] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);

  const load = async (f: any, id: string, photo = '') => {
    try {
      const v = (await f.db.ref('users/' + id).get()).val() || {};
      setD({ ...v, photoURL: v.photoURL || photo });
    } catch {}
  };

  useEffect(() => {
    let stop = false;
    let off: (() => void) | undefined;
    getFirebase().then((f: any) => {
      if (stop) return;
      setFb(f);
      off = f.auth.onAuthStateChanged(async (u: any) => {
        if (stop) return;
        if (!u) { setUid(''); setReady(true); return; }
        setUid(u.uid);
        await load(f, u.uid, u.photoURL || '');
        if (!stop) setReady(true);
      });
    }).catch(() => setReady(true));
    return () => { stop = true; if (off) off(); };
  }, []);

  useEffect(() => {
    if (cool <= 0) return;
    const t = setTimeout(() => setCool(c => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cool]);
  useEffect(() => { if (cool === 0) setShown(null); }, [cool]);

  const say = (m: string) => { setToast(m); setTimeout(() => setToast(''), 2200); };
  const ref = () => fb.db.ref('users/' + uid);
  const koin: number = d.koin || 0;
  const token: number = d.token || 0;
  const owned: Record<string, number> = d.ownedWallpapers || {};
  const active: string = d.activeWallpaper || '';

  const summon = async (n: 1 | 10) => {
    if (!fb || !uid || busy || opening || cool > 0) return;
    const cost = n === 1 ? COST_1 : COST_10;
    if (koin < cost) { say('KomikGem kurang'); return; }
    setBusy(true);
    try {
      // potong saldo pakai transaction supaya nggak bisa dobel dari 2 tab
      const res = await ref().child('koin').transaction((cur: any) => (typeof cur !== 'number' ? cur : cur >= cost ? cur - cost : undefined));
      if (!res.committed) { say('KomikGem kurang'); setBusy(false); return; }
      const picks = rollMany(n);
      const counts: Record<string, number> = {};
      picks.forEach((k) => { counts[k] = (counts[k] || 0) + 1; });
      // satu wallpaper cuma boleh dimiliki sekali; kelebihannya jadi token
      const wasOwned: Record<string, boolean> = {};
      await Promise.all(Object.keys(counts).map((k) =>
        ref().child('ownedWallpapers/' + k).transaction((cur: any) => {
          if (typeof cur === 'number' && cur > 0) { wasOwned[k] = true; return cur; }
          wasOwned[k] = false; return 1;
        })
      ));
      const left: Record<string, number> = {};
      Object.keys(counts).forEach((k) => { left[k] = counts[k]; });
      let tokens = 0;
      const items: { key: string; isNew: boolean; dup?: number }[] = picks.map((k) => {
        const give = TOKEN_DUP[WALLPAPER_CATALOG[k].rarity];
        const first = left[k] === counts[k];
        left[k]--;
        if (first && !wasOwned[k]) return { key: k, isNew: true };
        tokens += give;
        return { key: k, isNew: false, dup: give };
      });
      let newToken = token;
      if (tokens > 0) {
        const tr = await ref().child('token').transaction((cur: any) => (typeof cur === 'number' ? cur : 0) + tokens);
        newToken = tr.snapshot.val();
      }
      setGain(tokens);
      setD((p: any) => {
        const nextOwned = { ...(p.ownedWallpapers || {}) };
        Object.keys(counts).forEach((k) => { nextOwned[k] = nextOwned[k] > 0 ? nextOwned[k] : 1; });
        return { ...p, koin: res.snapshot.val(), ...(tokens > 0 ? { token: newToken } : {}), ownedWallpapers: nextOwned };
      });
      const sorted = items.sort((a, b) => rank(b.key) - rank(a.key));
      const best = WALLPAPER_CATALOG[sorted[0].key].rarity;
      setOpening(true);
      setTimeout(() => {
        setOpening(false);
        setShown(sorted[0]);
        setCool(COOLDOWN);
        // 1x: hasil tampil di banner saja. 10x: daftar lengkapnya dibuka setelah banner menampilkan yang terbaik.
        if (n > 1) setTimeout(() => setResult(sorted), 1400);
      }, FX_MS[best]);
    } catch { say('Gagal, coba lagi'); }
    setBusy(false);
  };

  const equip = async (key: string) => {
    if (!fb || !uid || busy) return;
    setBusy(true);
    try {
      await ref().update({ activeWallpaper: key });
      setD((p: any) => ({ ...p, activeWallpaper: key }));
    } catch { say('Gagal, coba lagi'); }
    setBusy(false);
  };

  const buy = async (key: string) => {
    if (!fb || !uid || busy) return;
    const w = WALLPAPER_CATALOG[key];
    const price = TOKEN_PRICE[w.rarity];
    if (owned[key]) { say('Sudah kamu miliki'); return; }
    if (token < price) { say('Token kurang'); return; }
    setBusy(true);
    try {
      const res = await ref().child('token').transaction((cur: any) => (typeof cur !== 'number' ? cur : cur >= price ? cur - price : undefined));
      if (!res.committed) { say('Token kurang'); setBusy(false); return; }
      await ref().child('ownedWallpapers/' + key).transaction((cur: any) => (typeof cur === 'number' && cur > 0 ? cur : 1));
      setD((p: any) => ({ ...p, token: res.snapshot.val(), ownedWallpapers: { ...(p.ownedWallpapers || {}), [key]: 1 } }));
      say(w.nama + ' didapat!');
    } catch { say('Gagal, coba lagi'); }
    setBusy(false);
  };

  // duplikat lama (dari sebelum aturan baru) ditukar jadi token
  const oldDup = Object.keys(owned)
    .filter((k) => WALLPAPER_CATALOG[k] && owned[k] > 1)
    .reduce((a, k) => a + (owned[k] - 1) * TOKEN_DUP[WALLPAPER_CATALOG[k].rarity], 0);
  const convertOld = async () => {
    if (!fb || !uid || busy || !oldDup) return;
    setBusy(true);
    try {
      let add = 0;
      for (const k of Object.keys(owned)) {
        if (!WALLPAPER_CATALOG[k]) continue;
        let extra = 0;
        await ref().child('ownedWallpapers/' + k).transaction((cur: any) => {
          if (typeof cur === 'number' && cur > 1) { extra = cur - 1; return 1; }
          extra = 0; return cur;
        });
        add += extra * TOKEN_DUP[WALLPAPER_CATALOG[k].rarity];
      }
      if (add > 0) await ref().child('token').transaction((cur: any) => (typeof cur === 'number' ? cur : 0) + add);
      await load(fb, uid, d.photoURL);
      say('+' + add + ' Token');
    } catch { say('Gagal, coba lagi'); }
    setBusy(false);
  };

  const q = search.trim().toLowerCase();
  const sections = SEC_ORDER.map((r) => {
    // wallpaper eksklusif (gift) cuma muncul di koleksi kalau sudah dimiliki
    const all = Object.keys(WALLPAPER_CATALOG).filter((k) => WALLPAPER_CATALOG[k].rarity === r && (!WALLPAPER_CATALOG[k].eksklusif || owned[k]));
    const own = all.filter((k) => owned[k]);
    const pool = (lockedOn ? all : own).filter((k) => k !== active && (!q || WALLPAPER_CATALOG[k].nama.toLowerCase().includes(q)));
    return { r, total: all.length, have: own.length, items: pool };
  }).filter((x) => x.items.length > 0);
  const lockedNow = busy || opening || cool > 0;
  const card = 'rounded-2xl border border-white/10 bg-[#171c2b]';

  return (
    <div ref={scroller} onScroll={(e) => setShowTop(e.currentTarget.scrollTop > 400)} className="fixed inset-0 overflow-y-auto text-white" style={{ background: '#151619' }}>
      <style>{KFX}</style>
      <div className="max-w-md mx-auto pb-28">
        <div className="flex items-center gap-3 px-5 pt-6 pb-3">
          <button onClick={() => router.back()} className="active:scale-90 transition-transform"><ArrowLeft className="h-6 w-6" /></button>
          <h1 className="whitespace-nowrap text-[19px] font-extrabold leading-tight">Komikita Gacha</h1>
          {uid && (
            <div className="ml-auto flex items-center gap-2">
              <button onClick={() => setInfo(true)} aria-label="Info Rarity" className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-[#1c2233] active:scale-90 transition-transform"><Info className="h-[18px] w-[18px]" /></button>
              <button onClick={() => setShop(true)} aria-label={'Toko Token (' + token.toLocaleString('id-ID') + ')'} className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-[#1c2233] active:scale-90 transition-transform"><ShoppingBag className="h-[18px] w-[18px]" /></button>
            </div>
          )}
        </div>

        {ready && !uid && <p className="px-5 pt-6 text-white/60">Login dulu buat summon wallpaper.</p>}

        {uid && (
          <>
            <div className="relative mx-4 overflow-hidden rounded-3xl" style={{ aspectRatio: '996 / 560' }}>
              <Banner opening={opening} />
              {shown && <RevealCard key={shown.key} it={shown} />}
            </div>

            <div className="mx-4 mt-[15px] grid grid-cols-2 gap-2">
              <SummonBtn kind="blue" label={busy || opening ? 'Opening...' : cool > 0 ? 'Cooldown ' + cool + 's' : 'Summon 1x'} cost={COST_1}
                onClick={() => summon(1)} disabled={lockedNow} dim={koin < COST_1} locked={lockedNow} />
              <SummonBtn kind="gold" label={busy || opening ? 'Opening...' : cool > 0 ? 'Cooldown ' + cool + 's' : 'Summon 10x'} cost={COST_10}
                onClick={() => summon(10)} disabled={lockedNow} dim={koin < COST_10} locked={lockedNow} />
            </div>

            <button onClick={() => setGem(true)} className={card + ' mx-4 mt-5 flex w-[calc(100%-2rem)] items-center gap-3 px-4 py-3 text-left active:scale-[.98] transition-transform'}>
              <Gem size={26} />
              <span className="text-[13px] font-extrabold">Cara mendapatkan KomikGem</span>
              <span className="ml-auto flex shrink-0 items-center gap-1 whitespace-nowrap text-[12px] font-medium text-[#3b9cff]">Lihat info <ArrowRight className="w-4 h-4" /></span>
            </button>

            <div className="mx-4 mt-5 rounded-2xl border bg-[#171c2b] p-4" style={{ borderColor: '#46474c' }}>
              <h2 className="text-[15px] font-extrabold">Bonus EXP Wallpaper</h2>
              <p className="mt-0.5 text-[12px] text-white/65">Hanya wallpaper yang sedang dipakai yang memberi bonus.</p>
              <div className="mt-3 space-y-2">
                <div className="flex items-center justify-between rounded-xl border border-white/20 bg-[#0b0c13] px-3 py-2">
                  {bonusPill(EXP_BONUS[0])}<span className="text-[14px] font-extrabold">+{EXP_BONUS[0].pct}%</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {EXP_BONUS.slice(1).map((b) => (
                    <div key={b.name} className="flex items-center justify-between rounded-xl border border-white/20 bg-[#0b0c13] px-3 py-2">
                      {bonusPill(b)}<span className="text-[14px] font-extrabold">+{b.pct}%</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="mx-4 mt-7 flex items-center justify-between">
              <h2 className="text-[20px] font-extrabold">Koleksi</h2>
              <button onClick={() => setLockedOn(v => !v)} className="flex items-center gap-2.5 rounded-2xl border border-white/10 bg-[#1c2233] px-4 py-2.5 text-[14px] font-extrabold active:scale-95 transition-transform">
                {lockedOn ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}{lockedOn ? 'Sembunyikan terkunci' : 'Tampilkan terkunci'}
              </button>
            </div>
            <div className="mx-4 mt-3 rounded-2xl border border-white/15 bg-[#171c2b] px-4 py-3">
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari koleksi wallpaper" className="w-full bg-transparent text-[14px] text-white outline-none placeholder:text-white/55" />
            </div>

            {active && WALLPAPER_CATALOG[active] && (
              <section className="mt-6 px-4">
                <SecHead title="Sedang Dipakai" pill={'+' + SEC[WALLPAPER_CATALOG[active].rarity].bonus + '% EXP aktif'} border="rgba(255,255,255,.85)" bg="#1c1824" pillBg="#6b6b73" />
                <div className="relative mt-2 aspect-[996/526] overflow-hidden rounded-2xl" style={{ background: wpBg(active) }}>
                  <WallpaperVideo wpKey={active} />
                  <p className="absolute left-3.5 top-3 text-[17px] font-extrabold">{WALLPAPER_CATALOG[active].nama}</p>
                  <button onClick={() => equip('')} disabled={busy} className="absolute bottom-3.5 right-3.5 rounded-full bg-black/45 px-5 py-2.5 text-[16px] font-extrabold active:scale-95 transition-transform">Lepas</button>
                </div>
              </section>
            )}

            {sections.map(({ r, total, have, items }) => (
              <section key={r} className="mt-6 px-4">
                <SecHead title={r} pill={'+' + SEC[r].bonus + '% EXP · ' + have + '/' + total + ' items'} border={SEC[r].border} bg={SEC[r].bg} />
                <div className="mt-2 grid grid-cols-2 gap-3">
                  {items.map((k) => {
                    const mine = !!owned[k];
                    return (
                      <div key={k} className="relative aspect-[482/273] overflow-hidden rounded-2xl" style={{ background: wpBg(k) }}>
                        {!mine && <div className="absolute inset-0 flex items-center justify-center bg-black/70"><Lock className="h-6 w-6 text-white/70" /></div>}
                        <p className="absolute left-3.5 top-3 text-[16px] font-extrabold" style={{ opacity: mine ? 1 : 0.55 }}>{WALLPAPER_CATALOG[k].nama}</p>
                        {mine
                          ? <button onClick={() => equip(k)} disabled={busy} className="absolute bottom-3 right-3 rounded-full bg-black/45 px-4 py-2 text-[15px] font-extrabold text-[#2f9bff] active:scale-95 transition-transform">Pakai</button>
                          : <span className="absolute bottom-3 right-3 rounded-full bg-black/45 px-4 py-2 text-[13px] font-extrabold text-white/55">Terkunci</span>}
                      </div>
                    );
                  })}
                </div>
              </section>
            ))}

          </>
        )}
      </div>

      {uid && (
        <div className="pointer-events-none fixed inset-x-0 bottom-5 z-40">
          <div className="relative mx-auto flex max-w-md items-center justify-end px-4">
            {showTop && (
              <button onClick={() => scroller.current?.scrollTo({ top: 0, behavior: 'smooth' })}
                className="pointer-events-auto absolute left-1/2 flex h-14 w-14 -translate-x-1/2 items-center justify-center rounded-full bg-[#1f95ff] shadow-lg shadow-black/40 active:scale-90 transition-transform">
                <ArrowUp className="h-7 w-7" />
              </button>
            )}
            <div className="pointer-events-auto flex items-center gap-2.5 rounded-xl bg-[#1c2233] px-4 py-2 shadow-lg shadow-black/40">
              <Gem size={22} /><span className="text-[17px] font-extrabold">{koin.toLocaleString('id-ID')}</span>
            </div>
          </div>
        </div>
      )}

      {result && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70" onClick={() => setResult(null)}>
          <div className="w-full max-w-md rounded-t-3xl bg-[#1a2238] p-5" onClick={(e) => e.stopPropagation()}>
            <p className="text-center text-xl font-black">Hasil Summon</p>
            <div className={'mt-4 grid gap-2 ' + (result.length > 1 ? 'grid-cols-5' : 'grid-cols-1 w-40 mx-auto')}>
              {result.map((it, i) => {
                const w = WALLPAPER_CATALOG[it.key];
                const st = RARITY_STYLE[w.rarity];
                return (
                  <div key={i} className="relative rounded-xl overflow-hidden aspect-[3/4]"
                    style={{ background: wpBg(it.key), border: '2px solid ' + st.border, animation: 'kgFade .3s ease-out both' }}>
                    {it.isNew && <span className="absolute left-0 top-0 bg-rose-500 px-1.5 text-[9px] font-black">BARU</span>}
                    {it.dup ? <span className="absolute left-0 top-0 bg-amber-400 px-1.5 text-[9px] font-black text-black">+{it.dup} Token</span> : null}
                    <span className="absolute bottom-0 inset-x-0 bg-black/60 text-center text-[9px] font-black truncate px-0.5" style={{ color: st.color }}>{w.nama}</span>
                  </div>
                );
              })}
            </div>
            {gain > 0 && <p className="mt-4 text-center text-sm font-black text-amber-300">Duplikat jadi +{gain} Token</p>}
            <button onClick={() => setResult(null)} className="mt-5 w-full rounded-2xl bg-violet-500 py-3 font-black">Oke</button>
          </div>
        </div>
      )}

      {shop && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70" onClick={() => setShop(false)}>
          <div className="w-full max-w-md max-h-[85vh] overflow-y-auto rounded-t-3xl bg-[#1a2238] p-5" onClick={(e) => e.stopPropagation()}>
            <p className="text-center text-xl font-black">Toko Token</p>
            <div className="mt-2 flex items-center justify-center gap-2">
              <Coins className="w-5 h-5 text-amber-300" />
              <span className="text-2xl font-black text-amber-300">{token.toLocaleString('id-ID')}</span>
            </div>
            <p className="mt-2 text-center text-xs font-bold text-white/50">
              Dapat wallpaper yang sudah dimiliki? Otomatis jadi token: {RARITIES.map((r) => r + ' +' + TOKEN_DUP[r]).join(' · ')}.
            </p>
            {oldDup > 0 && (
              <button onClick={convertOld} disabled={busy} className="mt-3 w-full rounded-2xl border border-amber-300/40 bg-[#2a2112] py-2.5 text-sm font-black text-amber-200 active:scale-95 disabled:opacity-60">
                Tukar duplikat lama jadi +{oldDup} Token
              </button>
            )}
            <div className="mt-4 space-y-4">
              {INFO_ORDER.map(({ r, keys }) => (
                <div key={r}>
                  <div className="mb-2 flex items-center gap-2">
                    <span className="font-black" style={{ color: RARITY_STYLE[r].color }}>{r}</span>
                    <span className="ml-auto flex items-center gap-1 text-sm font-black text-amber-300"><Coins className="w-4 h-4" />{TOKEN_PRICE[r]}</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {keys.map((k) => {
                      const have = !!owned[k];
                      return (
                        <button key={k} onClick={() => !have && buy(k)} disabled={busy || have} className="text-left active:scale-95 transition-transform">
                          <div className="relative h-20 overflow-hidden rounded-xl" style={{ background: wpBg(k), border: '1.5px solid ' + RARITY_STYLE[r].border, opacity: have ? 0.45 : 1 }}>
                            {have ? <span className="absolute bottom-1 right-1 rounded-full bg-emerald-600/90 p-0.5"><Check className="w-3 h-3" /></span> : null}
                          </div>
                          <p className="mt-1 truncate text-center text-[11px] font-black text-white/80">{WALLPAPER_CATALOG[k].nama}</p>
                          <p className="text-center text-[11px] font-black" style={{ color: have ? '#34d399' : token >= TOKEN_PRICE[r] ? '#fcd34d' : 'rgba(255,255,255,.35)' }}>{have ? 'Dimiliki' : TOKEN_PRICE[r] + ' Token'}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
            <button onClick={() => setShop(false)} className="mt-5 w-full rounded-2xl bg-violet-500 py-3 font-black">Tutup</button>
          </div>
        </div>
      )}

      {gem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-6" onClick={() => setGem(false)} style={{ animation: 'kgFade .2s ease-out' }}>
          <div className="relative flex max-h-[64vh] w-full max-w-[334px] flex-col overflow-hidden rounded-[28px] bg-[#eaf2fb]" onClick={(e) => e.stopPropagation()} style={{ animation: 'kgPop .28s ease-out both' }}>
            <div className="shrink-0 px-5 pb-5 pt-5 text-center" style={{ background: 'linear-gradient(180deg,#2079b8,#14568f)' }}>
              <div className="mx-auto flex h-[68px] w-[68px] items-center justify-center rounded-2xl border border-white/25 bg-white/15"><Gem size={40} /></div>
              <div className="mx-auto mt-3 inline-flex items-center gap-2 rounded-full bg-white px-4 py-1.5 text-[14px] font-extrabold text-[#17508a]" style={{ boxShadow: '0 0 0 5px rgba(255,255,255,.18)' }}>
                Cara Gacha?
                <span className="rounded-full bg-[#e3effa] px-2 py-0.5 text-[9px] font-black text-[#2a6aa3]">👆 TAP</span>
              </div>
              <h2 className="mt-3 text-[26px] font-extrabold leading-tight">Cara Mendapatkan<br />KomikGem</h2>
              <p className="mt-2 text-[13px] font-medium text-white/85">Kumpulkan komikgem untuk gacha di Komikita.</p>
              <button onClick={() => setGem(false)} aria-label="Tutup" className="absolute right-0 top-0 flex h-12 w-12 items-center justify-center rounded-bl-[22px] bg-[#0b0d14] text-[20px] font-black text-[#ffd21f] active:scale-90 transition-transform">X</button>
            </div>
            <div className="min-h-0 flex-1 space-y-[11px] overflow-y-auto p-2.5">
              {[
                { Ic: CalendarCheck, bg: 'linear-gradient(180deg,#2fc58a,#1b9a6a)', t: 'Absen Harian', sub: 'Hadiah naik tiap hari berturut-turut.', val: '5–30', lab: 'PER HARI', go: '' },
                { Ic: Target, bg: 'linear-gradient(180deg,#3d94f0,#2368c8)', t: 'Selesaikan Misi', sub: 'Crystal dari misi yang selesai.', val: 'Variasi', lab: 'PER MISI', go: '/misi' },
                { Ic: Fish, bg: 'linear-gradient(180deg,#ffb04a,#f2832a)', t: 'Mancing', sub: 'Hasil tangkapan jadi Crystal.', val: 'Variasi', lab: 'PER TANGKAP', go: '/komikstore/mancing' },
              ].map((r) => (
                <div key={r.t} onClick={() => r.go && router.push(r.go)} className="flex h-16 items-center gap-[9px] rounded-2xl border border-[#d6e3f1] bg-[#fbfdff] px-[11px]" style={{ cursor: r.go ? 'pointer' : 'default' }}>
                  <div className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-xl text-white" style={{ background: r.bg }}><r.Ic className="h-5 w-5" strokeWidth={2.6} /></div>
                  <div className="min-w-0 flex-1 leading-tight">
                    <p className="text-[17px] font-extrabold text-[#1a2433]">{r.t}</p>
                    <p className="mt-0.5 text-[12px] font-medium text-[#6b7a90]">{r.sub}</p>
                  </div>
                  <div className="flex shrink-0 flex-col items-center rounded-xl border border-[#cfe3f5] bg-[#e8f3fd] px-3 py-1.5">
                    <span className="flex items-center gap-1 text-[19px] font-extrabold text-[#1d6fa8]"><Gem size={16} />{r.val}</span>
                    <span className="text-[9px] font-black tracking-wide text-[#3a6c94]">{r.lab}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {info && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70" onClick={() => setInfo(false)}>
          <div className="w-full max-w-md max-h-[85vh] overflow-y-auto rounded-t-3xl bg-[#1a2238] p-5" onClick={(e) => e.stopPropagation()}>
            <p className="text-center text-xl font-black">Info Rarity</p>
            <div className="mt-3 grid grid-cols-1 gap-2">
              <button onClick={() => { setInfo(false); setShop(true); }} className="flex items-center justify-center gap-2 rounded-2xl border border-amber-300/30 bg-[#2a2112] py-2.5 text-sm font-black text-amber-200 active:scale-95"><ShoppingBag className="w-4 h-4" />Toko Token ({token.toLocaleString('id-ID')})</button>
            </div>
            <p className="mt-1 text-center text-xs font-bold text-white/50">Makin tinggi rarity, makin langka dan makin bagus tampilannya.</p>
            <div className="mt-4 space-y-3">
              {INFO_ORDER.map(({ r, keys }) => {
                const st = RARITY_STYLE[r];
                const inf = RARITY_INFO[r];
                const avg = Math.max(1, Math.round(100 / RATES[r]));
                const have = keys.filter((k) => owned[k]).length;
                return (
                  <div key={r} className="rounded-2xl border bg-[#111a2e] p-3" style={{ borderColor: st.border, boxShadow: st.glow }}>
                    <div className="flex items-center gap-2">
                      <span className="text-lg font-black" style={{ color: st.color }}>{r}</span>
                      <span className="rounded-full px-2 py-0.5 text-[10px] font-black text-black" style={{ background: st.color }}>{inf.label}</span>
                      <span className="ml-auto text-sm font-black text-amber-300" aria-label={inf.stars + ' dari 5 bintang'}>
                        {'★'.repeat(inf.stars)}<span className="text-white/20">{'★'.repeat(Math.max(0, 5 - inf.stars))}</span>
                      </span>
                    </div>
                    <div className="mt-2 flex items-center gap-2">
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/10">
                        <div className="h-full rounded-full" style={{ width: Math.max(RATES[r], 3) + '%', background: st.color }} />
                      </div>
                      <span className="text-sm font-black" style={{ color: st.color }}>{RATES[r]}%</span>
                    </div>
                    <p className="mt-2 text-[13px] font-bold text-white/70">{inf.desc}</p>
                    <p className="mt-1 text-xs font-bold text-white/45">
                      Rata-rata ±{avg}x summon (±{(avg * COST_1).toLocaleString('id-ID')} KomikGem) · {keys.length} wallpaper · koleksimu {have}/{keys.length}
                    </p>
                    <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
                      {keys.map((k) => (
                        <div key={k} className="w-14 shrink-0">
                          <div className="relative h-16 overflow-hidden rounded-lg" style={{ background: wpBg(k), border: '1px solid ' + st.border, opacity: owned[k] ? 1 : 0.5 }}>
                            {owned[k] ? <span className="absolute bottom-0.5 right-0.5 rounded-full bg-emerald-600/90 p-0.5"><Check className="w-2.5 h-2.5" /></span> : null}
                          </div>
                          <p className="mt-0.5 truncate text-center text-[9px] font-black text-white/70">{WALLPAPER_CATALOG[k].nama}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
            <p className="mt-4 text-center text-xs font-bold text-white/45">Summon 10x dijamin ada minimal 1 Rare. Perkiraan KomikGem dihitung dari peluang; hasil sebenarnya bisa lebih cepat atau lebih lama. Wallpaper yang sudah kamu punya tidak bertambah lagi: duplikatnya otomatis jadi token untuk ditukar di Toko Token.</p>
            <button onClick={() => setInfo(false)} className="mt-4 w-full rounded-2xl bg-violet-500 py-3 font-black">Oke</button>
          </div>
        </div>
      )}

      {toast && <ComicToast msg={toast} offset={32} z={60} />}
    </div>
  );
}
