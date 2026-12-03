// Terrain pulau versi HD. Logika petak (jalan/tabrakan/mancing) tidak berubah: petak hanya dipakai sebagai
// "peta kasar", lalu tiap piksel dihitung ulang dari medan yang dihaluskan (garis pantai melengkung, bukan tangga).
import type { Tile } from './art';

export interface HDInput {
  w: number;
  h: number;
  tiles: Tile[][];
  pond: boolean[][];
  pier: [number, number][];
  plaza: Set<string>;
  seed: number;
}
export interface HDOut { terrain: HTMLCanvasElement; wash: HTMLCanvasElement; scale: number }

type RGB = [number, number, number];
const hx = (c: string): RGB => { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const mixc = (a: RGB, b: RGB, t: number, o: RGB) => { o[0] = a[0] + (b[0] - a[0]) * t; o[1] = a[1] + (b[1] - a[1]) * t; o[2] = a[2] + (b[2] - a[2]) * t; };
const cl = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const sstep = (a: number, b: number, v: number) => { const t = cl((v - a) / (b - a)); return t * t * (3 - 2 * t); };

function h2(x: number, y: number, s: number): number {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 982451653);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// noise yang bisa diulang (tileable), dibuat sekali lalu dibaca per piksel
function makeNoise(cell: number, cells: number, seed: number): { tex: Float32Array; side: number } {
  const side = cell * cells;
  const tex = new Float32Array(side * side);
  for (let y = 0; y < side; y++) {
    const cy = Math.floor(y / cell), fy = (y % cell) / cell, vy = fy * fy * (3 - 2 * fy);
    for (let x = 0; x < side; x++) {
      const cx = Math.floor(x / cell), fx = (x % cell) / cell, vx = fx * fx * (3 - 2 * fx);
      const a = h2(cx % cells, cy % cells, seed), b = h2((cx + 1) % cells, cy % cells, seed);
      const c = h2(cx % cells, (cy + 1) % cells, seed), d = h2((cx + 1) % cells, (cy + 1) % cells, seed);
      tex[y * side + x] = a + (b - a) * vx + (c - a) * vy + (a - b - c + d) * vx * vy;
    }
  }
  return { tex, side };
}

function gauss(src: Float32Array, W: number, H: number, sigma: number): Float32Array {
  const r = Math.max(1, Math.ceil(sigma * 3));
  const k: number[] = [];
  let sum = 0;
  for (let i = -r; i <= r; i++) { const v = Math.exp(-(i * i) / (2 * sigma * sigma)); k.push(v); sum += v; }
  for (let i = 0; i < k.length; i++) k[i] /= sum;
  const tmp = new Float32Array(W * H);
  const out = new Float32Array(W * H);
  // tepi peta dianggap kosong (0) supaya air di luar pulau tetap air
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let a = 0;
    for (let i = -r; i <= r; i++) { const xx = x + i; if (xx >= 0 && xx < W) a += src[y * W + xx] * k[i + r]; }
    tmp[y * W + x] = a;
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let a = 0;
    for (let i = -r; i <= r; i++) { const yy = y + i; if (yy >= 0 && yy < H) a += tmp[yy * W + x] * k[i + r]; }
    out[y * W + x] = a;
  }
  return out;
}

const C = {
  grass: hx('#5fa642'), grassD: hx('#468a38'), grassL: hx('#86c457'), grassDD: hx('#3b7a36'),
  sand: hx('#ead598'), sandD: hx('#d9bf7e'), sandL: hx('#f6e8b4'), sandWet: hx('#bf9c5c'),
  dirt: hx('#bd8a60'), dirtD: hx('#9a6846'), dirtL: hx('#d3a177'), dirtEdge: hx('#8a6240'), dirtHi: hx('#d9b184'),
  lake: hx('#3a8cbf'), lakeL: hx('#5eb3de'), lakeD: hx('#2f78ab'),
  foam: hx('#f2fcff'),
  stoneEdge: hx('#8f6f48'), seam: hx('#a68656'), seamD: hx('#76603e'),
};
const STONES = ['#ebcf94', '#dfc08a', '#d4b480', '#e9d4a4', '#dbc698'].map(hx);
const SEA_STOPS: [number, RGB][] = [
  [0, hx('#74d4ec')], [0.10, hx('#5fc5e5')], [0.24, hx('#4db3dd')], [0.40, hx('#3da0d4')], [0.60, hx('#2f89c6')], [1, hx('#2672b4')],
];
function seaColor(t: number, o: RGB) {
  for (let i = 1; i < SEA_STOPS.length; i++) {
    if (t <= SEA_STOPS[i][0]) { const a = SEA_STOPS[i - 1], b = SEA_STOPS[i]; mixc(a[1], b[1], (t - a[0]) / (b[0] - a[0]), o); return; }
  }
  const e = SEA_STOPS[SEA_STOPS.length - 1][1]; o[0] = e[0]; o[1] = e[1]; o[2] = e[2];
}

