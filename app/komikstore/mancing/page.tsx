'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { getFirebase } from '@/lib/firebase-client';
import { watchBalance } from '@/lib/gifts';
import FishingGame from '@/components/fishing/FishingGame';
import FishingLobby from '@/components/fishing/FishingLobby';
import FishLoading from '@/components/fishing/FishLoading';
import { MAIN_ROOM, islandName } from '@/lib/fishingIslands';
import {
  BAG_MAX, DEFAULT_ROD, GACHA_PITY, ROD_MAX_LV, BAITS_BY_ID, RODS_BY_ID, SPECIES_BY_ID, clampRodLv, sanitizeBag, sanitizeBaits, sanitizeRodLv, sanitizeRods, levelFromXp, masteryBonus,
} from '@/lib/fishing';
import type { BagItem, Rarity, Rod } from '@/lib/fishing';
import { DEFAULT_OUTFIT, sanitizeOutfit } from '@/components/fishing/outfit';
import type { Outfit } from '@/components/fishing/outfit';
import { MYTHIC_PITY, sanitizeLimited } from '@/lib/limitedGacha';
import type { LimitedDrop, LimitedRarity } from '@/lib/limitedGacha';
import { ROD_MYTHIC_PITY, sanitizeRodBanner } from '@/lib/rodGacha';
import { sanitizeNatal } from '@/lib/natalGacha';
import type { NatalDrop } from '@/lib/natalGacha';
import { sanitizeGaya } from '@/lib/gayaGacha';
import type { GayaDrop } from '@/lib/gayaGacha';
import type { QrOrder, TopUpPoll } from '@/lib/topupPacks';
import { FREE_BAIT, dayKey, sanitizePromoBought } from '@/lib/promoPacks';
import { nameRoleOf } from '@/lib/premium';
import { canUpgradeSkill, sanitizeSkills, skillBonus } from '@/lib/fishingSkills';
import type { SkillLv } from '@/lib/fishingSkills';
import type { NameRole } from '@/lib/premium';

