// Karakter pemain "Anak Hoodie Hijau": rambut cokelat acak-acakan, hoodie hijau, tas hitam, celana hitam, sepatu hitam-putih.
// Digambar dari referensi 4215.jpg. Kotak sprite tetap 20x30 piksel (kaki menapak di baris 29, titik tengah = kolom 10)
// jadi posisi joran, bayangan, & nama tidak bergeser. 4 arah: bawah (depan), atas (punggung), kiri (samping);
// kanan = kiri yang dicerminkan oleh pemanggil (drawPlayerRaw). Animasi jalan: kaki & tangan berayun bergantian,
// kaki terangkat tiap langkah, badan naik-turun (ub dari pemanggil).
// Warna bawaan = tampilan referensi; kalau pemain memilih warna lain di Lemari (kulit / rambut / baju / celana / sepatu / topi)
// bagian itu ikut berubah.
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

// Warna bawaan Lemari (PAL_PLAYER). Kalau masih ini, pakai warna asli referensi.
const DEF_HAIR = ['#5a3a28', '#6b4426'], DEF_SKIN = '#fbd5bb', DEF_SHIRT = '#2f6fd0', DEF_PANTS = '#2b4375', DEF_BOOT = '#6a4426';

interface Cols {
  hair: string; hairL: string; hairD: string;
  skin: string; skinD: string;
  hood: string; hoodL: string; hoodD: string; hoodDD: string;
  pants: string; pantsL: string; pantsD: string;
  boot: string; sole: string; toe: string;
  pack: string; packL: string; packD: string;
  eye: string; iris: string; white: string; mouth: string;
  acc: string | null;
}
const colCache = new WeakMap<Pal, Cols>();
function colorsFor(pal: Pal): Cols {
  const hit = colCache.get(pal);
  if (hit) return hit;
  const defHair = DEF_HAIR.includes(pal.hair);
  const hair = defHair ? '#683820' : pal.hair;
  const defSkin = pal.skin === DEF_SKIN;
  const defShirt = pal.shirt === DEF_SHIRT;
  const hood = defShirt ? '#3f5a2a' : pal.ltd ? darken(pal.shirt, 0.15) : pal.shirt;
  const hoodD = defShirt ? '#2a4119' : pal.shirtD;
  const defPants = pal.pants === DEF_PANTS;
  const pants = defPants ? '#17171d' : pal.pants;
  const defBoot = pal.boot === DEF_BOOT;
  const boot = defBoot ? '#17171d' : pal.boot;
  const c: Cols = {
    hair, hairL: lighten(hair, defHair ? 0.28 : 0.3), hairD: darken(hair, 0.35),
    skin: defSkin ? '#f8c8a0' : pal.skin, skinD: defSkin ? '#e2a67c' : pal.skinD,
    hood, hoodL: lighten(hood, 0.2), hoodD, hoodDD: darken(hood, 0.5),
    pants, pantsL: lighten(pants, defPants ? 0.12 : 0.18), pantsD: darken(pants, defPants ? 0.4 : 0.25),
    boot, sole: defBoot ? '#ececf2' : darken(boot, 0.5), toe: defBoot ? '#9a9aa8' : lighten(boot, 0.28),
    pack: '#17171d', packL: '#2f3039', packD: '#0d0d11',
    eye: '#2a1a14', iris: '#7a5238', white: '#ffffff', mouth: '#b0584a',
    acc: pal.ltd === 'night' ? '#35e6ff' : pal.ltd === 'flame' ? '#ff8a2a' : null,
  };
  colCache.set(pal, c);
  return c;
}

