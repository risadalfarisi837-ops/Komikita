// Overlay Baju Limited untuk karakter hmSprite (grid 26x48). Baju limited dulu cuma ganti warna; sekarang bentuknya ikut digambar
// (armor, jubah + api, jas kurir + pita + kado) sesuai ikon di Lemari/Toko. Koordinat = koordinat sprite ASLI (samping menghadap KANAN);
// pemanggil (build di hmSprite.ts) yang mencerminkan kalau perlu. Fungsi ini murni (tanpa canvas) jadi gampang dites.
export type LtdKey = 'night' | 'flame' | 'kado';
export type LKind = 'down' | 'up' | 'side';
export interface LPx { x: number; y: number; c: string }

const OL = '#07090f';
const SKIN_CH = 'skbnm';

export function limitedPixels(ltd: LtdKey, kind: LKind, rows: string[]): LPx[] {
  const out = new Map<string, LPx>();
  const set = (x: number, y: number, c: string) => { if (x >= 0 && x < 26 && y >= 0 && y < 48) out.set(x + ',' + y, { x, y, c }); };
  const rect = (x: number, y: number, w: number, h: number, c: string) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) set(x + i, y + j, c); };
  const ch = (x: number, y: number) => rows[y]?.[x] ?? '.';
  const side = kind === 'side';

  // ---- 1) isi badan: semua piksel "isi" (bukan garis tepi 0/1, bukan tangan telanjang) diganti warna baju ----
  const y0 = 22, y1 = ltd === 'kado' ? 35 : 34;
  const fill = (f: (x: number, y: number, c0: string) => string | null) => {
    for (let y = y0; y <= y1; y++) for (let x = 0; x < 26; x++) {
      const c0 = ch(x, y);
      if (c0 === '.' || c0 === '0' || c0 === '1') continue;
      if (y >= 30 && SKIN_CH.includes(c0) && (side ? x <= 13 && y >= 31 : x <= 6 || x >= 20)) continue; // tangan tetap
      const c = f(x, y, c0);
      if (c) set(x, y, c);
    }
  };
  // rentang badan per baris (buat posisi hiasan di sisi samping)
  const span = (y: number): [number, number] => {
    let a = 99, b = -1;
    for (let x = 0; x < 26; x++) { const c0 = ch(x, y); if (c0 !== '.') { a = Math.min(a, x); b = Math.max(b, x); } }
    return [a, b];
  };

  if (ltd === 'night') {
    const A = '#1b2030', B = '#2a3352', D = '#121624', C = '#35e6ff', CL = '#b9f7ff';
    fill((x, y) => ((x + y) % 5 === 0 ? D : (x * 3 + y) % 7 === 0 ? B : A));
    if (kind === 'down') {
      // bahu (pauldron) + duri
      for (let y = 22; y <= 24; y++) for (let x = 5; x <= 9; x++) if (ch(x, y) !== '.' && ch(x, y) !== '0') set(x, y, y === 22 ? C : B);
      for (let y = 22; y <= 24; y++) for (let x = 16; x <= 21; x++) if (ch(x, y) !== '.' && ch(x, y) !== '0') set(x, y, y === 22 ? C : B);
      set(7, 21, OL); set(6, 20, OL); set(5, 19, OL); set(6, 21, B); set(7, 20, B);
      set(18, 21, OL); set(19, 20, OL); set(20, 19, OL); set(18, 20, B); set(19, 21, B);
      // garis cahaya cyan di sisi dada + inti bercahaya (salib kecil)
      for (let y = 25; y <= 32; y++) { set(10, y, C); set(16, y, C); }
      for (let y = 25; y <= 31; y++) set(13, y, y === 28 ? CL : CL);
      rect(11, 28, 5, 1, CL); set(12, 27, C); set(14, 27, C); set(12, 29, C); set(14, 29, C);
      rect(5, 30, 4, 1, C); rect(17, 30, 4, 1, C);          // manset cyan
      rect(10, 34, 8, 1, C);                                  // sabuk bercahaya
    } else if (kind === 'up') {
      for (let y = 22; y <= 24; y++) for (let x = 5; x <= 9; x++) if (ch(x, y) !== '.' && ch(x, y) !== '0') set(x, y, y === 22 ? C : B);
      for (let y = 22; y <= 24; y++) for (let x = 16; x <= 21; x++) if (ch(x, y) !== '.' && ch(x, y) !== '0') set(x, y, y === 22 ? C : B);
      set(7, 21, OL); set(6, 20, OL); set(5, 19, OL); set(6, 21, B); set(7, 20, B);
      set(18, 21, OL); set(19, 20, OL); set(20, 19, OL); set(18, 20, B); set(19, 21, B);
      for (let y = 25; y <= 33; y++) { set(12, y, C); set(13, y, C); }   // tulang punggung bercahaya
      rect(9, 27, 8, 1, C); rect(10, 30, 6, 1, C);
      rect(5, 30, 4, 1, C); rect(17, 30, 4, 1, C);
    } else {
      // samping (menghadap kanan): bahu + duri, garis cyan di dada, inti bercahaya
      for (let y = 22; y <= 25; y++) { const [a] = span(y); for (let x = a + 1; x <= a + 5; x++) if (ch(x, y) !== '0' && ch(x, y) !== '.') set(x, y, y === 22 ? C : B); }
      set(8, 21, OL); set(7, 20, OL); set(6, 19, OL); set(7, 21, B); set(8, 20, B);
      for (let y = 25; y <= 32; y++) { const [, b] = span(y); set(b - 3, y, C); }
      rect(11, 27, 5, 1, CL); for (let y = 25; y <= 30; y++) set(13, y, CL);
      for (let y = 29; y <= 32; y++) { const [a] = span(y); set(a + 1, y, C); }
      rect(9, 34, 9, 1, C);
    }
  }

  if (ltd === 'flame') {
    const W = '#f4f1ea', WS = '#d9d4c6', WD = '#b9b3a2', N = '#2d3550', G1 = '#7d9a56', G2 = '#566e3a', O1 = '#ff8a2a', O2 = '#ffd23a', R = '#e2491f', RD = '#a52c14';
    // badan = jubah putih; lengan bawah (manset) navy
    fill((x, y) => ((x * 2 + y) % 9 === 0 ? WS : W));
    const cuff = (y: number) => y >= 31;
    if (kind === 'down' || kind === 'up') {
      for (let y = 31; y <= 33; y++) for (let x = 0; x < 26; x++) if ((x <= 8 || x >= 17) && out.has(x + ',' + y)) set(x, y, N);
      if (kind === 'down') {
        // pelat dada hijau zaitun (kotak-kotak) + cahaya api di tengah
        for (let y = 24; y <= 31; y++) for (let x = 10; x <= 15; x++) set(x, y, (x + y) % 2 ? G1 : G2);
        rect(10, 24, 6, 1, N); rect(12, 22, 2, 2, O1); set(12, 22, O2);
        set(12, 31, O2); set(13, 32, O1); set(12, 33, O2); set(13, 30, O2);
        rect(11, 34, 4, 1, N);
      } else {
        // punggung: lambang api di jubah
        const fl = ['...O..', '..OO..', '.ORRO.', '.ORYRO', 'ORRYRO', 'ORYYRO', '.ORRO.'];
        fl.forEach((r, j) => [...r].forEach((k, i) => { if (k !== '.') set(10 + i, 24 + j, k === 'O' ? RD : k === 'R' ? O1 : O2); }));
      }
      // jubah menjuntai: rok lebar + lidah api di ujungnya (menutupi paha, kaki tetap terlihat di bawahnya)
      for (let y = 35; y <= 40; y++) {
        const grow = y - 35;
        const xa = 5 - Math.min(grow, 3), xb = 20 + Math.min(grow, 3);
        for (let x = xa; x <= xb; x++) {
          const edge = x === xa || x === xb;
          set(x, y, edge ? OL : x === xa + 1 || x === xb - 1 ? WS : W);
        }
      }
      for (let x = 2; x <= 23; x++) {
        const t = (x % 3);
        set(x, 41, OL);
        set(x, 42, t === 0 ? O2 : t === 1 ? O1 : R);
        if (t !== 2) set(x, 43, t === 0 ? O1 : R);
        if (t === 0) set(x, 44, RD);
      }
    } else {
      // samping: lengan navy, panel dada hijau, jubah mengibas ke belakang (kiri) + rok berujung api
      for (let y = 22; y <= 33; y++) for (let x = 0; x < 26; x++) if (ch(x, y) === '1' && x > 6) set(x, y, WD);
      for (let y = 31; y <= 33; y++) for (let x = 0; x <= 13; x++) if (out.has(x + ',' + y)) set(x, y, N);
      for (let y = 24; y <= 31; y++) { const [, b] = span(y); for (let x = b - 5; x <= b - 2; x++) if (ch(x, y) !== '0') set(x, y, (x + y) % 2 ? G1 : G2); }
      set(15, 27, O2); set(15, 28, O1);
      for (let y = 23; y <= 38; y++) {
        const [a] = span(Math.min(y, 33));
        const back = Math.max(1, a - 3 - Math.floor((y - 23) / 4));
        for (let x = back; x < a; x++) if (ch(x, y) === '.') set(x, y, x === back ? OL : x === a - 1 ? WS : W);
      }
      for (let y = 35; y <= 40; y++) {
        const xa = 6 - Math.min(y - 35, 3), xb = 21 + Math.min(y - 35, 2);
        for (let x = xa; x <= xb; x++) if (y < 37 || ch(x, y) === '.' || ch(x, y) === '0' || ch(x, y) === '1' || ch(x, y) === '2' || ch(x, y) === '3') set(x, y, x === xa || x === xb ? OL : W);
      }
      for (let x = 1; x <= 24; x++) { const t = x % 3; set(x, 41, OL); set(x, 42, t === 0 ? O2 : t === 1 ? O1 : R); if (t !== 2) set(x, 43, t === 0 ? O1 : R); }
    }
    void cuff; void WD;
  }

  if (ltd === 'kado') {
    const R = '#c62a2a', RS = '#9a1c1c', RL = '#e04848', F = '#f6eee0', FG = '#b8bccc', GR = '#1f6b4a', GL = '#35a06c', Y = '#ffd23a', YD = '#d99a1a', BR = '#5a3a28', BR2 = '#7a5238', BR3 = '#94704c';
    fill((x, y) => ((x + y) % 5 === 0 ? RS : (x * 2 + y) % 7 === 0 ? RL : R));
    // bulu putih: kerah, manset lengan, ujung jas
    const fur = (x: number, y: number) => ((x + y) % 2 ? F : FG);
    if (kind === 'down' || kind === 'up') {
      for (let x = 0; x < 26; x++) {
        if (out.has(x + ',34') || out.has(x + ',35')) { set(x, 34, fur(x, 34)); set(x, 35, fur(x, 35)); }
        for (const y of [31, 32]) if (out.has(x + ',' + y) && (x <= 8 || x >= 17)) set(x, y, fur(x, y));
      }
      for (let x = 8; x <= 17; x++) if (out.has(x + ',22')) set(x, 22, fur(x, 22));
      // pita hijau menyilang dada + simpul kuning
      for (let i = 0; i < 9; i++) { const x = kind === 'down' ? 9 + i : 16 - i, y = 23 + i; set(x, y, GR); set(x + 1, y, GL); set(x + (kind === 'down' ? 2 : -1), y, GR); }
      if (kind === 'down') {
        // kado di pinggang kiri: kotak hijau + pita kuning
        rect(2, 29, 7, 6, GR); rect(2, 29, 7, 1, GL); rect(2, 29, 1, 6, OL); rect(8, 29, 1, 6, OL); rect(2, 34, 7, 1, OL); rect(2, 28, 7, 1, OL);
        rect(5, 29, 1, 6, Y); rect(2, 31, 7, 1, Y); set(4, 28, Y); set(6, 28, Y); set(5, 28, YD);
      } else {
        rect(10, 28, 6, 1, FG); // tali karung kecil di punggung
      }
      // celana & sepatu cokelat
      for (let y = 37; y <= 47; y++) for (let x = 0; x < 26; x++) { const c0 = ch(x, y); if (c0 === '1') set(x, y, BR); else if (c0 === '2') set(x, y, BR2); else if (c0 === '3') set(x, y, BR3); }
    } else {
      for (let x = 0; x < 26; x++) { if (out.has(x + ',34') || out.has(x + ',35')) { set(x, 34, fur(x, 34)); set(x, 35, fur(x, 35)); } }
      for (let y = 31; y <= 32; y++) for (let x = 0; x <= 13; x++) if (out.has(x + ',' + y)) set(x, y, fur(x, y));
      for (let i = 0; i < 9; i++) { const [a, b] = span(24 + i); const x = Math.round(a + 2 + (i * (b - a - 6)) / 8); set(x, 24 + i, GR); set(x + 1, 24 + i, GL); }
      const [, b] = span(22); for (let x = b - 8; x <= b - 2; x++) if (out.has(x + ',22')) set(x, 22, fur(x, 22));
      // kado di depan (tangan)
      rect(15, 30, 7, 6, GR); rect(15, 30, 7, 1, GL); rect(15, 29, 7, 1, OL); rect(15, 36, 7, 1, OL); rect(14, 30, 1, 6, OL); rect(22, 30, 1, 6, OL);
      rect(18, 30, 1, 6, Y); rect(15, 32, 7, 1, Y); set(17, 29, Y); set(19, 29, Y);
      for (let y = 37; y <= 47; y++) for (let x = 0; x < 26; x++) { const c0 = ch(x, y); if (c0 === '1') set(x, y, BR); else if (c0 === '2') set(x, y, BR2); else if (c0 === '3') set(x, y, BR3); }
    }
  }

  return [...out.values()];
}
