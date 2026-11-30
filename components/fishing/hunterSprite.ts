// Karakter pemain gaya "Pemburu Rambut Perak" (rambut putih, jubah hitam, tunik biru tua, bros merah).
// Sprite 29x31 piksel, digambar dari referensi 4166.jpg. Kaki menapak di baris terakhir; titik tengah kaki = kolom 10
// supaya posisi joran, bayangan, & nama tidak bergeser. Warna default = tampilan referensi; kalau pemain memilih warna lain
// di Lemari (kulit / rambut / baju / topi), bagian itu ikut berubah warna.
import type { Pal, Dir } from './art';

function mixHex(a: string, b: string, t: number): string {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const ch = (s: number) => {
    const ca = (pa >> s) & 255, cb = (pb >> s) & 255;
    return Math.round(ca + (cb - ca) * t);
  };
  return '#' + [16, 8, 0].map((s) => ch(s).toString(16).padStart(2, '0')).join('');
}
const lighten = (c: string, t: number) => mixHex(c, '#ffffff', t);
const darken = (c: string, t: number) => mixHex(c, '#000000', t);

// Sprite menghadap KIRI. Tiap karakter = indeks warna di COLS, '.' = kosong.
const ROWS: string[] = [
  '.........44444...............',
  '........4455544..............',
  '......5445555444.............',
  '.....55545555444.............',
  '.....55554455444.............',
  '.....55aaaa555a4.............',
  '.....55aaac155444............',
  '.....554666a55404............',
  '.....554666a558800...........',
  '.....5.40000552224...........',
  '.....5.000005522220..........',
  '......0011000822228..........',
  '.....000300005888891.........',
  '......03333333991111111......',
  '......033333330011111111.....',
  '......d333333000e1111111.....',
  '.....00333330000ff1111111....',
  '....1001111100000gg111111....',
  '..011103373330000gi0111111...',
  '11111003773333000fif011111...',
  '.110.007ee333300gig00111111..',
  '..1..037ee733300ggg00111111..',
  '....007eee7397700g0011110111.',
  '....00eeeee7eee0000001110011.',
  '....00888e0e8890000001100011.',
  '....002280082289000000100001.',
  '....0.0890002299000000100001.',
  '.......2200009990000000000001',
  '.......229.000229.00000..0001',
  '......882..0008299..........1',
  '.....8889....8889............'
];
const COLS: Record<string, string> = {
  '0': '#000000',
  '1': '#222035',
  '2': '#afb3bf',
  '3': '#2f3d60',
  '4': '#cac7da',
  '5': '#fffffb',
  '6': '#ffe3c9',
  '7': '#b9a470',
  '8': '#8b9383',
  '9': '#404951',
  'a': '#e0b8aa',
  'c': '#3a1c27',
  'd': '#ae675b',
  'e': '#2d3b42',
  'f': '#5f151c',
  'g': '#de2841',
  'i': '#ef1f44',
};
const SW = 29, SH = 31;
const LEG = 10;          // kolom tengah kaki (sprite menghadap kiri)
const LEG_ROW = 25;      // mulai baris kaki (di bawahnya kaki ikut melangkah)
const LEG_SPLIT = 11;    // kolom pemisah kaki depan / belakang

// Gabungkan piksel sewarna di satu baris jadi satu persegi panjang (jauh lebih sedikit fillRect)
interface Run { x: number; y: number; w: number; c: string; leg: 0 | 1 | 2 }
const RUNS: Run[] = [];
for (let y = 0; y < SH; y++) {
  let x = 0;
  while (x < SW) {
    const c = ROWS[y][x];
    if (c === '.') { x++; continue; }
    let w = 1;
    while (x + w < SW && ROWS[y][x + w] === c && !(y >= LEG_ROW && x + w === LEG_SPLIT)) w++;
    RUNS.push({ x, y, w, c, leg: y < LEG_ROW ? 0 : x < LEG_SPLIT ? 1 : 2 });
    x += w;
  }
}