export function renderTerrainHD(inp: HDInput, T: number): HDOut {
  const { w, h, tiles, pond, pier, plaza, seed } = inp;
  const Wp = w * T, Hp = h * T;
  const terrain = document.createElement('canvas');
  terrain.width = Wp; terrain.height = Hp;
  const ctx = terrain.getContext('2d') as CanvasRenderingContext2D;

  // ---------- medan kasar per petak ----------
  const n = w * h;
  const iLand = new Float32Array(n), iLake = new Float32Array(n), iG = new Float32Array(n), iS = new Float32Array(n), iD = new Float32Array(n), iP = new Float32Array(n);
  const pierSet = new Set(pier.map(([x, y]) => x + ',' + y));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, t = tiles[y][x];
    if (t === 'sand') { iLand[i] = 1; iS[i] = 1; }
    else if (t === 'grass') { iLand[i] = 1; iG[i] = 1; }
    else if (t === 'dirt') { iLand[i] = 1; if (plaza.has(x + ',' + y)) iP[i] = 1; else iD[i] = 1; }
    else if (pond[y][x]) iLake[i] = 1; // danau (termasuk di bawah jembatan)
  }
  const SG = 0.62;
  const fL = gauss(iLand, w, h, SG), fK = gauss(iLake, w, h, SG);
  const fG = gauss(iG, w, h, 0.55), fS = gauss(iS, w, h, 0.55), fD = gauss(iD, w, h, 0.5), fP = gauss(iP, w, h, 0.5);
  const fLw = gauss(iLand, w, h, 2.3), fLl = gauss(iLand, w, h, 1.0);
  // padding 1 petak supaya sampling bilinear tidak perlu cek batas
  const PW = w + 2, PH = h + 2;
  const pad = (a: Float32Array) => { const o = new Float32Array(PW * PH); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) o[(y + 1) * PW + x + 1] = a[y * w + x]; return o; };
  const F = [fL, fK, fG, fS, fD, fP, fLw, fLl].map(pad);
  const [pL, pK, pG, pS, pD, pP, pLw, pLl] = F;

  // ---------- noise ----------
  const nLow = makeNoise(Math.round(T * 3.2), Math.ceil(520 / (T * 3.2)), seed + 11);
  const nMid = makeNoise(Math.round(T * 0.9), Math.ceil(480 / (T * 0.9)), seed + 23);
  const nStr = makeNoise(Math.round(T * 0.5), Math.ceil(480 / (T * 0.5)), seed + 37); // untuk guratan air (dipanjangkan)
  const rd = (nz: { tex: Float32Array; side: number }, x: number, y: number) => nz.tex[(y % nz.side) * nz.side + (x % nz.side)];

  // tabel bobot bilinear untuk posisi sub-piksel dalam satu petak
  const subX = new Float32Array(T), subY = new Float32Array(T);

  const sea: RGB = [0, 0, 0], tmp: RGB = [0, 0, 0], c1: RGB = [0, 0, 0], c2: RGB = [0, 0, 0];

  // bintik kotak-kotak ala pixel art: ukuran bintik ikut resolusi (T=16 -> 1px, T=32 -> 2px)
  const SP = Math.max(1, Math.round(T / 16));
  // warna daratan di satu piksel. kind: 0 rumput, 1 pasir, 2 tanah, 3 plaza
  const landColor = (kind: number, px: number, py: number, lo: number, mid: number, hi: number, o: RGB, wet: number) => {
    const cx = Math.floor(px / SP), cy = Math.floor(py / SP);
    const sq = h2(cx, cy, seed + 91);
    if (kind === 0) {
      mixc(C.grass, C.grassD, cl((0.5 - lo) * 2.0 + (0.5 - mid) * 0.9, 0, 0.9), o);
      if (lo > 0.58) mixc(o, C.grassL, cl((lo - 0.58) * 2.4, 0, 0.75), o);
      // bintik gelap / terang
      if (sq < 0.07) mixc(o, C.grassDD, 0.7, o);
      else if (sq < 0.12) mixc(o, C.grassD, 0.6, o);
      else if (sq > 0.955) mixc(o, C.grassL, 0.85, o);
      else if (sq > 0.915) mixc(o, C.grassL, 0.45, o);
      // helai kecil: piksel di atas bintik gelap dibuat terang
      else if (h2(cx, cy + 1, seed + 91) < 0.045) mixc(o, C.grassL, 0.6, o);
    } else if (kind === 1) {
      mixc(C.sand, C.sandD, cl((0.46 - lo) * 1.9, 0, 0.7), o);
      if (lo > 0.6) mixc(o, C.sandL, cl((lo - 0.6) * 2.2, 0, 0.75), o);
      // riak pasir tertiup angin
      const rip = Math.sin(py / (T * 0.2) + lo * 6 + px / (T * 1.7));
      if (rip > 0.92) mixc(o, C.sandD, 0.38, o);
      if (sq < 0.06) mixc(o, C.sandD, 0.8, o);
      else if (sq > 0.95) mixc(o, C.sandL, 0.9, o);
      if (wet > 0) mixc(o, C.sandWet, wet * 0.62, o);
    } else if (kind === 2) {
      mixc(C.dirt, C.dirtD, cl((0.46 - lo) * 1.9, 0, 0.75), o);
      if (lo > 0.58) mixc(o, C.dirtL, cl((lo - 0.58) * 2.2, 0, 0.75), o);
      if (sq < 0.08) mixc(o, C.dirtD, 0.85, o);
      else if (sq > 0.94) mixc(o, C.dirtHi, 0.8, o);
    }
    // butiran halus supaya tidak terlihat polos
    const j = (hi - 0.5) * 9;
    o[0] += j; o[1] += j; o[2] += j * 0.8;
  };

  const BAND = 128;
  for (let y0 = 0; y0 < Hp; y0 += BAND) {
    const bh = Math.min(BAND, Hp - y0);
    const img = ctx.createImageData(Wp, bh);
    const d = img.data;
    for (let by = 0; by < bh; by++) {
      const py = y0 + by;
      const fy = (py + 0.5) / T - 0.5;
      const iy = Math.floor(fy);
      const wy = fy - iy;
      const r0 = (iy + 1) * PW, r1 = r0 + PW;
      for (let px = 0; px < Wp; px++) {
        const fx = (px + 0.5) / T - 0.5;
        const ix = Math.floor(fx);
        const wx = fx - ix;
        const a = r0 + ix + 1, b = a + 1, c = r1 + ix + 1, e = c + 1;
        const w00 = (1 - wx) * (1 - wy), w10 = wx * (1 - wy), w01 = (1 - wx) * wy, w11 = wx * wy;
        const vL = pL[a] * w00 + pL[b] * w10 + pL[c] * w01 + pL[e] * w11;
        const vK = pK[a] * w00 + pK[b] * w10 + pK[c] * w01 + pK[e] * w11;
        const vS = 1 - vL - vK; // laut

        const nl = rd(nLow, px, py), nm = rd(nMid, px, py), hh = h2(px, py, seed + 5);
        // tepi organik: noise menggeser batas antar kelas
        const wob = (nm - 0.5) * 0.10 + (nl - 0.5) * 0.10;
        const eL = vL + wob, eK = vK - wob * 0.5, eS = vS - wob * 0.5;
        let R = 0, G = 0, B = 0;

        const isLand = eL >= eK && eL >= eS;
        if (isLand) {
          // ----- daratan: pilih bahan -----
          const vG = pG[a] * w00 + pG[b] * w10 + pG[c] * w01 + pG[e] * w11;
          const vSa = pS[a] * w00 + pS[b] * w10 + pS[c] * w01 + pS[e] * w11;
          const vD = pD[a] * w00 + pD[b] * w10 + pD[c] * w01 + pD[e] * w11;
          const vP = pP[a] * w00 + pP[b] * w10 + pP[c] * w01 + pP[e] * w11;
          const wob2 = (nm - 0.5) * 0.18 + (nl - 0.5) * 0.12;
          const eG = vG + wob2, eSa = vSa - wob2 * 0.6, eD = vD - wob2 * 0.4, eP = vP;
          let kind = 0, best = eG;
          if (eSa > best) { kind = 1; best = eSa; }
          if (eD > best) { kind = 2; best = eD; }
          if (eP > best) { kind = 3; best = eP; }

          // jarak ke pantai (sisi darat): 0 di garis pantai, makin besar makin ke dalam
          const dShore = Math.min(eL - eS, eL - eK);
          let wet = 0;
          if (dShore < 0.34 && !(kind === 0 && dShore > 0.2)) wet = 1 - dShore / 0.34;
          if (kind === 3) {
            // plaza batu bulat (voronoi): batu ~1 petak, nat gelap jelas, sorotan kiri-atas dan bayangan kanan-bawah
            const CELL = Math.max(10, Math.round(T * 0.95));
            const gx = Math.floor(px / CELL), gy = Math.floor(py / CELL);
            let d1 = 1e9, d2 = 1e9, bid = 0, cx1 = 0, cy1 = 0;
            for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
              const cgx = gx + ox, cgy = gy + oy;
              const fx2 = (cgx + 0.2 + 0.6 * h2(cgx, cgy, seed + 31)) * CELL;
              const fy2 = (cgy + 0.2 + 0.6 * h2(cgx, cgy, seed + 57)) * CELL;
              const dd = Math.hypot(px + 0.5 - fx2, py + 0.5 - fy2);
              if (dd < d1) { d2 = d1; d1 = dd; bid = (cgx * 73856093) ^ (cgy * 19349663); cx1 = fx2; cy1 = fy2; } else if (dd < d2) d2 = dd;
            }
            const hv = h2(bid & 1023, (bid >> 10) & 1023, seed + 3);
            const st = STONES[Math.floor(hv * STONES.length) % STONES.length];
            const seam = d2 - d1;
            const lwid = Math.max(1.3, T * 0.07);
            const tone = (hv - 0.5) * 10;
            c1[0] = st[0] + tone; c1[1] = st[1] + tone; c1[2] = st[2] + tone * 0.9;
            const edgeF = 1 - cl(seam / (CELL * 0.42), 0, 1);
            const sh = cl(((cx1 - (px + 0.5)) * 0.55 + (cy1 - (py + 0.5)) * 0.8) / (CELL * 0.5), -1, 1);
            const add = sh * 20 * edgeF;
            c1[0] += add; c1[1] += add; c1[2] += add * 0.85;
            if (hh > 0.93) { c1[0] += 6; c1[1] += 6; c1[2] += 5; } else if (hh < 0.07) { c1[0] -= 8; c1[1] -= 8; c1[2] -= 7; }
            if (seam < lwid) mixc(c1, C.seamD, cl(1 - seam / lwid, 0, 1) * 0.92, c1);
            if (best < 0.55) mixc(c1, C.stoneEdge, cl((0.55 - best) * 5, 0, 1), c1);
            R = c1[0]; G = c1[1]; B = c1[2];
          } else {
            landColor(kind, px, py, nl, nm, hh, c1, wet);
            // tepi jalan tanah: garis gelap tipis + sorotan terang di luar
            if (kind === 2) {
              if (best < 0.58) mixc(c1, C.dirtEdge, cl((0.58 - best) * 6, 0, 0.9), c1);
              else if (best < 0.64) mixc(c1, C.dirtHi, 0.25, c1);
            }
            R = c1[0]; G = c1[1]; B = c1[2];
          }
          // antialias garis pantai: campur ke warna laut/danau di dekat batas
          const edge = Math.min(eL - eS, eL - eK);
          if (edge < 0.012) {
            const t = 1 - edge / 0.012;
            if (eS >= eK) { seaColor(0, sea); } else { sea[0] = C.lakeL[0]; sea[1] = C.lakeL[1]; sea[2] = C.lakeL[2]; }
            R += (sea[0] - R) * t * 0.5; G += (sea[1] - G) * t * 0.5; B += (sea[2] - B) * t * 0.5;
          }
        } else if (eK >= eS) {
          // ----- danau -----
          const lw = pLl[a] * w00 + pLl[b] * w10 + pLl[c] * w01 + pLl[e] * w11; // dekat tepi = tinggi
          const t = cl(lw * 1.7 - 0.12, 0, 1);
          mixc(C.lake, C.lakeL, t * 0.95, c1);
          mixc(c1, C.lakeD, cl((nl - 0.55) * 1.4, 0, 0.35), c1);
          const streak = rd(nStr, Math.floor(px / 2.6), py);
          if (streak > 0.74) mixc(c1, C.lakeL, 0.28, c1);
          const edge = eK - Math.max(eL, eS);
          if (edge < 0.05) { // tepian danau: bayangan rumput tipis
            mixc(c1, C.grassDD, cl(1 - edge / 0.05, 0, 1) * 0.28, c1);
          }
          R = c1[0]; G = c1[1]; B = c1[2];
        } else {
          // ----- laut: gradasi dangkal -> dalam + guratan ombak + buih pantai -----
          const lw = pLw[a] * w00 + pLw[b] * w10 + pLw[c] * w01 + pLw[e] * w11;
          const t = cl((0.5 - lw) / 0.5 + (nl - 0.5) * 0.06, 0, 1);
          seaColor(t, sea);
          const streak = rd(nStr, Math.floor(px / 3.2), py);
          if (streak > 0.72) mixc(sea, [255, 255, 255], 0.07 + t * 0.03, sea);
          else if (streak < 0.2 && t > 0.3) mixc(sea, [8, 40, 100], 0.07, sea);
          const dSea = Math.min(eS - eL, 1);
          // gradasi pasir basah tembus ke air di tepi pantai
          const nearC = eS - eL; // 0 di garis pantai
          if (nearC < 0.09) mixc(sea, [200, 235, 240], cl(1 - nearC / 0.09, 0, 1) * 0.35, sea);
          // buih: garis putih putus-putus tepat di luar pantai + gelombang kedua tipis
          if (nearC < 0.045) {
            const br = 0.55 + 0.45 * nm;
            if (hh < br + 0.25) mixc(sea, C.foam, cl(0.92 * (1 - nearC / 0.045), 0, 0.92), sea);
          } else if (nearC > 0.085 && nearC < 0.115 && nm > 0.5) {
            mixc(sea, C.foam, 0.3 * (1 - Math.abs(nearC - 0.1) / 0.015), sea);
          }
          void dSea;
          R = sea[0]; G = sea[1]; B = sea[2];
        }
        const o = (by * Wp + px) * 4;
        d[o] = R; d[o + 1] = G; d[o + 2] = B; d[o + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, y0);
  }
  void subX; void subY; void tmp; void c2; void pierSet;

  // ---------- hiasan per petak: rumpun rumput, bunga, pasir basah, kerikil, teratai ----------
  const px = (v: number) => Math.round(v * T);
  const dot = (x: number, y: number, ww: number, hh2: number, col: string) => { ctx.fillStyle = col; ctx.fillRect(px(x), px(y), Math.max(1, Math.round(ww * T)), Math.max(1, Math.round(hh2 * T))); };
  const isT = (x: number, y: number, ty: Tile) => x >= 0 && y >= 0 && x < w && y < h && tiles[y][x] === ty;
  for (let ty = 0; ty < h; ty++) {
    for (let tx = 0; tx < w; tx++) {
      const t = tiles[ty][tx];
      const X = tx, Y = ty; // koordinat dalam petak (dikali T saat menggambar)
      const rr = mulberry(seed * 7919 + ty * 131 + tx * 17);
      const nearPond = (ax: number, ay: number) => ax >= 0 && ay >= 0 && ax < w && ay < h && pond[ay][ax] && tiles[ay][ax] !== 'plank';
      const pondNb = nearPond(tx - 1, ty) || nearPond(tx + 1, ty) || nearPond(tx, ty - 1) || nearPond(tx, ty + 1);
      const reed = (rx: number, ry: number) => {
        // alang-alang: batang hijau + kepala cokelat
        const hgt = 0.5 + rr() * 0.4;
        dot(rx, ry - hgt, 0.05, hgt, rr() < 0.5 ? '#3f8f3d' : '#2f7432');
        dot(rx - 0.015, ry - hgt - 0.12, 0.085, 0.2, '#7b4a2b');
        dot(rx - 0.015, ry - hgt - 0.12, 0.03, 0.12, '#a86e43');
        dot(rx - 0.09, ry - hgt * 0.45, 0.1, 0.05, '#4a9a42');
      };
      if (t === 'grass') {
        // rumpun rumput (3 helai), lebih padat
        const nTuft = rr() < 0.9 ? 1 + (rr() < 0.5 ? 1 : 0) + (rr() < 0.2 ? 1 : 0) : 0;
        for (let k = 0; k < nTuft; k++) {
          const gx = X + 0.15 + rr() * 0.7, gy = Y + 0.25 + rr() * 0.6;
          const col = rr() < 0.5 ? '#3d8438' : '#4f9a42';
          dot(gx, gy, 0.07, 0.16, col); dot(gx - 0.09, gy + 0.04, 0.07, 0.12, col); dot(gx + 0.09, gy + 0.04, 0.07, 0.12, col);
          dot(gx, gy - 0.05, 0.05, 0.08, '#8fd06a');
        }
        // semanggi: tiga bintik terang
        if (rr() < 0.18) { const sx = X + 0.2 + rr() * 0.6, sy = Y + 0.3 + rr() * 0.5; dot(sx, sy, 0.07, 0.07, '#9fd873'); dot(sx + 0.09, sy + 0.03, 0.07, 0.07, '#9fd873'); dot(sx + 0.04, sy - 0.06, 0.07, 0.07, '#b6e68a'); }
        // batu kecil di rumput
        if (rr() < 0.03) { const sx = X + 0.25 + rr() * 0.5, sy = Y + 0.35 + rr() * 0.4; dot(sx, sy + 0.08, 0.2, 0.06, '#3d7a38'); dot(sx, sy, 0.18, 0.1, '#a8a8a0'); dot(sx + 0.02, sy - 0.02, 0.07, 0.04, '#d6d6cc'); }
        // padang bunga: kumpulan bunga per blok 3x3 petak
        const meadow = h2(Math.floor(tx / 3), Math.floor(ty / 3), seed + 201) < 0.3;
        const nFl = rr() < (meadow ? 0.8 : 0.12) ? (meadow && rr() < 0.5 ? 2 : 1) : 0;
        for (let k = 0; k < nFl; k++) {
          const cols = meadow ? ['#ff9ec8', '#ffffff', '#fff6a0', '#ff7fb0'] : ['#fff6a0', '#ff9ec8', '#ffffff', '#ffb36b'];
          const c = cols[Math.floor(rr() * cols.length)];
          const fx = X + 0.2 + rr() * 0.6, fy = Y + 0.25 + rr() * 0.5;
          dot(fx, fy + 0.07, 0.05, 0.14, '#3a7f3e');
          dot(fx - 0.1, fy - 0.01, 0.1, 0.09, c); dot(fx + 0.1, fy - 0.01, 0.1, 0.09, c);
          dot(fx - 0.01, fy - 0.1, 0.09, 0.1, c); dot(fx - 0.01, fy + 0.07, 0.09, 0.1, c);
          dot(fx - 0.02, fy - 0.02, 0.1, 0.1, '#f5c542');
        }
        if (pondNb && rr() < 0.55) { reed(X + 0.2 + rr() * 0.3, Y + 0.95); if (rr() < 0.7) reed(X + 0.6 + rr() * 0.3, Y + 0.9); }
      } else if (t === 'sand') {
        if (rr() < 0.09) { const kx = X + 0.2 + rr() * 0.6, ky = Y + 0.25 + rr() * 0.55; dot(kx, ky - 0.05, 0.14, 0.06, '#e8e0cb'); dot(kx, ky + 0.01, 0.14, 0.07, '#b9ad92'); dot(kx, ky + 0.08, 0.14, 0.05, '#8f846c'); }
        else if (rr() < 0.05) { dot(X + 0.35, Y + 0.45, 0.14, 0.06, '#ffffff'); dot(X + 0.4, Y + 0.52, 0.06, 0.06, '#f1b6c8'); }
        else if (rr() < 0.05) { const kx = X + 0.25 + rr() * 0.5, ky = Y + 0.3 + rr() * 0.5; dot(kx, ky, 0.14, 0.1, '#f2c9b8'); dot(kx + 0.02, ky - 0.03, 0.08, 0.05, '#fbe3d6'); dot(kx, ky + 0.08, 0.14, 0.04, '#c99a86'); }
        // rumput kering di dekat rumput
        if ((isT(tx - 1, ty, 'grass') || isT(tx + 1, ty, 'grass') || isT(tx, ty - 1, 'grass') || isT(tx, ty + 1, 'grass')) && rr() < 0.3) {
          const gx = X + 0.2 + rr() * 0.6, gy = Y + 0.4 + rr() * 0.5;
          dot(gx, gy, 0.06, 0.16, '#b9a45a'); dot(gx - 0.08, gy + 0.05, 0.06, 0.11, '#a8934a'); dot(gx + 0.08, gy + 0.05, 0.06, 0.11, '#a8934a');
        }
        // batu kecil di pantai
        if (rr() < 0.07 && (isT(tx - 1, ty, 'deep') || isT(tx + 1, ty, 'deep') || isT(tx, ty - 1, 'deep') || isT(tx, ty + 1, 'deep') || isT(tx - 1, ty, 'shallow') || isT(tx + 1, ty, 'shallow') || isT(tx, ty - 1, 'shallow') || isT(tx, ty + 1, 'shallow'))) {
          const kx = X + 0.2 + rr() * 0.6, ky = Y + 0.3 + rr() * 0.5;
          dot(kx, ky + 0.09, 0.22, 0.06, '#b8a67a'); dot(kx, ky, 0.2, 0.11, '#9a9a92'); dot(kx + 0.02, ky - 0.02, 0.08, 0.05, '#cfcfc6');
        }
        if (pondNb && rr() < 0.55) { reed(X + 0.2 + rr() * 0.3, Y + 0.95); if (rr() < 0.7) reed(X + 0.6 + rr() * 0.3, Y + 0.9); }
      } else if (t === 'dirt' && !plaza.has(tx + ',' + ty)) {
        if (rr() < 0.55) { const qx = X + 0.15 + rr() * 0.7, qy = Y + 0.15 + rr() * 0.7; dot(qx, qy, 0.13, 0.06, '#dcc9a6'); dot(qx, qy + 0.06, 0.13, 0.06, '#7a5a38'); }
        if (rr() < 0.25 && (isT(tx - 1, ty, 'grass') || isT(tx + 1, ty, 'grass') || isT(tx, ty - 1, 'grass') || isT(tx, ty + 1, 'grass'))) {
          const gx = X + (isT(tx - 1, ty, 'grass') ? 0.08 : isT(tx + 1, ty, 'grass') ? 0.85 : 0.2 + rr() * 0.6), gy = Y + (isT(tx, ty - 1, 'grass') ? 0.18 : isT(tx, ty + 1, 'grass') ? 0.85 : 0.3 + rr() * 0.4);
          dot(gx, gy, 0.07, 0.15, '#4a9440'); dot(gx - 0.08, gy + 0.04, 0.07, 0.11, '#3d8438'); dot(gx + 0.08, gy + 0.04, 0.07, 0.11, '#5aa84a');
        }
      } else if ((t === 'deep' || t === 'shallow') && pond[ty][tx] && !isT(tx, ty, 'plank')) {
        if (rr() < 0.3) {
          // daun teratai
          const lx = X + 0.25 + rr() * 0.5, ly = Y + 0.3 + rr() * 0.4;
          ctx.fillStyle = '#3f9d55'; ctx.beginPath(); ctx.ellipse(lx * T, ly * T, 0.24 * T, 0.16 * T, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#2f8545'; ctx.beginPath(); ctx.ellipse(lx * T, (ly + 0.03) * T, 0.18 * T, 0.09 * T, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#3a8cbf'; ctx.fillRect(Math.round((lx + 0.1) * T), Math.round((ly - 0.04) * T), Math.max(1, Math.round(0.1 * T)), Math.max(1, Math.round(0.06 * T)));
          if (rr() < 0.5) { ctx.fillStyle = '#ffb7d5'; ctx.beginPath(); ctx.arc((lx - 0.04) * T, (ly - 0.04) * T, 0.07 * T, 0, Math.PI * 2); ctx.fill(); }
        }
      }
    }
  }

  // ---------- dermaga & jembatan (papan kayu HD) ----------
  const isP = (x: number, y: number) => pierSet.has(x + ',' + y);
  for (const [tx, ty] of pier) {
    const vertical = isP(tx, ty - 1) || isP(tx, ty + 1); // arah jalan ke atas/bawah -> papan melintang
    const X = tx * T, Y = ty * T;
    // bayangan di air
    ctx.fillStyle = 'rgba(0,30,60,0.22)';
    if (!isP(tx, ty + 1)) ctx.fillRect(X, Y + T, T, Math.max(2, Math.round(T * 0.22)));
    if (!isP(tx + 1, ty)) ctx.fillRect(X + T, Y + Math.round(T * 0.12), Math.max(2, Math.round(T * 0.18)), T);
  }
  for (const [tx, ty] of pier) {
    const vertical = isP(tx, ty - 1) || isP(tx, ty + 1);
    const X = tx * T, Y = ty * T;
    const g = ctx.createLinearGradient(X, Y, X, Y + T);
    g.addColorStop(0, '#bf8850'); g.addColorStop(1, '#a8703a');
    ctx.fillStyle = g; ctx.fillRect(X, Y, T, T);
    const n = 4; // jumlah papan per petak
    for (let i = 0; i < n; i++) {
      const bt = Math.round((i * T) / n), bt2 = Math.round(((i + 1) * T) / n);
      const shade = h2(tx * 7 + i, ty * 11 + (vertical ? 0 : 3), seed + 71);
      ctx.fillStyle = shade < 0.33 ? '#c99660' : shade < 0.66 ? '#b98349' : '#c18d55';
      if (vertical) ctx.fillRect(X, Y + bt, T, Math.max(1, bt2 - bt - 1)); else ctx.fillRect(X + bt, Y, Math.max(1, bt2 - bt - 1), T);
      ctx.fillStyle = '#8a5a2e';
      if (vertical) ctx.fillRect(X, Y + bt2 - 1, T, 1); else ctx.fillRect(X + bt2 - 1, Y, 1, T);
      ctx.fillStyle = '#d9a86c';
      if (vertical) ctx.fillRect(X, Y + bt, T, 1); else ctx.fillRect(X + bt, Y, 1, T);
    }
    // pinggiran dermaga + tiang
    ctx.fillStyle = '#6b4423';
    if (vertical) {
      if (!isP(tx - 1, ty)) ctx.fillRect(X, Y, Math.max(2, Math.round(T * 0.14)), T);
      if (!isP(tx + 1, ty)) ctx.fillRect(X + T - Math.max(2, Math.round(T * 0.14)), Y, Math.max(2, Math.round(T * 0.14)), T);
    } else {
      if (!isP(tx, ty - 1)) ctx.fillRect(X, Y, T, Math.max(2, Math.round(T * 0.14)));
      if (!isP(tx, ty + 1)) ctx.fillRect(X, Y + T - Math.max(2, Math.round(T * 0.14)), T, Math.max(2, Math.round(T * 0.14)));
    }
    ctx.fillStyle = '#4f321a';
    const ps = Math.max(3, Math.round(T * 0.26));
    if (vertical) {
      if (!isP(tx - 1, ty) && ty % 2 === 0) ctx.fillRect(X - Math.round(ps * 0.4), Y + Math.round(T * 0.3), ps, ps);
      if (!isP(tx + 1, ty) && ty % 2 === 0) ctx.fillRect(X + T - Math.round(ps * 0.6), Y + Math.round(T * 0.3), ps, ps);
    } else {
      if (!isP(tx, ty - 1) && tx % 2 === 0) ctx.fillRect(X + Math.round(T * 0.3), Y - Math.round(ps * 0.4), ps, ps);
      if (!isP(tx, ty + 1) && tx % 2 === 0) ctx.fillRect(X + Math.round(T * 0.3), Y + T - Math.round(ps * 0.6), ps, ps);
    }
  }

  // ---------- lapisan "ombak" lembut (resolusi kecil, dipakai mesin dengan alpha berdenyut) ----------
  const wash = document.createElement('canvas');
  const WS = 4; // piksel per petak
  wash.width = w * WS; wash.height = h * WS;
  const wc = wash.getContext('2d') as CanvasRenderingContext2D;
  const wi = wc.createImageData(wash.width, wash.height);
  for (let y = 0; y < wash.height; y++) {
    const fy = (y + 0.5) / WS - 0.5, iy = Math.floor(fy), wy = fy - iy;
    for (let x = 0; x < wash.width; x++) {
      const fx = (x + 0.5) / WS - 0.5, ix = Math.floor(fx), wx = fx - ix;
      const a = (iy + 1) * PW + ix + 1, b = a + 1, c = a + PW, e = c + 1;
      const vL = pL[a] * (1 - wx) * (1 - wy) + pL[b] * wx * (1 - wy) + pL[c] * (1 - wx) * wy + pL[e] * wx * wy;
      const vK = pK[a] * (1 - wx) * (1 - wy) + pK[b] * wx * (1 - wy) + pK[c] * (1 - wx) * wy + pK[e] * wx * wy;
      const sea2 = 1 - vL - vK;
      const near = sea2 - vL; // >0 di laut, 0 di garis pantai
      const o = (y * wash.width + x) * 4;
      const al = near > 0 && near < 0.5 ? sstep(0.5, 0.06, near) : 0;
      wi.data[o] = 236; wi.data[o + 1] = 250; wi.data[o + 2] = 255; wi.data[o + 3] = Math.round(al * 190);
    }
  }
  wc.putImageData(wi, 0, 0);

  return { terrain, wash, scale: T };
}

function mulberry(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
