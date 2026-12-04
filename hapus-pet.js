// Hapus fitur Pet (tile KomikStore, tombol profil, halaman /komikstore/pet, PetArt).
// Jalankan dari root repo:  node hapus-pet.js
const fs = require('fs');
const rd = (p) => fs.readFileSync(p, 'utf8');
const wr = (p, s) => fs.writeFileSync(p, s);
let fail = 0;
const must = (ok, msg) => { console.log((ok ? 'OK:    ' : 'GAGAL: ') + msg); if (!ok) fail++; };

// 1. app/komikstore/page.tsx
let p = 'app/komikstore/page.tsx', s = rd(p), n;
n = s.length;
const i = s.indexOf('const PetArt = memo(');
if (i >= 0) { const j = s.indexOf('\n});\n', i); if (j > 0) s = s.slice(0, i) + s.slice(j + 5).replace(/^\n/, ''); }
must(!s.includes('const PetArt'), 'komponen PetArt dihapus');
s = s.replace(/const ART_PET = <PetArt \/>;\n/, '');
s = s.replace(/\n?\s*pet: \(\) => router\.push\('\/komikstore\/pet'\),/, '');
s = s.replace(/[ \t]*<Diamond [^\n]*title="Pet"[^\n]*\n\n?/, '');
must(!/PetArt|ART_PET|nav\.pet|komikstore\/pet|title="Pet"/.test(s), 'tile Pet di KomikStore dihapus');
wr(p, s);

// 2. app/user/page.tsx
p = 'app/user/page.tsx'; s = rd(p);
s = s.replace('import { Users, PawPrint, Camera, BookOpen }', 'import { Users, Camera, BookOpen }');
s = s.replace(/[ \t]*<Link href="\/komikstore\/pet"[\s\S]*?<\/Link>\n/, '');
must(!/PawPrint|komikstore\/pet/.test(s), 'tombol Kelola Pet di profil dihapus');
wr(p, s);

// 3. BottomNav
p = 'components/BottomNav.tsx'; s = rd(p);
s = s.replace(" || pathname.startsWith('/komikstore/pet')", '');
must(!s.includes('komikstore/pet'), 'BottomNav dibersihkan');
wr(p, s);

// 4. hapus file
fs.rmSync('app/komikstore/pet', { recursive: true, force: true });
fs.rmSync('components/PetArt.tsx', { force: true });
must(!fs.existsSync('app/komikstore/pet') && !fs.existsSync('components/PetArt.tsx'), 'folder & file pet dihapus');

console.log(fail ? '\nAda yang gagal, kirim output ini ke Claude.' : '\nSelesai. Lanjut: git add . && git commit -m "hapus pet" && git push origin main');
