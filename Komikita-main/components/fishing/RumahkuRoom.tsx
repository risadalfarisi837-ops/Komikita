'use client';

// Rumahku: ruang rumah panggung dengan akuarium. Pemilik menaruh ikan dari tas (maks TANK_MAX),
// pemain lain bisa berkunjung dan melihat akuarium + kartu pemilik.
// Data: users/{uid}/fishing/tank (ikan), rumahku/{owner}/{guests|likes|visits} (tamu, suka, kunjungan).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent as RPointerEvent } from 'react';
import { FISH_H, FISH_W, drawFish, drawPlayer } from './art';
import { SPECIES_BY_ID, fishPrice, formatNum, formatWeight, levelFromXp } from '@/lib/fishing';
import type { BagItem } from '@/lib/fishing';
import { palFromCode, palFromOutfit, sanitizeOutfit, titleOf, encodeOutfit, DEFAULT_OUTFIT } from './outfit';
import type { Outfit } from './outfit';
import { getFirebase } from '@/lib/firebase-client';
import { addCharisma } from '@/lib/charisma';

export const TANK_MAX = 6;
const ROOM_CAP = 16;
const FONT = '"Fredoka", "Baloo 2", system-ui, sans-serif';
const CREAM = '#fef7e7';
const EDGE = '#dcb98f';
const INK = '#4b3624';
const SUB = '#7d6a5a';

// ---------- ikon gaya piksel (kotak SVG tajam) ----------
type Rc = [number, number, number, number, string];
const DK = '#3a2612';
const diag = (n: number, f: (k: number) => Rc): Rc[] => Array.from({ length: n }, (_, k) => f(k));
const PXI: Record<string, { w: number; h: number; r: Rc[] }> = {
  tank: { w: 16, h: 14, r: [[0, 0, 16, 14, DK], [1, 1, 14, 1, '#d2a46c'], [1, 3, 14, 2, '#7ccdf2'], [1, 5, 14, 6, '#2f9ad8'], [1, 11, 14, 2, '#c9ae7c'],
    [2, 9, 1, 2, '#5aa84a'], [13, 8, 1, 3, '#5aa84a'], [5, 6, 4, 3, '#ff8a2a'], [9, 6, 1, 1, '#ff8a2a'], [10, 5, 1, 3, '#ff8a2a'], [6, 7, 1, 1, '#222']] },
  chart: { w: 16, h: 16, r: [[1, 11, 14, 4, DK], [2, 11, 12, 1, '#b88a52'], [2, 12, 12, 2, '#8a5a2e'],
    [1, 4, 6, 8, DK], [2, 5, 4, 6, '#cfd9e3'], [5, 5, 1, 6, '#8fa3b8'], [2, 5, 4, 1, '#ffffff'],
    [5, 1, 6, 11, DK], [6, 2, 4, 9, '#f4c430'], [9, 2, 1, 9, '#c9921a'], [6, 2, 4, 1, '#ffe27a'],
    [9, 5, 6, 7, DK], [10, 6, 4, 5, '#e8913a'], [13, 6, 1, 5, '#b8622a'], [10, 6, 4, 1, '#ffb066']] },
  stall: { w: 16, h: 16, r: [[0, 2, 16, 5, DK], ...Array.from({ length: 7 }, (_, i): Rc => [1 + i * 2, 3, 2, 3, i % 2 ? '#ffffff' : '#d8433a']),
    [2, 7, 1, 8, '#6e4727'], [13, 7, 1, 8, '#6e4727'], [3, 7, 10, 4, '#f6e3b0'], [4, 8, 3, 2, '#9a6ad8'], [8, 8, 2, 1, '#e8913a'], [8, 9, 3, 1, '#e8913a'], [11, 8, 2, 2, '#f4c430'],
    [1, 11, 14, 3, DK], [2, 11, 12, 1, '#f6d79a'], [2, 12, 12, 1, '#e0a85a'], [2, 14, 1, 2, '#6e4727'], [13, 14, 1, 2, '#6e4727']] },
  pencil: { w: 16, h: 16, r: [...diag(12, (k) => [k, 12 - k, 5, 4, '#3a2a14']),
    ...diag(12, (k): Rc => [1 + k, 13 - k, 3, 2, k === 0 ? '#2b2b2b' : k === 1 ? '#e6b278' : k >= 10 ? '#f08aa8' : k === 9 ? '#b9bec6' : k % 2 ? '#e3a91f' : '#f5c93a'])] },
  door: { w: 16, h: 14, r: [[0, 0, 8, 14, DK], [1, 1, 6, 12, '#8a5a2e'], [1, 1, 2, 12, '#a87642'], [5, 7, 1, 1, '#f4c430'],
    [7, 4, 5, 5, '#1d4a22'], [11, 2, 1, 9, '#1d4a22'], [12, 3, 1, 7, '#1d4a22'], [13, 4, 1, 5, '#1d4a22'], [14, 5, 1, 3, '#1d4a22'],
    [8, 5, 3, 3, '#5ad45a'], [11, 3, 1, 7, '#4cc04a'], [12, 4, 1, 5, '#4cc04a'], [13, 5, 1, 3, '#4cc04a'], [8, 7, 3, 1, '#2f9a34']] },
  chat: { w: 16, h: 16, r: [[1, 2, 14, 9, '#2e2e3a'], [2, 3, 12, 7, '#ffffff'], [4, 11, 3, 3, '#2e2e3a'], [5, 11, 1, 2, '#ffffff'], [4, 6, 2, 2, '#2e2e3a'], [7, 6, 2, 2, '#2e2e3a'], [10, 6, 2, 2, '#2e2e3a']] },
  mic: { w: 16, h: 16, r: [[5, 0, 6, 9, '#2e2e3a'], [6, 1, 4, 7, '#b7c0cc'], [6, 1, 1, 7, '#e5eaf0'], [6, 3, 4, 1, '#8f9bb0'], [6, 5, 4, 1, '#8f9bb0'],
    [3, 7, 1, 3, '#2e2e3a'], [12, 7, 1, 3, '#2e2e3a'], [3, 10, 10, 1, '#2e2e3a'], [7, 11, 2, 3, '#2e2e3a'], [5, 14, 6, 1, '#2e2e3a'],
    ...diag(13, (k): Rc => [1 + k, 1 + k, 2, 2, '#e5483a'])] },
  phones: { w: 16, h: 16, r: [[4, 1, 8, 1, '#2e2e3a'], [3, 2, 1, 1, '#2e2e3a'], [12, 2, 1, 1, '#2e2e3a'], [2, 3, 1, 6, '#2e2e3a'], [13, 3, 1, 6, '#2e2e3a'],
    [1, 8, 4, 7, '#2e2e3a'], [2, 9, 2, 5, '#9aa8bf'], [2, 9, 1, 5, '#d3dcea'], [11, 8, 4, 7, '#2e2e3a'], [12, 9, 2, 5, '#9aa8bf'], [12, 9, 1, 5, '#d3dcea']] },
  smile: { w: 16, h: 16, r: [[5, 1, 6, 1, '#7a5a10'], [3, 2, 2, 1, '#7a5a10'], [11, 2, 2, 1, '#7a5a10'], [2, 3, 1, 2, '#7a5a10'], [13, 3, 1, 2, '#7a5a10'], [1, 5, 1, 6, '#7a5a10'], [14, 5, 1, 6, '#7a5a10'],
    [2, 11, 1, 2, '#7a5a10'], [13, 11, 1, 2, '#7a5a10'], [3, 13, 2, 1, '#7a5a10'], [11, 13, 2, 1, '#7a5a10'], [5, 14, 6, 1, '#7a5a10'],
    [5, 2, 6, 1, '#f7cf3a'], [3, 3, 10, 2, '#f7cf3a'], [2, 5, 12, 6, '#f7cf3a'], [3, 11, 10, 2, '#f7cf3a'], [5, 13, 6, 1, '#f7cf3a'],
    [5, 6, 1, 2, '#7a5a10'], [10, 6, 1, 2, '#7a5a10'], [5, 9, 1, 1, '#7a5a10'], [6, 10, 4, 1, '#7a5a10'], [10, 9, 1, 1, '#7a5a10']] },
  people: { w: 16, h: 14, r: [[10, 2, 4, 4, '#f0c8a0'], [10, 2, 4, 1, '#4a3626'], [9, 7, 5, 1, '#3f9a55'], [8, 8, 7, 5, '#3f9a55'],
    [3, 0, 4, 4, '#f0c8a0'], [3, 0, 4, 1, '#4a3626'], [2, 5, 6, 1, '#3b82c4'], [1, 6, 8, 6, '#3b82c4']] },
  clover: { w: 16, h: 16, r: [...([[1, 1], [9, 1], [1, 8], [9, 8]] as number[][]).flatMap(([x, y]): Rc[] => [[x, y + 1, 6, 4, '#1f7a2c'], [x + 1, y, 4, 6, '#1f7a2c'], [x + 1, y + 1, 4, 4, '#3fae4a'], [x + 2, y + 1, 1, 1, '#b6f09a']]),
    [5, 5, 6, 6, '#1f7a2c'], [6, 6, 4, 4, '#3fae4a'], [7, 14, 2, 2, '#1f7a2c']] },
  trophy: { w: 12, h: 14, r: [[0, 2, 3, 1, '#8a5a10'], [0, 3, 1, 3, '#8a5a10'], [1, 6, 2, 1, '#8a5a10'], [9, 2, 3, 1, '#8a5a10'], [11, 3, 1, 3, '#8a5a10'], [9, 6, 2, 1, '#8a5a10'],
    [2, 1, 8, 6, '#8a5a10'], [3, 2, 6, 4, '#f6c32b'], [4, 2, 1, 3, '#fff0a0'], [4, 7, 4, 3, '#8a5a10'], [5, 7, 2, 3, '#f6c32b'], [2, 10, 8, 3, '#8a5a10'], [3, 10, 6, 2, '#d9942a']] },
  crown: { w: 14, h: 10, r: [[0, 1, 3, 7, '#8a5a10'], [5, 0, 4, 8, '#8a5a10'], [11, 1, 3, 7, '#8a5a10'], [0, 6, 14, 4, '#8a5a10'],
    [1, 2, 1, 4, '#f6c32b'], [6, 1, 2, 5, '#f6c32b'], [12, 2, 1, 4, '#f6c32b'], [3, 4, 2, 3, '#f6c32b'], [9, 4, 2, 3, '#f6c32b'], [1, 7, 12, 2, '#f6c32b'],
    [3, 7, 1, 1, '#e0413a'], [6, 7, 2, 1, '#3b82c4'], [10, 7, 1, 1, '#e0413a']] },
  fish: { w: 14, h: 9, r: [[1, 2, 1, 5, '#8a3d0a'], [10, 2, 1, 5, '#8a3d0a'], [2, 1, 8, 1, '#8a3d0a'], [2, 7, 8, 1, '#8a3d0a'], [2, 2, 8, 5, '#f08a2a'], [10, 3, 2, 3, '#f08a2a'], [12, 2, 1, 5, '#f08a2a'], [3, 3, 1, 1, '#222'], [6, 3, 1, 3, '#ffd06a']] },
  heart: { w: 14, h: 13, r: [[1, 0, 4, 1, '#e8334a'], [9, 0, 4, 1, '#e8334a'], [0, 1, 6, 3, '#e8334a'], [8, 1, 6, 3, '#e8334a'], [0, 4, 14, 2, '#e8334a'], [1, 6, 12, 1, '#e8334a'], [2, 7, 10, 1, '#e8334a'],
    [3, 8, 8, 1, '#e8334a'], [4, 9, 6, 1, '#e8334a'], [5, 10, 4, 1, '#e8334a'], [6, 11, 2, 1, '#e8334a'], [2, 1, 2, 1, '#ff9aa8'], [1, 2, 1, 1, '#ff9aa8']] },
  house: { w: 14, h: 12, r: [[2, 0, 10, 1, '#d8a050'], [1, 1, 12, 1, '#d8a050'], [0, 2, 14, 2, '#c8883e'], [1, 4, 12, 1, '#6e4727'], [2, 5, 10, 3, '#e8c27a'], [3, 5, 2, 2, '#6e4727'], [6, 5, 2, 3, '#6e4727'],
    [1, 8, 12, 1, '#a86a2a'], [2, 9, 1, 3, '#6e4727'], [6, 9, 2, 3, '#6e4727'], [11, 9, 1, 3, '#6e4727']] },
  gem: { w: 14, h: 14, r: [[4, 1, 6, 2, '#7cc4ff'], [2, 3, 10, 3, '#4aa3f0'], [3, 6, 8, 2, '#3a8ae0'], [4, 8, 6, 2, '#2f74c8'], [5, 10, 4, 2, '#2a62b0'], [6, 12, 2, 1, '#2a62b0'], [4, 3, 2, 2, '#c8e8ff'], [1, 3, 1, 3, '#2f74c8'], [12, 3, 1, 3, '#2a62b0']] },
};
function Px({ k, w }: { k: string; w: number }) {
  const d = PXI[k]; if (!d) return null;
  return (
    <svg width={w} height={(w * d.h) / d.w} viewBox={`0 0 ${d.w} ${d.h}`} shapeRendering="crispEdges" style={{ display: 'block', flex: 'none' }}>
      {d.r.map((r, i) => <rect key={i} x={r[0]} y={r[1]} width={r[2]} height={r[3]} fill={r[4]} />)}
    </svg>
  );
}