// ---- Versi HD: sprite yang sama diperhalus 2x (Scale2x/EPX) supaya diagonal & lengkungan tidak bergerigi, tampilan tetap sama ----
// Dipakai kalau kanvas karakter beresolusi 2x (lihat drawPlayer di art.ts); kalau tidak, pakai sprite 1x lama.
let HR = 1;
export function setHiRes(k: number) { HR = k; }
const SW2 = SW * 2, SH2 = SH * 2;
const ROWS2: string[] = (() => {
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= SW || y >= SH ? '.' : ROWS[y][x] || '.');
  const out: string[][] = Array.from({ length: SH2 }, () => new Array(SW2).fill('.'));
  for (let y = 0; y < SH; y++) {
    for (let x = 0; x < SW; x++) {
      const P = at(x, y), A = at(x, y - 1), B = at(x + 1, y), C = at(x - 1, y), D = at(x, y + 1);
      let p1 = P, p2 = P, p3 = P, p4 = P;
      if (C === A && C !== D && A !== B) p1 = A;
      if (A === B && A !== C && B !== D) p2 = B;
      if (D === C && D !== B && C !== A) p3 = C;
      if (B === D && B !== A && D !== C) p4 = D;
      out[y * 2][x * 2] = p1; out[y * 2][x * 2 + 1] = p2;
      out[y * 2 + 1][x * 2] = p3; out[y * 2 + 1][x * 2 + 1] = p4;
    }
  }
  return out.map((r) => r.join(''));
})();
const LEG_ROW2 = LEG_ROW * 2, LEG_SPLIT2 = LEG_SPLIT * 2;
const RUNS2: Run[] = [];
for (let y = 0; y < SH2; y++) {
  let x = 0;
  while (x < SW2) {
    const c = ROWS2[y][x];
    if (c === '.') { x++; continue; }
    let w = 1;
    while (x + w < SW2 && ROWS2[y][x + w] === c && !(y >= LEG_ROW2 && x + w === LEG_SPLIT2)) w++;
    RUNS2.push({ x, y, w, c, leg: y < LEG_ROW2 ? 0 : x < LEG_SPLIT2 ? 1 : 2 });
    x += w;
  }
}

// Warna bawaan Lemari (kalau masih ini, pakai warna asli referensi)
const DEF_HAIR = ['#5a3a28', '#6b4426'], DEF_SKIN = '#fbd5bb', DEF_SHIRT = '#2f6fd0';
const palCache = new WeakMap<Pal, Record<string, string>>();
function colorsFor(pal: Pal): Record<string, string> {
  const hit = palCache.get(pal);
  if (hit) return hit;
  const m: Record<string, string> = { ...COLS };
  if (!DEF_HAIR.includes(pal.hair)) {
    m['5'] = lighten(pal.hair, 0.18);
    m['4'] = darken(pal.hair, 0.08);
  }
  if (pal.skin !== DEF_SKIN) {
    m['6'] = pal.skin; m['b'] = pal.skin;
    m['a'] = pal.skinD; m['d'] = darken(pal.skinD, 0.12);
  }
  if (pal.ltd) {
    m['3'] = darken(pal.shirt, 0.15);
    m['7'] = pal.ltd === 'night' ? '#35e6ff' : '#ff8a2a';
  } else if (pal.shirt !== DEF_SHIRT) {
    m['3'] = darken(pal.shirt, 0.35);
  }
  palCache.set(pal, m);
  return m;
}

