'use client';

import { Suspense, useEffect, useState, useCallback, useRef } from 'react';
import { borderSize } from '@/lib/borderScale';
import { getDl } from '@/lib/downloads';
import WallpaperBg from '@/components/WallpaperBg';
import { numericId } from '@/lib/utils';
import { Linkify, hasLink, isDeveloper, LINK_BLOCKED_MSG } from '@/lib/links';
import DevBadge from '@/components/DevBadge';
import AdminBadge from '@/components/AdminBadge';
import StreamerBadge from '@/components/StreamerBadge';
import TemanBadge from '@/components/TemanBadge';
import MaouBadge from '@/components/MaouBadge';
import AngelBadge from '@/components/AngelBadge';
import PremiumName from '@/components/PremiumName';
import VerifiedBadge from '@/components/VerifiedBadge';
import ClanTag from '@/components/clan/ClanTag';
import { isPremiumRole, isStaffRole } from '@/lib/premium';
import { useSearchParams, useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { useHistory, useUserStats } from '@/lib/store';
import { pushSeasonScore, addReadExp, takeReadReward } from '@/lib/leaderboard';
import { READ_DWELL_MS } from '@/lib/season';
import { useMissions } from '@/lib/missions';
import { KomoFace, REACTIONS, ReactionKey } from '@/components/KomoReaction';
import { getFirebase } from '@/lib/firebase-client';
import { useSettings } from '@/lib/settings';

function IconBack() {
    return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="15 18 9 12 15 6" />
        </svg>
    );
}
function IconChevLeft() {
    return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="15 18 9 12 15 6" />
        </svg>
    );
}
function IconChevRight() {
    return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="9 18 15 12 9 6" />
        </svg>
    );
}
function IconSettings() {
    return (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="4" y1="6" x2="20" y2="6" /><line x1="4" y1="12" x2="14" y2="12" /><line x1="4" y1="18" x2="20" y2="18" />
            <circle cx="17" cy="12" r="3" />
        </svg>
    );
}
function IconPlay() {
    return (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="white" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polygon points="5 3 19 12 5 21 5 3" />
        </svg>
    );
}
function IconPause() {
    return (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="white" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="6" y="4" width="4" height="16" /><rect x="14" y="4" width="4" height="16" />
        </svg>
    );
}
function IconList() {
    return (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="8" y1="6" x2="21" y2="6" /><line x1="8" y1="12" x2="21" y2="12" /><line x1="8" y1="18" x2="21" y2="18" />
            <line x1="3" y1="6" x2="3.01" y2="6" /><line x1="3" y1="12" x2="3.01" y2="12" /><line x1="3" y1="18" x2="3.01" y2="18" />
        </svg>
    );
}
function IconChat() {
    return (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        </svg>
    );
}
function IconLike({ active }: { active: boolean }) {
    return active ? (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="#3b82f6" stroke="#3b82f6" strokeWidth="1.5">
            <path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3H14z" />
            <path d="M7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3" stroke="#3b82f6" fill="#3b82f6" />
        </svg>
    ) : (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="1.5">
            <path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3H14z" />
            <path d="M7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3" />
        </svg>
    );
}
function IconClose() {
    return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
        </svg>
    );
}
function IconSend() {
    return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <line x1="22" y1="2" x2="11" y2="13" /><polygon points="22 2 15 22 11 13 2 9 22 2" />
        </svg>
    );
}

