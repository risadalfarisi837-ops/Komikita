'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useUserStats } from '@/lib/store';
import { currentSeason } from '@/lib/season';
import { loadEquipped, saveEquipped } from '@/lib/lencana';
import { getFirebase, getUser, pushSeasonScore } from '@/lib/leaderboard';

const CORAL = '#FF6B6B';
const CARD = '#2E2D37';
const MUTED = '#A9A7B8';
const MAX_NAME = 50;

const Back = () => (
  <svg width={26} height={26} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5M11 5l-7 7 7 7" /></svg>
);

// Foto profil = LINK gambar (https). Tidak ada upload file: link langsung disimpan di users/<uid>/photoURL.
const MAX_URL = 500;
function cekLink(raw: string): string {
  const u = raw.trim();
  if (!u) return 'Tempel link fotonya dulu';
  if (u.length > MAX_URL) return 'Link terlalu panjang (maks ' + MAX_URL + ' karakter)';
  let parsed: URL;
  try { parsed = new URL(u); } catch { return 'Format link tidak valid'; }
  if (parsed.protocol !== 'https:') return 'Link harus diawali https://';
  return '';
}
// Pastikan link benar-benar bisa dibuka sebagai gambar sebelum dipakai (maks 8 detik)
function tesGambar(url: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const t = setTimeout(() => { img.src = ''; reject(new Error('timeout')); }, 8000);
    img.referrerPolicy = 'no-referrer';
    img.onload = () => { clearTimeout(t); resolve(); };
    img.onerror = () => { clearTimeout(t); reject(new Error('gagal')); };
    img.src = url;
  });
}