export function drawHunterBody(ctx: CanvasRenderingContext2D, ox: number, oy: number, dir: Dir, moving: boolean, step: number, pal: Pal, armsUp: boolean, ub: number) {
  const cols = colorsFor(pal);
  // kiri/kanan: menghadap samping (kanan dicerminkan oleh pemanggil); atas/bawah: menghadap kanan (arah asli referensi)
  const mirror = dir === 'left' || dir === 'right';
  const left = ox + 10 - (mirror ? LEG : SW - 1 - LEG);
  const top = oy + 30 - SH;
  const th = moving ? (step * Math.PI * 2) / 0.64 : 0;
  const cs = moving ? Math.cos(th) : 0;
  const liftA = moving ? Math.max(0, Math.round(cs * 1.2)) : 0;
  const liftB = moving ? Math.max(0, Math.round(-cs * 1.2)) : 0;
  const px = (rx: number, ry: number, w: number, h: number, c: string) => { ctx.fillStyle = c; ctx.fillRect(left + rx, top + ry, w, h); };
  const sx = (x: number, w: number) => (mirror ? x : SW - x - w);

  if (HR > 1) {
    // gerakan halus: badan condong & goyang pelan (kepala paling jauh, kaki tetap), kaki mengayun depan-belakang dari pinggul
    // dan terangkat mulus, semua dikuantisasi ke 1/2 piksel supaya tetap tajam
    const q = (v: number) => Math.round(v * 2) / 2;
    const sn = moving ? Math.sin(th) : 0;
    const now = performance.now() / 1000;
    const sway = moving ? sn * 0.7 : Math.sin(now * 1.3) * 0.35;
    const swing = mirror ? sn * 1.6 : 0;
    const dirSign = mirror ? 1 : -1;
    const hA = moving ? Math.max(0, cs) * 1.6 : 0, hB = moving ? Math.max(0, -cs) * 1.6 : 0;
    for (const r of RUNS2) {
      let dx = 0, dy = 0;
      if (r.leg === 0) {
        dx = sway * ((LEG_ROW2 - r.y) / LEG_ROW2) * dirSign;
        dy = ub;
      } else {
        const t = (r.y - LEG_ROW2 + 1) / (SH2 - LEG_ROW2);
        const front = r.leg === 1 ? (mirror ? 1 : -1) : (mirror ? -1 : 1);
        dx = swing * front * t * dirSign;
        dy = -(r.leg === 1 ? (mirror ? hA : hB) : (mirror ? hB : hA));
      }
      const x2 = mirror ? r.x : SW2 - r.x - r.w;
      ctx.fillStyle = cols[r.c];
      ctx.fillRect(left + x2 / 2 + q(dx), top + r.y / 2 + q(dy), r.w / 2, 0.5);
    }
  } else
  for (const r of RUNS) {
    const lift = r.leg === 1 ? (mirror ? liftA : liftB) : r.leg === 2 ? (mirror ? liftB : liftA) : 0;
    const dy = r.leg === 0 ? ub : -lift;
    px(sx(r.x, r.w), r.y + dy, r.w, 1, cols[r.c]);
  }

  // tangan terangkat (ikan didapat)
  if (armsUp) {
    const sl = darken(pal.shirt === DEF_SHIRT ? '#2f3d60' : pal.shirt, 0.2);
    px(2, -4 + ub, 2, 16, cols['1']); px(2, -5 + ub, 2, 2, pal.skin);
    px(25, -4 + ub, 2, 16, cols['1']); px(25, -5 + ub, 2, 2, pal.skin);
    px(2, 8 + ub, 4, 3, sl); px(23, 8 + ub, 4, 3, sl);
  }

  // topi (rambut perak tetap kelihatan di bawah topi)
  if (!pal.nohat) {
    const hx = sx(4, 15), hw = 15;                           // lebar kepala + rambut
    const hy = ub;
    if (pal.cap) {
      px(hx + 1, hy - 1, hw - 2, 5, pal.hat); px(hx, hy + 1, 1, 3, pal.hat); px(hx + hw - 1, hy + 1, 1, 3, pal.hat);
      px(hx, hy + 3, hw, 1, pal.band); px(hx + 3, hy - 1, 3, 1, lighten(pal.hat, 0.3)); px(hx, hy + 4, hw, 1, pal.hatD);
    } else {
      px(hx - 2, hy + 3, hw + 4, 2, pal.hat); px(hx - 2, hy + 4, hw + 4, 1, pal.hatD);
      px(hx + 2, hy - 2, hw - 4, 5, pal.hat); px(hx + 2, hy + 2, hw - 4, 1, pal.band); px(hx + 4, hy - 2, 3, 1, lighten(pal.hat, 0.35));
    }
  }
}