// ── Custom Modal Components ───────────────────────────────────────────────
function AlertModal({ message, onClose }: { message: string; onClose: () => void }) {
    return (
        <div style={{ position: 'fixed', inset: 0, zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 24px' }}>
            <div onClick={onClose} style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)' }} />
            <div style={{
                position: 'relative', background: '#16181f', border: '1px solid rgba(255,255,255,0.1)',
                borderRadius: 20, padding: '24px 20px 16px', width: '100%', maxWidth: 320,
                boxShadow: '0 24px 48px rgba(0,0,0,0.6)',
                animation: 'modalPop 0.2s cubic-bezier(.22,1,.36,1)',
            }}>
                <style>{`@keyframes modalPop { from { opacity:0; transform:scale(0.92); } to { opacity:1; transform:scale(1); } }`}</style>
                <p style={{ color: '#e5e7eb', fontSize: 14, lineHeight: 1.6, marginBottom: 20, textAlign: 'center' }}>{message}</p>
                <button onClick={onClose} style={{
                    width: '100%', padding: '10px', borderRadius: 12, border: 'none', cursor: 'pointer',
                    background: '#dc2626', color: 'white', fontWeight: 700, fontSize: 14,
                    transition: 'opacity 0.15s',
                }}>Oke</button>
            </div>
        </div>
    );
}

function ConfirmModal({ message, onConfirm, onCancel }: { message: string; onConfirm: () => void; onCancel: () => void }) {
    return (
        <div style={{ position: 'fixed', inset: 0, zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 24px' }}>
            <div onClick={onCancel} style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)' }} />
            <div style={{
                position: 'relative', background: '#16181f', border: '1px solid rgba(255,255,255,0.1)',
                borderRadius: 20, padding: '24px 20px 16px', width: '100%', maxWidth: 320,
                boxShadow: '0 24px 48px rgba(0,0,0,0.6)',
                animation: 'modalPop 0.2s cubic-bezier(.22,1,.36,1)',
            }}>
                <p style={{ color: '#e5e7eb', fontSize: 14, lineHeight: 1.6, marginBottom: 20, textAlign: 'center' }}>{message}</p>
                <div style={{ display: 'flex', gap: 10 }}>
                    <button onClick={onCancel} style={{
                        flex: 1, padding: '10px', borderRadius: 12, border: '1px solid rgba(255,255,255,0.1)',
                        cursor: 'pointer', background: 'rgba(255,255,255,0.06)', color: '#9ca3af', fontWeight: 700, fontSize: 14,
                    }}>Batal</button>
                    <button onClick={onConfirm} style={{
                        flex: 1, padding: '10px', borderRadius: 12, border: 'none',
                        cursor: 'pointer', background: '#dc2626', color: 'white', fontWeight: 700, fontSize: 14,
                    }}>Hapus</button>
                </div>
            </div>
        </div>
    );
}

// ── Rank & helpers ────────────────────────────────────────────────────────
const RANK_TIERS = [
    { name: 'Stone',   minLvl: 0,     maxLvl: 4,      color: '#9ca3af', icon: '🌑' },
    { name: 'Bronze',  minLvl: 5,    maxLvl: 14,     color: '#cd7f32', icon: '🥉' },
    { name: 'Silver',  minLvl: 15,   maxLvl: 39,     color: '#bdc3c7', icon: '🥈' },
    { name: 'Gold',    minLvl: 40,   maxLvl: 99,    color: '#f1c40f', icon: '🥇' },
    { name: 'Emerald', minLvl: 100,  maxLvl: 199,    color: '#2ecc71', icon: '🔮' },
    { name: 'Diamond', minLvl: 200,  maxLvl: 399,    color: '#3498db', icon: '💎' },
    { name: 'Master',  minLvl: 400, maxLvl: 699,   color: '#9b59b6', icon: '👑' },
    { name: 'Mythic',  minLvl: 700, maxLvl: Infinity, color: '#ef4444', icon: '🌟' },
];
function getRankInfo(level: number) {
    return RANK_TIERS.find(r => level >= r.minLvl && level <= r.maxLvl) || RANK_TIERS[0];
}
function timeAgo(ts: number) {
    const diff = Date.now() - ts;
    const m = Math.floor(diff / 60000);
    if (m < 1) return 'Baru saja';
    if (m < 60) return `${m}m lalu`;
    const h = Math.floor(m / 60);
    if (h < 24) return `${h}j lalu`;
    return `${Math.floor(h / 24)}h lalu`;
}
function getShortUid(uid: string) { return numericId(uid); }

// ── Comment panel (Firebase realtime) ─────────────────────────────────────
interface CommentData {
    id: string; uid: string; nama: string; foto: string;
    role: string; level: number; teks: string; waktu: number; activeBorder?: string; activeWallpaper?: string;
}

// ─── Border Catalog ───────────────────────────────────────────────────────────
const BORDER_CATALOG: Record<string, string> = {
    'glitch_merah':    'https://cdn.discordapp.com/media/v1/collectibles-shop/1436367668897775757/animated',
    'blue_premium':    'https://cdn.discordapp.com/media/v1/collectibles-shop/1373015260507930664/animated',
    'phoenix':         'https://cdn.discordapp.com/media/v1/collectibles-shop/1298033986622328842/animated',
    'venom':           'https://cdn.discordapp.com/media/v1/collectibles-shop/1481388474673139855/animated',
    'black-mana':      'https://cdn.discordapp.com/media/v1/collectibles-shop/1379220459026911342/animated',
    'the-haxcore':     'https://cdn.discordapp.com/media/v1/collectibles-shop/1303490165171294268/animated',
    'fishbones':       'https://cdn.discordapp.com/media/v1/collectibles-shop/1303490165150322698/animated',
    'hologram-dragon': 'https://cdn.discordapp.com/media/v1/collectibles-shop/1366494385583165630/animated',
    'dark-hood':       'https://cdn.discordapp.com/media/v1/collectibles-shop/1287835633615765524/animated',
    'spider-man':      'https://cdn.discordapp.com/media/v1/collectibles-shop/1481384635886862397/animated',
    'purple-animation':'https://cdn.discordapp.com/media/v1/collectibles-shop/1303490165192265799/animated',
  'malaikat':        '/border/malaikat.svg',
};

// ─── Avatar with animated border ─────────────────────────────────────────────
function AvatarWithBorder({ src, size, borderKey }: { src: string; size: number; borderKey?: string }) {
    const borderUrl = borderKey ? BORDER_CATALOG[borderKey] : '';
    return (
        <div className="relative flex-shrink-0" style={{ width: size, height: size }}>
            <img
                src={src || `https://placehold.co/${size}/1a1d24/fff?text=?`}
                alt=""
                className="w-full h-full rounded-full object-cover"
                referrerPolicy="no-referrer"
            />
            {borderUrl && (
                <div
                    className="absolute pointer-events-none"
                    style={{
                        top: '50%', left: '50%',
                        width: borderSize(borderKey), height: borderSize(borderKey),
                        transform: 'translate(-50%,-50%)',
                        backgroundImage: `url('${borderUrl}')`,
                        backgroundSize: 'contain',
                        backgroundPosition: 'center',
                        backgroundRepeat: 'no-repeat',
                        zIndex: 10,
                    }}
                />
            )}
        </div>
    );
}

// ─── Level Badge ──────────────────────────────────────────────────────────────
function LevelBadge({ level }: { level: number }) {
    const rank = getRankInfo(level);
    const isShimmer = rank.name === 'Diamond' || rank.name === 'Mythic';
    const shimmerBg = rank.name === 'Diamond'
        ? 'linear-gradient(90deg,#9ca3af,#06b6d4,#9ca3af)'
        : 'linear-gradient(90deg,#2E2D37,#2a2d35,#2E2D37)';

    return (
        <span
            className="text-[10px] font-black px-2 py-0.5 rounded-full border"
            style={isShimmer ? {
                background: shimmerBg,
                backgroundSize: '200% 100%',
                animation: 'shimmerBadge 3s infinite linear',
                color: '#fff',
                border: 'none',
            } : {
                background: `${rank.color}22`,
                color: rank.color,
                borderColor: `${rank.color}44`,
            }}
        >
            {rank.icon} Lvl. {level}
        </span>
    );
}

// ─── Role Badge ───────────────────────────────────────────────────────────────
function RoleBadge({ role }: { role: string; level?: number }) {
  if (role === 'Developer') return <DevBadge size={16} />;
  if (role === 'Admin') return <AdminBadge size={16} />;
  if (role === 'Streamer') return <StreamerBadge size={16} />;
  if (role === 'Teman') return <TemanBadge size={16} />;
  if (role === 'Maou') return <MaouBadge size={16} />;
  if (role === 'Malaikat') return <AngelBadge size={16} />;
  return isPremiumRole(role) ? <VerifiedBadge size={15} /> : null;
}

// ─── Comment Item ─────────────────────────────────────────────────────────────
function CommentItem({ c, currentUid, onDelete, canMod }: { c: CommentData; currentUid: string | null; onDelete: (id: string) => void; canMod?: boolean }) {
    const isMine = currentUid === c.uid;
    const timerRef = useRef<any>(null);
    const start = () => { if (!isMine && !canMod) return; timerRef.current = setTimeout(() => onDelete(c.id), 650); };
    const stop  = () => { if (timerRef.current) clearTimeout(timerRef.current); };

    return (
        <WallpaperBg wpKey={c.activeWallpaper}
            onMouseDown={start} onMouseUp={stop} onMouseLeave={stop}
            onTouchStart={start} onTouchEnd={stop} onTouchMove={stop}
            className="flex gap-3 p-3 rounded-2xl border border-white/5 bg-[#1B1A20]/60 mb-3 select-none"
        >
            <a href={`/user?uid=${c.uid}`} aria-label="Lihat profil" onClick={(e) => e.stopPropagation()} style={{ display: 'inline-flex', flex: '0 0 auto' }}><AvatarWithBorder src={c.foto} size={38} borderKey={c.activeBorder} /></a>
            <div className="flex-1 min-w-0">
                {/* Name + time */}
                <div className="flex items-center gap-2 mb-1 flex-wrap">
                    <PremiumName premium={isPremiumRole(c.role)} dev={c.role === 'Developer'} admin={c.role === 'Admin'} streamer={c.role === 'Streamer'} teman={c.role === 'Teman'} maou={c.role === 'Maou'} malaikat={c.role === 'Malaikat'} sultan={c.role === 'Sultan'} className="text-[13px] font-bold text-white truncate max-w-[130px]">{c.nama}</PremiumName>
                    <RoleBadge role={c.role} />
                    <span className="text-[11px] text-gray-500">• {timeAgo(c.waktu)}</span>
                    {(isMine || canMod) && <span className="text-[10px] text-gray-400 font-bold ml-auto opacity-60">{isMine ? 'Tahan hapus' : 'Tahan hapus · admin'}</span>}
                </div>
                <ClanTag uid={c.uid} height={24} style={{ display: 'flex', marginBottom: 4 }} />
                {/* Text */}
                <p className="text-[13px] text-gray-200 leading-relaxed"><Linkify text={c.teks} /></p>
            </div>
        </WallpaperBg>
    );
}

function CommentPanel({ onClose, chapterUrl, chapterTitle }: { onClose: () => void; chapterUrl: string; chapterTitle: string }) {
    const [comments, setComments]       = useState<CommentData[]>([]);
    const [currentUser, setCurrentUser] = useState<any>(null);
    const [userData, setUserData]       = useState<any>(null);
    const [inputVal, setInputVal]       = useState('');
    const [posting, setPosting]         = useState(false);
    const [fbReady, setFbReady]         = useState(false);
    const [alertMsg, setAlertMsg]       = useState<string | null>(null);
    const [confirmState, setConfirmState] = useState<{ msg: string; id: string } | null>(null);
    const inputRef = useRef<HTMLInputElement>(null);
    const dbRef    = useRef<any>(null);
    const authRef  = useRef<any>(null);

    // Firebase key dari chapter URL
    const chapterKey = chapterUrl.replace(/[.#$[\]/]/g, '_').slice(-120);

    useEffect(() => {
        getFirebase().then(({ auth, db }) => {
            authRef.current = auth;
            dbRef.current   = db;
            setFbReady(true);

            auth.onAuthStateChanged(async (u: any) => {
                setCurrentUser(u);
                if (u) {
                    const snap = await db.ref(`users/${u.uid}`).get();
                    setUserData(snap.exists() ? snap.val() : null);
                } else {
                    setUserData(null);
                }
            });

            db.ref(`chapterComments/${chapterKey}`).on('value', (snap: any) => {
                if (!snap.exists()) { setComments([]); return; }
                const arr: CommentData[] = [];
                snap.forEach((c: any) => {
                    if (c.val()?.teks) arr.push({ id: c.key, ...c.val() });
                });
                setComments(arr.sort((a, b) => b.waktu - a.waktu));
            });
        });
        return () => {
            if (dbRef.current) dbRef.current.ref(`chapterComments/${chapterKey}`).off();
        };
    }, [chapterKey]);

    const handleSend = async () => {
        const txt = inputVal.trim();
        if (!txt || !currentUser || !dbRef.current || posting) return;
        if (hasLink(txt) && !isDeveloper((userData || {}).role)) { alert(LINK_BLOCKED_MSG); return; }
        setPosting(true);
        try {
            const u = userData || {};
            await dbRef.current.ref(`chapterComments/${chapterKey}`).push({
                uid: currentUser.uid,
                nama: u.displayName || currentUser.displayName || 'User',
                foto: u.photoURL    || currentUser.photoURL    || '',
                role: u.role        || 'Member',
                level: Number(u.level) || 1,
                activeBorder: u.activeBorder || '',
                activeWallpaper: u.activeWallpaper || '',
                teks: txt,
                waktu: Date.now(),
                chapterTitle,
                url: chapterUrl,
            });
            useMissions.getState().addComment();
            setInputVal('');
        } catch (e: any) {
            setAlertMsg('Gagal kirim: ' + (e?.message || 'Unknown error'));
        } finally { setPosting(false); }
    };

    const handleDelete = async (id: string) => {
        if (!currentUser || !dbRef.current) return;
        setConfirmState({ msg: 'Hapus komentar ini?', id });
    };

    const doDelete = async (id: string) => {
        setConfirmState(null);
        try {
            await dbRef.current.ref(`chapterComments/${chapterKey}/${id}`).remove();
        } catch (e: any) { setAlertMsg('Gagal hapus: ' + (e?.message || 'Unknown error')); }
    };

    const handleLogin = async () => {
        if (!authRef.current) return;
        try {
            const p = new window.firebase.auth.GoogleAuthProvider();
            await authRef.current.signInWithPopup(p);
        } catch (e: any) { setAlertMsg('Login gagal: ' + e.message); }
    };

    return (
        <>
        <div
            onClick={e => e.stopPropagation()}
            style={{
                position: 'fixed', bottom: 0, left: 0, right: 0, zIndex: 200,
                animation: 'slideUp 0.3s cubic-bezier(.22,1,.36,1)',
            }}
            className="bg-[#1B1A20]/98 backdrop-blur-xl border-t border-white/[0.08] rounded-t-[20px] max-h-[72vh] flex flex-col"
        >
            <style>{`
                @keyframes slideUp { from { transform: translateY(100%); opacity: 0; } to { transform: translateY(0); opacity: 1; } }
                @keyframes shimmerBadge{0%{background-position:100% 0}100%{background-position:-100% 0}}
            `}</style>

            {/* Header */}
            <div className="flex items-center justify-between px-4 pt-3.5 pb-2.5 border-b border-white/[0.07] flex-shrink-0">
                <span className="text-white font-bold text-[15px]">
                    Komentar <span className="text-white/40 font-normal text-[13px]">({comments.length})</span>
                </span>
                <button onClick={onClose} className="w-8 h-8 rounded-full bg-white/[0.08] flex items-center justify-center text-white">
                    <IconClose />
                </button>
            </div>

            {/* List */}
            <div className="flex-1 overflow-y-auto px-3 pt-3" style={{ WebkitOverflowScrolling: 'touch' }}>
                {!fbReady && (
                    <div className="flex justify-center py-8">
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.4)" strokeWidth="2" style={{ animation: 'spin 1s linear infinite' }}><path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"/><style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style></svg>
                    </div>
                )}
                {fbReady && comments.length === 0 && (
                    <p className="text-center text-gray-600 text-sm py-10">Belum ada komentar. Jadilah yang pertama!</p>
                )}
                {fbReady && comments.map(c => (
                    <CommentItem key={c.id} c={c} currentUid={currentUser?.uid ?? null} onDelete={handleDelete} canMod={isStaffRole(userData?.role)} />
                ))}
            </div>

            {/* Input */}
            <div className="flex gap-3 px-3 py-2.5 border-t border-white/[0.07] flex-shrink-0 items-center" style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 12px)' }}>
                <AvatarWithBorder
                    src={currentUser?.photoURL || ''}
                    size={36}
                    borderKey={userData?.activeBorder}
                />
                {currentUser ? (
                    <div className="flex-1 flex items-center gap-2 bg-[#1B1A20] border border-white/10 rounded-2xl px-4 pr-2 py-2">
                        <input
                            ref={inputRef}
                            type="text"
                            value={inputVal}
                            onChange={e => setInputVal(e.target.value)}
                            onKeyDown={e => { if (e.key === 'Enter') handleSend(); }}
                            placeholder="Tulis komentar..."
                            maxLength={300}
                            className="flex-1 bg-transparent text-sm text-white outline-none placeholder-gray-600"
                        />
                        <button
                            onClick={handleSend}
                            disabled={!inputVal.trim() || posting}
                            className="w-8 h-8 rounded-xl bg-[#2E2D37] flex items-center justify-center disabled:opacity-40 active:scale-95 transition-transform flex-shrink-0"
                        >
                            {posting
                                ? <svg className="w-4 h-4 animate-spin text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"/></svg>
                                : <IconSend />
                            }
                        </button>
                    </div>
                ) : (
                    <button
                        onClick={handleLogin}
                        className="flex-1 flex items-center gap-2 bg-[#1B1A20] border border-white/10 rounded-2xl px-4 pr-3 py-2.5 active:scale-95 transition-transform"
                    >
                        <span className="flex-1 text-sm text-gray-600 text-left">Tulis komentar...</span>
                        <IconSend />
                    </button>
                )}
            </div>
        </div>
        {alertMsg && <AlertModal message={alertMsg} onClose={() => setAlertMsg(null)} />}
        {confirmState && (
            <ConfirmModal
                message={confirmState.msg}
                onConfirm={() => doDelete(confirmState.id)}
                onCancel={() => setConfirmState(null)}
            />
        )}
        </>
    );
}

// ── Panel pengaturan baca (mode, arah, lebar, kecerahan, kecepatan gulir) ──
function Seg<T extends string>({ value, options, onChange }: { value: T; options: { v: T; label: string }[]; onChange: (v: T) => void }) {
    return (
        <div style={{ display: 'flex', gap: 6 }}>
            {options.map(o => (
                <button key={o.v} onClick={() => onChange(o.v)} style={{
                    flex: 1, padding: '7px 8px', borderRadius: 10, border: 'none', cursor: 'pointer', fontSize: 13,
                    background: value === o.v ? '#dc2626' : 'rgba(255,255,255,0.08)',
                    color: value === o.v ? 'white' : 'rgba(255,255,255,0.7)', fontWeight: value === o.v ? 700 : 500,
                }}>{o.label}</button>
            ))}
        </div>
    );
}

function ReaderPanel({ speed, onSpeedChange, onClose }: { speed: number; onSpeedChange: (s: number) => void; onClose: () => void }) {
    const st = useSettings();
    const speeds = [0.5, 1, 1.5, 2, 3, 5];
    const lbl: import('react').CSSProperties = { color: 'rgba(255,255,255,0.6)', fontSize: 12, fontWeight: 700, margin: '12px 0 6px' };
    return (
        <div
            onClick={e => e.stopPropagation()}
            style={{
                position: 'fixed', bottom: 128, left: '50%', transform: 'translateX(-50%)', zIndex: 200,
                background: 'rgba(20,20,26,0.97)', backdropFilter: 'blur(20px)',
                border: '1px solid rgba(255,255,255,0.1)', borderRadius: 16,
                padding: '14px 18px', width: 'min(92vw, 340px)', maxHeight: '60vh', overflowY: 'auto',
                animation: 'fadeInUp 0.2s ease',
            }}
        >
            <style>{`@keyframes fadeInUp { from { opacity:0; transform: translateX(-50%) translateY(10px); } to { opacity:1; transform: translateX(-50%) translateY(0); } }`}</style>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ color: '#e5e7eb', fontWeight: 700, fontSize: 14 }}>Pengaturan Baca</span>
                <button onClick={onClose} style={{ background: 'none', border: 'none', color: 'rgba(255,255,255,0.5)', cursor: 'pointer', display: 'flex' }}><IconClose /></button>
            </div>

            <div style={lbl}>Mode baca</div>
            <Seg value={st.readMode} onChange={v => st.setSetting('readMode', v)}
                options={[{ v: 'scroll', label: 'Gulir vertikal' }, { v: 'paged', label: 'Per halaman' }]} />

            {st.readMode === 'paged' && (<>
                <div style={lbl}>Arah baca</div>
                <Seg value={st.readDir} onChange={v => st.setSetting('readDir', v)}
                    options={[{ v: 'ltr', label: 'Kiri ke kanan' }, { v: 'rtl', label: 'Kanan ke kiri (manga)' }]} />
                <div style={{ color: 'rgba(255,255,255,0.4)', fontSize: 11, marginTop: 6 }}>Ketuk sisi layar atau pakai tombol panah untuk pindah halaman. Ketuk dua kali di tengah untuk zoom.</div>
            </>)}

            {st.readMode === 'scroll' && (<>
                <div style={lbl}>Lebar gambar: {st.imgWidth}%</div>
                <input type="range" min={50} max={100} step={5} value={st.imgWidth}
                    onChange={e => st.setSetting('imgWidth', parseInt(e.target.value))}
                    style={{ width: '100%', accentColor: '#dc2626' }} />
            </>)}

            <div style={lbl}>Kecerahan: {st.brightness}%</div>
            <input type="range" min={30} max={100} step={5} value={st.brightness}
                onChange={e => st.setSetting('brightness', parseInt(e.target.value))}
                style={{ width: '100%', accentColor: '#dc2626' }} />

            {st.readMode === 'scroll' && (<>
                <div style={lbl}>Kecepatan gulir otomatis</div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {speeds.map(s => (
                        <button key={s} onClick={() => onSpeedChange(s)}
                            style={{
                                padding: '6px 14px', borderRadius: 10, border: 'none', cursor: 'pointer',
                                background: speed === s ? '#dc2626' : 'rgba(255,255,255,0.08)',
                                color: speed === s ? 'white' : 'rgba(255,255,255,0.7)',
                                fontWeight: speed === s ? 700 : 400, fontSize: 13,
                            }}
                        >{s}x</button>
                    ))}
                </div>
                <input type="range" min={0.2} max={6} step={0.1} value={speed}
                    onChange={e => onSpeedChange(parseFloat(e.target.value))}
                    style={{ width: '100%', accentColor: '#dc2626', marginTop: 10 }} />
                <div style={{ textAlign: 'center', color: 'rgba(255,255,255,0.5)', fontSize: 12, marginTop: 2 }}>Custom: {speed}x</div>
            </>)}
        </div>
    );
}

