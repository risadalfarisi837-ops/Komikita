'use client';

// Rumahku: ruang rumah panggung dengan akuarium. Pemilik menaruh ikan dari tas (maks TANK_MAX),
// pemain lain bisa berkunjung dan melihat akuarium + kartu pemilik.
// Data: users/{uid}/fishing/tank (ikan), rumahku/{owner}/{guests|likes|visits} (tamu, suka, kunjungan).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent as RPointerEvent, ReactNode } from 'react';
import { FISH_H, FISH_W, drawFish, drawPlayer } from './art';
import { SPECIES_BY_ID, fishPrice, formatNum, formatWeight, levelFromXp } from '@/lib/fishing';
import type { BagItem } from '@/lib/fishing';
import { palFromCode, palFromOutfit, sanitizeOutfit, titleOf, encodeOutfit, DEFAULT_OUTFIT } from './outfit';
import type { Outfit } from './outfit';
import { getFirebase } from '@/lib/firebase-client';

export const TANK_MAX = 6;
const ROOM_CAP = 16;
const FONT = '"Fredoka", "Baloo 2", system-ui, sans-serif';
const CREAM = 'linear-gradient(180deg,#fffdf4,#fbf0d6)';
const EDGE = '#e6d0a0';
const INK = '#5a3b1e';

