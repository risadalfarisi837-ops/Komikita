'use client';
import React from 'react';

// Daftar domain umum yang dianggap link (tanpa http pun tetap dihitung)
const TLD = 'com|net|org|id|io|app|co|me|xyz|link|site|online|info|biz|gl|ly|gg|tv|cc|ws|top|vip|shop|store|club|live|dev|page|my\\.id|vercel\\.app|web\\.id|co\\.id';
export const LINK_RE = new RegExp(
  '((?:https?:\\/\\/|www\\.)[^\\s]+|\\b(?:[a-z0-9-]+\\.)+(?:' + TLD + ')\\b(?:\\/[^\\s]*)?)',
  'gi'
);
const TEST_RE = new RegExp(LINK_RE.source, 'i');

export const hasLink = (t: string) => TEST_RE.test(t || '');
export const isDeveloper = (role?: string) => role === 'Developer';

// Pesan penolakan kalau non-developer coba kirim link
export const LINK_BLOCKED_MSG = 'Link nggak bisa dikirim. Cuma Developer yang boleh kirim link (anti penipuan).';

const toHref = (u: string) => (/^https?:\/\//i.test(u) ? u : 'https://' + u);

// Tampilkan teks dengan link berwarna biru & bisa diketuk
export function Linkify({ text, color = '#4DA3FF' }: { text: string; color?: string }) {
  const parts = String(text || '').split(LINK_RE);
  return (
    <>
      {parts.map((p, i) => {
        if (i % 2 === 0) return <React.Fragment key={i}>{p}</React.Fragment>;
        // buang tanda baca di ujung link
        const m = p.match(/^(.*?)([.,!?;:)\]]*)$/);
        const url = m ? m[1] : p, tail = m ? m[2] : '';
        return (
          <React.Fragment key={i}>
            <span
              role="link"
              onClick={(e) => { e.stopPropagation(); window.open(toHref(url), '_blank', 'noopener,noreferrer'); }}
              style={{ color, textDecoration: 'underline', cursor: 'pointer', wordBreak: 'break-all' }}
            >{url}</span>{tail}
          </React.Fragment>
        );
      })}
    </>
  );
}