// ── Overlay backdrop ───────────────────────────────────────────────────────
function Backdrop({ onClick }: { onClick: () => void }) {
    return <div onClick={onClick} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 150 }} />;
}


// ── Bagian akhir chapter: reaksi Komo, chapter berikutnya, komentar, bagikan ──
function ChapterEnd({ chapterUrl, chNum, thumb, nextLink, mangaLink, komentarHref, onNext }: {
    chapterUrl: string; chNum: string; thumb: string; nextLink: string | null; mangaLink: string | null;
    komentarHref: string; onNext: () => void;
}) {
    const key = chapterUrl.replace(/[.#$[\]/]/g, '_').slice(-120);
    const [react, setReact] = useState<Record<string, string>>({});
    const [uid, setUid] = useState<string | null>(null);
    const [commentCount, setCommentCount] = useState<number | null>(null);
    const [nextLabel, setNextLabel] = useState('');
    const [msg, setMsg] = useState('');
    const [rulesErr, setRulesErr] = useState('');
    const router = useRouter();
    const dbRef = useRef<any>(null);
    const authRef = useRef<any>(null);
    const flash = (m: string) => { setMsg(m); setTimeout(() => setMsg(''), 4000); };

    useEffect(() => {
        let offs: Array<() => void> = [];
        getFirebase().then(({ auth, db }) => {
            authRef.current = auth; dbRef.current = db;
            offs.push(auth.onAuthStateChanged((u: any) => setUid(u ? u.uid : null)));
            const r1 = db.ref(`chapterReactions/${key}`);
            const c1 = (s: any) => { setRulesErr(''); setReact(s.val() || {}); };
            r1.on('value', c1, (e: any) => setRulesErr('Reaksi belum aktif: database menolak akses (' + (e?.code || e?.message || 'error') + '). Cek rules chapterReactions di Firebase.'));
            offs.push(() => r1.off('value', c1));
            const r2 = db.ref(`chapterComments/${key}`);
            const c2 = (s: any) => setCommentCount(s.numChildren());
            r2.on('value', c2, () => {});
            offs.push(() => r2.off('value', c2));
        }).catch(() => setRulesErr('Gagal terhubung ke Firebase. Coba muat ulang halaman.'));
        return () => offs.forEach((f) => f());
    }, [key]);

    // Nomor chapter berikutnya dari daftar chapter komik
    useEffect(() => {
        if (!nextLink || !mangaLink) return;
        let alive = true;
        fetch(`/api/manga/detail?url=${encodeURIComponent(mangaLink)}`).then((r) => r.json()).then((j) => {
            const list: { title: string; link: string }[] = j?.data?.chapters || [];
            const hit = list.find((c) => c.link === nextLink);
            const m = hit?.title?.match(/\d+(?:\.\d+)?/);
            if (alive && m) setNextLabel(`Ch. ${m[0]}`);
        }).catch(() => {});
        return () => { alive = false; };
    }, [nextLink, mangaLink]);

    const counts: Record<string, number> = {};
    Object.values(react).forEach((t) => { counts[t] = (counts[t] || 0) + 1; });
    const mine = uid ? react[uid] : undefined;

    const pick = async (k: ReactionKey) => {
        if (!dbRef.current || !authRef.current) { flash('Menyambung ke server, coba lagi sebentar'); return; }
        if (!uid) {
            flash('Masuk dengan Google dulu untuk bereaksi');
            const provider = new (window as any).firebase.auth.GoogleAuthProvider();
            try { await authRef.current.signInWithPopup(provider); }
            catch (e: any) {
                const blocked = ['popup-blocked', 'popup-closed-by-user', 'cancelled-popup-request', 'web-storage-unsupported'];
                if (blocked.some((c) => e?.code?.includes(c))) { try { await authRef.current.signInWithRedirect(provider); } catch {} }
            }
            return;
        }
        const before = react[uid];
        const next = mine === k ? null : k;
        // tampil langsung tanpa nunggu server
        setReact((prev) => { const n = { ...prev }; if (next) n[uid] = next; else delete n[uid]; return n; });
        const ref = dbRef.current.ref(`chapterReactions/${key}/${uid}`);
        try { if (next) await ref.set(next); else await ref.remove(); }
        catch (e: any) {
            setReact((prev) => { const n = { ...prev }; if (before) n[uid] = before; else delete n[uid]; return n; });
            const denied = String(e?.code || e?.message || '').toLowerCase().includes('permission');
            flash(denied ? 'Ditolak database: tambahkan rules chapterReactions di Firebase' : 'Gagal menyimpan reaksi: ' + (e?.message || 'error'));
        }
    };

    const share = async () => {
        const link = window.location.href;
        try {
            if (navigator.share) await navigator.share({ title: document.title, url: link });
            else { await navigator.clipboard.writeText(link); setMsg('Link disalin'); setTimeout(() => setMsg(''), 2000); }
        } catch {}
    };

    const label = chNum ? `Ch. ${chNum}` : 'chapter ini';
    return (
        <div id="akhir-chapter" style={{ background: '#1B1A20', padding: '26px 14px 220px', color: '#fff' }}>
            <div style={{ textAlign: 'center', fontSize: 25, fontWeight: 800, letterSpacing: -0.9, marginBottom: 14 }}>Gimana {label}?</div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 8 }}>
                {REACTIONS.map((r) => {
                    const on = mine === r.key;
                    return (
                        <button key={r.key} type="button" onClick={() => pick(r.key)} style={{ background: on ? 'rgba(255,107,107,0.14)' : '#2E2D37', border: on ? '2px solid #FF6B6B' : '2px solid transparent', borderRadius: 18, padding: '14px 0 12px', color: '#fff', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, cursor: 'pointer', touchAction: 'manipulation', WebkitTapHighlightColor: 'transparent', userSelect: 'none', transform: on ? 'scale(1.03)' : 'none', transition: 'transform .15s, background .15s' }}>
                            <KomoFace kind={r.key} size={44} />
                            <span style={{ fontSize: 22, fontWeight: 800, letterSpacing: -0.6, marginTop: 4 }}>{counts[r.key] || 0}</span>
                            <span style={{ fontSize: 16, fontWeight: 800, letterSpacing: -0.4, color: '#A9A7B8', marginTop: -4 }}>{r.label}</span>
                        </button>
                    );
                })}
            </div>

            {nextLink && (
                <button onClick={onNext} style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 16, background: '#2E2D37', border: 0, borderRadius: 18, padding: 0, marginTop: 16, overflow: 'hidden', textAlign: 'left', color: '#fff', cursor: 'pointer' }}>
                    {thumb
                        // eslint-disable-next-line @next/next/no-img-element
                        ? <img src={thumb} alt="" referrerPolicy="no-referrer" style={{ width: 66, height: 66, objectFit: 'cover', flex: '0 0 66px' }} />
                        : <span style={{ width: 66, height: 66, background: '#3A3940', flex: '0 0 66px' }} />}
                    <span style={{ flex: 1, padding: '10px 0' }}>
                        <span style={{ display: 'block', fontSize: 19, fontWeight: 800, letterSpacing: -0.5, color: '#A9A7B8' }}>CHAPTER BERIKUTNYA</span>
                        <span style={{ display: 'block', fontSize: 28, fontWeight: 800, letterSpacing: -1 }}>{nextLabel || 'Lanjut baca'}</span>
                    </span>
                    <svg style={{ marginRight: 18 }} width={26} height={26} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round"><path d="M9 5l7 7-7 7" /></svg>
                </button>
            )}

            <div style={{ display: 'flex', gap: 10, marginTop: 12 }}>
                <button onClick={() => router.push(komentarHref)} style={{ flex: 1, height: 58, borderRadius: 29, background: '#2E2D37', border: 0, color: '#fff', fontSize: 23, fontWeight: 800, letterSpacing: -0.7, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12, cursor: 'pointer' }}>
                    <svg width={24} height={24} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={2} strokeLinejoin="round"><path d="M4 5h16v11H9l-5 4z" /></svg>
                    Komentar{commentCount !== null ? ` · ${commentCount}` : ''}
                </button>
                <button onClick={share} style={{ flex: 1, height: 58, borderRadius: 29, background: '#2E2D37', border: 0, color: '#fff', fontSize: 23, fontWeight: 800, letterSpacing: -0.7, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12, cursor: 'pointer' }}>
                    <svg width={24} height={24} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M12 15V4M8 8l4-4 4 4" /><path d="M5 12v7h14v-7" /></svg>
                    Bagikan
                </button>
            </div>
            {msg && <div style={{ textAlign: 'center', color: '#FF6B6B', fontSize: 15, fontWeight: 800, marginTop: 12 }}>{msg}</div>}
            {rulesErr && <div style={{ textAlign: 'center', color: '#F2C14E', fontSize: 13, fontWeight: 700, marginTop: 10, lineHeight: 1.4 }}>{rulesErr}</div>}
        </div>
    );
}