export interface RumahkuProps {
  ownerUid: string | null; // null = rumah sendiri
  name: string; photo: string; xp: number; outfit: Outfit;
  bag: BagItem[]; tank: BagItem[];
  onTankMove: (act: 'put' | 'take', id: string) => Promise<'ok' | 'penuh' | 'gagal'>;
  islandPlayers: { id: string; name: string }[];
  onVisit: (uid: string) => void;
  onClose: () => void;
  say: (m: string) => void;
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
      } catch { p.say('Gagal membuka rumah'); p.onClose(); }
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
    if (!mine && guests.length + 1 >= ROOM_CAP && ownerUid) { p.say('Rumah penuh (' + ROOM_CAP + ' orang)'); p.onClose(); }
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

  useEffect(() => {
    let raf = 0; let last = performance.now(); let tt = 0;
    const bubbles = Array.from({ length: 7 }, (_, i) => ({ x: 128 + (i % 2) * 3, y: (i * 15) % TH, v: 10 + (i % 3) * 4 }));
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
      // tank
      const tc = tankCv.current;
      if (tc) {
        const g = tc.getContext('2d');
        if (g) {
          g.imageSmoothingEnabled = false;
          const gr = g.createLinearGradient(0, 0, 0, TH);
          gr.addColorStop(0, '#3aa9a3'); gr.addColorStop(1, '#1b6d73');
          g.fillStyle = gr; g.fillRect(0, 0, TW, TH);
          g.fillStyle = 'rgba(255,255,255,.10)';
          for (let i = 0; i < 4; i++) g.fillRect(((i * 61 + tt * 4) % (TW + 40)) - 20, 0, 9, TH);
          // pasir + batu berlumut + rumput laut
          g.fillStyle = '#c9ae7c'; g.fillRect(0, TH - 11, TW, 11);
          g.fillStyle = '#a98f61'; for (let x = 4; x < TW; x += 13) g.fillRect(x, TH - 8 + (x % 3), 4, 2);
          const rock = (x: number, w: number, h: number) => { g.fillStyle = '#4c7a52'; g.fillRect(x, TH - 11 - h, w, h); g.fillStyle = '#6b9b6e'; g.fillRect(x + 2, TH - 11 - h, w - 6, 3); };
          rock(8, 38, 14); rock(26, 22, 22); rock(TW - 60, 46, 17); rock(TW - 42, 28, 26);
          g.fillStyle = '#3f8f4a';
          for (let i = 0; i < 5; i++) { const sx = 70 + i * 6; const sw = Math.sin(tt * 2 + i) * 2; g.fillRect(sx + sw, TH - 30 + (i % 2) * 4, 2, 20); }
          // gelembung
          g.fillStyle = 'rgba(230,250,255,.85)';
          for (const b of bubbles) { b.y -= b.v * dt; if (b.y < -4) b.y = TH - 12; g.fillRect(Math.round(b.x + Math.sin(tt * 3 + b.v) * 1.5), Math.round(b.y), 3, 3); }
          // ikan
          const tank = ownerRef.current?.tank ?? [];
          for (const f of tankFish.current) {
            f.x += f.vx * dt;
            if (f.x < 20) { f.x = 20; f.vx = Math.abs(f.vx); } else if (f.x > TW - 20) { f.x = TW - 20; f.vx = -Math.abs(f.vx); }
            f.y = f.by + Math.sin(tt * 1.4 + f.ph) * 6;
            const it = tank.find((b) => b.id === f.id); const spc = it && SPECIES_BY_ID[it.s]; if (!spc) continue;
            drawFish(g, spc, Math.round(f.x), Math.round(f.y), 0.9, Math.sin(tt * 3 + f.ph) * 0.05, f.vx < 0, it?.m ?? null);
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
          const list: { x: number; y: number; dir: any; mv: boolean; st: number; pal: any }[] = [];
          for (const gu of guestRef.current) list.push({ x: gu.x * sc, y: gu.y * sc, dir: gu.dir && typeof gu.dir === 'string' ? gu.dir : 'down', mv: false, st: 0, pal: palFromCode(gu.outfit) || palSelfRef.current });
          list.push({ x: ps.x, y: ps.y, dir: ps.dir, mv: ps.moving, st: ps.step, pal: palSelfRef.current });
          list.sort((a, b) => a.y - b.y);
          for (const c of list) {
            g.save(); g.translate(c.x, c.y); g.scale(k, k);
            drawPlayer(g, 0, 0, c.dir, c.mv, c.st, false, 0, c.pal);
            g.restore();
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
    (iLiked ? r.remove() : r.set(true)).catch(() => p.say('Gagal'));
  };
  const move = useCallback(async (act: 'put' | 'take', id: string) => {
    if (busy) return; setBusy(true);
    const r = await p.onTankMove(act, id);
    setBusy(false);
    if (r === 'penuh') p.say(act === 'put' ? 'Akuarium penuh (' + TANK_MAX + ' ikan)' : 'Tas penuh');
    else if (r === 'gagal') p.say('Gagal, coba lagi');
  }, [busy, p]);

  // ---------- gaya ----------
  const sq: CSSProperties = { width: L(95), height: L(95), borderRadius: L(24), background: CREAM, border: `${L(3)}px solid ${EDGE}`, boxShadow: `0 ${L(5)}px 0 #d9c08a`, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0, cursor: 'pointer', boxSizing: 'border-box', flex: 'none' };
  const sideBtn = (top: number): CSSProperties => ({ ...sq, position: 'absolute', right: L(32), top: L(top), width: L(110), height: L(110) });
  const ink = (d: ReactNode, sz = 50) => <svg width={L(sz)} height={L(sz)} viewBox="0 0 24 24" fill="none" stroke={INK} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">{d}</svg>;
  const photo = (url: string, sz: number) => (
    <div style={{ width: L(sz), height: L(sz), borderRadius: '50%', overflow: 'hidden', background: '#5a4a3a', border: `${L(3)}px solid #fff`, boxSizing: 'border-box', flex: 'none' }}>
      {url ? <img src={url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : null}
    </div>
  );
  const tankN = owner?.tank.length ?? 0;
  const cardTop = 597, cardLeft = 510;

  return (
    <div ref={wrap} style={{ position: 'absolute', inset: 0, zIndex: 60, overflow: 'hidden', fontFamily: FONT, userSelect: 'none', touchAction: 'none', background: '#b5834b' }}>
      {/* dinding kayu + lantai */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: L(605), background: 'repeating-linear-gradient(90deg,#c39157 0,#c39157 ' + L(58) + 'px,#a87c47 ' + L(58) + 'px,#a87c47 ' + L(62) + 'px)' }} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: L(595), height: L(14), background: '#6e4727' }} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: L(609), bottom: 0, background: `repeating-linear-gradient(0deg,#b07b41 0,#b07b41 ${L(100)}px,#7b5129 ${L(100)}px,#7b5129 ${L(104)}px), #b07b41` }} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: L(609), bottom: 0, background: `repeating-linear-gradient(90deg,transparent 0,transparent ${L(330)}px,rgba(80,50,20,.35) ${L(330)}px,rgba(80,50,20,.35) ${L(333)}px)` }} />

      {/* jendela */}
      <div style={{ position: 'absolute', left: L(72), top: L(168), width: L(276), height: L(170), display: 'flex' }}>
        <div style={{ width: L(40), background: '#3a7391', border: `${L(3)}px solid #1d4156`, boxSizing: 'border-box' }} />
        <div style={{ flex: 1, background: 'linear-gradient(180deg,#bfe3f5 0 45%,#2e86c1 45%)', border: `${L(10)}px solid #6e4727`, boxSizing: 'border-box' }} />
        <div style={{ width: L(40), background: '#3a7391', border: `${L(3)}px solid #1d4156`, boxSizing: 'border-box' }} />
      </div>
      {/* rak kecil */}
      <div style={{ position: 'absolute', left: L(505), top: L(480), width: L(240), height: L(20), background: '#d1a56c', border: `${L(3)}px solid #8a5f33`, boxSizing: 'border-box' }} />
      <div style={{ position: 'absolute', left: L(518), top: L(440), width: L(44), height: L(42), borderRadius: '50%', background: '#c9739d' }} />

      {/* lemari + akuarium */}
      <div style={{ position: 'absolute', left: C(797), top: L(540), width: L(823), height: L(146), background: '#7a4f2b', border: `${L(5)}px solid #5b3a1e`, boxSizing: 'border-box' }}>
        <div style={{ position: 'absolute', left: L(10), top: L(30), width: L(380), height: L(90), border: `${L(4)}px solid #5b3a1e`, boxSizing: 'border-box' }} />
        <div style={{ position: 'absolute', right: L(10), top: L(30), width: L(380), height: L(90), border: `${L(4)}px solid #5b3a1e`, boxSizing: 'border-box' }} />
      </div>
      <div style={{ position: 'absolute', left: C(835), top: L(140), width: L(748), height: L(405), background: '#a47440', border: `${L(5)}px solid #5b3a1e`, boxSizing: 'border-box' }}>
        <div style={{ position: 'absolute', left: L(-4), top: L(-4), width: L(748), height: L(60), background: '#c9a06a', border: `${L(5)}px solid #5b3a1e`, boxSizing: 'border-box' }} />
        <canvas ref={tankCv} width={TW} height={TH} style={{ position: 'absolute', left: L(40), top: L(58), width: L(657), height: L(305), imageRendering: 'pixelated', border: `${L(6)}px solid #3a2612`, boxSizing: 'border-box' }} />
      </div>

      {/* kartu pemilik (proyektor holo) */}
      <div style={{ position: 'absolute', left: C(cardLeft + 400), top: L(760), width: 0, height: 0 }}>
        <div style={{ position: 'absolute', left: L(-27), top: L(112), width: L(54), height: L(30), background: '#2f3a44', borderRadius: L(6) }} />
        <div style={{ position: 'absolute', left: L(-17), top: L(92), width: L(34), height: L(24), background: '#8fe3ff', borderRadius: L(10), boxShadow: `0 0 ${L(30)}px #5cd1ff` }} />
      </div>
      {owner && (
        <div style={{ position: 'absolute', left: C(cardLeft), top: L(cardTop), width: L(800), height: L(158), boxSizing: 'border-box', padding: `${L(12)}px ${L(18)}px`, borderRadius: L(22), background: 'linear-gradient(180deg,rgba(18,70,100,.92),rgba(12,50,80,.92))', border: `${L(3)}px solid #4ec6ff`, boxShadow: `0 0 ${L(40)}px rgba(78,198,255,.55)`, color: '#fff' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: L(14) }}>
            {photo(owner.photo, 82)}
            <div style={{ fontSize: L(34), fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: L(330) }}>{owner.name}</div>
            <div style={{ fontSize: L(26), fontWeight: 700, padding: `0 ${L(12)}px`, borderRadius: 99, border: `${L(2)}px solid #8fe3ff`, color: '#cfeeff' }}>Lv {lvl}</div>
          </div>
          <div style={{ display: 'flex', gap: L(26), marginTop: L(6), fontSize: L(30), fontWeight: 700, color: '#7fd8ff' }}>
            <span>🏆 <span style={{ color: '#fff' }}>{titleTxt}</span></span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: L(8), fontSize: L(34), fontWeight: 700 }}>
            <span style={{ color: '#9fd8f5', fontSize: L(28) }}>Nilai <span style={{ color: '#fff', fontSize: L(34) }}>💎 {formatNum(Math.round(nilai))}</span></span>
            <span>🐟 {tankN}/{TANK_MAX}</span>
            <span onClick={toggleLike} style={{ cursor: mine ? 'default' : 'pointer', color: iLiked ? '#ff5d7a' : '#fff' }}>❤ {nLikes}</span>
            <span>🏠 {visits}</span>
          </div>
        </div>
      )}

      {/* karakter */}
      <canvas ref={charCv} width={size.w} height={size.h} style={{ position: 'absolute', inset: 0, pointerEvents: 'none', imageRendering: 'pixelated' }} />

      {/* HUD kiri atas */}
      <div style={{ position: 'absolute', left: L(33), top: `calc(env(safe-area-inset-top, 0px) + ${L(27)}px)`, height: L(95), display: 'flex', alignItems: 'center', gap: L(16), padding: `0 ${L(22)}px 0 ${L(8)}px`, borderRadius: L(48), background: CREAM, border: `${L(3)}px solid ${EDGE}`, boxShadow: `0 ${L(5)}px 0 #d9c08a`, boxSizing: 'border-box', color: INK }}>
        {photo(owner?.photo ?? '', 78)}
        <div style={{ lineHeight: 1.1 }}>
          <div style={{ fontSize: L(34), fontWeight: 800 }}>{mine ? 'Rumahku' : 'Rumah ' + (owner?.name ?? '')}</div>
          <div style={{ fontSize: L(27), fontWeight: 600, color: '#9a7a4e' }}>Rumah Panggung</div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: L(8), padding: `${L(8)}px ${L(16)}px`, borderRadius: 99, background: '#f1e6c8', fontSize: L(32), fontWeight: 800, color: '#2b7fc2' }}>👥 {guests.length + 1}/{ROOM_CAP}</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: L(8), padding: `${L(8)}px ${L(16)}px`, borderRadius: 99, background: '#f1e6c8', fontSize: L(32), fontWeight: 800, color: '#7a3fd0' }}>🍀 Aura +{(tankN * 0.5 + 0.5).toFixed(1).replace('.', ',')}%</div>
      </div>
      <div style={{ position: 'absolute', left: L(900), top: `calc(env(safe-area-inset-top, 0px) + ${L(27)}px)`, display: 'flex', gap: L(14) }}>
        <button style={sq} onClick={() => p.say('Chat segera hadir')} aria-label="Chat">{ink(<><path d="M4 5h16a2 2 0 012 2v8a2 2 0 01-2 2h-7l-5 4v-4H4a2 2 0 01-2-2V7a2 2 0 012-2z" /></>, 44)}</button>
        <button style={sq} onClick={() => p.say('Mikrofon segera hadir')} aria-label="Mikrofon">{ink(<><rect x="9" y="2.5" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0014 0M12 18v3.5" /></>, 44)}</button>
        <button style={sq} onClick={() => p.say('Suara segera hadir')} aria-label="Suara">{ink(<><path d="M4 15v-3a8 8 0 0116 0v3" /><rect x="2.5" y="14" width="4.5" height="6.5" rx="2" /><rect x="17" y="14" width="4.5" height="6.5" rx="2" /></>, 44)}</button>
        <button style={sq} onClick={() => p.say('Emoji segera hadir')} aria-label="Emoji">{ink(<><circle cx="12" cy="12" r="9.5" /><path d="M8 14.5c1.2 1.8 2.6 2.6 4 2.6s2.8-.8 4-2.6" /></>, 44)}</button>
      </div>
      <button onClick={p.onClose} style={{ position: 'absolute', right: L(32), top: `calc(env(safe-area-inset-top, 0px) + ${L(27)}px)`, height: L(95), padding: `0 ${L(30)}px`, borderRadius: L(48), background: CREAM, border: `${L(3)}px solid ${EDGE}`, boxShadow: `0 ${L(5)}px 0 #d9c08a`, color: INK, fontFamily: FONT, fontWeight: 800, fontSize: L(40), display: 'flex', alignItems: 'center', gap: L(12), cursor: 'pointer' }}>🚪 Keluar</button>

      {/* tombol samping kanan */}
      {mine && <button style={sideBtn(145)} onClick={() => setPanel('ikan')} aria-label="Atur ikan">{ink(<><rect x="3" y="4" width="18" height="14" rx="2" /><path d="M7 12c2-3 5-3 8 0-3 3-6 3-8 0zM15 12l3-2v4z" /></>, 56)}</button>}
      <button style={sideBtn(mine ? 285 : 145)} onClick={() => setPanel('kunjung')} aria-label="Kunjungi">{ink(<><path d="M3 21V10M9 21V4M15 21v-8M21 21H2" /></>, 56)}</button>
      <button style={sideBtn(mine ? 425 : 285)} onClick={() => p.say('Toko dekorasi segera hadir')} aria-label="Toko">{ink(<><path d="M3.5 9l1.5-5h14l1.5 5M3.5 9c0 1.7 1.3 2.8 2.8 2.8S9 10.7 9 9c0 1.7 1.3 2.8 3 2.8s3-1.1 3-2.8c0 1.7 1.3 2.8 2.8 2.8S20.5 10.7 20.5 9M5 12v8h14v-8" /></>, 56)}</button>
      {mine && <button style={sideBtn(565)} onClick={() => p.say('Dekorasi segera hadir')} aria-label="Dekor">{ink(<><path d="M4 20l1-4L17 4l3 3L8 19z" /></>, 56)}</button>}

      {/* tab chat */}
      <div style={{ position: 'absolute', left: L(35), top: L(385), display: 'flex', height: L(80), borderRadius: L(40), background: 'rgba(40,30,20,.55)', overflow: 'hidden', fontWeight: 800, fontSize: L(38) }}>
        <div style={{ padding: `0 ${L(30)}px`, display: 'flex', alignItems: 'center', background: CREAM, color: INK, borderRadius: L(40) }}>Pulau</div>
        <div style={{ padding: `0 ${L(30)}px`, display: 'flex', alignItems: 'center', color: '#fff' }}>Global</div>
      </div>

      {/* joystick */}
      <div onPointerDown={(e) => { joyId.current = e.pointerId; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); joyMove(e); }} onPointerMove={joyMove} onPointerUp={joyEnd} onPointerCancel={joyEnd}
        style={{ position: 'absolute', left: L(222), top: L(742), width: L(230), height: L(230), borderRadius: '50%', background: 'rgba(255,255,255,.22)', border: `${L(4)}px solid rgba(255,255,255,.55)`, boxSizing: 'border-box', touchAction: 'none' }}>
        <div ref={knob} style={{ position: 'absolute', left: L(55), top: L(55), width: L(120), height: L(120), borderRadius: '50%', background: '#fff', boxShadow: '0 2px 6px rgba(0,0,0,.3)' }} />
      </div>

      {/* kanan bawah: kapasitas + keluar */}
      {mine && (
        <button onClick={() => setPanel('ikan')} style={{ position: 'absolute', right: L(105), bottom: L(80), width: L(287), height: L(130), borderRadius: L(65), background: CREAM, border: `${L(3)}px solid ${EDGE}`, boxShadow: `0 ${L(5)}px 0 #d9c08a`, color: INK, fontFamily: FONT, fontWeight: 800, fontSize: L(48), display: 'flex', alignItems: 'center', gap: L(20), padding: `0 ${L(20)}px 0 ${L(30)}px`, cursor: 'pointer', boxSizing: 'border-box' }}>
          🐠 {tankN}/{TANK_MAX}
          <span style={{ marginLeft: 'auto', width: L(92), height: L(92), borderRadius: '50%', background: '#f5c451', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: L(60) }}>+</span>
        </button>
      )}
      <button onClick={p.onClose} style={{ position: 'absolute', right: L(95), bottom: L(55), width: L(240), height: L(240), borderRadius: '50%', border: `${L(6)}px solid #fff`, background: 'radial-gradient(circle at 40% 30%,#6bb9ff,#2b79e0)', color: '#fff', fontFamily: FONT, fontWeight: 800, fontSize: L(48), display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', boxShadow: '0 4px 12px rgba(0,0,0,.35)', boxSizing: 'border-box' }}>
        <span style={{ fontSize: L(90) }}>🚪</span>Keluar
      </button>

      {/* panel atur ikan / kunjungi */}
      {panel && (
        <div onClick={() => setPanel(null)} style={{ position: 'absolute', inset: 0, zIndex: 5, background: 'rgba(0,0,0,.5)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div onClick={(e) => e.stopPropagation()} style={{ width: 'min(92%, ' + L(1500) + 'px)', maxHeight: '88%', overflowY: 'auto', background: CREAM, borderRadius: L(40), border: `${L(4)}px solid ${EDGE}`, padding: L(34), color: INK, boxSizing: 'border-box' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: L(20) }}>
              <div style={{ fontSize: L(48), fontWeight: 800 }}>{panel === 'ikan' ? 'Akuarium ' + tankN + '/' + TANK_MAX : 'Kunjungi rumah'}</div>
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
                    <button key={o.id} onClick={() => { setPanel(null); p.onVisit(o.id); }} style={{ textAlign: 'left', border: `${L(3)}px solid ${EDGE}`, background: '#fff8e4', color: INK, fontFamily: FONT, fontWeight: 700, fontSize: L(38), borderRadius: L(24), padding: `${L(16)}px ${L(26)}px`, cursor: 'pointer' }}>🏠 Rumah {o.name || 'Pemain'}</button>
                  ))}
                  {!mine && <button onClick={() => { setPanel(null); p.onVisit('me'); }} style={{ textAlign: 'left', border: `${L(3)}px solid ${EDGE}`, background: '#fff8e4', color: INK, fontFamily: FONT, fontWeight: 700, fontSize: L(38), borderRadius: L(24), padding: `${L(16)}px ${L(26)}px`, cursor: 'pointer' }}>🏠 Pulang ke Rumahku</button>}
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
