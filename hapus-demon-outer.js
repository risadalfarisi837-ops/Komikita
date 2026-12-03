// Hapus jalur "Demon" (Imp, Demon King, dst) dan pangkat "Outer Disciple".
// Inner Disciple jadi pangkat paling bawah (mulai dari 0 poin).
// Jalankan dari root repo:  node hapus-demon-outer.js
// Genre manga "Demon" (search/schedule/mangadex) sengaja TIDAK disentuh.
const fs = require('fs');
const rd = (p) => fs.readFileSync(p, 'utf8');
const wr = (p, s) => fs.writeFileSync(p, s);
let fail = 0;
const must = (ok, msg) => { console.log((ok ? 'OK:    ' : 'GAGAL: ') + msg); if (!ok) fail++; };
const rep = (s, a, b) => (typeof a === 'string' ? s.split(a).join(b) : s.replace(a, b));

// 1. lib/season.ts
let p = 'lib/season.ts', s = rd(p);
s = rep(s, "'Murim' | 'Noble' | 'Demon'", "'Murim' | 'Noble'");
s = rep(s, /^.*name: 'Outer Disciple'.*\n/m, '');
s = rep(s, /^.*name: 'Imp',.*\n/m, '');
s = rep(s, /^.*name: 'Demon King',.*\n/m, '');
s = rep(s, /(name: 'Inner Disciple', min: )300(,\s+track: 'Murim', bg: '#0F6B55', ch: )25(,\s+streak: )3(,\s+night: )8/, '$10$20$30$40');
must(!/Demon|Outer Disciple|'Imp'/.test(s) && /name: 'Inner Disciple', min: 0,/.test(s), 'season.ts bersih');
wr(p, s);

// 2. lib/lencana.ts
p = 'lib/lencana.ts'; s = rd(p);
s = rep(s, "'Noble' | 'Murim' | 'Demon'", "'Noble' | 'Murim'");
s = rep(s, ", Demon: '#8A1F34' }", ' }');
s = rep(s, /^  Demon: \['Imp'.*\n/m, '');
s = rep(s, "'Outer Disciple', 'Inner Disciple'", "'Inner Disciple'");
s = rep(s, "['Noble', 'Murim', 'Demon']", "['Noble', 'Murim']");
s = rep(s, /^  Demon: \{ first: 'Imp'.*\n/m, '');
s = rep(s, "first: 'Outer Disciple'", "first: 'Inner Disciple'");
s = rep(s, "l.name === 'Outer Disciple'", "l.name === 'Inner Disciple'");
s = rep(s, ', Demon: 11', '');
s = rep(s, '3 jalur × 10 tingkat', '2 jalur');
must(!/Demon|Outer Disciple|'Imp'/.test(s), 'lencana.ts bersih');
wr(p, s);

// 3. components/LencanaBadge.tsx
p = 'components/LencanaBadge.tsx'; s = rd(p);
s = rep(s, /^  Demon: 'M50 10.*\n/m, '');
s = rep(s, /^\s*case 'Demon:\d+':.*\n/gm, '');
s = rep(s, /\n    : l\.track === 'Murim' \? (<g>[\s\S]*?<\/g>)\n    : <g><path d="M34 30l8 10h16[\s\S]*?<\/g>;/, '\n    : $1;');
s = rep(s, /^\s*\{l\.track === 'Demon' &&.*\n/m, '');
must(!/Demon/.test(s) && !/M34 30l8 10h16/.test(s), 'LencanaBadge.tsx bersih');
wr(p, s);

// 4. app/favorites/page.tsx
p = 'app/favorites/page.tsx'; s = rd(p);
s = rep(s, /  \{\n    key: 'demon',[\s\S]*?\n  \},\n/, '');
s = rep(s, /^  if \(level >= 10000\) return TRACKS\[3\];\n/m, '');
s = rep(s, /^    : <g>/m, '    : <g>'); // no-op pengaman
must(!/key: 'demon'|TRACKS\[3\]|Demon Court/.test(s), 'favorites/page.tsx bersih');
wr(p, s);

// 5. app/profile/page.tsx
p = 'app/profile/page.tsx'; s = rd(p);
s = rep(s, /^\s*\{t === 'Demon' &&.*\n/m, '');
must(!/t === 'Demon'/.test(s), 'profile/page.tsx bersih');
wr(p, s);

console.log(fail ? '\nAda yang gagal, kirim output ini ke Claude.' : '\nSelesai. Lanjut: git add . && git commit -m "hapus demon & outer disciple" && git push origin main');
