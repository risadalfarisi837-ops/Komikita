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
  BAG_MAX, DEFAULT_ROD, GACHA_DUPLICATE_REFUND, GACHA_PITY, GACHA_PRICE, ROD_MAX_LV, BAITS_BY_ID, RODS_BY_ID, SPECIES_BY_ID, clampRodLv, fishPrice, rodAt, rodUpgradeCost, rollGacha, nextPity, sanitizeBag, sanitizeBaits, sanitizeRodLv, sanitizeRods, levelFromXp, masteryBonus,
} from '@/lib/fishing';
import type { BagItem, Rarity, Rod } from '@/lib/fishing';
import { DEFAULT_OUTFIT, sanitizeOutfit } from '@/components/fishing/outfit';
import type { Outfit } from '@/components/fishing/outfit';
import { DUP_REFUND, LIMITED_PRICE, MYTHIC_PITY, rollLimited, sanitizeLimited } from '@/lib/limitedGacha';
import type { LimitedDrop, LimitedRarity } from '@/lib/limitedGacha';
import { ROD_BANNER_PRICE, ROD_DUP_REFUND, ROD_MYTHIC_PITY, rollRodBanner, sanitizeRodBanner } from '@/lib/rodGacha';
import { NATAL_DUP_REFUND, NATAL_PRICE, isNatalUnique, rollNatal, sanitizeNatal } from '@/lib/natalGacha';
import type { NatalDrop } from '@/lib/natalGacha';
import { GAYA_DUP_REFUND, GAYA_PRICE, rollGaya, sanitizeGaya } from '@/lib/gayaGacha';
import type { GayaDrop } from '@/lib/gayaGacha';
import type { QrOrder, TopUpPoll } from '@/lib/topupPacks';
import { FREE_BAIT, dayKey, sanitizePromoBought } from '@/lib/promoPacks';
import { DAILY_GEMS } from '@/components/fishing/DailyGift';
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
          { const dd = v.fishing?.daily; setDaily({ day: typeof dd?.day === 'string' ? dd.day : '', streak: typeof dd?.streak === 'number' && dd.streak > 0 ? Math.min(9999, Math.floor(dd.streak)) : 0 }); }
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

  // Buku Koleksi: hadiah melengkapi daerah Kolam (sekali per akun, flag dicatat dulu baru hadiah masuk)
  const onClaimBook = useCallback(async (): Promise<boolean> => {
    if (!uid.current || !fb.current || bookRef.current) return false;
    const u = fb.current.db.ref('users/' + uid.current);
    try {
      const flag = await u.child('fishing/bookClaimed/kolam').transaction((c: any) => (c ? undefined : true));
      if (!flag?.committed) return false;
      bookRef.current = true;
      setBookClaimed(true);
      const rc = await u.child('koin').transaction((c: any) => (typeof c === 'number' ? c : 0) + 15);
      if (typeof rc?.snapshot?.val() === 'number') setCrystal(rc.snapshot.val());
      const rg = await u.child('gems').transaction((c: any) => (typeof c === 'number' ? c : 0) + 40);
      if (typeof rg?.snapshot?.val() === 'number') setGems(rg.snapshot.val());
      return true;
    } catch { warn('Hadiah koleksi belum tersimpan'); return false; }
  }, [warn]);

  // Hadiah Harian: klaim sekali per hari (catatan hari dicatat dulu lewat transaksi, baru Gems masuk). Hari terlewat = streak mulai lagi dari 1.
  const onClaimDaily = useCallback(async (): Promise<boolean> => {
    if (!uid.current || !fb.current) return false;
    const u = fb.current.db.ref('users/' + uid.current);
    const today = dayKey();
    const yest = dayKey(Date.now() - 86400000);
    try {
      const res = await u.child('fishing/daily').transaction((c: any) => {
        const d = c && typeof c === 'object' ? c : {};
        if (d.day === today) return undefined;
        const st = d.day === yest && typeof d.streak === 'number' && d.streak > 0 ? Math.min(9998, Math.floor(d.streak)) + 1 : 1;
        return { day: today, streak: st };
      });
      if (!res?.committed) return false;
      const nv = res.snapshot.val();
      const st = typeof nv?.streak === 'number' ? nv.streak : 1;
      setDaily({ day: today, streak: st });
      const rg = await u.child('gems').transaction((c: any) => (typeof c === 'number' ? c : 0) + DAILY_GEMS[(st - 1) % 7]);
      if (typeof rg?.snapshot?.val() === 'number') setGems(rg.snapshot.val());
      return true;
    } catch { warn('Hadiah harian belum tersimpan'); return false; }
  }, [warn]);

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

  // return: Crystal yang didapat, atau -1 kalau belum login
  const onSell = useCallback(async (ids: string[]): Promise<number> => {
    if (!uid.current || !fb.current) return -1;
    const set = new Set(ids);
    const items = bagRef.current.filter((b) => set.has(b.id));
    if (!items.length) return 0;
    const eqRod = RODS_BY_ID[equipRef.current];
    const bonus = (eqRod ? rodAt(eqRod, rodLvRef.current[eqRod.id]).money : 0) + skillBonus(skillsRef.current).money + masteryBonus(xpRef.current).money; // bonus harga jual dari joran yang dipakai (termasuk level) + skill Rezeki + Mastery
    const total = items.reduce((s, b) => s + fishPrice(SPECIES_BY_ID[b.s], b.w, bonus, b.m), 0);
    const nb = bagRef.current.filter((b) => !set.has(b.id));
    setBag(nb);
    try {
      const u = fb.current.db.ref('users/' + uid.current);
      await u.child('fishing').update({ bag: nb });
      const res = await u.child('koin').transaction((c: any) => (typeof c === 'number' ? c : 0) + total);
      const val = res?.snapshot?.val();
      if (typeof val === 'number') setCrystal(val); else setCrystal((c) => c + total);
      return total;
    } catch {
      warn('Gagal menjual, coba lagi');
      setBag(bagRef.current.concat(items));
      return 0;
    }
  }, [warn]);

  // potong Crystal pakai transaction supaya aman dari klik ganda / dua tab
  const spend = useCallback(async (cost: number): Promise<'ok' | 'kurang' | 'gagal'> => {
    if (!uid.current || !fb.current) return 'gagal';
    try {
      const res = await fb.current.db.ref('users/' + uid.current + '/koin').transaction((c: any) => (typeof c !== 'number' ? c : c >= cost ? c - cost : undefined));
      const val = res?.snapshot?.val();
      if (!res?.committed || typeof val !== 'number') return 'kurang';
      setCrystal(val);
      return 'ok';
    } catch {
      return 'gagal';
    }
  }, []);

  const onBuyRod = useCallback(async (id: string): Promise<'ok' | 'kurang' | 'gagal'> => {
    const r = RODS_BY_ID[id];
    if (!r || (r.gachaOnly && !r.monthly) || r.price <= 0 || rodsRef.current.includes(id)) return 'gagal';
    const st = await spend(r.price);
    if (st !== 'ok') return st;
    const nr = [...rodsRef.current, id];
    setRods(nr);
    try {
      await fb.current.db.ref('users/' + uid.current + '/fishing').update({ rods: nr });
    } catch {
      warn('Joran belum tersimpan, coba beli ulang');
    }
    return 'ok';
  }, [spend, warn]);

  // Beli umpan pakai Crystal (harga per butir ada di BAITS). Stok disimpan di fishing/baits/<id>.
  const onBuyBait = useCallback(async (id: string, qty: number): Promise<'ok' | 'kurang' | 'gagal'> => {
    const b = BAITS_BY_ID[id];
    if (!b || !Number.isInteger(qty) || qty < 1 || qty > 100 || !uid.current || !fb.current) return 'gagal';
    const cost = b.price * qty;
    const st = await spend(cost);
    if (st !== 'ok') return st;
    try {
      await fb.current.db.ref('users/' + uid.current + '/fishing/baits/' + id).transaction((c: any) => Math.min(9999, (typeof c === 'number' ? c : 0) + qty));
      setBaits((x) => ({ ...x, [id]: Math.min(9999, (x[id] ?? 0) + qty) }));
      return 'ok';
    } catch {
      // stok gagal tersimpan: kembalikan Crystal-nya
      try {
        const r = await fb.current.db.ref('users/' + uid.current + '/koin').transaction((c: any) => (typeof c === 'number' ? c + cost : c));
        const v = r?.snapshot?.val();
        if (typeof v === 'number') setCrystal(v);
      } catch { warn('Umpan belum tersimpan dan Crystal belum kembali, hubungi admin'); }
      return 'gagal';
    }
  }, [spend, warn]);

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

  // Upgrade level joran (maks ROD_MAX_LV): bayar Crystal, level disimpan di fishing/rodLv
  const onUpgradeRod = useCallback(async (id: string): Promise<'ok' | 'kurang' | 'gagal' | 'maks'> => {
    const r = RODS_BY_ID[id];
    if (!r || !rodsRef.current.includes(id)) return 'gagal';
    const lv = clampRodLv(rodLvRef.current[id]);
    if (lv >= ROD_MAX_LV) return 'maks';
    const st = await spend(rodUpgradeCost(r, lv));
    if (st !== 'ok') return st;
    const nl = lv + 1;
    setRodLv({ ...rodLvRef.current, [id]: nl });
    try {
      await fb.current.db.ref('users/' + uid.current + '/fishing/rodLv/' + id).set(nl);
    } catch {
      warn('Level joran belum tersimpan, coba upgrade ulang');
    }
    return 'ok';
  }, [spend, warn]);

  const onEquipRod = useCallback((id: string) => {
    if (!rodsRef.current.includes(id)) return;
    setEquipped(id);
    if (!uid.current || !fb.current) return;
    fb.current.db.ref('users/' + uid.current + '/fishing').update({ equippedRod: id }).catch(() => warn('Joran belum tersimpan'));
  }, [warn]);

  const onGacha = useCallback(async (opt?: { min?: Rarity | ''; free?: boolean; rod?: string }): Promise<{ rod: Rod; duplicate: boolean } | 'kurang' | 'gagal'> => {
    const d = isDevRef.current ? opt : undefined; // opsi gacha wangi hanya dihormati untuk role Developer
    if (!uid.current || !fb.current) return 'gagal';
    if (!d?.free) {
      const st = await spend(GACHA_PRICE);
      if (st !== 'ok') return st;
    }
    const rod = rollGacha(Math.random, pityRef.current, d?.min || '', d?.rod || '');
    const duplicate = rodsRef.current.includes(rod.id);
    const np = nextPity(rod, pityRef.current);
    pityRef.current = np;
    setPity(np);
    const u = fb.current.db.ref('users/' + uid.current);
    try {
      if (duplicate) {
        await u.child('fishing').update({ pity: np });
        const res = await u.child('koin').transaction((c: any) => (typeof c === 'number' ? c : 0) + GACHA_DUPLICATE_REFUND);
        const val = res?.snapshot?.val();
        if (typeof val === 'number') setCrystal(val);
      } else {
        const nr = [...rodsRef.current, rod.id];
        setRods(nr);
        await u.child('fishing').update({ rods: nr, pity: np });
      }
    } catch {
      warn('Hasil gacha belum tersimpan');
    }
    return { rod, duplicate };
  }, [spend, warn]);

  // Gacha Baju Limited (bayar Gems). free hanya dihormati untuk role Developer.
  const onOpenLimited = useCallback(async (n: 1 | 5, free?: boolean, min?: LimitedRarity | ''): Promise<LimitedDrop[] | 'kurang' | 'gagal'> => {
    if (!uid.current || !fb.current) return 'gagal';
    const u = fb.current.db.ref('users/' + uid.current);
    const cost = n === 5 ? LIMITED_PRICE.five : LIMITED_PRICE.one;
    try {
      if (!(free && isDevRef.current)) {
        const res = await u.child('gems').transaction((c: any) => (typeof c !== 'number' ? c : c >= cost ? c - cost : undefined));
        const val = res?.snapshot?.val();
        if (!res?.committed || typeof val !== 'number') return 'kurang';
        setGems(val);
      }
      const st = limitedRef.current;
      const owned = [...st.owned];
      const items = { ...st.items };
      let pity = st.pity;
      let refund = 0;
      let crystalGain = 0;
      const drops: LimitedDrop[] = [];
      for (let i = 0; i < n; i++) {
        const r = rollLimited(pity, Math.random, isDevRef.current && min ? min : '');
        pity = r.pity;
        const d: LimitedDrop = { ...r.item };
        if (d.outfit) {
          if (owned.includes(d.key)) { d.duplicate = true; d.refund = d.rarity === 'Mythic' ? DUP_REFUND.mythic : DUP_REFUND.legendary; refund += d.refund; }
          else owned.push(d.key);
        } else if (d.crystal) {
          crystalGain += d.crystal;
        } else {
          items[d.key] = (items[d.key] || 0) + d.qty;
        }
        drops.push(d);
      }
      limitedRef.current = { owned, pity, items };
      setLimited({ owned, pity });
      await u.child('fishing').update({ limited: { owned, pity, items } });
      if (refund > 0) {
        const res = await u.child('gems').transaction((c: any) => (typeof c === 'number' ? c : 0) + refund);
        const val = res?.snapshot?.val();
        if (typeof val === 'number') setGems(val);
      }
      if (crystalGain > 0) {
        const res = await u.child('koin').transaction((c: any) => (typeof c === 'number' ? c : 0) + crystalGain);
        const val = res?.snapshot?.val();
        if (typeof val === 'number') setCrystal(val);
      }
      return drops;
    } catch {
      return 'gagal';
    }
  }, []);

  // Gacha Rod Legenda (bayar Gems): rod + hadiah umpan/item. free hanya dihormati untuk role Developer.
  const onOpenRodBanner = useCallback(async (n: 1 | 5, free?: boolean, min?: LimitedRarity | ''): Promise<LimitedDrop[] | 'kurang' | 'gagal'> => {
    if (!uid.current || !fb.current) return 'gagal';
    const u = fb.current.db.ref('users/' + uid.current);
    const cost = n === 5 ? ROD_BANNER_PRICE.five : ROD_BANNER_PRICE.one;
    try {
      if (!(free && isDevRef.current)) {
        const res = await u.child('gems').transaction((c: any) => (typeof c !== 'number' ? c : c >= cost ? c - cost : undefined));
        const val = res?.snapshot?.val();
        if (!res?.committed || typeof val !== 'number') return 'kurang';
        setGems(val);
      }
      const owned = [...rodsRef.current];
      const items = { ...limitedRef.current.items };
      let pity = rodBannerRef.current;
      let refund = 0;
      let crystalGain = 0;
      const drops: LimitedDrop[] = [];
      for (let i = 0; i < n; i++) {
        const r = rollRodBanner(pity, Math.random, isDevRef.current && min ? min : '');
        pity = r.pity;
        const d: LimitedDrop = { ...r.item };
        if (d.rod) {
          if (owned.includes(d.key)) { d.duplicate = true; d.refund = ROD_DUP_REFUND; refund += ROD_DUP_REFUND; }
          else owned.push(d.key);
        } else if (d.crystal) {
          crystalGain += d.crystal;
        } else {
          items[d.key] = (items[d.key] || 0) + d.qty;
        }
        drops.push(d);
      }
      rodBannerRef.current = pity;
      setRodBannerPity(pity);
      setRods(owned);
      limitedRef.current = { ...limitedRef.current, items };
      await u.child('fishing').update({ rods: owned, rodBanner: { pity }, 'limited/items': items });
      if (refund > 0) {
        const res = await u.child('gems').transaction((c: any) => (typeof c === 'number' ? c : 0) + refund);
        const val = res?.snapshot?.val();
        if (typeof val === 'number') setGems(val);
      }
      if (crystalGain > 0) {
        const res = await u.child('koin').transaction((c: any) => (typeof c === 'number' ? c : 0) + crystalGain);
        const val = res?.snapshot?.val();
        if (typeof val === 'number') setCrystal(val);
      }
      return drops;
    } catch {
      return 'gagal';
    }
  }, []);

  // Dev Tools: gift ke akun sendiri (Crystal, Gems, joran). Hanya jalan kalau role di database = Developer.
  const onDevGive = useCallback(async (kind: 'crystal' | 'gems' | 'rod', v: number | string): Promise<boolean> => {
    // Developer/Admin: semua; Teman: hanya Crystal & Gems
    const allowed = isDevRef.current || (isTemanRef.current && (kind === 'crystal' || kind === 'gems'));
    if (!allowed || !uid.current || !fb.current) return false;
    const u = fb.current.db.ref('users/' + uid.current);
    try {
      if (kind === 'crystal' || kind === 'gems') {
        const n = Math.min(1e9, Math.floor(Number(v)));
        if (!Number.isFinite(n) || n <= 0) return false;
        const res = await u.child(kind === 'crystal' ? 'koin' : 'gems').transaction((c: any) => (typeof c === 'number' ? c : 0) + n);
        const val = res?.snapshot?.val();
        if (typeof val === 'number') { if (kind === 'crystal') setCrystal(val); else setGems(val); }
        return true;
      }
      const id = String(v);
      if (!RODS_BY_ID[id] || rodsRef.current.includes(id)) return false;
      const nr = [...rodsRef.current, id];
      setRods(nr);
      await u.child('fishing').update({ rods: nr });
      return true;
    } catch { warn('Gift Dev gagal'); return false; }
  }, [warn]);

  // Gacha Gaya (bayar Crystal): satu tarikan = satu gaya + satu warna. Yang didapat terbuka di Lemari. free hanya dihormati untuk role Developer.
  const onOpenGaya = useCallback(async (n: 1 | 5, free?: boolean, min?: LimitedRarity | ''): Promise<GayaDrop[] | 'kurang' | 'gagal'> => {
    if (!uid.current || !fb.current) return 'gagal';
    const u = fb.current.db.ref('users/' + uid.current);
    const cost = n === 5 ? GAYA_PRICE.five : GAYA_PRICE.one;
    try {
      if (!(free && isDevRef.current)) {
        const st = await spend(cost);
        if (st !== 'ok') return st;
      }
      const owned = [...gayaRef.current.owned];
      let pity = gayaRef.current.pity;
      let refund = 0;
      const drops: GayaDrop[] = [];
      for (let i = 0; i < n; i++) {
        const r = rollGaya(pity, Math.random, isDevRef.current && min ? min : '');
        pity = r.pity;
        const d = r.drop;
        if (owned.includes(d.id)) {
          d.duplicate = true;
          d.refund = GAYA_DUP_REFUND[d.rarity as 'Epic' | 'Rare' | 'Common'] ?? 15;
          refund += d.refund;
        } else owned.push(d.id);
        drops.push(d);
      }
      gayaRef.current = { owned, pity };
      setGaya(gayaRef.current);
      await u.child('fishing').update({ gaya: { owned, pity } });
      if (refund > 0) {
        const res = await u.child('koin').transaction((c: any) => (typeof c === 'number' ? c : 0) + refund);
        const val = res?.snapshot?.val();
        if (typeof val === 'number') setCrystal(val);
      }
      return drops;
    } catch {
      return 'gagal';
    }
  }, [spend]);

  // Gacha Natal "Natal Bagi Kado" (bayar Gems): rod, baju, aksesoris, akuarium, umpan. free hanya dihormati untuk role Developer.
  const onOpenNatal = useCallback(async (n: 1 | 10, free?: boolean, min?: LimitedRarity | ''): Promise<NatalDrop[] | 'kurang' | 'gagal'> => {
    if (!uid.current || !fb.current) return 'gagal';
    const u = fb.current.db.ref('users/' + uid.current);
    const cost = n === 10 ? NATAL_PRICE.ten : NATAL_PRICE.one;
    try {
      if (!(free && isDevRef.current)) {
        const res = await u.child('gems').transaction((c: any) => (typeof c !== 'number' ? c : c >= cost ? c - cost : undefined));
        const val = res?.snapshot?.val();
        if (!res?.committed || typeof val !== 'number') return 'kurang';
        setGems(val);
      }
      const rodsOwned = [...rodsRef.current];
      const outfits = [...limitedRef.current.owned];
      const items = { ...limitedRef.current.items };
      const natalOwned = [...natalRef.current.owned];
      let pity = natalRef.current.pity;
      let refund = 0;
      let crystalGain = 0;
      const drops: NatalDrop[] = [];
      for (let i = 0; i < n; i++) {
        const r = rollNatal(pity, Math.random, isDevRef.current && min ? min : '');
        pity = r.pity;
        const d: NatalDrop = { ...r.item, unique: isNatalUnique(r.item) };
        if (d.rod) {
          if (rodsOwned.includes(d.key)) d.duplicate = true; else rodsOwned.push(d.key);
        } else if (d.outfit) {
          if (outfits.includes(d.key)) d.duplicate = true; else outfits.push(d.key);
        } else if (d.unique) {
          if (natalOwned.includes(d.key)) d.duplicate = true; else natalOwned.push(d.key);
        } else if (d.crystal) {
          crystalGain += d.crystal;
        } else {
          items[d.key] = (items[d.key] || 0) + d.qty;
        }
        if (d.duplicate) { d.refund = NATAL_DUP_REFUND[d.rarity as 'Mythic' | 'Epic' | 'Rare'] ?? 50; refund += d.refund; }
        drops.push(d);
      }
      natalRef.current = { owned: natalOwned, pity };
      setNatal(natalRef.current);
      setRods(rodsOwned);
      limitedRef.current = { ...limitedRef.current, owned: outfits, items };
      setLimited({ owned: outfits, pity: limitedRef.current.pity });
      await u.child('fishing').update({ rods: rodsOwned, natal: { owned: natalOwned, pity }, 'limited/owned': outfits, 'limited/items': items });
      if (refund > 0) {
        const res = await u.child('gems').transaction((c: any) => (typeof c === 'number' ? c : 0) + refund);
        const val = res?.snapshot?.val();
        if (typeof val === 'number') setGems(val);
      }
      if (crystalGain > 0) {
        const res = await u.child('koin').transaction((c: any) => (typeof c === 'number' ? c : 0) + crystalGain);
        const val = res?.snapshot?.val();
        if (typeof val === 'number') setCrystal(val);
      }
      return drops;
    } catch {
      return 'gagal';
    }
  }, []);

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

  // Paket Pemula: sekali per akun (flag disimpan dulu, baru hadiah diberikan)
  const onClaimStarter = useCallback(async (): Promise<boolean> => {
    if (!uid.current || !fb.current || starterRef.current) return false;
    starterRef.current = true;
    try {
      const u = fb.current.db.ref('users/' + uid.current);
      const nr = rodsRef.current.includes('fiber') ? rodsRef.current : [...rodsRef.current, 'fiber'];
      await u.child('fishing').update({ rods: nr, starter: true });
      setRods(nr);
      setStarter(true);
      const res = await u.child('koin').transaction((c: any) => (typeof c === 'number' ? c : 0) + 600);
      const val = res?.snapshot?.val();
      if (typeof val === 'number') setCrystal(val);
      return true;
    } catch {
      starterRef.current = false;
      return false;
    }
  }, []);

  const onClaimBait = useCallback(async (): Promise<boolean> => {
    if (!uid.current || !fb.current) return false;
    const today = dayKey();
    if (freeBaitRef.current === today) return false;
    const before = freeBaitRef.current;
    freeBaitRef.current = today;
    setFreeBaitDay(today);
    try {
      const f = fb.current.db.ref('users/' + uid.current + '/fishing');
      await f.update({ freeBait: today });
      await f.child('baits/' + FREE_BAIT.id).transaction((c: any) => (typeof c === 'number' ? c : 0) + FREE_BAIT.qty);
      setBaits((b) => ({ ...b, [FREE_BAIT.id]: Math.min(9999, (b[FREE_BAIT.id] ?? 0) + FREE_BAIT.qty) }));
      return true;
    } catch {
      freeBaitRef.current = before;
      setFreeBaitDay(before);
      return false;
    }
  }, []);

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
      if (res.ok && data.redirectUrl) { window.location.href = data.redirectUrl; return; }
      if (res.status === 503) return isDevRef.current ? (data.error || 'Server belum diatur (lihat TOPUP_SETUP.txt)') : 'Top up belum aktif, coba lagi nanti';
      return data.error || 'Gagal membuat pembayaran';
    } catch { return 'Gagal membuat pembayaran, cek koneksi'; }
  }, []);

  // cek status QRIS (server menanyakan ke Duitku dan menambah saldo kalau lunas)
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