export function drawHmBody(ctx: CanvasRenderingContext2D, ox: number, oy: number, dir: Dir, moving: boolean, step: number, pal: Pal, armsUp: boolean, ub: number, _act = false) {
  const c = colorsFor(pal);
  const R = (x: number, y: number, w: number, h: number, col: string) => { ctx.fillStyle = col; ctx.fillRect(ox + x, oy + y, w, h); };
  const u = (x: number, y: number, w: number, h: number, col: string) => R(x, y + ub, w, h, col); // bagian atas ikut naik-turun
  // satu siklus langkah = 0.64 detik
  const th = moving ? (step * Math.PI * 2) / 0.64 : 0;
  const sn = moving ? Math.sin(th) : 0, cs = moving ? Math.cos(th) : 0;
  const lA = moving ? -Math.max(0, Math.round(cs * 1.6)) : 0;   // angkat kaki A
  const lB = moving ? -Math.max(0, Math.round(-cs * 1.6)) : 0;  // angkat kaki B
  const drawStr = c.acc || c.hoodDD;
  const hemCol = c.acc || c.hoodD;

  if (dir === 'down' || dir === 'up') {
    const front = dir === 'down';
    const al = moving ? Math.round(-sn * 2) : 0; // tangan kiri berlawanan dengan kaki kiri
    // ---- kaki ----
    R(5, 22, 4, 5 + lA, c.pants); R(11, 22, 4, 5 + lB, c.pants);
    R(5, 22, 1, 5 + lA, c.pantsL); R(14, 22, 1, 5 + lB, c.pantsD);
    R(8, 22, 1, 5 + lA, c.pantsD); R(11, 22, 1, 5 + lB, c.pantsD);
    R(4, 27 + lA, 5, 3, c.boot); R(11, 27 + lB, 5, 3, c.boot);
    R(4, 29 + lA, 5, 1, c.sole); R(11, 29 + lB, 5, 1, c.sole);
    if (front) { R(5, 28 + lA, 3, 1, c.toe); R(12, 28 + lB, 3, 1, c.toe); }
    else { R(4, 27 + lA, 5, 1, c.packL); R(11, 27 + lB, 5, 1, c.packL); }
    // ---- badan ----
    if (front) {
      u(2, 15, 1, 6, c.pack); u(17, 15, 1, 6, c.pack);            // tas menyembul di samping lengan
      u(5, 13, 10, 9, c.hood);
      u(5, 13, 1, 8, c.hoodL); u(14, 13, 1, 8, c.hoodD);
      u(5, 21, 10, 1, hemCol);
      u(5, 12, 3, 2, c.hoodD); u(12, 12, 3, 2, c.hoodD);            // tudung di bahu
      u(8, 13, 4, 1, c.skin); u(8, 14, 4, 1, c.skinD);              // leher
      u(6, 13, 1, 8, c.pack); u(13, 13, 1, 8, c.pack);              // tali tas
      u(8, 15, 1, 4, drawStr); u(11, 15, 1, 4, drawStr);            // tali hoodie
      u(7, 18, 6, 1, c.hoodDD); u(7, 19, 6, 2, c.hoodD);            // kantong
    } else {
      u(4, 13, 12, 8, c.pack);                                      // tas punggung
      u(4, 13, 12, 2, c.packL); u(4, 13, 1, 8, c.packL);
      u(6, 17, 8, 1, c.packL); u(6, 18, 8, 3, c.packD);             // kantong depan tas + resleting
      u(5, 12, 10, 1, c.hood); u(6, 11, 8, 1, c.hoodD);             // tudung di belakang leher
      u(4, 21, 12, 1, c.hood); u(4, 21, 12, 1, hemCol);
    }
    // ---- lengan ----
    if (armsUp) {
      const ax = front ? 3 : 2, bx = front ? 15 : 16;
      u(ax, -3, 2, 15, c.hood); u(bx, -3, 2, 15, c.hood);
      u(ax, -3, 1, 15, c.hoodL); u(bx + 1, -3, 1, 15, c.hoodD);
      u(ax, 8, 4, 4, c.hood); u(bx - 2, 8, 4, 4, c.hood);
      u(ax, -3, 2, 1, c.hoodD); u(bx, -3, 2, 1, c.hoodD);
      u(ax, -5, 2, 2, c.skin); u(bx, -5, 2, 2, c.skin);
    } else {
      const ax = front ? 3 : 2, bx = front ? 15 : 16;
      const aU = Math.round(al / 2);
      u(ax, 14 + aU, 2, 5, c.hood); u(bx, 14 - aU, 2, 5, c.hood);
      u(ax, 14 + aU, 1, 5, c.hoodL); u(bx + 1, 14 - aU, 1, 5, c.hoodD);
      u(ax, 19 + al, 2, 1, c.hoodD); u(bx, 19 - al, 2, 1, c.hoodD);
      u(ax, 20 + al, 2, 2, c.skin); u(bx, 20 - al, 2, 2, c.skin);
      u(ax, 21 + al, 2, 1, c.skinD); u(bx, 21 - al, 2, 1, c.skinD);
    }
    // ---- kepala ----
    if (front) {
      u(5, 6, 10, 7, c.skin);                                       // wajah
      u(5, 12, 10, 1, c.skinD);
      // rambut: duri di atas, poni, jambang
      u(6, 0, 3, 1, c.hair); u(11, 0, 3, 1, c.hair);
      u(5, 1, 10, 1, c.hair); u(4, 2, 12, 1, c.hair); u(4, 3, 12, 2, c.hair); u(4, 5, 12, 1, c.hair);
      u(7, 1, 3, 1, c.hairL); u(11, 2, 2, 1, c.hairL); u(5, 3, 2, 1, c.hairL);
      u(4, 6, 2, 5, c.hair); u(14, 6, 2, 5, c.hair);
      u(6, 6, 2, 1, c.hair); u(9, 6, 2, 1, c.hair); u(12, 6, 2, 1, c.hair);
      u(4, 10, 1, 1, c.hairD); u(15, 10, 1, 1, c.hairD); u(8, 4, 3, 1, c.hairD);
      // mata besar
      u(6, 7, 3, 1, c.hairD); u(11, 7, 3, 1, c.hairD);
      u(6, 8, 3, 3, c.eye); u(11, 8, 3, 3, c.eye);
      u(7, 9, 1, 1, c.iris); u(12, 9, 1, 1, c.iris);
      u(6, 8, 1, 1, c.white); u(11, 8, 1, 1, c.white);
      u(9, 10, 2, 1, c.skinD);                                      // hidung
      u(9, 11, 2, 1, c.mouth);
    } else {
      u(4, 1, 12, 10, c.hair);                                      // belakang kepala = semua rambut
      u(6, 0, 3, 1, c.hair); u(11, 0, 3, 1, c.hair); u(5, 0, 1, 1, c.hairD);
      u(5, 11, 2, 1, c.hair); u(9, 11, 2, 1, c.hair); u(13, 11, 2, 1, c.hair); // ujung rambut bergerigi
      u(7, 12, 6, 1, c.skin);                                       // tengkuk
      u(7, 2, 3, 1, c.hairL); u(11, 4, 2, 1, c.hairL); u(5, 5, 2, 1, c.hairL);
      u(9, 6, 2, 1, c.hairD); u(6, 8, 3, 1, c.hairD); u(12, 9, 2, 1, c.hairD); u(8, 3, 3, 1, c.hairD);
    }
    hat(u, pal, 4, 12);
    return;
  }

  // ===== SAMPING (menghadap kiri; kanan dicerminkan pemanggil) =====
  const sw = moving ? Math.round(sn * 3) : 0;
  // kaki belakang (B), digambar lebih gelap
  R(9 - sw, 22, 4, 5 + lB, c.pantsD);
  R(7 - sw, 27 + lB, 6, 3, darken(c.boot, 0.15)); R(7 - sw, 29 + lB, 6, 1, c.sole);
  // kaki depan (A)
  R(7 + sw, 22, 4, 5 + lA, c.pants); R(7 + sw, 22, 1, 5 + lA, c.pantsL);
  R(5 + sw, 27 + lA, 6, 3, c.boot); R(5 + sw, 29 + lA, 6, 1, c.sole); R(5 + sw, 28 + lA, 2, 1, c.toe);
  // tas punggung (di belakang badan = sisi kanan)
  u(12, 13, 7, 9, c.pack); u(12, 13, 7, 1, c.packL); u(18, 14, 1, 7, c.packD);
  u(15, 17, 3, 4, c.packD); u(15, 17, 3, 1, c.packL);
  // badan hoodie
  u(6, 13, 8, 9, c.hood);
  u(6, 13, 1, 8, c.hoodL); u(12, 13, 2, 8, c.hoodD);
  u(6, 21, 8, 1, hemCol);
  u(8, 12, 6, 2, c.hood); u(9, 12, 5, 1, c.hoodD);                 // tudung di belakang leher
  u(6, 12, 2, 1, c.skin);                                           // leher
  u(10, 13, 1, 7, c.pack);                                          // tali tas
  u(7, 14, 1, 4, drawStr);                                          // tali hoodie
  u(7, 18, 4, 1, c.hoodDD);
  // lengan (berayun berlawanan dengan kaki depan)
  if (armsUp) {
    u(3, -3, 2, 15, c.hood); u(15, -3, 2, 15, c.hood);
    u(3, -3, 1, 15, c.hoodL); u(16, -3, 1, 15, c.hoodD);
    u(3, 8, 4, 4, c.hood); u(13, 8, 4, 4, c.hood);
    u(3, -3, 2, 1, c.hoodD); u(15, -3, 2, 1, c.hoodD);
    u(3, -5, 2, 2, c.skin); u(15, -5, 2, 2, c.skin);
  } else {
    const ax = 8 - sw;
    u(ax, 14, 3, 5, c.hood); u(ax, 14, 1, 5, c.hoodL); u(ax + 2, 14, 1, 5, c.hoodD);
    u(ax, 19, 3, 1, c.hoodD);
    u(ax, 20, 3, 2, c.skin); u(ax, 21, 3, 1, c.skinD);
  }
  // kepala
  u(4, 6, 7, 7, c.skin);                                            // wajah
  u(4, 12, 7, 1, c.skinD);
  u(3, 9, 1, 2, c.skin);                                            // hidung mancung ke depan
  u(6, 0, 3, 1, c.hair); u(11, 0, 2, 1, c.hair);
  u(5, 1, 10, 1, c.hair); u(4, 2, 12, 1, c.hair); u(4, 3, 12, 2, c.hair); u(3, 4, 2, 2, c.hair);
  u(4, 5, 7, 2, c.hair);                                            // poni
  u(11, 6, 5, 5, c.hair); u(11, 11, 3, 1, c.hair);                  // rambut belakang
  u(7, 1, 3, 1, c.hairL); u(11, 2, 2, 1, c.hairL); u(5, 3, 2, 1, c.hairL);
  u(12, 8, 2, 1, c.hairD); u(14, 6, 1, 3, c.hairD); u(8, 4, 3, 1, c.hairD);
  u(9, 8, 2, 2, c.skin); u(10, 9, 1, 1, c.skinD);                   // telinga
  u(5, 7, 3, 1, c.hairD);                                           // alis
  u(5, 8, 1, 3, c.white); u(6, 8, 2, 3, c.eye); u(7, 9, 1, 1, c.iris); // mata besar
  u(5, 11, 2, 1, c.mouth);
  hat(u, pal, 4, 12);
}

function hat(u: (x: number, y: number, w: number, h: number, c: string) => void, pal: Pal, hx: number, hw: number) {
  if (pal.nohat) return;
  const hy = 0;
  if (pal.cap) {
    u(hx + 1, hy - 1, hw - 2, 5, pal.hat); u(hx, hy + 1, 1, 3, pal.hat); u(hx + hw - 1, hy + 1, 1, 3, pal.hat);
    u(hx, hy + 3, hw, 1, pal.band); u(hx + 3, hy - 1, 3, 1, lighten(pal.hat, 0.3)); u(hx, hy + 4, hw, 1, pal.hatD);
  } else {
    u(hx - 2, hy + 3, hw + 4, 2, pal.hat); u(hx - 2, hy + 4, hw + 4, 1, pal.hatD);
    u(hx + 2, hy - 2, hw - 4, 5, pal.hat); u(hx + 2, hy + 2, hw - 4, 1, pal.band); u(hx + 4, hy - 2, 3, 1, lighten(pal.hat, 0.35));
  }
}