// lencana clan (perisai + mahkota + tag) seperti di profil
function ClanBadge({ tag, u }: { tag: string; u: number }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', flex: 'none' }}>
      <span style={{ position: 'relative', width: 44 * u, height: 44 * u, borderRadius: '50%', background: '#3a3733', border: `${3 * u}px solid #ead9a6`, display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2, boxSizing: 'border-box' }}>
        <svg width={22 * u} height={24 * u} viewBox="0 0 22 24"><path d="M11 1l9 3v8c0 5-4 9-9 11C6 21 2 17 2 12V4z" fill="#f2c14e" stroke="#8a5a10" strokeWidth="1.6" /><path d="M11 6l1.8 4.2 4.2.4-3.2 2.8 1 4.2L11 15.3 7.2 17.6l1-4.2L5 10.6l4.2-.4z" fill="#fff3c4" /></svg>
        <svg width={26 * u} height={14 * u} viewBox="0 0 26 14" style={{ position: 'absolute', top: -14 * u, left: '50%', transform: 'translateX(-50%)' }}><path d="M2 12L1 3l6 4 6-6 6 6 6-4-1 9z" fill="#f2b632" stroke="#8a5a10" strokeWidth="1.3" strokeLinejoin="round" /></svg>
      </span>
      <span style={{ marginLeft: -20 * u, paddingLeft: 26 * u, paddingRight: 20 * u, height: 30 * u, display: 'flex', alignItems: 'center', fontWeight: 900, fontSize: 17 * u, background: 'linear-gradient(90deg,#f4f3ef,#d9d6cd)', clipPath: 'polygon(0 0, 88% 0, 100% 50%, 88% 100%, 0 100%)', color: '#3a342c', boxSizing: 'border-box' }}>{tag}</span>
    </div>
  );
}

export interface RumahkuProps {
  ownerUid: string | null; // null = rumah sendiri
  name: string; photo: string; xp: number; outfit: Outfit;
  bag: BagItem[]; tank: BagItem[];
  onTankMove: (act: 'put' | 'take', id: string) => Promise<'ok' | 'penuh' | 'gagal'>;
  islandPlayers: { id: string; name: string }[];
  onVisit: (uid: string) => void;
  onClose: () => void;
  say: (m: string) => void;
  /** Clan pemilik (opsional): tampil di kartu pemilik & label karakter. */
  clan?: { tag: string; name: string };
  /** Event dunia yang sedang berjalan (opsional), mis. Gerhana: kapsul di samping tombol kanan. */
  event?: { label: string; left: string; pct: number } | null;
  /** Titik merah di tombol dekorasi (ada hal baru). */
  decorNew?: boolean;
}