export default function EditProfilPage() {
  const router = useRouter();
  const season = currentSeason();
  const seasonStats = useUserStats((s) => s.season);

  const [mounted, setMounted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [uid, setUid] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [photo, setPhoto] = useState('');
  const [orig, setOrig] = useState({ name: '', photo: '' });
  const [equippedId, setEquippedId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkVal, setLinkVal] = useState('');
  const [checking, setChecking] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => { setMounted(true); setEquippedId(loadEquipped()); }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const u = await getUser();
        if (!alive) return;
        if (!u) { setLoading(false); return; }
        setUid(u.uid);
        setEmail(u.email || '');
        let n = u.displayName || '';
        let p = u.photoURL || '';
        try {
          const { db } = await getFirebase();
          const v = (await db.ref(`users/${u.uid}`).get()).val();
          if (v?.displayName) n = v.displayName;
          if (v?.photoURL !== undefined) p = v.photoURL;
          if (v?.email) setEmail(v.email);
          if (v?.lencana) { setEquippedId(v.lencana); saveEquipped(v.lencana); }
        } catch {}
        if (!alive) return;
        setName(n); setPhoto(p); setOrig({ name: n, photo: p });
      } finally { if (alive) setLoading(false); }
    })();
    return () => { alive = false; };
  }, []);

  const pts = mounted && seasonStats.id === season.id ? seasonStats.points : 0;
  const trimmed = name.trim();
  const dirty = trimmed !== orig.name || photo !== orig.photo;
  const valid = trimmed.length >= 2 && trimmed.length <= MAX_NAME;
  const canSave = dirty && valid && !saving && !checking && !!uid;

  const pakaiLink = async () => {
    const e1 = cekLink(linkVal);
    if (e1) { setErr(e1); return; }
    setErr(''); setChecking(true);
    try {
      await tesGambar(linkVal.trim());
      setPhoto(linkVal.trim());
      setLinkOpen(false); setLinkVal('');
    } catch {
      setErr('Link tidak bisa dibuka sebagai gambar. Pakai link langsung ke file gambar (biasanya berakhiran .jpg / .png / .webp).');
    } finally { setChecking(false); }
  };

  const save = async () => {
    if (!canSave || !uid) return;
    setSaving(true); setErr('');
    try {
      const { db } = await getFirebase();
      await db.ref(`users/${uid}`).update({ displayName: trimmed, photoURL: photo });
      setOrig({ name: trimmed, photo });
      pushSeasonScore();
      router.back();
    } catch (x: any) {
      setErr('Gagal menyimpan: ' + (x?.message || 'coba lagi'));
    } finally { setSaving(false); }
  };

  const initials = (trimmed || 'U').slice(0, 2).toUpperCase();

  return (
    <div style={{ background: '#1B1A20', color: '#fff', minHeight: '100vh', paddingBottom: 120 }}>
      <style>{`button { font-family: inherit; cursor: pointer; } input { font-family: inherit; }`}</style>

      <div style={{ display: 'flex', alignItems: 'center', padding: '14px 12px 10px', gap: 12 }}>
        <button onClick={() => router.back()} aria-label="Kembali" style={{ background: 'none', border: 0, padding: 6, display: 'flex' }}><Back /></button>
        <div style={{ fontSize: 25, fontWeight: 800, letterSpacing: -0.8 }}>Edit profil</div>
      </div>

      {loading ? (
        <div style={{ padding: '80px 20px', textAlign: 'center', color: MUTED, fontWeight: 700 }}>Memuat...</div>
      ) : !uid ? (
        <div style={{ padding: '70px 24px', textAlign: 'center', color: MUTED, fontWeight: 700, lineHeight: 1.5 }}>
          Masuk dulu untuk mengedit profil.
          <div style={{ marginTop: 18 }}>
            <Link href="/profile" style={{ display: 'inline-block', background: CORAL, color: '#fff', padding: '10px 26px', borderRadius: 99, fontWeight: 800, textDecoration: 'none' }}>Masuk</Link>
          </div>
        </div>
      ) : (
        <>
          {/* Foto */}
          <div style={{ display: 'flex', justifyContent: 'center', marginTop: 18 }}>
            <div style={{ position: 'relative', width: 126, height: 126 }}>
              {photo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={photo} alt="" referrerPolicy="no-referrer" style={{ width: 126, height: 126, borderRadius: '50%', objectFit: 'cover', display: 'block' }} />
              ) : (
                <div style={{ width: 126, height: 126, borderRadius: '50%', background: '#4A2A2E', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 46, fontWeight: 800 }}>{initials}</div>
              )}
              <button onClick={() => { setLinkOpen(true); setErr(''); }} aria-label="Ganti foto" style={{ position: 'absolute', right: -6, bottom: -4, width: 44, height: 44, borderRadius: '50%', background: CORAL, border: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <svg width={24} height={24} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><rect x={3.5} y={3.5} width={17} height={17} rx={3.5} /><circle cx={9} cy={9} r={1.6} /><path d="M20 15.5l-4.5-4.5L6 20.5" /></svg>
              </button>
            </div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 44, marginTop: 18 }}>
            <button onClick={() => { setLinkOpen((v) => !v); setErr(''); }} style={{ background: 'none', border: 0, color: CORAL, fontSize: 20, fontWeight: 800, letterSpacing: -0.5 }}>Ganti foto</button>
            <button onClick={() => setPhoto('')} disabled={!photo} style={{ background: 'none', border: 0, color: CORAL, fontSize: 20, fontWeight: 800, letterSpacing: -0.5, opacity: photo ? 1 : 0.4 }}>Hapus foto</button>
          </div>
          {linkOpen && (
            <div style={{ padding: '0 16px', marginTop: 20 }}>
              <div style={{ fontSize: 20, fontWeight: 800, letterSpacing: -0.6, marginBottom: 8 }}>Link foto</div>
              <input
                value={linkVal}
                onChange={(e) => setLinkVal(e.target.value.slice(0, MAX_URL))}
                placeholder="https://i.imgur.com/contoh.jpg"
                inputMode="url" autoCapitalize="none" autoCorrect="off" spellCheck={false}
                style={{ width: '100%', boxSizing: 'border-box', background: CARD, border: '1px solid rgba(255,255,255,.08)', borderRadius: 14, padding: '14px 16px', color: '#fff', fontSize: 17, fontWeight: 700, outline: 'none' }}
              />
              <div style={{ color: MUTED, fontSize: 14.5, fontWeight: 700, lineHeight: 1.4, marginTop: 8 }}>
                Tempel link langsung ke gambar (diawali https://). Foto akan dipotong bulat dari tengah, jadi pakai gambar yang objeknya di tengah.
              </div>
              {err && <div style={{ color: CORAL, fontSize: 15, fontWeight: 700, marginTop: 10 }}>{err}</div>}
              <button onClick={pakaiLink} disabled={checking || !linkVal.trim()} style={{ marginTop: 12, height: 48, padding: '0 26px', borderRadius: 24, border: 0, background: checking || !linkVal.trim() ? '#6F3A40' : CORAL, color: '#fff', fontSize: 18, fontWeight: 800 }}>
                {checking ? 'Mengecek link...' : 'Pakai link ini'}
              </button>
            </div>
          )}

          <div style={{ padding: '0 16px' }}>
            {/* Nama */}
            <div style={{ fontSize: 22, fontWeight: 800, letterSpacing: -0.7, margin: '34px 0 8px' }}>Nama tampilan</div>
            <input
              value={name}
              onChange={(e) => setName(e.target.value.slice(0, MAX_NAME))}
              style={{ width: '100%', boxSizing: 'border-box', background: '#2E2D37', border: '1px solid rgba(255,255,255,.08)', borderRadius: 14, padding: '16px 18px', color: '#fff', fontSize: 22, fontWeight: 800, letterSpacing: -0.6, outline: 'none' }}
            />
            <div style={{ color: MUTED, fontSize: 17, fontWeight: 800, letterSpacing: -0.4, lineHeight: 1.3, marginTop: 8 }}>
              Tampil di komentar dan papan peringkat. {name.length} dari {MAX_NAME} karakter.
            </div>

            {/* Email */}
            <div style={{ fontSize: 22, fontWeight: 800, letterSpacing: -0.7, margin: '22px 0 8px' }}>Email</div>
            <div style={{ background: '#2E2D37', border: '1px solid rgba(255,255,255,.08)', borderRadius: 14, padding: '16px 18px', color: MUTED, fontSize: 22, fontWeight: 800, letterSpacing: -0.6, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{email || '—'}</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: MUTED, fontSize: 18, fontWeight: 800, letterSpacing: -0.4, marginTop: 10 }}>
              <svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke={MUTED} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round"><rect x={5} y={11} width={14} height={9} rx={2} /><path d="M8 11V8a4 4 0 018 0v3" /></svg>
              Dari akun Google-mu
            </div>


            {err && !linkOpen && <div style={{ color: CORAL, fontSize: 15, fontWeight: 700, marginTop: 14 }}>{err}</div>}
          </div>

          {/* Tombol simpan */}
          <div style={{ position: 'fixed', left: '50%', transform: 'translateX(-50%)', bottom: 0, width: 'min(100%, 448px)', padding: '12px 16px calc(14px + env(safe-area-inset-bottom, 0px))', background: 'linear-gradient(180deg, rgba(27,26,32,0), #1B1A20 40%)', zIndex: 40 }}>
            <button onClick={save} disabled={!canSave} style={{ width: '100%', height: 62, borderRadius: 31, border: 0, background: canSave ? CORAL : '#6F3A40', color: canSave ? '#fff' : '#9A7479', fontSize: 23, fontWeight: 800, letterSpacing: -0.6 }}>
              {saving ? 'Menyimpan...' : checking ? 'Mengecek link...' : 'Simpan perubahan'}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