export default function MancingPage() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [room, setRoom] = useState<string | null>(null); // null = masih di lobi
  const [name, setName] = useState('');
  const [photo, setPhoto] = useState('');
  const [crystal, setCrystal] = useState(0);
  const [gems, setGems] = useState(0);
  const [xp, setXp] = useState(0);
  const [outfit, setOutfit] = useState<Outfit>(DEFAULT_OUTFIT);
  const [bag, setBagState] = useState<BagItem[]>([]);
  const [tank, setTank] = useState<BagItem[]>([]); // ikan di akuarium Rumahku (maks 6)
  const tankRef = useRef<BagItem[]>([]);
  const [err, setErr] = useState('');
  const [limited, setLimited] = useState<{ owned: string[]; pity: number }>({ owned: [], pity: 0 });
  const limitedRef = useRef<{ owned: string[]; pity: number; items: Record<string, number> }>({ owned: [], pity: 0, items: {} });
  const [isDev, setIsDev] = useState(false); // role Developer -> Dev Tools mancing
  const [isTeman, setIsTeman] = useState(false); // role Teman -> Dev Tools terbatas (Crystal & Gems saja)
  const [nameRole, setNameRole] = useState<NameRole>(''); // warna nama + lencana di game
  const [rods, setRodsState] = useState<string[]>([DEFAULT_ROD]);
  const [equippedRod, setEquippedState] = useState<string>(DEFAULT_ROD);
  const [rodLv, setRodLvState] = useState<Record<string, number>>({});
  const [skills, setSkillsState] = useState<SkillLv>({});
  const [pity, setPity] = useState(0);
  const [caught, setCaught] = useState<Record<string, number>>({}); // Buku Koleksi
  const [best, setBest] = useState<Record<string, number>>({});
  const [bookClaimed, setBookClaimed] = useState(false);
  const [daily, setDaily] = useState<{ day: string; streak: number }>({ day: '', streak: 0 }); // Hadiah Harian
  const bookRef = useRef(false);
  const [natal, setNatal] = useState<{ owned: string[]; pity: number }>({ owned: [], pity: 0 }); // Gacha Natal: item unik dimiliki + pity
  const natalRef = useRef<{ owned: string[]; pity: number }>({ owned: [], pity: 0 });
  const [gaya, setGaya] = useState<{ owned: string[]; pity: number }>({ owned: [], pity: 0 }); // Gacha Gaya: id gaya dimiliki + pity
  const gayaRef = useRef<{ owned: string[]; pity: number }>({ owned: [], pity: 0 });
  const [rodBannerPity, setRodBannerPity] = useState(0); // peti sejak Mythic terakhir di Gacha Rod Legenda
  const [starter, setStarter] = useState(false);
  const [freeBaitDay, setFreeBaitDay] = useState('');
  const [baits, setBaits] = useState<Record<string, number>>({});
  const [promoBought, setPromoBought] = useState<Record<string, number>>({});
  // layar muat: 0 bangunin pulau, 1 nyambung, 2 baca peta, 3 nyiapin, 4 masuk (urutan sama seperti tampilan acuan)
  const [stage, setStage] = useState(0);
  const [pct, setPct] = useState(0);
  const [boot, setBoot] = useState(false);
  const [shown, setShown] = useState(false);
  const [entering, setEntering] = useState(false);
  const [enterPct, setEnterPct] = useState(55);
  const fb = useRef<any>(null);
  const uid = useRef('');
  const bagRef = useRef<BagItem[]>([]);
  const xpRef = useRef(0);
  const rodsRef = useRef<string[]>([DEFAULT_ROD]);
  const equipRef = useRef<string>(DEFAULT_ROD);
  const rodLvRef = useRef<Record<string, number>>({});
  const skillsRef = useRef<SkillLv>({});
  const pityRef = useRef(0);
  const rodBannerRef = useRef(0);
  const isDevRef = useRef(false);
  const isTemanRef = useRef(false);
  const starterRef = useRef(false);
  const freeBaitRef = useRef('');

  const setBag = (b: BagItem[]) => { bagRef.current = b; setBagState(b); };
  const setRods = (r: string[]) => { rodsRef.current = r; setRodsState(r); };
  const setRodLv = (m: Record<string, number>) => { rodLvRef.current = m; setRodLvState(m); };
  const setSkills = (m: SkillLv) => { skillsRef.current = m; setSkillsState(m); };
  const setEquipped = (id: string) => { equipRef.current = id; setEquippedState(id); };
  const warn = useCallback((m: string) => { setErr(m); setTimeout(() => setErr(''), 3000); }, []);

  useEffect(() => {
    let stop = false;
    let off: (() => void) | undefined;
    let balOff: (() => void) | null = null;
    getFirebase().then((f: any) => {
      if (stop) return;
      fb.current = f;
      setStage((x) => Math.max(x, 1)); setPct((x) => Math.max(x, 5));
      off = f.auth.onAuthStateChanged(async (u: any) => {
        if (stop) return;
        if (balOff) { balOff(); balOff = null; }
        setStage((x) => Math.max(x, 2)); setPct((x) => Math.max(x, 10));
        if (!u) { uid.current = ''; setName(''); setPhoto(''); setIsDev(false); setIsTeman(false); setNameRole(''); isDevRef.current = false; isTemanRef.current = false; setReady(true); return; }
        uid.current = u.uid;
        // saldo Crystal & Gems ikut naik langsung saat ada hadiah masuk (tanpa refresh)
        balOff = watchBalance(f.db, u.uid, (b) => { if (stop) return; if (b.koin !== undefined) setCrystal(b.koin); if (b.gems !== undefined) setGems(b.gems); });
        setStage((x) => Math.max(x, 3)); setPct((x) => Math.max(x, 13));
        setName(u.displayName || '');
        setPhoto(u.photoURL || '');
        try {
          const v = (await f.db.ref('users/' + u.uid).get()).val() || {};
          if (stop) return;
          if (typeof v.displayName === 'string' && v.displayName) setName(v.displayName);
          if (typeof v.photoURL === 'string' && v.photoURL) setPhoto(v.photoURL);
          setCrystal(typeof v.koin === 'number' ? v.koin : 0);
          setGems(typeof v.gems === 'number' ? v.gems : 0);
          const dv = v.role === 'Developer' || v.role === 'Admin'; // Dev Tools mancing: Developer + Admin
          setIsDev(dv); isDevRef.current = dv;
          const tm = v.role === 'Teman'; // Teman: cuma boleh tambah Crystal & Gems ke akun sendiri
          setIsTeman(tm); isTemanRef.current = tm;
          setNameRole(nameRoleOf(v.role, v.premiumUntil));
          const fx = typeof v.fishing?.xp === 'number' ? v.fishing.xp : 0;
          xpRef.current = fx;
          setXp(fx);
          setOutfit(sanitizeOutfit(v.fishing?.outfit));
          setBag(sanitizeBag(v.fishing?.bag));
          { const tk = sanitizeBag(v.fishing?.tank).slice(0, 6); tankRef.current = tk; setTank(tk); }
          const owned = sanitizeRods(v.fishing?.rods);
          setRods(owned);
          setRodLv(sanitizeRodLv(v.fishing?.rodLv));
          setSkills(sanitizeSkills(v.fishing?.skills));
          const eq = v.fishing?.equippedRod;
          setEquipped(typeof eq === 'string' && owned.includes(eq) ? eq : DEFAULT_ROD);
          const py = v.fishing?.pity;
          pityRef.current = typeof py === 'number' && py >= 0 ? Math.floor(py) : 0;
          setPity(pityRef.current);
          freeBaitRef.current = typeof v.fishing?.freeBait === 'string' ? v.fishing.freeBait : '';
          setFreeBaitDay(freeBaitRef.current);
          setBaits(sanitizeBaits(v.fishing?.baits));
          setPromoBought(sanitizePromoBought(v.fishing?.promo));
          starterRef.current = !!v.fishing?.starter;
          setStarter(starterRef.current);
          limitedRef.current = sanitizeLimited(v.fishing?.limited);
          setLimited({ owned: limitedRef.current.owned, pity: limitedRef.current.pity });
          rodBannerRef.current = sanitizeRodBanner(v.fishing?.rodBanner);
          setRodBannerPity(rodBannerRef.current);
          natalRef.current = sanitizeNatal(v.fishing?.natal);
          setNatal(natalRef.current);
          gayaRef.current = sanitizeGaya(v.fishing?.gaya);
          setGaya(gayaRef.current);
          // Buku Koleksi: data tersimpan + ikan yang sudah ada di tas (supaya ikan lama tetap tercatat)
          const cg: Record<string, number> = {};
          const bs: Record<string, number> = {};
          const rc = v.fishing?.caught && typeof v.fishing.caught === 'object' ? v.fishing.caught : {};
          for (const [k, n] of Object.entries(rc)) if (SPECIES_BY_ID[k] && typeof n === 'number' && n > 0) cg[k] = Math.floor(n);
          const rb = v.fishing?.best && typeof v.fishing.best === 'object' ? v.fishing.best : {};
          for (const [k, n] of Object.entries(rb)) if (SPECIES_BY_ID[k] && typeof n === 'number' && n > 0) bs[k] = n;
          for (const it of sanitizeBag(v.fishing?.bag)) { cg[it.s] = Math.max(cg[it.s] || 0, 1); bs[it.s] = Math.max(bs[it.s] || 0, it.w); }
          setCaught(cg); setBest(bs);
          // Hadiah Harian dan status klaim Buku dibaca dari server (aman dari pengubahan di HP)
          callApi('/api/wallet', { op: 'state' }).then((st: any) => { if (stop) return; if (st?.daily) setDaily(st.daily); if (st?.bookClaimed) { bookRef.current = true; setBookClaimed(true); } }).catch(() => {});
          bookRef.current = !!v.fishing?.bookClaimed?.kolam;
          setBookClaimed(bookRef.current);
        } catch { /* tetap bisa main tanpa data tersimpan */ }
        if (!stop) setReady(true);
      });
    }).catch(() => setReady(true));
    return () => { stop = true; if (balOff) balOff(); if (off) off(); };
  }, []);

  // layar muat tampil minimal sebentar, bar naik pelan saat "Lagi nyiapin pulau...", lalu penuh saat siap
  useEffect(() => { const t = setTimeout(() => setBoot(true), 650); return () => clearTimeout(t); }, []);
  useEffect(() => {
    if (stage !== 3 || ready) return;
    const t = setInterval(() => setPct((x) => (x < 96 ? Math.min(96, x + 9) : x)), 70);
    return () => clearInterval(t);
  }, [stage, ready]);
  useEffect(() => {
    if (!ready || !boot) return;
    const t = setTimeout(() => setShown(true), 450);
    return () => clearTimeout(t);
  }, [ready, boot]);
  // setelah pilih pulau di lobi: layar muat "Masuk ke pulau..." menutupi game yang sedang disiapkan
  useEffect(() => {
    if (!entering) return;
    const t = setInterval(() => setEnterPct((x) => Math.min(100, x + 7)), 70);
    const done = setTimeout(() => setEntering(false), 1100);
    return () => { clearInterval(t); clearTimeout(done); };
  }, [entering]);

  const onCatch = useCallback((item: BagItem, gain: number) => {
    const nb = [...bagRef.current, item];
    const nx = xpRef.current + gain;
    xpRef.current = nx;
    setBag(nb);
    setXp(nx);
    setCaught((c) => ({ ...c, [item.s]: (c[item.s] || 0) + 1 }));
    setBest((b) => (item.w > (b[item.s] || 0) ? { ...b, [item.s]: item.w } : b));
    if (!uid.current || !fb.current) return;
    const ref = fb.current.db.ref('users/' + uid.current + '/fishing');
    ref.child('best/' + item.s).transaction((c: any) => (typeof c === 'number' && c >= item.w ? c : item.w)).catch(() => {});
    ref.update({ bag: nb, xp: nx }).catch(() => warn('Hasil tangkapan belum tersimpan'));
    ref.child('caught/' + item.s).transaction((c: any) => (typeof c === 'number' ? c : 0) + 1).catch(() => {});
  }, [warn]);

  // Panggil API server (dompet dan gacha) dengan token login
  const callApi = useCallback(async (path: string, body: unknown): Promise<any> => {
    const user = fb.current?.auth?.currentUser;
    if (!user) throw new Error('login');
    const token = await user.getIdToken();
    const res = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok && !data.status) throw new Error(data.error || 'gagal');
    return data;
  }, []);

  // Terapkan hasil gacha dari server (saldo, isi koleksi, pity)
  const applyGacha = useCallback((r: any) => {
    if (typeof r.gems === 'number') setGems(r.gems);
    if (typeof r.crystal === 'number') setCrystal(r.crystal);
    if (r.limited) { limitedRef.current = r.limited; setLimited({ owned: r.limited.owned, pity: r.limited.pity }); }
    if (Array.isArray(r.rods)) setRods(r.rods);
    if (typeof r.rodBanner === 'number') { rodBannerRef.current = r.rodBanner; setRodBannerPity(r.rodBanner); }
    if (r.natal) { natalRef.current = r.natal; setNatal(r.natal); }
  }, []);

  // Buku Koleksi: hadiah melengkapi daerah Kolam (sekali per akun). Server yang memeriksa dan memberi hadiah.
  const onClaimBook = useCallback(async (): Promise<boolean> => {
    if (!uid.current || !fb.current || bookRef.current) return false;
    try {
      const r = await callApi('/api/wallet', { op: 'book' });
      if (r.status === 'sudah') { bookRef.current = true; setBookClaimed(true); return false; }
      if (r.status !== 'ok') return false;
      bookRef.current = true;
      setBookClaimed(true);
      if (typeof r.crystal === 'number') setCrystal(r.crystal);
      if (typeof r.gems === 'number') setGems(r.gems);
      return true;
    } catch { warn('Hadiah koleksi belum tersimpan'); return false; }
  }, [warn, callApi]);

  // Hadiah Harian: klaim sekali per hari (catatan hari dicatat dulu lewat transaksi, baru Gems masuk). Hari terlewat = streak mulai lagi dari 1.
  // Hadiah Harian: klaim sekali per hari (hari dihitung WIB). Hadiah dan hari beruntun dihitung server.
  const onClaimDaily = useCallback(async (): Promise<boolean> => {
    if (!uid.current || !fb.current) return false;
    try {
      const r = await callApi('/api/wallet', { op: 'daily' });
      if (r.daily) setDaily(r.daily);
      if (typeof r.gems === 'number') setGems(r.gems);
      return r.status === 'ok';
    } catch { warn('Hadiah harian belum tersimpan'); return false; }
  }, [warn, callApi]);

  // Lemari: simpan gaya karakter ke akun
  const onSaveOutfit = useCallback((o: Outfit) => {
    const s = sanitizeOutfit(o);
    setOutfit(s);
    if (!uid.current || !fb.current) return;
    fb.current.db.ref('users/' + uid.current + '/fishing/outfit').set(s).catch(() => warn('Gaya karakter belum tersimpan'));
  }, [warn]);

  // Dev Tools: set XP langsung (level ikut berubah karena level dihitung dari XP)
  const onSetXp = useCallback((v: number) => {
    const nx = Math.max(0, Math.floor(Number(v) || 0));
    xpRef.current = nx;
    setXp(nx);
    if (!uid.current || !fb.current) return;
    fb.current.db.ref('users/' + uid.current + '/fishing').update({ xp: nx }).catch(() => warn('XP belum tersimpan'));
  }, [warn]);

  // Rumahku: pindahkan ikan tas <-> akuarium (satu update, jadi ikan tidak bisa dobel)
  const onTankMove = useCallback(async (act: 'put' | 'take', id: string): Promise<'ok' | 'penuh' | 'gagal'> => {
    if (!uid.current || !fb.current) return 'gagal';
    const bagNow = bagRef.current, tankNow = tankRef.current;
    let nb = bagNow, nt = tankNow;
    if (act === 'put') {
      const it = bagNow.find((b) => b.id === id);
      if (!it) return 'gagal';
      if (tankNow.length >= 6) return 'penuh';
      nb = bagNow.filter((b) => b.id !== id); nt = [...tankNow, it];
    } else {
      const it = tankNow.find((b) => b.id === id);
      if (!it) return 'gagal';
      if (bagNow.length >= BAG_MAX) return 'penuh';
      nt = tankNow.filter((b) => b.id !== id); nb = [...bagNow, it];
    }
    setBag(nb); tankRef.current = nt; setTank(nt);
    try {
      await fb.current.db.ref('users/' + uid.current + '/fishing').update({ bag: nb, tank: nt });
      return 'ok';
    } catch {
      setBag(bagNow); tankRef.current = tankNow; setTank(tankNow);
      warn('Gagal menyimpan akuarium');
      return 'gagal';
    }
  }, [warn]);

  // return: Crystal yang didapat, atau -1 kalau belum login. Harga dihitung server, bukan perangkat.
  const onSell = useCallback(async (ids: string[]): Promise<number> => {
    if (!uid.current || !fb.current) return -1;
    const set = new Set(ids);
    if (!bagRef.current.some((b) => set.has(b.id))) return 0;
    try {
      const r = await callApi('/api/econ', { op: 'sell', ids });
      if (r.status !== 'ok') { warn(r.status === 'tidak' ? 'Ikan tidak ditemukan di tas server. Muat ulang game lalu coba lagi.' : 'Gagal menjual, coba lagi'); return 0; }
      const gone = new Set<string>(Array.isArray(r.removed) ? r.removed : []);
      setBag(bagRef.current.filter((b) => !gone.has(b.id)));
      if (typeof r.crystal === 'number') setCrystal(r.crystal);
      if (!(Number(r.total) > 0) && Number(r.rejected) > 0) warn('Ikan ditolak server (data tidak valid atau joranmu kurang kuat), jadi tidak dibayar.');
      return Number(r.total) || 0;
    } catch (e: any) {
      const m = String(e?.message || '');
      warn(m && m !== 'gagal' && m !== 'login' ? 'Gagal menjual: ' + m : 'Gagal menjual, coba lagi');
      return 0;
    }
  }, [warn, callApi]);

  const onBuyRod = useCallback(async (id: string): Promise<'ok' | 'kurang' | 'gagal'> => {
    const r = RODS_BY_ID[id];
    if (!r || (r.gachaOnly && !r.monthly) || r.price <= 0 || rodsRef.current.includes(id)) return 'gagal';
    try {
      const res = await callApi('/api/econ', { op: 'buyRod', id });
      if (typeof res.crystal === 'number') setCrystal(res.crystal);
      if (Array.isArray(res.rods)) setRods(res.rods);
      if (res.status === 'ok') return 'ok';
      return res.status === 'kurang' ? 'kurang' : 'gagal';
    } catch { return 'gagal'; }
  }, [callApi]);

  // Beli umpan pakai Crystal (harga per butir ada di BAITS). Stok disimpan di fishing/baits/<id>.
  const onBuyBait = useCallback(async (id: string, qty: number): Promise<'ok' | 'kurang' | 'gagal'> => {
    const b = BAITS_BY_ID[id];
    if (!b || !Number.isInteger(qty) || qty < 1 || qty > 100 || !uid.current || !fb.current) return 'gagal';
    try {
      const res = await callApi('/api/econ', { op: 'buyBait', id, qty });
      if (typeof res.crystal === 'number') setCrystal(res.crystal);
      if (res.status === 'ok') {
        const have = Number(res.baits?.[id]);
        setBaits((x) => ({ ...x, [id]: Number.isFinite(have) && have > 0 ? have : Math.min(9999, (x[id] ?? 0) + qty) }));
        return 'ok';
      }
      return res.status === 'kurang' ? 'kurang' : 'gagal';
    } catch { return 'gagal'; }
  }, [callApi]);

  // Pakai 1 umpan tiap lemparan (stok lokal langsung turun, lalu disimpan)
  const onUseBait = useCallback((id: string) => {
    if (!uid.current || !fb.current || !BAITS_BY_ID[id]) return;
    setBaits((x) => { const n = (x[id] ?? 0) - 1; const o = { ...x }; if (n > 0) o[id] = n; else delete o[id]; return o; });
    try {
      fb.current.db.ref('users/' + uid.current + '/fishing/baits/' + id).transaction((c: any) => (typeof c === 'number' && c > 1 ? c - 1 : null)).catch(() => {});
    } catch { /* abaikan */ }
  }, []);

  // Skill: naik 1 level (1 poin; poin = level pemain - total level skill), disimpan di fishing/skills/<node>
  const onSkillUp = useCallback(async (key: string): Promise<boolean> => {
    if (!uid.current || !fb.current) return false;
    const cur = skillsRef.current;
    if (!canUpgradeSkill(key, cur, levelFromXp(xpRef.current).level)) return false;
    const nl = (cur[key] || 0) + 1;
    setSkills({ ...cur, [key]: nl });
    try {
      await fb.current.db.ref('users/' + uid.current + '/fishing/skills/' + key).set(nl);
    } catch {
      warn('Skill belum tersimpan, coba lagi');
    }
    return true;
  }, [warn]);
  const onSkillReset = useCallback(async (): Promise<void> => {
    if (!uid.current || !fb.current) return;
    setSkills({});
    try {
      await fb.current.db.ref('users/' + uid.current + '/fishing/skills').remove();
    } catch {
      warn('Reset skill belum tersimpan, coba lagi');
    }
  }, [warn]);

  // Upgrade level joran (maks ROD_MAX_LV): bayar Crystal, level dihitung server
  const onUpgradeRod = useCallback(async (id: string): Promise<'ok' | 'kurang' | 'gagal' | 'maks'> => {
    const r = RODS_BY_ID[id];
    if (!r || !rodsRef.current.includes(id)) return 'gagal';
    if (clampRodLv(rodLvRef.current[id]) >= ROD_MAX_LV) return 'maks';
    try {
      const res = await callApi('/api/econ', { op: 'upgradeRod', id });
      if (typeof res.crystal === 'number') setCrystal(res.crystal);
      if (res.status === 'ok') {
        if (Number.isFinite(res.rodLv)) setRodLv({ ...rodLvRef.current, [id]: clampRodLv(res.rodLv) });
        return 'ok';
      }
      return res.status === 'kurang' || res.status === 'maks' ? res.status : 'gagal';
    } catch { return 'gagal'; }
  }, [callApi]);

  const onEquipRod = useCallback((id: string) => {
    if (!rodsRef.current.includes(id)) return;
    setEquipped(id);
    if (!uid.current || !fb.current) return;
    fb.current.db.ref('users/' + uid.current + '/fishing').update({ equippedRod: id }).catch(() => warn('Joran belum tersimpan'));
  }, [warn]);

  const onGacha = useCallback(async (opt?: { min?: Rarity | ''; free?: boolean; rod?: string }): Promise<{ rod: Rod; duplicate: boolean } | 'kurang' | 'gagal'> => {
    if (!uid.current || !fb.current) return 'gagal';
    try {
      // opsi Dev (gratis, minimal rarity, joran tertentu) hanya dihormati server untuk role Developer
      const r = await callApi('/api/econ', { op: 'gacha', free: !!opt?.free, min: opt?.min || '', rod: opt?.rod || '' });
      if (r.status === 'kurang') return 'kurang';
      if (r.status !== 'ok') return 'gagal';
      const rod = RODS_BY_ID[r.rodId];
      if (!rod) return 'gagal';
      if (typeof r.pity === 'number') { pityRef.current = r.pity; setPity(r.pity); }
      if (typeof r.crystal === 'number') setCrystal(r.crystal);
      if (Array.isArray(r.rods)) setRods(r.rods);
      return { rod, duplicate: !!r.duplicate };
    } catch { return 'gagal'; }
  }, [callApi]);

  // Gacha Baju Limited (bayar Gems). free hanya dihormati untuk role Developer.
  const onOpenLimited = useCallback(async (n: 1 | 5, free?: boolean, min?: LimitedRarity | ''): Promise<LimitedDrop[] | 'kurang' | 'gagal'> => {
    if (!uid.current || !fb.current) return 'gagal';
    try {
      const r = await callApi('/api/gacha', { kind: 'limited', n, free: !!free, min: min || '' });
      if (r.status === 'kurang') return 'kurang';
      if (r.status !== 'ok') return 'gagal';
      applyGacha(r);
      return r.drops as LimitedDrop[];
    } catch {
      return 'gagal';
    }
  }, [callApi, applyGacha]);

  // Gacha Rod Legenda (bayar Gems): rod + hadiah umpan/item. free hanya dihormati untuk role Developer.
  const onOpenRodBanner = useCallback(async (n: 1 | 5, free?: boolean, min?: LimitedRarity | ''): Promise<LimitedDrop[] | 'kurang' | 'gagal'> => {
    if (!uid.current || !fb.current) return 'gagal';
    try {
      const r = await callApi('/api/gacha', { kind: 'rod', n, free: !!free, min: min || '' });
      if (r.status === 'kurang') return 'kurang';
      if (r.status !== 'ok') return 'gagal';
      applyGacha(r);
      return r.drops as LimitedDrop[];
    } catch {
      return 'gagal';
    }
  }, [callApi, applyGacha]);

  // Dev Tools: gift ke akun sendiri (Crystal, Gems, joran). Hanya jalan kalau role di database = Developer.
  const onDevGive = useCallback(async (kind: 'crystal' | 'gems' | 'rod', v: number | string): Promise<boolean> => {
    // Developer/Admin: semua; Teman: hanya Crystal & Gems
    const allowed = isDevRef.current || (isTemanRef.current && (kind === 'crystal' || kind === 'gems'));
    if (!allowed || !uid.current || !fb.current) return false;
    try {
      if (kind === 'crystal' || kind === 'gems') {
        const n = Math.min(1e9, Math.floor(Number(v)));
        if (!Number.isFinite(n) || n <= 0) return false;
        if (kind === 'gems') { // Gems hanya bertambah lewat server
          const r = await callApi('/api/wallet', { op: 'give', n });
          if (r.status !== 'ok') return false;
          if (typeof r.gems === 'number') setGems(r.gems);
          return true;
        }
        const r = await callApi('/api/econ', { op: 'devGive', kind: 'crystal', n });
        if (r.status !== 'ok') return false;
        if (typeof r.crystal === 'number') setCrystal(r.crystal);
        return true;
      }
      const id = String(v);
      if (!RODS_BY_ID[id] || rodsRef.current.includes(id)) return false;
      const r = await callApi('/api/econ', { op: 'devGive', kind: 'rod', id });
      if (r.status !== 'ok') return false;
      if (Array.isArray(r.rods)) setRods(r.rods);
      return true;
    } catch { warn('Gift Dev gagal'); return false; }
  }, [warn, callApi]);

  // Gacha Gaya (bayar Crystal): satu tarikan = satu gaya + satu warna. Undian dan potong Crystal di server. free/min hanya dihormati untuk role Developer.
  const onOpenGaya = useCallback(async (n: 1 | 5, free?: boolean, min?: LimitedRarity | ''): Promise<GayaDrop[] | 'kurang' | 'gagal'> => {
    if (!uid.current || !fb.current) return 'gagal';
    try {
      const r = await callApi('/api/econ', { op: 'gaya', n, free: !!free, min: min || '' });
      if (r.status === 'kurang') return 'kurang';
      if (r.status !== 'ok') return 'gagal';
      if (r.gaya) { gayaRef.current = r.gaya; setGaya(r.gaya); }
      if (typeof r.crystal === 'number') setCrystal(r.crystal);
      return r.drops as GayaDrop[];
    } catch { return 'gagal'; }
  }, [callApi]);

  // Gacha Natal "Natal Bagi Kado" (bayar Gems): rod, baju, aksesoris, akuarium, umpan. free hanya dihormati untuk role Developer.
  const onOpenNatal = useCallback(async (n: 1 | 10, free?: boolean, min?: LimitedRarity | ''): Promise<NatalDrop[] | 'kurang' | 'gagal'> => {
    if (!uid.current || !fb.current) return 'gagal';
    try {
      const r = await callApi('/api/gacha', { kind: 'natal', n, free: !!free, min: min || '' });
      if (r.status === 'kurang') return 'kurang';
      if (r.status !== 'ok') return 'gagal';
      applyGacha(r);
      return r.drops as NatalDrop[];
    } catch {
      return 'gagal';
    }
  }, [callApi, applyGacha]);

  // Dev Tools: atur pity gacha (joran: 0..21, baju limited: 0..999)
  const onDevPity = useCallback(async (kind: 'rod' | 'limited' | 'banner', n: number): Promise<void> => {
    if (!isDevRef.current || !uid.current || !fb.current) return;
    const f = fb.current.db.ref('users/' + uid.current + '/fishing');
    try {
      if (kind === 'rod') {
        const np = Math.max(0, Math.min(GACHA_PITY - 1, Math.floor(n)));
        pityRef.current = np; setPity(np);
        await f.update({ pity: np });
      } else if (kind === 'banner') {
        const np = Math.max(0, Math.min(ROD_MYTHIC_PITY - 1, Math.floor(n)));
        rodBannerRef.current = np; setRodBannerPity(np);
        await f.child('rodBanner').set({ pity: np });
      } else {
        const np = Math.max(0, Math.min(MYTHIC_PITY - 1, Math.floor(n)));
        limitedRef.current = { ...limitedRef.current, pity: np };
        setLimited({ owned: limitedRef.current.owned, pity: np });
        await f.child('limited/pity').set(np);
      }
    } catch { warn('Pity belum tersimpan'); }
  }, [warn]);

  // Paket Pemula: sekali per akun (server yang mencatat dan memberi hadiah)
  const onClaimStarter = useCallback(async (): Promise<boolean> => {
    if (!uid.current || !fb.current || starterRef.current) return false;
    starterRef.current = true;
    try {
      const r = await callApi('/api/econ', { op: 'starter' });
      if (r.status === 'sudah') { setStarter(true); return false; }
      if (r.status !== 'ok') { starterRef.current = false; return false; }
      if (Array.isArray(r.rods)) setRods(r.rods);
      if (typeof r.crystal === 'number') setCrystal(r.crystal);
      setStarter(true);
      return true;
    } catch {
      starterRef.current = false;
      return false;
    }
  }, [callApi]);

  const onClaimBait = useCallback(async (): Promise<boolean> => {
    if (!uid.current || !fb.current) return false;
    if (freeBaitRef.current === dayKey()) return false;
    try {
      const r = await callApi('/api/econ', { op: 'freeBait' });
      if (typeof r.day === 'string') { freeBaitRef.current = r.day; setFreeBaitDay(r.day); }
      if (r.status !== 'ok') return false;
      setBaits((b) => ({ ...b, [FREE_BAIT.id]: Math.min(9999, Number(r.qty) || (b[FREE_BAIT.id] ?? 0) + FREE_BAIT.qty) }));
      return true;
    } catch { return false; }
  }, [callApi]);

  // saldo diperbarui lagi saat kembali dari halaman pembayaran
  const refreshWallet = useCallback(async () => {
    const f = fb.current;
    if (!f || !uid.current) return;
    try {
      const v = (await f.db.ref('users/' + uid.current).get()).val() || {};
      setCrystal(typeof v.koin === 'number' ? v.koin : 0);
      setGems(typeof v.gems === 'number' ? v.gems : 0);
      if (v.fishing) {
        setRods(sanitizeRods(v.fishing.rods));
        setPromoBought(sanitizePromoBought(v.fishing.promo));
      }
    } catch { /* abaikan */ }
  }, []);
  useEffect(() => {
    const h = () => { if (document.visibilityState === 'visible') refreshWallet(); };
    document.addEventListener('visibilitychange', h);
    window.addEventListener('focus', h);
    return () => { document.removeEventListener('visibilitychange', h); window.removeEventListener('focus', h); };
  }, [refreshWallet]);

  // top up: server membuat transaksi Midtrans, lalu kita arahkan ke halaman bayar
  const onTopUp = useCallback(async (currency: 'gems' | 'crystal', packId: string): Promise<string | QrOrder | void> => {
    try {
      const user = fb.current?.auth?.currentUser;
      if (!user) return 'Login dulu untuk top up';
      const token = await user.getIdToken();
      const res = await fetch('/api/topup/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
        body: JSON.stringify({ currency, packId }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.qrUrl) return { orderId: data.orderId, qrUrl: data.qrUrl, rupiah: Number(data.rupiah) || 0, expiresAt: data.expiresAt };
      if (res.status === 503) return isDevRef.current ? (data.error || 'Server belum diatur (lihat SETUP-MIDTRANS.txt)') : 'Top up belum aktif, coba lagi nanti';
      return data.error || 'Gagal membuat pembayaran';
    } catch { return 'Gagal membuat pembayaran, cek koneksi'; }
  }, []);

  // cek status QRIS (server menanyakan ke Midtrans dan menambah saldo kalau lunas)
  const onTopUpPoll = useCallback(async (orderId: string): Promise<TopUpPoll> => {
    try {
      const user = fb.current?.auth?.currentUser;
      if (!user) return 'pending';
      const res = await fetch('/api/topup/status?orderId=' + encodeURIComponent(orderId), { headers: { Authorization: 'Bearer ' + (await user.getIdToken()) } });
      const data = await res.json().catch(() => ({}));
      return data.status === 'paid' || data.status === 'failed' ? data.status : 'pending';
    } catch { return 'pending'; }
  }, []);

  // balik dari halaman bayar (Midtrans menambah ?order_id=...): saldo masuk lewat webhook, jadi cek ulang beberapa kali
  useEffect(() => {
    if (typeof window === 'undefined' || !new URLSearchParams(window.location.search).get('order_id')) return;
    let n = 0;
    const timer = setInterval(() => { refreshWallet(); if (++n >= 8) clearInterval(timer); }, 3000);
    return () => clearInterval(timer);
  }, [refreshWallet]);

  const LABELS = ['Lagi bangunin pulaunya...', 'Nyambung ke pulau...', 'Baca peta pulau...', 'Lagi nyiapin pulau...', 'Masuk ke pulau...'];
  if (!ready || !shown) {
    const st = !boot ? 0 : ready ? 4 : stage;
    return <FishLoading pct={!boot ? 0 : ready ? 100 : pct} label={LABELS[st]} tips={st >= 1} />;
  }
  if (room === null) return <FishingLobby name={name} onPlay={(r) => { setRoom(r); setEnterPct(55); setEntering(true); }} />;

  return (
    <>
      <FishingGame
        name={name} photo={photo} crystal={crystal} gems={gems} onTopUp={onTopUp} onTopUpPoll={onTopUpPoll} onTopUpPaid={refreshWallet} onPromoPaid={refreshWallet} freeBaitClaimed={freeBaitDay !== dayKey()} baits={baits} onClaimBait={onClaimBait} promoBought={promoBought} onOpenLimited={onOpenLimited} limitedPity={limited.pity} onOpenRodBanner={onOpenRodBanner} rodBannerPity={rodBannerPity} onOpenNatal={onOpenNatal} natalPity={natal.pity} natalOwned={natal.owned} onOpenGaya={onOpenGaya} gayaPity={gaya.pity} gayaOwned={gaya.owned} limitedOwned={limited.owned} xp={xp} bag={bag}
        rods={rods} equippedRod={equippedRod} rodLv={rodLv} onUpgradeRod={onUpgradeRod} skills={skills} onSkillUp={onSkillUp} onSkillReset={onSkillReset} dev={isDev} gift={isTeman} role={nameRole} onDevGive={onDevGive} onDevPity={onDevPity}
        onCatch={onCatch} onSetXp={onSetXp} outfit={outfit} onSaveOutfit={onSaveOutfit} onSell={onSell} tank={tank} onTankMove={onTankMove} onBuyRod={onBuyRod} onBuyBait={onBuyBait} onUseBait={onUseBait} onEquipRod={onEquipRod} onGacha={onGacha}
        room={room} pity={pity} caught={caught} best={best} bookClaimed={bookClaimed} onClaimBook={onClaimBook} daily={daily} onClaimDaily={onClaimDaily} starterClaimed={starter} onClaimStarter={onClaimStarter}
        onExit={() => router.push('/komikstore')}
      />
      {entering && <FishLoading pct={enterPct} label={LABELS[4]} tips sub={room === MAIN_ROOM ? 'Pulau Pemula' : islandName(room || MAIN_ROOM)} />}
      {err && <div className="fixed left-1/2 top-24 z-[80] -translate-x-1/2 rounded-full bg-rose-600 px-4 py-2 text-sm font-bold text-white">{err}</div>}
    </>
  );
}
