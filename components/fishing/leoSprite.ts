// Karakter pemain gaya "Adventurer Leo": rambut cokelat acak-acakan, tunik biru, ikat pinggang, pedang di pinggang.
// Kotak sprite tetap 20x30 piksel (kaki menapak di baris 29), jadi posisi joran, bayangan, & nama tidak bergeser.
// Warna ikut Pal (kulit, rambut, baju, celana, sepatu, topi) supaya Lemari tetap berfungsi.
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

export function drawLeoBody(ctx: CanvasRenderingContext2D, ox: number, oy: number, dir: Dir, moving: boolean, step: number, pal: Pal, armsUp: boolean, ub: number) {
  const R = (x: number, y: number, w: number, h: number, c: string) => { ctx.fillStyle = c; ctx.fillRect(ox + x, oy + y, w, h); };
  const o = R;                                                       // bagian bawah (kaki)
  const u = (x: number, y: number, w: number, h: number, c: string) => R(x, y + ub, w, h, c); // bagian atas ikut naik-turun
  const th = moving ? (step * Math.PI * 2) / 0.64 : 0;
  const sn = moving ? Math.sin(th) : 0, cs = moving ? Math.cos(th) : 0;

  const hair = pal.hair, hairL = lighten(hair, 0.3), hairD = darken(hair, 0.28);
  const skin = pal.skin, skinD = pal.skinD, skinL = lighten(skin, 0.3);
  const sh = pal.shirt, shL = lighten(sh, 0.25), shD = pal.shirtD, shDD = darken(sh, 0.5);
  const top = pal.top || '#f3e8d0';
  const pants = pal.pants, pantsL = lighten(pants, 0.2), pantsD = darken(pants, 0.25);
  const boot = pal.boot, bootL = lighten(boot, 0.28), bootD = darken(boot, 0.25), sole = darken(boot, 0.6);
  const packD = '#5e3a20';
  const steel = '#dbe5f0', steelD = '#8fa0b5', scab = '#4a2e1a', gold = '#e8c15a';
  const eye = '#1d1d2b', white = '#ffffff', mouth = '#b0584a';

  if (dir === 'down' || dir === 'up') {
    const lf = moving ? -Math.max(0, Math.round(cs * 1.5)) : 0, rf = moving ? -Math.max(0, Math.round(-cs * 1.5)) : 0;
    const al = moving ? Math.round(-sn * 1.5) : 0;
    const front = dir === 'down';
    // kaki
    o(6, 22, 3, 5 + lf, pants); o(11, 22, 3, 5 + rf, pants);
    o(6, 22, 1, 5 + lf, pantsL); o(13, 22, 1, 5 + rf, pantsD); o(8, 22, 1, 5 + lf, pantsD); o(11, 22, 1, 5 + rf, pantsD);
    o(5, 27 + lf, 4, 3, boot); o(11, 27 + rf, 4, 3, boot);
    o(5, 27 + lf, 4, 1, bootL); o(11, 27 + rf, 4, 1, bootL);
    o(5, 29 + lf, 4, 1, sole); o(11, 29 + rf, 4, 1, sole);
    o(8, 28 + lf, 1, 1, bootD); o(11, 28 + rf, 1, 1, bootD);
    // pedang di pinggang kanan (sarung + gagang)
    if (front) {
      u(15, 20, 2, 1, gold); u(16, 19, 1, 1, packD);
      u(15, 21, 2, 6, scab); u(15, 21, 1, 6, packD); u(16, 26, 1, 1, steelD);
    } else {
      u(15, 19, 2, 1, packD); u(14, 20, 3, 1, gold);
    }
    // badan + tunik
    if (!front) {
      u(5, 12, 10, 8, sh);                                    // punggung baju polos (tanpa tas)
      u(5, 12, 10, 1, shL); u(5, 12, 1, 8, shL); u(14, 12, 1, 8, shD);
      u(8, 12, 4, 1, top);                                    // kerah belakang
    } else {
      u(5, 12, 10, 8, sh);
      u(5, 12, 10, 1, shL); u(5, 12, 1, 8, shL); u(14, 12, 1, 8, shD);
      u(8, 12, 4, 1, skin); u(8, 13, 4, 1, top); u(9, 14, 2, 1, top); u(9, 15, 2, 1, shD); // kerah V
    }
    u(5, 20, 10, 2, shD); u(5, 20, 10, 1, sh);                // ujung tunik
    u(5, 21, 10, 1, darken(sh, 0.35));
    // lengan
    if (armsUp) {
      u(2, -3, 2, 15, sh); u(16, -3, 2, 15, sh);
      u(2, -3, 1, 15, shL); u(17, -3, 1, 15, shD);
      u(2, 8, 4, 4, sh); u(14, 8, 4, 4, sh);
      u(2, -3, 2, 1, top); u(16, -3, 2, 1, top);
      u(2, -5, 2, 2, skin); u(16, -5, 2, 2, skin);
    } else {
      const aU = Math.round(al / 2);
      u(3, 13 + aU, 2, 5, sh); u(15, 13 - aU, 2, 5, sh);
      u(3, 13 + aU, 1, 5, shL); u(16, 13 - aU, 1, 5, shD);
      u(3, 17 + al, 2, 1, top); u(15, 17 - al, 2, 1, top);
      u(3, 18 + al, 2, 2, skin); u(15, 18 - al, 2, 2, skin);
      u(4, 19 + al, 1, 1, skinD); u(15, 19 - al, 1, 1, skinD);
    }
    // aksen baju limited (disamakan dengan ikon di toko/spin); badan tetap Leo
    if (pal.ltd === 'night') {
      const wm = '#c9d3e8', cy = '#0fa6c4';
      if (front) { u(7, 14, 1, 3, wm); u(12, 14, 1, 3, wm); }
      u(6, 21, 1, 1, wm); u(13, 21, 1, 1, wm);
      if (!armsUp) { u(3, 16 + al, 2, 1, cy); u(15, 16 - al, 2, 1, cy); }
    } else if (pal.ltd === 'flame') {
      if (front) u(8, 13, 4, 6, top);
      // jubah panjang sampai kaki: depan terbelah (kaki kelihatan di tengah), belakang menutup penuh
      const cl = '#f4f1ea', cd = '#d9d4c6';
      const panel = (x: number, w: number) => {
        u(x, 20, w, 6, cl); u(x, 20, 1, 6, cd);
        for (let i = 0; i < w; i++) { u(x + i, 25, 1, 1, i % 2 ? '#ff8a2a' : '#e8402a'); u(x + i, 26, 1, 1, i % 2 ? '#e8402a' : '#ffd23a'); }
      };
      if (front) { panel(4, 3); panel(13, 3); } else panel(4, 12);
    }
    // kepala
    if (front) {
      u(5, 5, 10, 6, skin); u(6, 11, 8, 1, skin); u(8, 12, 4, 1, skinD);
      u(14, 6, 1, 5, skinD); u(13, 11, 1, 1, skinD);
      u(4, 8, 1, 2, skin); u(15, 8, 1, 2, skinD);             // telinga
      // rambut acak-acakan + poni menyapu
      u(7, 0, 3, 1, hair); u(11, 0, 2, 1, hair); u(5, 1, 10, 1, hair);
      u(4, 2, 12, 3, hair); u(4, 5, 3, 3, hair); u(13, 5, 3, 3, hair);
      u(7, 5, 2, 1, hair); u(10, 5, 1, 1, hair); u(12, 5, 1, 1, hair);
      u(9, 4, 2, 2, hair); u(8, 6, 1, 1, hairD);
      u(6, 1, 3, 1, hairL); u(5, 2, 2, 1, hairL); u(10, 2, 3, 1, hairD); u(4, 4, 1, 1, hairD); u(15, 4, 1, 1, hairD);
      // mata
      u(6, 7, 2, 3, eye); u(12, 7, 2, 3, eye);
      u(6, 7, 1, 1, white); u(12, 7, 1, 1, white);
      u(7, 9, 1, 1, '#6f86c8'); u(13, 9, 1, 1, '#6f86c8');
      u(9, 10, 2, 1, mouth);
    } else {
      u(5, 5, 10, 7, hair); u(4, 2, 12, 9, hair); u(5, 1, 10, 1, hair); u(7, 0, 3, 1, hair); u(11, 0, 2, 1, hair);
      u(6, 11, 8, 1, hair); u(7, 12, 6, 1, hairD);
      u(4, 9, 12, 2, hairD); u(6, 11, 8, 1, hairD);
      u(6, 1, 3, 1, hairL); u(5, 2, 3, 1, hairL); u(6, 3, 2, 1, hairL);
      u(9, 3, 2, 3, hairD); u(10, 6, 2, 2, hairD); u(7, 5, 2, 1, hairD);
    }
  } else {
    // samping: menghadap kiri (kanan = cermin oleh pemanggil)
    const a = moving ? -Math.round(sn * 1.5) : 0, b = -a;
    const la = moving ? Math.max(0, Math.round(cs * 1.3)) : 0, lb = moving ? Math.max(0, Math.round(-cs * 1.3)) : 0;
    const ax = moving ? Math.round(sn * 1.5) : 0, ah = moving ? Math.round(sn) : 0;
    // lengan jauh
    if (!armsUp) { u(9 - ah, 13, 3, 4, shD); u(9 - ax, 17, 3, 2, skinD); }
    // kaki belakang lalu pedang lalu kaki depan
    o(9 + b, 22, 3, 5 - lb, pantsD); o(8 + b, 27 - lb, 5, 3, bootD); o(8 + b, 29 - lb, 5, 1, sole);
    // pedang di pinggang: gagang di depan pinggul, sarung miring ke belakang
    u(6, 19, 2, 1, packD); u(7, 18, 1, 3, gold);
    u(8, 21, 2, 1, scab); u(9, 22, 2, 1, scab); u(10, 23, 2, 1, scab); u(11, 24, 2, 1, scab); u(12, 25, 1, 1, steelD);
    o(6 + a, 22, 4, 5 - la, pants); o(6 + a, 22, 1, 5 - la, pantsL); o(7 + a, 25 - la, 3, 1, pantsD);
    o(4 + a, 27 - la, 6, 3, boot); o(4 + a, 27 - la, 6, 1, bootL); o(4 + a, 28 - la, 2, 1, bootL); o(4 + a, 29 - la, 6, 1, sole);
    // badan + tunik
    u(6, 12, 7, 7, sh); u(6, 12, 7, 1, shL); u(12, 12, 1, 7, shD);
    u(5, 13, 1, 4, sh);
    u(6, 13, 2, 2, top);                                      // kerah
    u(6, 19, 7, 1, sh);                                       // tanpa sabuk: badan baju menerus
    u(6, 20, 7, 2, shD); u(6, 20, 7, 1, sh); u(6, 21, 7, 1, darken(sh, 0.35));
    // lengan dekat
    if (armsUp) { u(8, -3, 3, 15, sh); u(8, -3, 1, 15, shL); u(8, -3, 3, 1, top); u(8, -5, 3, 2, skin); }
    else {
      u(8 + ah, 13, 3, 4, sh); u(8 + ah, 13, 1, 4, shL); u(8 + ah, 13, 3, 1, shL);
      u(8 + ax, 16, 3, 1, top); u(8 + ax, 17, 3, 2, skin); u(10 + ax, 18, 1, 1, skinD);
    }
    // aksen baju limited (samping)
    if (pal.ltd === 'night') {
      u(7, 14, 1, 2, '#c9d3e8'); u(7, 21, 1, 1, '#c9d3e8'); u(11, 21, 1, 1, '#c9d3e8');
    } else if (pal.ltd === 'flame') {
      u(6, 15, 2, 4, top);
      // jubah panjang sampai kaki (menjuntai ke belakang)
      u(7, 20, 7, 6, '#f4f1ea'); u(7, 20, 1, 6, '#d9d4c6');
      for (let i = 0; i < 7; i++) { u(7 + i, 25, 1, 1, i % 2 ? '#ff8a2a' : '#e8402a'); u(7 + i, 26, 1, 1, i % 2 ? '#e8402a' : '#ffd23a'); }
    }
    // kepala profil
    u(4, 5, 6, 6, skin); u(5, 4, 5, 1, skin); u(5, 11, 4, 1, skin); u(6, 12, 2, 1, skinD);
    u(3, 8, 1, 1, skin);                                      // hidung
    u(9, 5, 1, 6, skinD);
    u(9, 7, 2, 2, skin); u(10, 8, 1, 1, skinD);               // telinga
    // rambut acak-acakan: poni menyapu ke depan, rambut belakang tebal
    u(7, 0, 3, 1, hair); u(10, 0, 2, 1, hair);
    u(5, 1, 10, 1, hair); u(3, 2, 12, 3, hair);
    u(10, 5, 6, 6, hair); u(11, 11, 4, 1, hair); u(11, 10, 5, 2, hairD);
    u(3, 5, 2, 1, hair); u(7, 5, 3, 1, hair); u(6, 4, 1, 1, hair);
    u(6, 1, 3, 1, hairL); u(5, 2, 2, 1, hairL); u(14, 4, 1, 3, hairD); u(10, 6, 1, 3, hairD);
    u(4, 7, 2, 3, eye); u(4, 7, 1, 1, white); u(5, 9, 1, 1, '#6f86c8');
    u(4, 10, 2, 1, mouth);
  }

  // topi (kepala Leo lebih ramping, jadi topinya juga dipasang pas)
  if (pal.nohat) {
    // tanpa topi
  } else if (pal.cap) {
    u(4, -1, 12, 5, pal.hat); u(3, 1, 1, 3, pal.hat); u(16, 1, 1, 3, pal.hat);
    u(4, 3, 12, 1, pal.band); u(6, -1, 3, 1, lighten(pal.hat, 0.3));
    if (dir === 'down') { u(9, 0, 2, 2, pal.band); u(4, 4, 12, 1, pal.hatD); }
    else if (dir === 'up') { u(4, 4, 12, 1, pal.hatD); }
    else { u(0, 3, 6, 3, pal.hatD); u(1, 3, 5, 2, pal.hat); }
  } else {
    u(1, 3, 18, 2, pal.hat); u(1, 4, 18, 1, pal.hatD);
    u(5, -2, 10, 5, pal.hat); u(5, 2, 10, 1, pal.band); u(7, -2, 3, 1, lighten(pal.hat, 0.35));
  }
}