// ── Main ChapterContent ────────────────────────────────────────────────────
function ChapterContent() {
    const searchParams = useSearchParams();
    const router = useRouter();
    const url = searchParams.get('url');
    const thumbParam = searchParams.get('thumb') || '';
    const mangaTitleParam = searchParams.get('mangaTitle') || '';
    const { addHistory } = useHistory();
    const { addExp, recordChapter } = useUserStats();

    const [chapter, setChapter] = useState<any>(null);
    const [loading, setLoading] = useState(!!url);
    const [navigating, setNavigating] = useState(false);
    const [error, setError] = useState<string | null>(url ? null : 'URL tidak valid');
    const [uiVisible, setUiVisible] = useState(true);
    const [liked, setLiked] = useState(false);
    const [currentPage, setCurrentPage] = useState(0);
    const hideTimer = useRef<any>(null);

    // Mode baca
    const readMode = useSettings((x) => x.readMode);
    const readDir = useSettings((x) => x.readDir);
    const imgWidth = useSettings((x) => x.imgWidth);
    const brightness = useSettings((x) => x.brightness);
    const paged = readMode === 'paged';
    const [zoomed, setZoomed] = useState(false);
    const lastTap = useRef(0);

    // Auto-scroll state
    const [isScrolling, setIsScrolling] = useState(false);
    const [scrollSpeed, setScrollSpeed] = useState(1); // multiplier
    const [showSpeedPanel, setShowSpeedPanel] = useState(false);
    const scrollRaf = useRef<number | null>(null);
    const scrollAccum = useRef(0);
    const readTimer = useRef<any>(null); // timer anti-farming: XP baca baru cair setelah READ_DWELL_MS di chapter yang sama

    // Comment state
    const [showComments, setShowComments] = useState(false);
    const offlineUrls = useRef<string[]>([]);
    useEffect(() => () => { offlineUrls.current.forEach((u) => URL.revokeObjectURL(u)); }, []);

    useEffect(() => {
        if (!url) return;
        let cancelled = false;
        clearTimeout(readTimer.current);
        setLoading(true);
        setChapter(null);
        setError(null);
        setCurrentPage(0);

        async function fetchChapter() {
            try {
                window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
                // Kalau chapter sudah diunduh, baca dari penyimpanan (offline & hemat kuota)
                offlineUrls.current.forEach((u) => URL.revokeObjectURL(u));
                offlineUrls.current = [];
                let json: any;
                const dl = await getDl(url as string).catch(() => null);
                if (dl) {
                    offlineUrls.current = dl.pages.map((b) => URL.createObjectURL(b));
                    json = { success: true, data: { title: dl.title, chapterNumber: dl.chapterNumber, mangaTitle: dl.mangaTitle, mangaThumb: dl.mangaThumb, images: offlineUrls.current, prev: dl.prev, next: dl.next, mangaLink: dl.mangaLink } };
                } else {
                    const res = await fetch(`/api/manga/chapter?url=${encodeURIComponent(url as string)}`);
                    json = await res.json();
                }
                if (json.success) {
                    setChapter(json.data);
                    addHistory({
                        mangaTitle:    mangaTitleParam || json.data.mangaTitle || json.data.title || 'Unknown',
                        mangaLink:     json.data.mangaLink   ?? '',
                        mangaThumb:    thumbParam || json.data.mangaThumb || '',
                        chapterTitle:  json.data.title       ?? '',
                        chapterLink:   url as string,
                        chapterNumber: json.data.chapterNumber ?? json.data.title ?? '',
                        pageRead:      1,
                        totalPages:    json.data.images?.length ?? 0,
                    });
                    // Anti-farming: XP/EXP baca TIDAK langsung cair. Harus tetap di chapter ini READ_DWELL_MS,
                    // dan jarak antar chapter yang dihitung dibatasi (takeReadReward). Ganti-ganti chapter cepat = nol XP.
                    if (!cancelled) {
                        const chapterUrl = url as string;
                        readTimer.current = setTimeout(() => {
                            if (!takeReadReward()) return;
                            addExp();
                            if (recordChapter(chapterUrl)) { pushSeasonScore(); useMissions.getState().addRead(); }
                            addReadExp(chapterUrl);
                        }, READ_DWELL_MS);
                    }
                } else {
                    setError(json.message || 'Gagal memuat chapter');
                }
            } catch (err: any) {
                setError(err.message || 'Terjadi kesalahan sistem');
            } finally {
                setLoading(false);
                setNavigating(false);
            }
        }
        fetchChapter();
        return () => { cancelled = true; clearTimeout(readTimer.current); };
    }, [url]);

    // ── Auto-scroll engine ─────────────────────────────────────────────────
    useEffect(() => {
        if (isScrolling) {
            const BASE_PX_PER_FRAME = 1.2; // px at 60fps at 1x speed
            let lastTime: number | null = null;

            const tick = (now: number) => {
                if (lastTime === null) { lastTime = now; }
                const delta = now - lastTime;
                lastTime = now;

                // Accumulate fractional pixels
                scrollAccum.current += (BASE_PX_PER_FRAME * scrollSpeed * delta) / (1000 / 60);
                const px = Math.floor(scrollAccum.current);
                if (px > 0) {
                    window.scrollBy(0, px);
                    scrollAccum.current -= px;
                }

                // Stop at page bottom
                const atBottom = window.innerHeight + window.scrollY >= document.body.scrollHeight - 4;
                if (atBottom) {
                    setIsScrolling(false);
                    return;
                }

                scrollRaf.current = requestAnimationFrame(tick);
            };

            scrollRaf.current = requestAnimationFrame(tick);
            return () => {
                if (scrollRaf.current) cancelAnimationFrame(scrollRaf.current);
            };
        } else {
            if (scrollRaf.current) cancelAnimationFrame(scrollRaf.current);
        }
    }, [isScrolling, scrollSpeed]);

    // Stop scroll when chapter changes
    useEffect(() => {
        setIsScrolling(false);
    }, [url, paged]);

    const resetHideTimer = useCallback(() => {
        clearTimeout(hideTimer.current);
        hideTimer.current = setTimeout(() => setUiVisible(false), 3500);
    }, []);

    useEffect(() => {
        if (uiVisible) resetHideTimer();
        return () => clearTimeout(hideTimer.current);
    }, [uiVisible]);

    const toggleUI = useCallback(() => {
        setUiVisible(v => { if (!v) resetHideTimer(); return !v; });
    }, [resetHideTimer]);

    useEffect(() => {
        if (!chapter || paged) return;
        const imgs = document.querySelectorAll('.comic-page-img');
        if (!imgs.length) return;
        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    setCurrentPage(parseInt((entry.target as HTMLElement).dataset.idx || '0'));
                }
            });
        }, { threshold: 0.3 });
        imgs.forEach(img => observer.observe(img));
        return () => observer.disconnect();
    }, [chapter, paged]);

    const navigateTo = useCallback((targetUrl: string) => {
        setNavigating(true);
        const thumb = encodeURIComponent(thumbParam || chapter?.mangaThumb || '');
        const title = encodeURIComponent(mangaTitleParam || chapter?.mangaTitle || '');
        router.replace(`/chapter?url=${encodeURIComponent(targetUrl)}&thumb=${thumb}&mangaTitle=${title}`);
    }, [chapter, thumbParam, mangaTitleParam, router]);

    const goToMangaDetail = useCallback(() => {
        const mangaLink = chapter?.mangaLink;
        if (mangaLink) router.push(`/manga?url=${encodeURIComponent(mangaLink)}`);
        else router.back();
    }, [chapter, router]);

    const scrollToPage = useCallback((pageIdx: number) => {
        const imgs = document.querySelectorAll('.comic-page-img');
        if (imgs[pageIdx]) imgs[pageIdx].scrollIntoView({ behavior: 'smooth' });
    }, []);

    // Pindah halaman (dipakai ketukan sisi layar dan tombol keyboard)
    const goPage = useCallback((d: number) => {
        const total = chapter?.images?.length ?? 0;
        if (!total) return;
        const n = currentPage + d;
        if (paged) {
            if (n < 0) { if (chapter?.prev) navigateTo(chapter.prev); return; }
            if (n >= total) { document.getElementById('akhir-chapter')?.scrollIntoView({ behavior: 'smooth' }); return; }
            setCurrentPage(n); setZoomed(false);
        } else {
            const c = Math.min(Math.max(n, 0), total - 1);
            setCurrentPage(c); scrollToPage(c);
        }
    }, [chapter, currentPage, paged, navigateTo, scrollToPage]);

    // Reset halaman saat ganti chapter atau mode
    useEffect(() => { setCurrentPage(0); setZoomed(false); }, [url, paged]);

    // Shortcut keyboard: panah kiri/kanan, atas/bawah (mode halaman), spasi, Esc
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            const t = e.target as HTMLElement | null;
            if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
            if (e.ctrlKey || e.metaKey || e.altKey) return;
            const rtl = paged && readDir === 'rtl';
            if (e.key === 'ArrowRight') { e.preventDefault(); goPage(rtl ? -1 : 1); }
            else if (e.key === 'ArrowLeft') { e.preventDefault(); goPage(rtl ? 1 : -1); }
            else if (paged && (e.key === 'ArrowDown' || e.key === ' ' || e.key === 'PageDown')) { e.preventDefault(); goPage(1); }
            else if (paged && (e.key === 'ArrowUp' || e.key === 'PageUp')) { e.preventDefault(); goPage(-1); }
            else if (e.key === 'Escape') { setShowSpeedPanel(false); setShowComments(false); }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [goPage, paged, readDir]);

    // Ketukan di mode halaman: sisi kiri/kanan = pindah halaman, tengah = tampil/sembunyi menu, dua kali = zoom
    const onPagedTap = (e: import('react').MouseEvent<HTMLDivElement>) => {
        const now = Date.now();
        const dbl = now - lastTap.current < 280;
        lastTap.current = now;
        if (zoomed) { if (dbl) setZoomed(false); return; }
        const r = e.currentTarget.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width;
        if (x < 0.3) goPage(readDir === 'rtl' ? 1 : -1);
        else if (x > 0.7) goPage(readDir === 'rtl' ? -1 : 1);
        else if (dbl) setZoomed(true);
        else toggleUI();
    };

    if (loading || navigating) {
        return (
            <div className="flex flex-col items-center justify-center min-h-screen space-y-6 bg-[#1B1A20]">
                <Loader2 className="w-14 h-14 animate-spin text-gray-400" />
                <p className="text-gray-500 text-sm font-semibold tracking-widest uppercase animate-pulse">
                    {navigating ? 'Memuat Chapter...' : 'Menyiapkan Komik...'}
                </p>
            </div>
        );
    }

    if (error || !chapter) {
        return (
            <div className="flex flex-col items-center justify-center min-h-screen bg-[#1B1A20] px-6 text-center space-y-4">
                <p className="text-gray-400 text-base font-semibold">{error || 'Chapter tidak ditemukan'}</p>
                <button onClick={() => window.history.back()} className="px-8 py-3 bg-[#2E2D37] text-white font-bold rounded-2xl border border-white/5 active:scale-95 transition-transform">
                    Kembali
                </button>
            </div>
        );
    }

    const totalPages = chapter.images?.length ?? 0;
    const progress = totalPages > 1 ? currentPage / (totalPages - 1) : 0;
    const chNum = chapter.chapterNumber ?? chapter.title?.match(/\d+/)?.[0] ?? '';
    const komentarHref = `/komentar?url=${encodeURIComponent(url || '')}&title=${encodeURIComponent(mangaTitleParam || chapter.mangaTitle || '')}&ch=${encodeURIComponent(String(chNum))}`;

    return (
        <>
            <style>{`
                .ui-layer { transition: opacity 0.3s ease; }
                .ui-layer.hidden { opacity: 0; pointer-events: none; }
                .icon-btn {
                    width: 44px; height: 44px; border-radius: 50%;
                    background: rgba(28,28,34,0.9); border: none; cursor: pointer;
                    display: flex; align-items: center; justify-content: center;
                    transition: transform 0.15s; flex-shrink: 0;
                    -webkit-tap-highlight-color: transparent;
                }
                .icon-btn:active { transform: scale(0.86); }
                .icon-btn.play-active { background: rgba(220,38,38,0.25) !important; border: 1px solid rgba(220,38,38,0.5); }
                .float-btn { width: 46px !important; height: 46px !important; background: #222226 !important; box-shadow: 0 4px 14px rgba(0,0,0,0.4); border: none !important; color: #fff; }
                .float-btn svg { width: 20px; height: 20px; }
                .ch-nav-btn {
                    background: none; border: none; cursor: pointer; color: white;
                    display: flex; align-items: center; gap: 2px;
                    padding: 5px 7px; border-radius: 8px; transition: background 0.15s;
                    -webkit-tap-highlight-color: transparent;
                }
                .ch-nav-btn:active { background: rgba(255,255,255,0.1); }
                .ch-nav-btn:disabled { opacity: 0.3; cursor: default; }
                .progress-slider {
                    -webkit-appearance: none; appearance: none;
                    position: absolute; inset: 0; width: 100%; height: 100%;
                    opacity: 0; cursor: pointer; margin: 0;
                }
                .scroll-indicator {
                    position: fixed; top: 60px; right: 12px; z-index: 99;
                    background: rgba(220,38,38,0.9); color: white; border-radius: 20px;
                    padding: 4px 10px; font-size: 12px; font-weight: 700;
                    display: flex; align-items: center; gap: 5px;
                    animation: pulse-red 1s ease-in-out infinite;
                    pointer-events: none;
                }
                @keyframes pulse-red {
                    0%, 100% { box-shadow: 0 0 0 0 rgba(220,38,38,0.6); }
                    50% { box-shadow: 0 0 0 6px rgba(220,38,38,0); }
                }
            `}</style>

            {/* Auto-scroll indicator */}
            {isScrolling && (
                <div className="scroll-indicator">
                    <span style={{ width: 6, height: 6, background: 'white', borderRadius: '50%', display: 'inline-block' }} />
                    AUTO {scrollSpeed}x
                </div>
            )}

            {/* TOP BAR (pil melayang) */}
            <div className={`ui-layer ${uiVisible ? '' : 'hidden'}`} style={{
                position: 'fixed', top: 'max(12px, env(safe-area-inset-top))', left: 12, right: 12, zIndex: 50,
                background: 'rgba(28,28,32,0.96)', borderRadius: 26,
                padding: '8px 8px 8px 10px', display: 'flex', alignItems: 'center', gap: 8,
                boxShadow: '0 4px 18px rgba(0,0,0,0.45)',
            }}>
                <button onClick={goToMangaDetail} className="ch-nav-btn" style={{ padding: 6 }} aria-label="Kembali">
                    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5M11 5l-7 7 7 7" /></svg>
                </button>
                <div style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ fontSize: 14.5, fontWeight: 800, letterSpacing: -0.3, color: '#fff', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'block' }}>
                        {mangaTitleParam || chapter.mangaTitle || chapter.title}
                    </span>
                </div>
                <button onClick={goToMangaDetail} style={{ background: 'rgba(255,255,255,0.08)', border: 'none', cursor: 'pointer', color: '#fff', fontWeight: 800, fontSize: 14.5, letterSpacing: -0.3, height: 38, padding: '0 11px', borderRadius: 99, display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
                    Ch. {chNum}
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M6 9l6 6 6-6" /></svg>
                </button>
            </div>

            {/* COMIC PAGES */}
            {paged ? (
                <div onClick={onPagedTap} style={{
                    background: '#000', height: '100dvh', display: 'flex', alignItems: zoomed ? 'flex-start' : 'center', justifyContent: 'center',
                    overflow: zoomed ? 'auto' : 'hidden', cursor: 'pointer', filter: `brightness(${brightness / 100})`,
                }}>
                    {totalPages > 0 ? (<>
                        <img
                            key={currentPage}
                            src={chapter.images[currentPage] || ''}
                            alt={`${chapter.title} - Halaman ${currentPage + 1}`}
                            style={zoomed
                                ? { width: '220%', maxWidth: 'none', height: 'auto', flexShrink: 0 }
                                : { maxWidth: '100%', maxHeight: '100dvh', width: 'auto', height: 'auto', objectFit: 'contain' }}
                            decoding="async"
                            referrerPolicy="no-referrer"
                            onError={(e) => {
                                const t = e.currentTarget; const img = chapter.images[currentPage];
                                if (!t.dataset.retried) { t.dataset.retried = '1'; t.src = `/api/img?url=${encodeURIComponent(img)}`; }
                            }}
                        />
                        {chapter.images[currentPage + 1] && (
                            <img src={chapter.images[currentPage + 1]} alt="" referrerPolicy="no-referrer" style={{ display: 'none' }} />
                        )}
                    </>) : (
                        <div style={{ padding: '80px 24px', textAlign: 'center', color: '#6b7280' }}>Tidak ada gambar yang dimuat.</div>
                    )}
                </div>
            ) : (
            <div onClick={toggleUI} style={{ background: '#000', paddingTop: 0, paddingBottom: 0, minHeight: '60vh', cursor: 'pointer', filter: `brightness(${brightness / 100})` }}>
                {totalPages > 0 ? chapter.images.map((img: string, i: number) => (
                    <div key={i} className="comic-page-img" data-idx={i} style={{ width: '100%', lineHeight: 0 }}>
                        <img
                            src={img || ''}
                            alt={`${chapter.title} - Halaman ${i + 1}`}
                            style={{ width: `${imgWidth}%`, height: 'auto', display: 'block', margin: '0 auto' }}
                            loading={i < 3 ? 'eager' : 'lazy'}
                            decoding="async"
                            referrerPolicy="no-referrer"
                            onError={(e) => {
                                const t = e.currentTarget;
                                if (!t.dataset.retried) { t.dataset.retried = '1'; t.src = `/api/img?url=${encodeURIComponent(img)}`; }
                            }}
                        />
                    </div>
                )) : (
                    <div style={{ padding: '80px 24px', textAlign: 'center', color: '#6b7280' }}>Tidak ada gambar yang dimuat.</div>
                )}
            </div>
            )}

            {/* AKHIR CHAPTER */}
            <ChapterEnd
                chapterUrl={url || ''}
                chNum={String(chNum)}
                thumb={thumbParam || chapter.mangaThumb || ''}
                nextLink={chapter.next || null}
                mangaLink={chapter.mangaLink || null}
                komentarHref={komentarHref}
                onNext={() => chapter.next && navigateTo(chapter.next)}
            />

            {/* BOTTOM BAR (tombol bulat melayang) */}
            <div className={`ui-layer ${uiVisible ? '' : 'hidden'}`} style={{
                position: 'fixed', bottom: 0, left: 0, right: 0, zIndex: 50,
                padding: '0 12px max(env(safe-area-inset-bottom), 16px)',
                pointerEvents: uiVisible ? 'auto' : 'none',
            }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 15px 12px' }}>
                    <button className="icon-btn float-btn"
                        onClick={(e) => { e.stopPropagation(); setShowSpeedPanel(v => !v); setShowComments(false); }}
                        style={{ position: 'relative' }} aria-label="Pengaturan">
                        <IconSettings />
                        {scrollSpeed !== 1 && <span style={{ position: 'absolute', top: 8, right: 8, width: 9, height: 9, background: '#dc2626', borderRadius: '50%' }} />}
                    </button>
                    <button className={`icon-btn float-btn${isScrolling ? ' play-active' : ''}`}
                        onClick={(e) => { e.stopPropagation(); if (paged) return; setIsScrolling(v => !v); setShowComments(false); setShowSpeedPanel(false); }}
                        style={{ opacity: paged ? 0.35 : 1 }}
                        aria-label="Gulir otomatis">
                        {isScrolling ? <IconPause /> : <IconPlay />}
                    </button>
                    <button className="icon-btn float-btn"
                        onClick={(e) => { e.stopPropagation(); document.getElementById('akhir-chapter')?.scrollIntoView({ behavior: 'smooth' }); }}
                        aria-label="Reaksi">
                        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9.5" /><path d="M8.5 14.5c1 1.6 2.100 2.300 3.500 2.300s2.500-.7 3.500-2.300" /><circle cx="9" cy="9.800" r="0.6" fill="#fff" /><circle cx="15" cy="9.800" r="0.6" fill="#fff" /></svg>
                    </button>
                    <button className="icon-btn float-btn" onClick={(e) => { e.stopPropagation(); goToMangaDetail(); }} aria-label="Daftar chapter"><IconList /></button>
                    <button className="icon-btn float-btn"
                        onClick={(e) => { e.stopPropagation(); setIsScrolling(false); router.push(komentarHref); }}
                        aria-label="Komentar">
                        <IconChat />
                    </button>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <button className="icon-btn float-btn" disabled={!chapter.prev}
                        onClick={(e) => { e.stopPropagation(); chapter.prev && navigateTo(chapter.prev); }}
                        style={{ opacity: chapter.prev ? 1 : 0.35 }} aria-label="Chapter sebelumnya">
                        <IconChevLeft />
                    </button>

                    <div style={{ flex: 1, height: 46, borderRadius: 23, background: '#222226', display: 'flex', alignItems: 'center', gap: 10, padding: '0 16px', boxShadow: '0 4px 14px rgba(0,0,0,0.4)' }}>
                        <span style={{ color: '#A9A7B8', fontSize: 15, fontWeight: 800, letterSpacing: -0.3, minWidth: 14 }}>{currentPage + 1}</span>
                        <div style={{ flex: 1, position: 'relative', height: 22, display: 'flex', alignItems: 'center' }}>
                            <div style={{ position: 'absolute', left: 0, right: 0, height: 4, borderRadius: 99, background: '#4A4A52', pointerEvents: 'none' }} />
                            <div style={{ position: 'absolute', left: 0, width: `${progress * 100}%`, height: 4, borderRadius: 99, background: '#E6E3F0', pointerEvents: 'none' }} />
                            <div style={{ position: 'absolute', left: `calc(${progress * 100}% - ${progress * 22}px)`, width: 22, height: 22, borderRadius: '50%', background: '#D8D3E8', pointerEvents: 'none', transition: 'left 0.1s' }} />
                            <input
                                type="range" min={0} max={Math.max(totalPages - 1, 0)} value={currentPage}
                                onChange={(e) => { const pg = parseInt(e.target.value); setCurrentPage(pg); setZoomed(false); if (!paged) scrollToPage(pg); }}
                                onClick={e => e.stopPropagation()}
                                style={{ WebkitAppearance: 'none', appearance: 'none', position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: 0, cursor: 'pointer', margin: 0 }}
                            />
                        </div>
                        <span style={{ color: '#A9A7B8', fontSize: 15, fontWeight: 800, letterSpacing: -0.3, minWidth: 16, textAlign: 'right' }}>{totalPages}</span>
                    </div>

                    <button className="icon-btn float-btn" disabled={!chapter.next}
                        onClick={(e) => { e.stopPropagation(); chapter.next && navigateTo(chapter.next); }}
                        style={{ opacity: chapter.next ? 1 : 0.35 }} aria-label="Chapter berikutnya">
                        <IconChevRight />
                    </button>
                </div>
            </div>

            {/* Overlays */}
            {(showComments || showSpeedPanel) && <Backdrop onClick={() => { setShowComments(false); setShowSpeedPanel(false); }} />}
            {showSpeedPanel && (
                <ReaderPanel
                    speed={scrollSpeed}
                    onSpeedChange={setScrollSpeed}
                    onClose={() => setShowSpeedPanel(false)}
                />
            )}
            {showComments && <CommentPanel onClose={() => setShowComments(false)} chapterUrl={url || ''} chapterTitle={chapter?.title || mangaTitleParam || ''} />}
        </>
    );
}

export default function ChapterPage() {
    return (
        <Suspense fallback={
            <div className="flex flex-col flex-1 items-center justify-center min-h-screen bg-[#1B1A20]">
                <Loader2 className="w-12 h-12 animate-spin text-gray-300" />
            </div>
        }>
            <ChapterContent />
        </Suspense>
    );
}