interface Guest { uid: string; x: number; y: number; name: string; outfit?: string; dir?: number }
interface OwnerInfo { name: string; photo: string; xp: number; outfit: Outfit; tank: BagItem[] }

const TW = 219, TH = 102; // resolusi dalam tank (di-zoom 3x, pixelated)

function sane(raw: any): BagItem[] {
  const out: BagItem[] = [];
  if (raw && typeof raw === 'object') {
    for (const v of Object.values(raw as Record<string, any>)) {
      if (v && typeof v.id === 'string' && typeof v.s === 'string' && SPECIES_BY_ID[v.s] && typeof v.w === 'number') out.push({ id: v.id, s: v.s, w: v.w, ...(v.m ? { m: v.m } : {}) });
    }
  }
  return out.slice(0, TANK_MAX);
}

export default function RumahkuRoom(p: RumahkuProps) {
  const wrap = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 1200, h: 540 });
  const [me, setMe] = useState<{ uid: string } | null>(null);
  const [owner, setOwner] = useState<OwnerInfo | null>(null);
  const [guests, setGuests] = useState<Guest[]>([]);
  const [likes, setLikes] = useState<Record<string, boolean>>({});
  const [visits, setVisits] = useState(0);
  const [panel, setPanel] = useState<null | 'ikan' | 'kunjung'>(null);
  const [busy, setBusy] = useState(false);
  const dbRef = useRef<any>(null);

  const mine = p.ownerUid === null || (me && p.ownerUid === me.uid);
  const ownerUid = p.ownerUid ?? me?.uid ?? null;

  // ukuran layar -> skala (koordinat desain 2400x1080)
  useEffect(() => {
    const el = wrap.current; if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el); setSize({ w: el.clientWidth, h: el.clientHeight });
    return () => ro.disconnect();
  }, []);
  const s = size.h / 1080;
  const L = (n: number) => n * s;               // dari kiri
  const R = (n: number) => size.w - (2400 - n) * s; // dari kanan (n = koordinat desain)
  const C = (n: number) => size.w / 2 + (n - 1200) * s; // dari tengah

  // auth + data pemilik
  useEffect(() => {
    let dead = false;
    getFirebase().then(({ auth, db }: any) => {
      if (dead) return;
      dbRef.current = db;
      const u = auth.currentUser;
      if (u) setMe({ uid: u.uid });
    }).catch(() => {});
    return () => { dead = true; };
  }, []);

  useEffect(() => {
    if (p.ownerUid === null) {
      setOwner({ name: p.name, photo: p.photo, xp: p.xp, outfit: p.outfit, tank: p.tank });
      return;
    }
    const db = dbRef.current; if (!db || !me) return;
    let dead = false;
    (async () => {
      try {
        const base = db.ref('users/' + p.ownerUid);
        const [dn, ph, fx] = await Promise.all([base.child('displayName').get(), base.child('photoURL').get(), base.child('fishing').get()]);
        if (dead) return;
        const f = fx.val() || {};
        setOwner({ name: dn.val() || 'Pemain', photo: ph.val() || '', xp: typeof f.xp === 'number' ? f.xp : 0, outfit: sanitizeOutfit(f.outfit), tank: sane(f.tank) });
      } catch { p.say('Gagal membuka akuarium'); p.onClose(); }
    })();
    return () => { dead = true; };
  }, [p.ownerUid, me]); // eslint-disable-line react-hooks/exhaustive-deps

  // rumah sendiri: ikuti perubahan tank dari props
  useEffect(() => {
    if (p.ownerUid === null) setOwner({ name: p.name, photo: p.photo, xp: p.xp, outfit: p.outfit, tank: p.tank });
  }, [p.ownerUid, p.name, p.photo, p.xp, p.outfit, p.tank]);

  // tamu, suka, kunjungan
  useEffect(() => {
    const db = dbRef.current; if (!db || !me || !ownerUid) return;
    const base = db.ref('rumahku/' + ownerUid);
    const gOn = base.child('guests').on('value', (sn: any) => {
      const v = sn.val() || {}; const list: Guest[] = [];
      for (const [k, g] of Object.entries<any>(v)) if (k !== me.uid && g && typeof g.x === 'number') list.push({ uid: k, x: g.x, y: g.y, name: String(g.name || 'Tamu'), outfit: g.outfit, dir: g.dir });
      setGuests(list);
    });
    const lOn = base.child('likes').on('value', (sn: any) => setLikes(sn.val() || {}));
    const vOn = base.child('visits').on('value', (sn: any) => setVisits(Object.keys(sn.val() || {}).length));
    if (!mine) base.child('visits/' + me.uid).set((window as any).firebase.database.ServerValue.TIMESTAMP).catch(() => {});
    return () => { base.child('guests').off('value', gOn); base.child('likes').off('value', lOn); base.child('visits').off('value', vOn); };
  }, [me, ownerUid, mine]);

  // batas pengunjung
  useEffect(() => {
    if (!mine && guests.length + 1 >= ROOM_CAP && ownerUid) { p.say('Akuarium penuh (' + ROOM_CAP + ' orang)'); p.onClose(); }
  }, [guests.length]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---------- karakter + joystick ----------
  const pos = useRef({ x: 0, y: 0, dir: 'down' as 'down' | 'up' | 'left' | 'right', moving: false, step: 0 });
  const vec = useRef({ x: 0, y: 0 });
  const knob = useRef<HTMLDivElement>(null);
  const joyId = useRef<number | null>(null);
  const placed = useRef(false);
  useEffect(() => {
    if (placed.current || size.w < 10) return;
    placed.current = true;
    pos.current.x = size.w / 2 + (Math.random() - 0.5) * 200 * s;
    pos.current.y = 930 * s;
  }, [size.w, s]);

  const joyMove = (e: RPointerEvent) => {
    if (joyId.current !== e.pointerId) return;
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
    const max = r.width / 2, d = Math.hypot(dx, dy) || 1;
    if (d > max) { dx = dx / d * max; dy = dy / d * max; }
    vec.current = { x: dx / max, y: dy / max };
    if (knob.current) knob.current.style.transform = `translate(${dx}px,${dy}px)`;
  };
  const joyEnd = (e: RPointerEvent) => {
    if (joyId.current !== e.pointerId) return;
    joyId.current = null; vec.current = { x: 0, y: 0 };
    if (knob.current) knob.current.style.transform = 'translate(0,0)';
  };

  // ---------- kirim posisi ke tamu lain ----------
  const lastSent = useRef('');
  useEffect(() => {
    const db = dbRef.current; if (!db || !me || !ownerUid || !owner) return;
    const ref = db.ref('rumahku/' + ownerUid + '/guests/' + me.uid);
    ref.onDisconnect().remove();
    const SV = (window as any).firebase.database.ServerValue.TIMESTAMP;
    const myName = mine ? p.name : p.name;
    const iv = setInterval(() => {
      const k = Math.round(pos.current.x / s) + ',' + Math.round(pos.current.y / s) + pos.current.dir;
      if (k === lastSent.current) return;
      lastSent.current = k;
      ref.set({ x: Math.round(pos.current.x / s), y: Math.round(pos.current.y / s), dir: pos.current.dir, name: myName, outfit: encodeOutfit(p.outfit), t: SV }).catch(() => {});
    }, 450);
    return () => { clearInterval(iv); ref.remove().catch(() => {}); };
  }, [me, ownerUid, owner === null, s]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---------- gambar tank + karakter ----------
  const tankCv = useRef<HTMLCanvasElement>(null);
  const charCv = useRef<HTMLCanvasElement>(null);
  const tankFish = useRef<{ id: string; x: number; y: number; vx: number; ph: number; by: number }[]>([]);
  const guestRef = useRef<Guest[]>([]); guestRef.current = guests;
  const ownerRef = useRef<OwnerInfo | null>(null); ownerRef.current = owner;
  const palSelf = useMemo(() => palFromOutfit(p.outfit), [p.outfit]);
  const palSelfRef = useRef(palSelf); palSelfRef.current = palSelf;
  const sRef = useRef(s); sRef.current = s;

  useEffect(() => {
    if (!owner) return;
    const old = new Map(tankFish.current.map((f) => [f.id, f]));
    tankFish.current = owner.tank.map((b, i) => old.get(b.id) ?? ({
      id: b.id, x: 30 + ((i * 53 + 17) % (TW - 60)), by: 26 + ((i * 29) % (TH - 62)), y: 40, vx: (i % 2 ? -1 : 1) * (7 + (i * 3) % 6), ph: i * 1.3,
    }));
  }, [owner]);

  const tagRef = useRef<HTMLDivElement>(null);
  const SAND = TH - 13;
  useEffect(() => {
    let raf = 0; let last = performance.now(); let tt = 0;
    const bubbles = Array.from({ length: 6 }, (_, i) => ({ y: (i * 17) % TH, v: 9 + (i % 3) * 3, sz: 3 + (i % 3), ph: i * 1.7 }));
    const dome = (g: CanvasRenderingContext2D, cx: number, w: number, h: number) => {
      const base = SAND + 2;
      for (let i = 0; i < h; i++) {
        const fr = (i + 1) / h, hw = (w / 2) * Math.sqrt(1 - (1 - fr) * (1 - fr));
        const x0 = Math.round(cx - hw), ww = Math.max(1, Math.round(hw * 2));
        g.fillStyle = i < 3 ? '#5d8f55' : i < 5 ? '#62856a' : '#5a7a6b';
        g.fillRect(x0, base - h + i, ww, 1);
        g.fillStyle = '#3f5f55'; g.fillRect(x0 + ww - 2, base - h + i, 2, 1);
        if (i > 1 && (i * 7 + Math.round(cx)) % 4 === 0) { g.fillStyle = '#7fb06a'; g.fillRect(x0 + 3 + ((i * 5) % Math.max(1, ww - 8)), base - h + i, 2, 1); }
      }
    };
    const ring = (g: CanvasRenderingContext2D, x: number, y: number, s: number) => {
      g.fillRect(x + 1, y, s - 2, 1); g.fillRect(x + 1, y + s - 1, s - 2, 1); g.fillRect(x, y + 1, 1, s - 2); g.fillRect(x + s - 1, y + 1, 1, s - 2);
    };
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now; tt += dt;
      // karakter
      const ps = pos.current, sc = sRef.current;
      const v = vec.current, sp = Math.hypot(v.x, v.y);
      if (sp > 0.12) {
        ps.moving = true;
        ps.x += v.x * 300 * sc * dt; ps.y += v.y * 300 * sc * dt;
        ps.dir = Math.abs(v.x) > Math.abs(v.y) ? (v.x > 0 ? 'right' : 'left') : (v.y > 0 ? 'down' : 'up');
        ps.step += dt * 8;
      } else { ps.moving = false; ps.step = 0; }
      const cv0 = charCv.current;
      if (cv0) {
        ps.x = Math.max(160 * sc, Math.min(cv0.width - 160 * sc, ps.x));
        ps.y = Math.max(720 * sc, Math.min(1040 * sc, ps.y));
      }
      if (tagRef.current) tagRef.current.style.transform = `translate(${ps.x}px,${ps.y}px)`;
      // tank
      const tc = tankCv.current;
      if (tc) {
        const g = tc.getContext('2d');
        if (g) {
          g.imageSmoothingEnabled = false;
          const gr = g.createLinearGradient(0, 0, 0, TH);
          gr.addColorStop(0, '#74bfae'); gr.addColorStop(0.35, '#5caf9f'); gr.addColorStop(0.7, '#4a9a8f'); gr.addColorStop(1, '#3d8279');
          g.fillStyle = gr; g.fillRect(0, 0, TW, TH);
          // sinar cahaya miring
          g.fillStyle = 'rgba(255,255,255,.07)';
          for (let i = 0; i < 3; i++) { const bx = ((i * 83 + tt * 3) % (TW + 60)) - 30; for (let yy = 0; yy < TH - 12; yy += 2) g.fillRect(Math.round(bx + yy * 0.55), yy, 10, 2); }
          // rumput laut samar
          g.fillStyle = 'rgba(40,110,95,.45)';
          for (const sx of [14, 58, 112, 170, 205]) { for (let yy = 0; yy < 48; yy += 2) g.fillRect(Math.round(sx + Math.sin(tt * 1.6 + sx + yy * 0.12) * 1.5), SAND - yy, 1, 2); }
          // pasir + gundukan + kerikil
          g.fillStyle = '#cdb68a'; g.fillRect(0, SAND, TW, TH - SAND);
          g.fillRect(66, SAND - 5, 80, 5); g.fillRect(74, SAND - 7, 50, 2);
          g.fillStyle = '#b79f74'; g.fillRect(0, TH - 3, TW, 3);
          g.fillStyle = '#a98f61'; for (let x = 4; x < TW; x += 11) g.fillRect(x, SAND + 3 + (x % 4), 3, 1);
          g.fillStyle = '#6d6a60'; g.fillRect(84, SAND - 3, 2, 2); g.fillRect(112, SAND + 1, 2, 2); g.fillRect(40, SAND + 5, 2, 1);
          // batu abu kecil
          g.fillStyle = '#4b5258'; g.fillRect(129, SAND - 7, 14, 7); g.fillStyle = '#7d868d'; g.fillRect(130, SAND - 7, 12, 2);
          // batu berlumut
          dome(g, 19, 40, 36); dome(g, 52, 28, 17); dome(g, 163, 28, 17); dome(g, 194, 47, 43);
          // gelembung
          g.fillStyle = 'rgba(235,252,255,.9)';
          bubbles.forEach((b) => { b.y -= b.v * dt; if (b.y < -6) b.y = SAND - 4; ring(g, Math.round(139 + Math.sin(tt * 2.4 + b.ph) * 2), Math.round(b.y), b.sz); });
          g.fillRect(138, 14, 6, 2);
          // kaca: kilau atas
          g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(0, 0, TW, 2);
          g.fillStyle = 'rgba(255,255,255,.28)'; g.fillRect(0, 2, TW, 2);
          g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(0, 6, TW, 1);
          // ikan (ukuran ikut bobot)
          const tank = ownerRef.current?.tank ?? [];
          for (const f of tankFish.current) {
            f.x += f.vx * dt;
            if (f.x < 24) { f.x = 24; f.vx = Math.abs(f.vx); } else if (f.x > TW - 24) { f.x = TW - 24; f.vx = -Math.abs(f.vx); }
            f.y = f.by + Math.sin(tt * 1.4 + f.ph) * 6;
            const it = tank.find((b) => b.id === f.id); const spc = it && SPECIES_BY_ID[it.s]; if (!spc || !it) continue;
            const t = spc.max > spc.min ? Math.min(1, Math.max(0, (it.w - spc.min) / (spc.max - spc.min))) : 0.5;
            drawFish(g, spc, Math.round(f.x), Math.round(f.y), 0.85 + 0.45 * t, Math.sin(tt * 3 + f.ph) * 0.05, f.vx < 0, it.m ?? null);
          }
        }
      }
      // karakter (pemain + tamu), urut dari y supaya tumpang tindih wajar
      const cv = charCv.current;
      if (cv) {
        const g = cv.getContext('2d');
        if (g) {
          g.clearRect(0, 0, cv.width, cv.height);
          g.imageSmoothingEnabled = false;
          const k = 7 * sc;
          const list: { x: number; y: number; dir: any; mv: boolean; st: number; pal: any; name?: string; self?: boolean }[] = [];
          for (const gu of guestRef.current) list.push({ x: gu.x * sc, y: gu.y * sc, dir: gu.dir && typeof gu.dir === 'string' ? gu.dir : 'down', mv: false, st: 0, pal: palFromCode(gu.outfit) || palSelfRef.current, name: gu.name });
          list.push({ x: ps.x, y: ps.y, dir: ps.dir, mv: ps.moving, st: ps.step, pal: palSelfRef.current, self: true });
          list.sort((a, b) => a.y - b.y);
          for (const c of list) {
            if (c.self) { // cincin cahaya di kaki pemain
              g.save(); g.beginPath(); g.ellipse(c.x, c.y - 2 * sc, 78 * sc, 17 * sc, 0, 0, Math.PI * 2);
              g.fillStyle = 'rgba(150,220,255,.22)'; g.fill(); g.lineWidth = 4 * sc; g.strokeStyle = 'rgba(150,222,255,.85)'; g.stroke(); g.restore();
            }
            g.save(); g.translate(c.x, c.y); g.scale(k, k);
            drawPlayer(g, 0, 0, c.dir, c.mv, c.st, false, 0, c.pal);
            g.restore();
            if (c.name) {
              g.save(); g.font = `800 ${30 * sc}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
              g.lineJoin = 'round'; g.lineWidth = 6 * sc; g.strokeStyle = '#0e3b3b'; g.strokeText(c.name, c.x, c.y + 42 * sc);
              g.fillStyle = '#d6f5e6'; g.fillText(c.name, c.x, c.y + 42 * sc); g.restore();
            }
          }
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  // ---------- aksi ----------
  const nilai = useMemo(() => (owner?.tank ?? []).reduce((a, b) => a + fishPrice(SPECIES_BY_ID[b.s], b.w, 0, b.m), 0), [owner]);
  const lvl = owner ? levelFromXp(owner.xp).level : 1;
  const titleTxt = owner ? titleOf(lvl, owner.outfit?.ttl ?? DEFAULT_OUTFIT.ttl) : '';
  const nLikes = Object.keys(likes).length;
  const iLiked = !!(me && likes[me.uid]);
  const toggleLike = () => {
    const db = dbRef.current; if (!db || !me || !ownerUid || mine) return;
    const r = db.ref('rumahku/' + ownerUid + '/likes/' + me.uid);
    const was = iLiked;
    // Charisma pemilik ruangan ikut naik/turun mengikuti like (hanya kalau like-nya berhasil tersimpan)
    (was ? r.remove() : r.set(true)).then(() => { addCharisma(ownerUid, was ? -1 : 1); }).catch(() => p.say('Gagal'));
  };
  const move = useCallback(async (act: 'put' | 'take', id: string) => {
    if (busy) return; setBusy(true);
    const r = await p.onTankMove(act, id);
    setBusy(false);
    if (r === 'penuh') p.say(act === 'put' ? 'Akuarium penuh (' + TANK_MAX + ' ikan)' : 'Tas penuh');
    else if (r === 'gagal') p.say('Gagal, coba lagi');
  }, [busy, p]);

  // ---------- gaya ----------
  const raised = (extra: CSSProperties = {}): CSSProperties => ({ background: CREAM, boxShadow: `inset 0 0 0 ${L(3)}px #fffbef, 0 ${L(5)}px 0 ${EDGE}`, border: 0, boxSizing: 'border-box', color: INK, fontFamily: FONT, cursor: 'pointer', padding: 0, ...extra });
  const sq: CSSProperties = raised({ width: L(90), height: L(95), borderRadius: L(26), display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 'none' });
  const sideBtn = (top: number): CSSProperties => raised({ position: 'absolute', right: L(32), top: L(top), width: L(110), height: L(112), borderRadius: L(30), display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2 });
  const photo = (url: string, sz: number) => (
    <div style={{ width: L(sz), height: L(sz), borderRadius: '50%', overflow: 'hidden', background: '#5a4a3a', border: `${L(4)}px solid #f4ead2`, boxSizing: 'border-box', flex: 'none' }}>
      {url ? <img src={url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : null}
    </div>
  );
  const tankN = owner?.tank.length ?? 0;
  const cardTop = 597, cardLeft = 510;
  const best = (owner?.tank ?? []).reduce<{ n: string; v: number } | null>((m, b) => { const sp = SPECIES_BY_ID[b.s]; if (!sp) return m; const v = fishPrice(sp, b.w, 0, b.m); return !m || v > m.v ? { n: sp.name, v } : m; }, null);
  const top = `calc(env(safe-area-inset-top, 0px) + ${L(27)}px)`;
  // papan lantai: tiap baris punya sambungan yang bergeser
  const floorRows = Array.from({ length: 10 }, (_, r) => {
    const joints: number[] = []; let x = (r * 211) % 420 + 60, i = 0;
    while (x < 3800) { joints.push(x); x += 380 + ((r * 53 + i * 97) % 260); i++; }
    return joints;
  });
  const sideItems = [
    mine && { k: 'tank', aria: 'Atur ikan', act: () => setPanel('ikan') },
    { k: 'chart', aria: 'Kunjungi', act: () => setPanel('kunjung') },
    { k: 'stall', aria: 'Toko', act: () => p.say('Toko dekorasi segera hadir') },
    mine && { k: 'pencil', aria: 'Dekor', act: () => p.say('Dekorasi segera hadir'), dot: !!p.decorNew },
  ].filter(Boolean) as { k: string; aria: string; act: () => void; dot?: boolean }[];
  const scan = 'repeating-linear-gradient(180deg,rgba(255,255,255,.05) 0,rgba(255,255,255,.05) 2px,transparent 2px,transparent 5px)';

  return (
    <div ref={wrap} style={{ position: 'absolute', inset: 0, zIndex: 60, overflow: 'hidden', fontFamily: FONT, userSelect: 'none', touchAction: 'none', background: '#926138' }}>
      {/* dinding kayu */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: L(606), background: `repeating-linear-gradient(90deg,#ae8655 0,#ae8655 ${L(56)}px,#6a4420 ${L(56)}px,#6a4420 ${L(60)}px,#a07445 ${L(60)}px,#a07445 ${L(116)}px,#6a4420 ${L(116)}px,#6a4420 ${L(120)}px)` }} />
      {/* papan alas dinding */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: L(604), height: L(40), background: 'linear-gradient(180deg,#805431 0,#805431 20%,#684124 20%,#684124 88%,#251309 88%)', zIndex: 1 }} />
      {/* lantai papan */}
      {floorRows.map((js, r) => (
        <div key={r} style={{ position: 'absolute', left: 0, right: 0, top: L(644 + r * 48), height: L(48), background: r % 2 ? '#8c5a35' : '#926138', borderTop: `${L(4)}px solid #4b2a17`, boxSizing: 'border-box' }}>
          <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: L(4), background: 'rgba(255,220,170,.12)' }} />
          {js.map((x, i) => <div key={i} style={{ position: 'absolute', left: L(x), top: 0, bottom: 0, width: L(4), background: '#4b2a17' }} />)}
        </div>
      ))}

      {/* jendela: daun jendela biru + lukisan laut */}
      <div style={{ position: 'absolute', left: L(72), top: L(168), width: L(276), height: L(170), display: 'flex' }}>
        <div style={{ width: L(42), background: `repeating-linear-gradient(180deg,#3d86a6 0,#3d86a6 ${L(14)}px,#1d4156 ${L(14)}px,#1d4156 ${L(17)}px)`, border: `${L(3)}px solid #1d4156`, boxSizing: 'border-box' }} />
        <div style={{ flex: 1, position: 'relative', background: 'linear-gradient(180deg,#bfe3f5 0 52%,#2e86c1 52%)', border: `${L(9)}px solid #4a2e18`, boxSizing: 'border-box' }}>
          <div style={{ position: 'absolute', left: '44%', top: '38%', width: '12%', height: '18%', background: '#5a7a4a' }} />
          <div style={{ position: 'absolute', left: '49%', top: '22%', width: '3%', height: '22%', background: '#5a4630' }} />
          <div style={{ position: 'absolute', left: '42%', top: '16%', width: '17%', height: '9%', background: '#3f8f4a', borderRadius: '50%' }} />
          <div style={{ position: 'absolute', left: '12%', top: '10%', width: '12%', height: '8%', background: '#e8f4fb', borderRadius: '50%' }} />
        </div>
        <div style={{ width: L(42), background: `repeating-linear-gradient(180deg,#3d86a6 0,#3d86a6 ${L(14)}px,#1d4156 ${L(14)}px,#1d4156 ${L(17)}px)`, border: `${L(3)}px solid #1d4156`, boxSizing: 'border-box' }} />
      </div>
      {/* rak kecil + kerang */}
      <div style={{ position: 'absolute', left: L(507), top: L(481), width: L(236), height: L(20), background: '#c9a06a', borderBottom: `${L(5)}px solid #8a5f33`, boxSizing: 'border-box' }} />
      <div style={{ position: 'absolute', left: L(738), top: L(497), width: L(8), height: L(32), background: '#8a5f33' }} />
      <div style={{ position: 'absolute', left: L(520), top: L(440), width: L(44), height: L(42), borderRadius: '50%', background: 'radial-gradient(circle at 40% 35%,#e79ab8,#c9739d)', boxShadow: `inset 0 0 0 ${L(4)}px rgba(255,255,255,.18)` }} />

      {/* lemari di bawah akuarium */}
      <div style={{ position: 'absolute', left: C(797), top: L(538), width: L(823), height: L(148), background: '#7c5430', borderTop: `${L(16)}px solid #a2784e`, boxShadow: `0 -${L(4)}px 0 #3d2719`, boxSizing: 'border-box' }}>
        {[10, 417].map((x) => (
          <div key={x} style={{ position: 'absolute', left: L(x), top: L(18), width: L(396), height: L(94), background: '#8d6339', border: `${L(5)}px solid #4a2f18`, boxSizing: 'border-box' }}>
            <div style={{ position: 'absolute', left: '42%', top: '24%', width: '16%', height: L(8), background: '#5a3a1e' }} />
          </div>
        ))}
      </div>
      {/* akuarium */}
      <div style={{ position: 'absolute', left: C(835), top: L(140), width: L(748), height: L(410), background: '#b9905c' }}>
        <div style={{ position: 'absolute', left: L(13), top: L(60), width: L(35), height: L(310), background: 'linear-gradient(90deg,#a77a51,#875f3b 25%,#724b2e 55%,#432616 85%,#26150d)', borderLeft: `${L(3)}px solid #2f1300`, boxSizing: 'border-box' }} />
        <div style={{ position: 'absolute', right: L(13), top: L(60), width: L(35), height: L(310), background: 'linear-gradient(270deg,#a77a51,#875f3b 25%,#724b2e 55%,#432616 85%,#26150d)', borderRight: `${L(3)}px solid #2f1300`, boxSizing: 'border-box' }} />
        <canvas ref={tankCv} width={TW} height={TH} style={{ position: 'absolute', left: L(47), top: L(60), width: L(655), height: L(306), imageRendering: 'pixelated' }} />
        <div style={{ position: 'absolute', left: L(47), top: L(60), width: L(655), height: L(306), boxShadow: `inset 0 0 ${L(22)}px rgba(0,25,35,.35)`, pointerEvents: 'none' }} />
        <div style={{ position: 'absolute', left: L(13), top: L(366), width: L(722), height: L(36), background: 'linear-gradient(180deg,#6e4a28,#3d2719)', borderTop: `${L(3)}px solid #2f1300`, boxSizing: 'border-box' }} />
        <div style={{ position: 'absolute', left: L(-1), top: L(-1), width: L(750), height: L(60), background: 'linear-gradient(180deg,#c5a977,#bd9864 60%,#b08a58)', borderTop: `${L(5)}px solid #24160d`, borderBottom: `${L(6)}px solid #422611`, boxSizing: 'border-box' }}>
          {[22, 696].map((x) => <div key={x} style={{ position: 'absolute', left: L(x), top: L(9), width: L(30), height: L(25), background: 'linear-gradient(135deg,#f0c35a,#b07a20)', border: `${L(3)}px solid #3d2a10`, boxSizing: 'border-box' }} />)}
        </div>
      </div>

      {/* karpet */}
      <div style={{ position: 'absolute', left: C(1030), top: L(716), width: L(362), height: L(86), background: 'linear-gradient(180deg,#e9d6a8 0 10%,#2c8f94 10% 14%,#c8453a 14% 22%,#e9d6a8 22% 28%,#2c8f94 28% 34%,#c8453a 34% 56%,#e9d6a8 56% 62%,#c8453a 62% 100%)', border: `${L(3)}px solid #6e4727`, boxSizing: 'border-box' }}>
        <div style={{ position: 'absolute', left: L(-16), top: 0, bottom: 0, width: L(14), background: `repeating-linear-gradient(180deg,#f4ead2 0,#f4ead2 ${L(3)}px,transparent ${L(3)}px,transparent ${L(7)}px)` }} />
        <div style={{ position: 'absolute', right: L(-16), top: 0, bottom: 0, width: L(14), background: `repeating-linear-gradient(180deg,#f4ead2 0,#f4ead2 ${L(3)}px,transparent ${L(3)}px,transparent ${L(7)}px)` }} />
      </div>

      {/* proyektor holo: sinar + tiang */}
      <div style={{ position: 'absolute', left: C(cardLeft + 40), top: L(cardTop + 150), width: L(720), height: L(66), background: 'linear-gradient(180deg,rgba(150,230,255,.22),rgba(150,230,255,.5))', clipPath: 'polygon(0 0,100% 0,54% 100%,46% 100%)', zIndex: 1 }} />
      <div style={{ position: 'absolute', left: C(cardLeft + 400), top: L(812), width: 0, height: 0, zIndex: 1 }}>
        <div style={{ position: 'absolute', left: L(-60), top: L(-30), width: L(120), height: L(60), borderRadius: '50%', background: 'radial-gradient(ellipse,rgba(150,235,255,.75),rgba(150,235,255,0) 70%)' }} />
        <div style={{ position: 'absolute', left: L(-32), top: L(-4), width: L(64), height: L(20), borderRadius: L(10), background: 'linear-gradient(180deg,#e6fbff,#7fd8f5)', boxShadow: `0 0 ${L(26)}px #5cd1ff`, border: `${L(3)}px solid #2f5a72`, boxSizing: 'border-box' }} />
        <div style={{ position: 'absolute', left: L(-8), top: L(14), width: L(16), height: L(36), background: 'linear-gradient(90deg,#4fb7dc,#bff0ff,#4fb7dc)', boxShadow: `0 0 ${L(14)}px #5cd1ff` }} />
        <div style={{ position: 'absolute', left: L(-6), top: L(50), width: L(12), height: L(30), background: '#2b3441' }} />
        <div style={{ position: 'absolute', left: L(-31), top: L(70), width: L(62), height: L(34), borderRadius: `${L(14)}px ${L(14)}px ${L(6)}px ${L(6)}px`, background: 'linear-gradient(180deg,#46536a,#232b38)', border: `${L(3)}px solid #151b25`, boxSizing: 'border-box' }}>
          <div style={{ position: 'absolute', left: '28%', top: '55%', width: '44%', height: L(4), background: '#5de08a', boxShadow: '0 0 6px #5de08a' }} />
        </div>
      </div>

      {/* kartu pemilik */}
      {owner && (
        <div style={{ position: 'absolute', left: C(cardLeft), top: L(cardTop), width: L(801), height: L(158), boxSizing: 'border-box', borderRadius: L(22), zIndex: 1, background: `${scan},linear-gradient(180deg,#1f6580,#1a5368 55%,#1b4a62)`, border: `${L(3)}px solid #5fd4ff`, boxShadow: `0 0 ${L(36)}px rgba(78,198,255,.5), inset 0 0 ${L(18)}px rgba(110,220,255,.25)`, color: '#fff' }}>
          <div style={{ position: 'absolute', left: L(15), top: L(13), }}>{photo(owner.photo, 84)}</div>
          <div style={{ position: 'absolute', left: L(120), top: L(6), right: L(14), height: L(54), display: 'flex', alignItems: 'center', gap: L(18) }}>
            <div style={{ fontSize: L(34), fontWeight: 800, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: L(240) }}>{owner.name}</div>
            <div style={{ fontSize: L(29), fontWeight: 800, padding: `0 ${L(18)}px`, height: L(42), display: 'flex', alignItems: 'center', borderRadius: 99, border: `${L(3)}px solid #8fe3ff`, background: 'rgba(90,190,230,.25)', color: '#e4f8ff', whiteSpace: 'nowrap', boxSizing: 'border-box' }}>Lv {lvl}</div>
            {p.clan && <><ClanBadge tag={p.clan.tag} u={L(1.3)} /><div style={{ fontSize: L(30), fontWeight: 800, color: '#bfeaff', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.clan.name}</div></>}
          </div>
          <div style={{ position: 'absolute', left: L(122), top: L(58), right: L(14), height: L(40), display: 'flex', alignItems: 'center', gap: L(34), fontSize: L(32), fontWeight: 800, whiteSpace: 'nowrap' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: L(12), color: '#a5f0f2' }}><Px k="trophy" w={L(30)} />{titleTxt}</span>
            {best && <span style={{ display: 'flex', alignItems: 'center', gap: L(12), color: '#d8c8fb' }}><Px k="crown" w={L(34)} />{best.n}</span>}
          </div>
          <div style={{ position: 'absolute', left: L(16), top: L(100), right: L(34), height: L(48), display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: L(36), fontWeight: 800 }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: L(12) }}><span style={{ color: '#a5dcf0', fontSize: L(29) }}>Nilai</span><Px k="gem" w={L(36)} />{formatNum(Math.round(nilai))}</span>
            <span style={{ display: 'flex', alignItems: 'center', gap: L(14) }}><Px k="fish" w={L(40)} />{tankN}/{TANK_MAX}</span>
            <span onClick={toggleLike} style={{ display: 'flex', alignItems: 'center', gap: L(14), cursor: mine ? 'default' : 'pointer', opacity: !mine && !iLiked ? 0.9 : 1 }}><Px k="heart" w={L(38)} />{nLikes}</span>
            <span style={{ display: 'flex', alignItems: 'center', gap: L(14) }}><Px k="house" w={L(38)} />{visits}</span>
          </div>
        </div>
      )}

      {/* karakter */}
      <canvas ref={charCv} width={size.w} height={size.h} style={{ position: 'absolute', inset: 0, pointerEvents: 'none', imageRendering: 'pixelated', zIndex: 1 }} />
      {/* label di bawah karakter pemain */}
      {owner && (
        <div ref={tagRef} style={{ position: 'absolute', left: 0, top: 0, width: 0, height: 0, pointerEvents: 'none', willChange: 'transform', zIndex: 1 }}>
          <div style={{ position: 'absolute', left: 0, top: L(18), transform: 'translateX(-50%)', whiteSpace: 'nowrap', height: L(38), display: 'flex', alignItems: 'center', gap: L(8), padding: `0 ${L(14)}px`, borderRadius: L(6), background: 'linear-gradient(180deg,#f0f8ff,#bcd6f2)', border: `${L(2)}px solid #fff`, boxShadow: `0 ${L(3)}px 0 rgba(0,40,70,.35)`, color: '#2f4f78', fontWeight: 800, fontSize: L(30), boxSizing: 'border-box' }}>
            <span style={{ color: '#5aa8e0' }}>✦</span>{titleTxt}<span style={{ color: '#5aa8e0' }}>✦</span>
          </div>
          <div style={{ position: 'absolute', left: 0, top: L(58), transform: 'translateX(-50%)', whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', gap: L(10), fontWeight: 800, fontSize: L(32), color: '#d6f5e6', textShadow: [[-2, 0], [2, 0], [0, -2], [0, 2], [-2, -2], [2, 2], [-2, 2], [2, -2]].map(([x, y]) => `${L(x)}px ${L(y)}px 0 #0e3b3b`).join(',') }}>
            {p.clan && <ClanBadge tag={p.clan.tag} u={L(0.95)} />}
            {owner.name} · Lv{lvl}
          </div>
        </div>
      )}

      {/* HUD kiri atas */}
      <div style={{ ...raised({ cursor: 'default' }), position: 'absolute', left: L(33), top, height: L(95), display: 'flex', alignItems: 'center', gap: L(16), padding: `0 ${L(16)}px 0 ${L(10)}px`, borderRadius: L(48) }}>
        {photo(owner?.photo ?? '', 76)}
        <div style={{ lineHeight: 1.12, minWidth: L(210) }}>
          <div style={{ fontSize: L(35), fontWeight: 800, color: INK, whiteSpace: 'nowrap' }}>{mine ? 'Akuarium' : 'Akuarium ' + (owner?.name ?? '')}</div>
          <div style={{ fontSize: L(28), fontWeight: 700, color: SUB, whiteSpace: 'nowrap' }}>Rumah Panggung · Akuarium</div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: L(12), height: L(76), padding: `0 ${L(20)}px`, borderRadius: 99, background: '#f3e8cc', fontSize: L(33), fontWeight: 800, color: '#1d4f91', boxSizing: 'border-box' }}><Px k="people" w={L(38)} />{guests.length + 1}/{ROOM_CAP}</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: L(12), height: L(76), padding: `0 ${L(22)}px 0 ${L(18)}px`, borderRadius: 99, background: '#f3e8cc', fontSize: L(33), fontWeight: 800, color: '#6a35c9', whiteSpace: 'nowrap', boxSizing: 'border-box' }}><Px k="clover" w={L(42)} />Aura +{(tankN * 0.5 + 0.5).toFixed(1).replace('.', ',')}%</div>
      </div>
      <div style={{ position: 'absolute', left: L(880), top, display: 'flex', gap: L(15) }}>
        <button style={sq} onClick={() => p.say('Chat segera hadir')} aria-label="Chat"><Px k="chat" w={L(50)} /></button>
        <button style={sq} onClick={() => p.say('Mikrofon segera hadir')} aria-label="Mikrofon"><Px k="mic" w={L(50)} /></button>
        <button style={sq} onClick={() => p.say('Suara segera hadir')} aria-label="Suara"><Px k="phones" w={L(50)} /></button>
        <button style={sq} onClick={() => p.say('Emoji segera hadir')} aria-label="Emoji"><Px k="smile" w={L(50)} /></button>
      </div>
      <button onClick={p.onClose} style={{ ...raised(), position: 'absolute', right: L(32), top, height: L(95), padding: `0 ${L(32)}px 0 ${L(22)}px`, borderRadius: L(48), fontWeight: 800, fontSize: L(41), display: 'flex', alignItems: 'center', gap: L(16) }}><Px k="door" w={L(54)} />Keluar</button>

      {/* tombol samping kanan */}
      {sideItems.map((it, i) => (
        <button key={it.k} style={sideBtn(138 + i * 130)} onClick={it.act} aria-label={it.aria}>
          <Px k={it.k} w={L(66)} />
          {it.dot && <span style={{ position: 'absolute', right: L(-6), top: L(-8), width: L(40), height: L(40), borderRadius: '50%', background: '#f0322d', border: `${L(5)}px solid #fff`, boxSizing: 'border-box', boxShadow: '0 2px 4px rgba(0,0,0,.3)' }} />}
        </button>
      ))}
      {/* kapsul event dunia (mis. Gerhana) */}
      {p.event && (
        <div style={{ position: 'absolute', right: L(124), top: L(138 + Math.max(0, sideItems.findIndex((x) => x.k === 'stall')) * 130 - 2), width: L(230), height: L(96), borderRadius: L(30), background: CREAM, border: `${L(4)}px solid #d8453a`, boxShadow: `0 ${L(5)}px 0 #b83a30`, boxSizing: 'border-box', display: 'flex', alignItems: 'center', gap: L(14), padding: `0 ${L(12)}px`, zIndex: 1 }}>
          <div style={{ width: L(58), height: L(58), borderRadius: '50%', background: 'radial-gradient(circle at 60% 40%,#3a0e1a 0 38%,#c9402e 40%)', flex: 'none' }} />
          <div style={{ lineHeight: 1.1, minWidth: 0, flex: 1 }}>
            <div style={{ fontSize: L(32), fontWeight: 800, color: INK }}>{p.event.label}</div>
            <div style={{ fontSize: L(30), fontWeight: 700, color: SUB, whiteSpace: 'nowrap' }}>sisa {p.event.left}</div>
            <div style={{ height: L(9), borderRadius: 99, background: '#eadfc4', marginTop: L(4), overflow: 'hidden' }}><div style={{ width: Math.max(0, Math.min(100, p.event.pct)) + '%', height: '100%', background: '#d8453a' }} /></div>
          </div>
        </div>
      )}

      {/* tab chat */}
      <div style={{ position: 'absolute', left: L(35), top: L(382), display: 'flex', height: L(83), borderRadius: L(42), background: 'rgba(60,42,28,.55)', overflow: 'hidden', fontWeight: 800, fontSize: L(38) }}>
        <div style={{ padding: `0 ${L(30)}px`, display: 'flex', alignItems: 'center', background: '#fff8e8', color: INK, borderRadius: L(42), boxShadow: `0 ${L(3)}px 0 ${EDGE}` }}>Pulau</div>
        <div style={{ padding: `0 ${L(30)}px`, display: 'flex', alignItems: 'center', color: '#efe6d2' }}>Global</div>
      </div>

      {/* joystick */}
      <div onPointerDown={(e) => { joyId.current = e.pointerId; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); joyMove(e); }} onPointerMove={joyMove} onPointerUp={joyEnd} onPointerCancel={joyEnd}
        style={{ position: 'absolute', left: L(222), top: L(742), width: L(230), height: L(230), borderRadius: '50%', background: 'rgba(255,255,255,.2)', border: `${L(5)}px solid rgba(255,255,255,.5)`, boxSizing: 'border-box', touchAction: 'none' }}>
        <div ref={knob} style={{ position: 'absolute', left: L(52), top: L(52), width: L(121), height: L(121), borderRadius: '50%', background: '#fff', boxShadow: '0 2px 6px rgba(0,0,0,.3)' }} />
      </div>

      {/* kanan bawah: kapasitas + keluar */}
      {mine && (
        <button onClick={() => setPanel('ikan')} style={{ ...raised(), position: 'absolute', right: L(305), bottom: L(80), width: L(287), height: L(130), borderRadius: L(65), fontWeight: 800, fontSize: L(48), display: 'flex', alignItems: 'center', gap: L(22), padding: `0 ${L(18)}px 0 ${L(30)}px`, zIndex: 3 }}>
          <Px k="tank" w={L(62)} />{tankN}/{TANK_MAX}
          <span style={{ marginLeft: 'auto', width: L(90), height: L(90), borderRadius: '50%', background: 'linear-gradient(180deg,#f9d984,#f5c350)', boxShadow: `inset 0 -${L(4)}px 0 #e0a62e`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: L(68), color: '#6a4518', fontWeight: 900, paddingBottom: L(4), boxSizing: 'border-box' }}>+</span>
        </button>
      )}
      <button onClick={p.onClose} style={{ position: 'absolute', right: L(95), bottom: L(52), width: L(240), height: L(240), borderRadius: '50%', border: `${L(13)}px solid #fef7e5`, background: 'radial-gradient(ellipse at 50% 18%,#c4e8ff 0,#9fd3fb 35%,#6cb8f6 100%)', color: '#12397a', fontFamily: FONT, fontWeight: 900, fontSize: L(46), display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: L(6), cursor: 'pointer', boxShadow: `0 ${L(6)}px ${L(10)}px rgba(40,20,0,.3), inset 0 -${L(10)}px 0 rgba(70,140,220,.35)`, boxSizing: 'border-box', zIndex: 4, textShadow: `0 ${L(3)}px 0 #9ccdf4` }}>
        <Px k="door" w={L(92)} />Keluar
      </button>

      {/* panel atur ikan / kunjungi */}
      {panel && (
        <div onClick={() => setPanel(null)} style={{ position: 'absolute', inset: 0, zIndex: 5, background: 'rgba(0,0,0,.5)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div onClick={(e) => e.stopPropagation()} style={{ width: 'min(92%, ' + L(1500) + 'px)', maxHeight: '88%', overflowY: 'auto', background: CREAM, borderRadius: L(40), border: `${L(4)}px solid ${EDGE}`, padding: L(34), color: INK, boxSizing: 'border-box' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: L(20) }}>
              <div style={{ fontSize: L(48), fontWeight: 800 }}>{panel === 'ikan' ? 'Akuarium ' + tankN + '/' + TANK_MAX : 'Kunjungi akuarium'}</div>
              <button onClick={() => setPanel(null)} style={{ border: 0, background: '#e9d9b0', color: INK, fontFamily: FONT, fontWeight: 800, fontSize: L(34), borderRadius: L(24), padding: `${L(8)}px ${L(28)}px`, cursor: 'pointer' }}>Tutup</button>
            </div>
            {panel === 'ikan' ? (
              <>
                <div style={{ fontSize: L(32), fontWeight: 700, color: '#9a7a4e', marginBottom: L(10) }}>Di akuarium (ketuk untuk ambil)</div>
                <FishGrid items={owner?.tank ?? []} L={L} empty="Belum ada ikan" onPick={(b) => move('take', b.id)} />
                <div style={{ fontSize: L(32), fontWeight: 700, color: '#9a7a4e', margin: `${L(24)}px 0 ${L(10)}px` }}>Di tas (ketuk untuk taruh)</div>
                <FishGrid items={p.bag} L={L} empty="Tas kosong" onPick={(b) => move('put', b.id)} />
              </>
            ) : (
              <>
                {p.islandPlayers.length === 0 && <div style={{ fontSize: L(34), color: '#9a7a4e' }}>Belum ada pemain lain di pulau ini</div>}
                <div style={{ display: 'flex', flexDirection: 'column', gap: L(12) }}>
                  {p.islandPlayers.map((o) => (
                    <button key={o.id} onClick={() => { setPanel(null); p.onVisit(o.id); }} style={{ textAlign: 'left', border: `${L(3)}px solid ${EDGE}`, background: '#fff8e4', color: INK, fontFamily: FONT, fontWeight: 700, fontSize: L(38), borderRadius: L(24), padding: `${L(16)}px ${L(26)}px`, cursor: 'pointer' }}>🐠 Akuarium {o.name || 'Pemain'}</button>
                  ))}
                  {!mine && <button onClick={() => { setPanel(null); p.onVisit('me'); }} style={{ textAlign: 'left', border: `${L(3)}px solid ${EDGE}`, background: '#fff8e4', color: INK, fontFamily: FONT, fontWeight: 700, fontSize: L(38), borderRadius: L(24), padding: `${L(16)}px ${L(26)}px`, cursor: 'pointer' }}>🐠 Kembali ke Akuariumku</button>}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function FishMini({ id, mut }: { id: string; mut?: any }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current, sp = SPECIES_BY_ID[id]; if (!c || !sp) return;
    const g = c.getContext('2d'); if (!g) return;
    g.clearRect(0, 0, c.width, c.height); g.imageSmoothingEnabled = false;
    drawFish(g, sp, c.width / 2, c.height / 2, 1, 0, false, mut ?? null);
  }, [id, mut]);
  return <canvas ref={ref} width={FISH_W} height={FISH_H} style={{ width: FISH_W * 1.6, height: FISH_H * 1.6, imageRendering: 'pixelated' }} />;
}

function FishGrid({ items, L, empty, onPick }: { items: BagItem[]; L: (n: number) => number; empty: string; onPick: (b: BagItem) => void }) {
  if (!items.length) return <div style={{ fontSize: L(34), color: '#9a7a4e' }}>{empty}</div>;
  return (
    <div style={{ display: 'grid', gridTemplateColumns: `repeat(auto-fill, minmax(${L(230)}px, 1fr))`, gap: L(14) }}>
      {items.map((b) => (
        <button key={b.id} onClick={() => onPick(b)} style={{ border: `${L(3)}px solid ${EDGE}`, background: '#fff8e4', color: INK, fontFamily: FONT, fontWeight: 700, borderRadius: L(22), padding: `${L(10)}px ${L(8)}px`, cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: L(4) }}>
          <FishMini id={b.s} mut={b.m} />
          <span style={{ fontSize: L(28) }}>{SPECIES_BY_ID[b.s]?.name ?? b.s}</span>
          <span style={{ fontSize: L(26), color: '#9a7a4e' }}>{formatWeight(b.w)}</span>
        </button>
      ))}
    </div>
  );
}
