// Efek cuaca gaya pixel: digambar di kanvas kecil (1 piksel = 1 piksel dunia) lalu diperbesar tanpa blur,
// jadi pikselnya sama kasarnya dengan dunia game.
import type { WeatherId } from '@/lib/weather';

const hash = (n: number) => {
  let x = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b);
  x ^= x >>> 13;
  x = Math.imul(x, 0xc2b2ae35);
  x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
};

const RAINBOW = ['#e0606c', '#ec9a5c', '#ecd25e', '#6cc86c', '#4aa4e6', '#6a6ee6', '#a070e6'];

export class WeatherFx {
  private cv: HTMLCanvasElement | null = null;
  private g: CanvasRenderingContext2D | null = null;
  private lw = 0;
  private lh = 0;

  private ensure(lw: number, lh: number) {
    if (!this.cv) {
      this.cv = document.createElement('canvas');
      this.g = this.cv.getContext('2d');
    }
    if (this.lw !== lw || this.lh !== lh) {
      this.lw = lw; this.lh = lh;
      this.cv.width = lw; this.cv.height = lh;
    }
    this.g!.clearRect(0, 0, lw, lh);
    return this.g!;
  }

  /** a = tingkat kemunculan 0..1 (fade masuk/keluar di awal/akhir cuaca) */
  draw(ctx: CanvasRenderingContext2D, CW: number, CH: number, S: number, t: number, w: WeatherId, a: number) {
    const lw = Math.ceil(CW / S) + 1;
    const lh = Math.ceil(CH / S) + 1;
    const g = this.ensure(lw, lh);
    const area = (lw * lh) / (160 * 90);
    switch (w) {
      case 'cerah': this.rays(g, lw, lh, t, 1); break;
      case 'hujan': this.rain(g, lw, lh, t, area); break;
      case 'salju': this.snow(g, lw, lh, t, area); break;
      case 'pelangi': this.rays(g, lw, lh, t, 0.8); this.rainbow(g, lw, lh, t); break;
      case 'aurora': this.aurora(g, lw, lh, t); break;
    }
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    // tint suasana
    const tint: Record<WeatherId, string> = {
      cerah: 'rgba(255,244,205,0.04)',
      hujan: 'rgba(18,36,78,0.30)',
      salju: 'rgba(214,232,255,0.16)',
      pelangi: 'rgba(255,236,214,0.06)',
      aurora: 'rgba(4,10,44,0.38)',
    };
    ctx.globalAlpha = Math.max(0, Math.min(1, a));
    ctx.fillStyle = tint[w];
    ctx.fillRect(0, 0, CW, CH);
    ctx.drawImage(this.cv!, 0, 0, lw * S, lh * S);
    ctx.restore();
  }

  // sinar matahari miring, bertepi kotak-kotak seperti pixel art
  private rays(g: CanvasRenderingContext2D, lw: number, lh: number, t: number, k: number) {
    const bands = [[0.05, 26, 0.07], [0.22, 14, 0.05], [0.38, 34, 0.06], [0.62, 18, 0.05], [0.8, 28, 0.07]];
    for (const [px, bw, al] of bands) {
      const drift = Math.sin(t * 0.15 + px * 9) * 6;
      g.fillStyle = 'rgba(255,255,255,' + (al * k).toFixed(3) + ')';
      for (let y = 0; y < lh; y += 2) {
        const x0 = Math.round(px * lw + drift + y * 0.55 - lh * 0.3);
        g.fillRect(x0, y, bw, 2);
      }
    }
  }

  private rain(g: CanvasRenderingContext2D, lw: number, lh: number, t: number, area: number) {
    const n = Math.round(150 * area);
    for (let i = 0; i < n; i++) {
      const sp = 70 + hash(i * 3 + 1) * 50;
      const x = (hash(i * 7 + 2) * (lw + 40) + t * 14) % (lw + 40) - 20;
      const y = (hash(i * 5 + 3) * (lh + 20) + t * sp) % (lh + 20) - 10;
      const fx = Math.round(x);
      const fy = Math.round(y);
      g.fillStyle = i % 3 === 0 ? 'rgba(210,235,255,0.85)' : 'rgba(150,196,240,0.7)';
      // tetes miring: 3 piksel menurun ke kiri
      g.fillRect(fx, fy, 1, 1);
      g.fillRect(fx - 1, fy + 1, 1, 1);
      g.fillRect(fx - 1, fy + 2, 1, 1);
    }
  }

