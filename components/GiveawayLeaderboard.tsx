"use client";
import "../app/glass.css";
import { memo, ReactNode } from "react";

export type LbEntry = {
  uid: string;          // contoh "#0003"
  name: string;
  avatar?: string;
  level?: string;       // contoh "Lv. 12"
  levelColor?: string;  // warna chip level (opsional)
  days: number;
  verified?: boolean;
};

type Props = {
  entries: LbEntry[];                                   // sudah urut dari rank 1
  me?: (LbEntry & { rank: number }) | null;             // bar peringkat sendiri (opsional)
  onBack?: () => void;
  /** Pasang AvatarWithBorder punyamu di sini. size = px. */
  renderAvatar?: (e: LbEntry, size: number) => ReactNode;
};

const fmt = (n: number) => n.toLocaleString("id-ID");

const Avatar = ({ e, size, render }: { e: LbEntry; size: number; render?: Props["renderAvatar"] }) =>
  render ? <>{render(e, size)}</> : e.avatar ? <img src={e.avatar} alt="" loading="lazy" decoding="async" /> : null;

const Check = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="#38bdf8" aria-label="verified">
    <path d="M12 2l2.4 2 3.1-.2 1 2.9 2.7 1.6-.9 3 .9 3-2.7 1.6-1 2.9-3.1-.2L12 22l-2.4-2-3.1.2-1-2.9L2.8 15.7l.9-3-.9-3 2.7-1.6 1-2.9 3.1.2z" />
    <path d="M8 12.2l2.7 2.7L16 9.5" stroke="#fff" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

function Podium({ e, place, render }: { e?: LbEntry; place: 1 | 2 | 3; render?: Props["renderAvatar"] }) {
  if (!e) return <div />;
  const size = place === 1 ? 96 : 72;
  const tint = place === 1 ? "kg-glass-gold" : "";
  return (
    <div className={`lb-pcol p${place}`}>
      {place === 1 && <div className="lb-crown">👑</div>}
      <div className={`lb-av s${place}`}>
        <Avatar e={e} size={size} render={render} />
      </div>
      <div className="lb-name">{e.name}</div>
      <div className="lb-uid">{e.uid}</div>
      <div className="lb-days">{fmt(e.days)}<small>hari</small></div>
      <div className={`lb-step kg-glass ${tint}`}>{place}</div>
    </div>
  );
}

const Row = memo(function Row({ e, rank, render }: { e: LbEntry; rank: number; render?: Props["renderAvatar"] }) {
  return (
    <div className="lb-row kg-glass">
      <div className="lb-rank">{rank}</div>
      <div className="lb-rav"><Avatar e={e} size={52} render={render} /></div>
      <div className="lb-rmid">
        <div className="lb-rname"><span>{e.name}</span>{e.verified && <Check />}</div>
        <div className="lb-meta">
          {e.level && <span className="lb-lv" style={{ background: e.levelColor || "rgba(59,130,246,.45)" }}>{e.level}</span>}
          <span>{e.uid}</span>
        </div>
      </div>
      <div className="lb-rdays">{fmt(e.days)}<small>hari</small></div>
    </div>
  );
});

export default function GiveawayLeaderboard({ entries, me, onBack, renderAvatar }: Props) {
  const [a, b, c] = entries;
  const rest = entries.slice(3);
  return (
    <div className="lb-page kg-bg">
      <div className="lb-top">
        <button className="lb-back kg-glass" onClick={onBack} aria-label="Kembali">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 5l-7 7 7 7" /></svg>
        </button>
        <div>
          <div className="lb-title">Orang Orang Baik</div>
          <div className="lb-sub">Donatur giveaway sepanjang masa</div>
        </div>
      </div>

      <div className="lb-hero kg-glass">
        <div className="lb-hero-head">
          <b>The Big 3</b>
          <span className="lb-chip kg-glass-soft">Sepanjang masa</span>
        </div>
        <div className="lb-podium">
          <Podium e={b} place={2} render={renderAvatar} />
          <Podium e={a} place={1} render={renderAvatar} />
          <Podium e={c} place={3} render={renderAvatar} />
        </div>
      </div>

      {rest.length > 0 && (
        <>
          <div className="lb-h2"><b>Top Donatur Giveaway</b><span>4–{entries.length}</span></div>
          <div className="lb-list">
            {rest.map((e, i) => <Row key={e.uid + i} e={e} rank={i + 4} render={renderAvatar} />)}
          </div>
        </>
      )}

      {me && (
        <div className="lb-me kg-glass kg-glass-blue">
          <div className="lb-rank">{me.rank}</div>
          <div className="lb-rav" style={{ width: 44, height: 44 }}><Avatar e={me} size={44} render={renderAvatar} /></div>
          <div className="lb-rmid"><div className="lb-rname"><span>{me.name}</span></div></div>
          <div className="lb-rdays">{fmt(me.days)}<small>hari</small></div>
        </div>
      )}
    </div>
  );
}
