'use client';

import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { GACHA_COST, PITY, RARITY, ROLE_ORDER, canGacha, fb, loadClan, loadGacha, levelOf, nf, pullGacha, rarityOf, applyLook } from '@/lib/clan';
import type { Clan, GachaKind, GachaState, Pull, Rarity, Role } from '@/lib/clan';
import { ClanRibbon, EmblemDot } from '@/components/clan/ClanBadge';
import { Back, CSS, Gem, MUTED, Sheet, Toast } from '@/components/clan/ui';

const RC = (r: Rarity) => RARITY.find((x) => x.k === r)?.c || '#fff';
const RL = (r: Rarity) => RARITY.find((x) => x.k === r)?.l || r;
const EMB_ALL = [4, 5, 6, 7, 8, 9, 10, 11, 0, 1, 2, 3];
const COL_ALL = [0, 1, 2, 3, 4, 5, 6, 7];
const FLOAT_CSS = `@keyframes gFloat{0%,100%{transform:translateY(0) rotate(-4deg)}50%{transform:translateY(-9px) rotate(5deg)}}@keyframes gPop{0%{transform:scale(.4);opacity:0}70%{transform:scale(1.12)}100%{transform:scale(1);opacity:1}}`;

function GachaInner() {
  const router = useRouter();
  const sp = useSearchParams();
  const id = sp?.get('id') || '';
  const [clan, setClan] = useState<Clan | null>(null);
  const [st, setSt] = useState<GachaState | null>(null);
  const [meUid, setMeUid] = useState('');
  const [meName, setMeName] = useState('');
  const [role, setRole] = useState<Role | ''>('');
  const [kind, setKind] = useState<GachaKind>('emblem');
  const [res, setRes] = useState<Pull[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ t: string; k: number } | null>(null);
  const [state, setState] = useState<'load' | 'ok' | 'none'>('load');
  const lock = useRef(false);
  const say = (t: string) => setToast({ t, k: Date.now() });

  const load = useCallback(async () => {
    try {
      const { db } = await fb();
      const c = await loadClan(db, id);
      if (!c) { setState('none'); return; }
      setClan(c);
      try { setSt(await loadGacha(db, c)); } catch { setSt({ pityL: 0, pityM: 0, owned: { emblem: [c.emblem], color: [c.color] }, hist: [] }); }
      setState('ok');
    } catch { setState('none'); }
  }, [id]);

  useEffect(() => {
    if (!id) { setState('none'); return; }
    let stop = false; let off: (() => void) | undefined;
    fb().then(({ auth }) => {
      if (stop) return;
      off = auth.onAuthStateChanged(async (u: any) => {
        setMeUid(u ? u.uid : ''); setMeName(u ? String(u.displayName || 'User') : '');
        let rl: Role | '' = '';
        if (u) { try { const { db } = await fb(); const v = (await db.ref('clanMembers/' + id + '/' + u.uid + '/role').get()).val(); rl = (ROLE_ORDER as string[]).includes(v) ? (v as Role) : ''; } catch {} }
        setRole(rl);
        load();
      });
    }).catch(() => setState('none'));
    return () => { stop = true; if (off) off(); };
  }, [id, load]);

  if (state === 'load') return <div style={{ padding: '120px 0', textAlign: 'center', color: MUTED }}><style>{CSS}</style>Memuat gacha...</div>;
  if (state === 'none' || !clan || !st) return <div style={{ padding: '120px 24px', textAlign: 'center' }}><style>{CSS}</style><div style={{ fontSize: 20, fontWeight: 800 }}>Clan tidak ditemukan</div></div>;

  const lv = levelOf(clan.xp).level;
  const isLeader = role !== '' && canGacha(role);
  const owned = kind === 'emblem' ? st.owned.emblem : st.owned.color;
  const card = { background: 'rgba(255,255,255,.06)', border: '1px solid rgba(255,255,255,.12)', borderRadius: 18 } as const;

  const doPull = (n: 1 | 10) => {
    if (lock.current) return;
    if (role === '' || !canGacha(role)) { say('Hanya Leader dan Vice Leader yang bisa pull gacha'); return; }
    lock.current = true; setBusy(true);
    (async () => {
      try {
        const { db } = await fb();
        const r = await pullGacha(db, clan, { uid: meUid, name: meName, photo: '' }, kind, n, role);
        if (!r.ok) { say(r.msg || 'Gagal pull'); return; }
        setRes(r.pulls || []);
        if (r.state) setSt(r.state);
        setClan({ ...clan, treasury: r.treasury ?? clan.treasury });
      } catch { say('Terjadi kesalahan, coba lagi'); }
      finally { lock.current = false; setBusy(false); }
    })();
  };
  const doUse = (k: number) => {
    if (lock.current) return;
    lock.current = true; setBusy(true);
    (async () => {
      try {
        const { db } = await fb();
        const r = await applyLook(db, clan, kind, k, role || 'member');
        say(r.msg || (r.ok ? 'Selesai' : 'Gagal'));
        if (r.ok) setClan(kind === 'emblem' ? { ...clan, emblem: k } : { ...clan, color: k });
      } catch { say('Terjadi kesalahan, coba lagi'); }
      finally { lock.current = false; setBusy(false); }
    })();
  };

  const item = (k: number, size = 52) => kind === 'emblem'
    ? <EmblemDot k={k} size={size} ring={RC(rarityOf('emblem', k))} />
    : <ClanRibbon emblem={clan.emblem} color={k} tag={clan.tag} level={1} height={Math.round(size * 0.62)} />;
  const pool = kind === 'emblem' ? EMB_ALL : COL_ALL;

  return (
    <div style={{ paddingBottom: 40 }}>
      <style>{CSS + FLOAT_CSS}</style>
      <Toast m={toast} />
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: 'calc(env(safe-area-inset-top, 0px) + 12px) 12px 0' }}>
        <Back onClick={() => router.replace('/komikstore/clan/detail?id=' + encodeURIComponent(clan.id || id))} />
        <div style={{ fontSize: 20, fontWeight: 800 }}>Gacha Clan</div>
      </div>

      <div style={{ padding: '14px 16px 0' }}>
        <div style={{ ...card, padding: '14px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div><div style={{ fontSize: 15, fontWeight: 800 }}>Treasury clan</div><div style={{ fontSize: 12, color: MUTED, marginTop: 3 }}>Dipakai untuk pull gacha</div></div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 19, fontWeight: 800 }}><Gem s={20} />{nf(clan.treasury)}</div>
        </div>

        <div style={{ display: 'flex', padding: 3, borderRadius: 14, background: 'rgba(255,255,255,.07)', border: '1px solid rgba(255,255,255,.13)', marginTop: 12 }}>
          {(['emblem', 'color'] as const).map((t) => (
            <button key={t} type="button" onClick={() => setKind(t)} style={{ flex: 1, height: 40, borderRadius: 11, border: 0, background: kind === t ? '#2f6fe4' : 'transparent', color: kind === t ? '#fff' : '#c9c9cf', fontSize: 14, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}>{t === 'emblem' ? 'Emblem' : 'Warna'}</button>
          ))}
        </div>

        <div style={{ marginTop: 12, borderRadius: 18, overflow: 'hidden', border: '1px solid rgba(255,255,255,.12)', background: kind === 'emblem' ? 'radial-gradient(circle at 50% 40%,#2b2f6b,#12142e 70%)' : 'radial-gradient(circle at 50% 40%,#5a2a8f,#1e0f3a 72%)', padding: '18px 10px 14px' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 14 }}>
            {pool.map((k, i) => (
              <div key={k} style={{ animation: `gFloat ${2.6 + (i % 4) * 0.4}s ease-in-out ${(i % 5) * 0.25}s infinite`, filter: 'drop-shadow(0 4px 8px rgba(0,0,0,.45))' }}>{item(k, 54)}</div>
            ))}
          </div>
          <div style={{ marginTop: 14, textAlign: 'center', fontSize: 12, color: '#c9c9e6' }}>Pull dapat {kind === 'emblem' ? 'emblem' : 'warna'} baru untuk clan</div>
        </div>

        <div style={{ ...card, marginTop: 12, padding: '12px 14px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, color: MUTED, fontWeight: 600, paddingBottom: 8 }}><span>Kelangkaan</span><span>Peluang</span></div>
          {RARITY.map((r) => (
            <div key={r.k} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', fontSize: 14, fontWeight: 800 }}><span style={{ color: r.c }}>{r.l}</span><span>{r.p}%</span></div>
          ))}
          {([['Jaminan legendary', st.pityL, PITY.leg, '#f5b800'], ['Jaminan mythic', st.pityM, PITY.myth, '#ff4d7a']] as const).map(([l, v, mx, c]) => (
            <div key={l} style={{ marginTop: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, fontWeight: 700 }}><span>{l}</span><span>{nf(v)} / {nf(mx)}</span></div>
              <div style={{ height: 6, borderRadius: 99, background: '#3a3b3f', marginTop: 6, overflow: 'hidden' }}><div style={{ width: Math.min(100, (v / mx) * 100) + '%', height: '100%', background: c }} /></div>
            </div>
          ))}
        </div>

        <div style={{ display: 'flex', gap: 10, marginTop: 12 }}>
          <button type="button" disabled={busy} onClick={() => doPull(1)} className="cl-tap" style={{ flex: 1, height: 62, borderRadius: 16, border: '1px solid rgba(255,255,255,.14)', background: 'rgba(255,255,255,.06)', color: '#fff', fontFamily: 'inherit', cursor: 'pointer', opacity: busy ? 0.6 : 1 }}>
            <div style={{ fontSize: 15, fontWeight: 800 }}>Pull 1×</div>
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 5, marginTop: 4, fontSize: 13, fontWeight: 700 }}><Gem s={13} />{nf(GACHA_COST.one)}</div>
          </button>
          <button type="button" disabled={busy} onClick={() => doPull(10)} className="cl-tap" style={{ flex: 1.4, height: 62, borderRadius: 16, border: 0, background: '#2f6fe4', color: '#fff', fontFamily: 'inherit', cursor: 'pointer', opacity: busy ? 0.6 : 1 }}>
            <div style={{ fontSize: 15, fontWeight: 800 }}>Pull 10× <span style={{ fontSize: 9.5, background: 'rgba(255,255,255,.22)', borderRadius: 6, padding: '2px 6px', marginLeft: 4 }}>PASTI RARE+</span></div>
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 5, marginTop: 4, fontSize: 13, fontWeight: 700 }}><Gem s={13} />{nf(GACHA_COST.ten)}</div>
          </button>
        </div>
        {!isLeader && <div style={{ ...card, marginTop: 10, padding: '11px 14px', fontSize: 12.5, color: MUTED }}>Hanya Leader dan Vice Leader yang bisa pull gacha.</div>}

        <div style={{ marginTop: 22, fontSize: 12, fontWeight: 800, letterSpacing: 2, color: '#ef4444' }}>KOLEKSI {kind === 'emblem' ? 'EMBLEM' : 'WARNA'} ({owned.length}/{pool.length})</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 8, marginTop: 10 }}>
          {pool.map((k) => {
            const has = owned.includes(k);
            const using = (kind === 'emblem' ? clan.emblem : clan.color) === k;
            return (
              <button key={k} type="button" disabled={!has || !isLeader || using || busy} onClick={() => doUse(k)} style={{ ...card, padding: '10px 4px 8px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, color: '#fff', fontFamily: 'inherit', opacity: has ? 1 : 0.28, borderColor: using ? '#4ade80' : 'rgba(255,255,255,.12)', cursor: has && isLeader && !using ? 'pointer' : 'default' }}>
                {item(k, 44)}
                <span style={{ fontSize: 10, fontWeight: 800, color: RC(rarityOf(kind, k)) }}>{RL(rarityOf(kind, k))}</span>
                <span style={{ fontSize: 9.5, color: using ? '#4ade80' : MUTED, fontWeight: 700 }}>{using ? 'Dipakai' : has ? (isLeader ? 'Pakai' : 'Dimiliki') : '???'}</span>
              </button>
            );
          })}
        </div>

        <div style={{ marginTop: 22, fontSize: 12, fontWeight: 800, letterSpacing: 2, color: '#ef4444' }}>RIWAYAT PULL</div>
        <div style={{ marginTop: 10 }}>
          {st.hist.length === 0 && <div style={{ ...card, padding: 16, fontSize: 13, color: MUTED, textAlign: 'center' }}>Belum ada pull.</div>}
          {st.hist.map((h) => (
            <div key={h.id} style={{ ...card, padding: '10px 14px', marginBottom: 8, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <div style={{ fontSize: 13.5, fontWeight: 700 }}>{h.by || 'Leader'} · {h.n}× {h.kind === 'emblem' ? 'emblem' : 'warna'}</div>
                <div style={{ fontSize: 11.5, color: MUTED, marginTop: 3 }}>{new Date(h.t).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}{h.dup ? ` · ${h.dup} duplikat` : ''}</div>
              </div>
              <span style={{ fontSize: 12, fontWeight: 800, color: RC(h.best) }}>{RL(h.best)}</span>
            </div>
          ))}
        </div>
      </div>

      <Sheet open={!!res} onClose={() => setRes(null)} title="Hasil Pull">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(' + ((res?.length || 1) > 1 ? 5 : 1) + ',1fr)', gap: 8, justifyItems: 'center' }}>
          {(res || []).map((p, i) => (
            <div key={i} style={{ animation: `gPop .4s ease ${i * 0.07}s both`, textAlign: 'center' }}>
              {p.kind === 'emblem' ? <EmblemDot k={p.k} size={(res?.length || 1) > 1 ? 52 : 110} ring={RC(p.rarity)} /> : <ClanRibbon emblem={clan.emblem} color={p.k} tag={clan.tag} level={lv} height={(res?.length || 1) > 1 ? 32 : 70} />}
              <div style={{ fontSize: 10, fontWeight: 800, marginTop: 4, color: RC(p.rarity) }}>{RL(p.rarity)}</div>
              {p.dup && <div style={{ fontSize: 9, color: MUTED }}>duplikat</div>}
            </div>
          ))}
        </div>
        <button type="button" onClick={() => setRes(null)} className="cl-tap" style={{ marginTop: 18, width: '100%', height: 48, borderRadius: 14, border: 0, background: '#2f6fe4', color: '#fff', fontSize: 15, fontWeight: 800, fontFamily: 'inherit', cursor: 'pointer' }}>OK</button>
      </Sheet>
    </div>
  );
}

export default function ClanGachaPage() {
  return <Suspense fallback={null}><GachaInner /></Suspense>;
}