  private snow(g: CanvasRenderingContext2D, lw: number, lh: number, t: number, area: number) {
    const n = Math.round(80 * area);
    for (let i = 0; i < n; i++) {
      const sp = 9 + hash(i * 3 + 1) * 13;
      const x = hash(i * 7 + 2) * lw + Math.sin(t * 0.9 + i) * 4;
      const y = (hash(i * 5 + 3) * lh + t * sp) % (lh + 6) - 3;
      const big = hash(i * 11 + 4) < 0.22;
      g.fillStyle = 'rgba(255,255,255,' + (big ? 0.95 : 0.78) + ')';
      const fx = Math.round(x);
      const fy = Math.round(y);
      if (big) {
        // kepingan kecil berbentuk tanda tambah
        g.fillRect(fx, fy, 1, 1);
        g.fillRect(fx - 1, fy, 3, 1);
        g.fillRect(fx, fy - 1, 1, 3);
      } else g.fillRect(fx, fy, 1, 1);
    }
  }

  private rainbow(g: CanvasRenderingContext2D, lw: number, lh: number, t: number) {
    const cx = lw * 0.42;
    const cy = lh * 1.12;
    const R0 = Math.min(lw * 0.62, lh * 1.05);
    const th = 3;
    for (let b = 0; b < RAINBOW.length; b++) {
      const r = R0 - b * th;
      g.fillStyle = RAINBOW[b];
      g.globalAlpha = 0.6;
      const steps = Math.ceil(r * 3.2);
      for (let i = 0; i <= steps; i++) {
        const ang = Math.PI + (i / steps) * Math.PI;
        const x = Math.round(cx + Math.cos(ang) * r);
        const y = Math.round(cy + Math.sin(ang) * r);
        g.fillRect(x, y, 1, th);
      }
    }
    g.globalAlpha = 1;
    // kilau tanda tambah
    for (let i = 0; i < 9; i++) {
      const ph = (t * 0.7 + i * 0.37) % 1;
      if (ph > 0.45) continue;
      const ang = Math.PI + (0.06 + hash(i + 40) * 0.88) * Math.PI;
      const r = R0 - hash(i + 90) * RAINBOW.length * th;
      const x = Math.round(cx + Math.cos(ang) * r);
      const y = Math.round(cy + Math.sin(ang) * r);
      g.fillStyle = 'rgba(255,255,255,0.95)';
      g.fillRect(x, y - 1, 1, 3);
      g.fillRect(x - 1, y, 3, 1);
    }
  }

  private aurora(g: CanvasRenderingContext2D, lw: number, lh: number, t: number) {
    const cols = ['#1f6f86', '#2a9a9a', '#38c2a0', '#5fe0b0', '#38c2a0', '#2a9a9a', '#2c7aa8'];
    const thick = Math.round(lh * 0.34);
    const base = lh * 0.28;
    for (let x = 0; x < lw; x++) {
      const yc = base + Math.sin(x * 0.045 + t * 0.35) * (lh * 0.06) + Math.sin(x * 0.11 - t * 0.5) * (lh * 0.02);
      const hh = thick * (0.75 + 0.25 * Math.sin(x * 0.07 + t * 0.4));
      const rows = Math.round(hh / 2);
      for (let r = 0; r < rows; r++) {
        const v = r / rows;
        const edge = Math.sin(v * Math.PI);
        const flick = 0.75 + 0.25 * Math.sin(x * 0.3 + t * 1.3 + r);
        g.globalAlpha = Math.min(0.72, edge * 0.72 * flick);
        g.fillStyle = cols[Math.min(cols.length - 1, Math.floor(v * cols.length))];
        g.fillRect(x, Math.round(yc - hh / 2 + r * 2), 1, 2);
      }
    }
    g.globalAlpha = 1;
    // bintang
    for (let i = 0; i < 50; i++) {
      const tw = 0.5 + 0.5 * Math.sin(t * (1 + hash(i) * 2) + i * 3);
      if (tw < 0.3) continue;
      g.fillStyle = 'rgba(255,255,255,' + (0.5 + 0.5 * tw).toFixed(2) + ')';
      g.fillRect(Math.floor(hash(i * 3 + 7) * lw), Math.floor(hash(i * 5 + 9) * lh), 1, 1);
    }
  }
}
