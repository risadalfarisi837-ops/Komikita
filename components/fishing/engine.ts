// Mesin game Mancing (tanpa React): gerak, lempar joran, tunggu gigitan, mini-game menarik ikan, dan render.
import { RARITY, SPECIES, SPECIES_BY_ID, rollFish, rollGiant, rollShark, withSize } from '@/lib/fishing';
import type { NetPose, RemotePlayer } from '@/lib/fishingNet';
import { WEATHER, rollMutation, weatherAt } from '@/lib/weather';
import type { MutationId, WeatherId } from '@/lib/weather';
import { WeatherFx } from './weatherFx';
import type { Rarity, SizeTier, Species } from '@/lib/fishing';
import {
  TILE, generateWorld, drawPlayer, drawPalm, drawRock, drawLamp, drawBobber, drawRipple, drawLine,
  setCharRes, drawBubbleAlert, drawStarPop, drawFish, drawShowFish, showFishLift, rodGeometry, CHAR_SCALE, PAL_PLAYER, npcHeadH, drawFountain, drawBench, drawTable, drawStool, drawSign, drawBush, drawNpc,
  drawStall, drawFlowers, rodBurst, rodCatchKind, drawDragon, drawDragonPeek, drawTentacles, dragonPoint, drawPine, drawLighthouse, drawBigTree, drawBarrel, drawCrate, drawNet, drawUmbrella, drawBoat, drawGiantFish, drawShop, palForId, mulberry32,
} from './art';
import type { Dir, Pal, World } from './art';
import { palFromCode, palFromOutfit } from './outfit';
import type { Outfit } from './outfit';
import { cleanNameRole } from '@/lib/premium';
import type { NameRole } from '@/lib/premium';

export type Phase = 'idle' | 'cast' | 'wait' | 'bite' | 'reel' | 'catching' | 'result';
export interface Catch { species: Species; weight: number; mut?: MutationId }
export interface Profile { name: string; title: string; level: number; rodName: string; rodId?: string; outfit?: Outfit; role?: NameRole }
export interface ShoalStatus { dist: number; ang: number; left: number; kind: 'ikan' | 'hiu' | 'raksasa' }
export interface EngineStatus { shoal: ShoalStatus | null; inShoal: boolean }
interface Shoal { x: number; y: number; r: number; until: number; kind: 'ikan' | 'hiu' | 'raksasa' }
const TIPS = [
  'Tap-tap (atau tahan) tombol supaya zona hijau ngikutin ikan.',
  'Ada gerombolan ikan? Mancing di situ, peluang ikan langka naik drastis!',
  'Ikan XL itu yang paling besar di jenisnya. Pamerin, yuk!',
  'Joran yang lebih bagus bikin ikan langka lebih sering nyangkut.',
  'Tas penuh? Jual dulu ikannya biar bisa mancing lagi.',
];
export interface EngineEvents {
  onPhase?: (p: Phase) => void;
  onCatch?: (c: Catch) => void;
  onWeather?: (w: { id: WeatherId; left: number } ) => void; // cuaca berganti
  onToast?: (m: string) => void;
  onBite?: () => void;
  onCast?: () => void; // dipanggil tiap lemparan yang benar-benar jalan (untuk memakai 1 umpan)
  onAuto?: (on: boolean) => void; // Mode Developer: auto fishing menyala / mati
  onNearShop?: (near: boolean) => void; // pemain dekat Toko Mancing (satu-satunya toko fungsional)
  onRodOut?: () => void; // joran otomatis dikeluarkan saat mulai melempar
}

const DIRV: Record<Dir, { x: number; y: number }> = { down: { x: 0, y: 1 }, up: { x: 0, y: -1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const isWater = (t: string) => t === 'deep' || t === 'shallow';

interface Particle { x: number; y: number; vx: number; vy: number; life: number; max: number; col: string; s?: number }
interface Ripple { x: number; y: number; t: number }
interface Target { tx: number; ty: number; wx: number; wy: number }
// Tantangan tarik khusus ikan Legendary / Mythic / Divine / Secret: bar berpindah tempat (dengan bayangan putus-putus
// sebagai tanda), ikan melaju / bergoyang, ada tipuan, dan meter "Tali" yang menipis kalau ikan lepas dari zona.
interface Gm {
  k: number; // tingkat kesulitan (legendary 1 ... secret 1.6)
  mode: 'idle' | 'warn' | 'tele'; t: number; next: number;
  slot: number; toSlot: number; fx: number; // slot bar saat ini / tujuan (-1,0,1) & geser animasi (px)
  name: string; fake: boolean; pend: string; // aba-aba event berjalan, apakah tipuan, event yang menunggu setelah peringatan
  burst: number; shake: number; invert: number; shrink: number; fog: number; wave: number; twin: number; // sisa waktu tiap gangguan
  msg: string; msgT: number; msgAge: number; flash: number; line: number; zh0: number; // teks aba-aba, umur teks, kilatan, tali 0..100, tinggi zona asli
}
interface Reel { fishPos: number; fishTarget: number; tNext: number; zone: number; zoneV: number; zoneH: number; prog: number; time: number; diff: number; gm?: Gm }

export class FishingEngine {
  readonly world: World;
  phase: Phase = 'idle';
  level = 1;
  luck = 0;
  bagFull = false;
  profile: Profile = { name: '', title: '', level: 1, rodName: '' };
  private shoal: Shoal | null = null;
  private nextShoal = 12;
  private castInShoal = false;
  private castKind: 'ikan' | 'hiu' | 'raksasa' = 'ikan';
  private waterSpots: [number, number][] | null = null;
  private shoalForced = false; // gerombolan dari Dev Tools (bukan jadwal bersama)
  private shoalId = -1;
  private fx = new WeatherFx();
  private weatherId: WeatherId = 'cerah';
  private weatherK = 0.5;
  private weatherForce: WeatherId | null = null;
  private fishMut: MutationId | null = null;
  private clockOffset = 0;      // selisih jam server (ms)
  private remotes = new Map<string, { p: RemotePlayer; rx: number; ry: number; step: number; moving: boolean; pal: Pal }>();
  private bubbles = new Map<string, { text: string; until: number }>();

  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private ev: EngineEvents;

  private px = 0;
  private py = 0;
  private dir: Dir = 'right';
  private moving = false;
  private stepT = 0;
  private joyX = 0;
  private joyY = 0;
  private keys = new Set<string>();

  private cssW = 360;
  private cssH = 640;
  private dpr = 1;
  private S = 4;
  private baseS = 4; // skala dasar dari ukuran layar
  private zoom = 1; // pengali zoom dari pemain (pinch / tombol +/-)
  private camX = 0;
  private camY = 0;
  private time = 0;
  private last = 0;
  private raf = 0;
  private running = false;
  private fpsCap = 60;   // batas FPS (HP kentang: 30)
  private lowFx = false;  // matikan efek berat (vignette, bayangan, filter)
  private lastDraw = 0;
  private vignette: CanvasGradient | null = null;

  private target: Target | null = null;
  private castT = 0;
  // lempar berjarak: tahan tombol Joran, lepas saat bar di Normal / Sedang / Jauh
  private charging = false;
  private charge = 0;
  private chargeDir = 1;
  private castTier = 0;
  private tierLuck() { return [0, 0.1, 0.25][this.castTier] || 0; }
  private waitT = 0;
  private biteT = 0;
  private baitLuck = 0;       // bonus hoki umpan yang sedang terpasang
  private baitSpeed = 0;      // bonus kecepatan gigit umpan terpasang
  private castBaitLuck = 0;   // dikunci saat lemparan (umpan terakhir tetap berlaku)
  private castBaitSpeed = 0;
  setBait(luck: number, speed: number) { this.baitLuck = Math.max(0, luck); this.baitSpeed = Math.max(0, speed); }
  private biteMax = 0;   // lama jendela gigitan saat ikan menyambar (untuk Perfect Hook)
  private perfStreak = 0; // beruntun Perfect Hook
  private fish: Catch | null = null;
  private holding = false;
  private reel: Reel = { fishPos: 50, fishTarget: 50, tNext: 0, zone: 30, zoneV: 0, zoneH: 28, prog: 30, time: 0, diff: 1 };
  private catchT = 0;
  private pullK = 0; // seberapa jauh ikan sudah ditarik mendekat ke karakter (0..~0.45), naik pelan mengikuti bar kemajuan
  private reelRip = 0;
  private nearShopNow = false;
  private ripples: Ripple[] = [];
  private parts: Particle[] = [];

  constructor(canvas: HTMLCanvasElement, ev: EngineEvents = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
    this.ev = ev;
    this.world = generateWorld();
    this.px = (this.world.start.x + 0.5) * TILE;
    this.py = (this.world.start.y + 1) * TILE - 3;
    this.dir = 'right';
  }

  // ---------- kontrol dari UI ----------
  setLevel(n: number) { this.level = n; }
  setLuck(n: number) { this.luck = n; }
  // 0..1 dari kekuatan joran: makin bagus joran, makin lebar zona hijau & makin lambat ikan melawan
  private ease = 0;
  setEase(n: number) { this.ease = Math.min(1, Math.max(0, n)); }
  // bonus dari pohon Skill: giant = peluang ikan ukuran Besar, mut = tambahan luck untuk mutasi, speed = potongan waktu tunggu, reel = tambahan kemudahan tarik
  private skill = { giant: 0, mut: 0, speed: 0, reel: 0 };
  setSkill(s: { giant: number; mut: number; speed: number; reel: number }) { this.skill = { giant: s.giant, mut: s.mut, speed: s.speed, reel: s.reel }; }
  private easeEff() { return Math.min(1, this.ease + this.skill.reel); }
  private rodPower = 0; // kekuatan joran: Divine & Secret hanya keluar kalau >= DIVINE_MIN_POWER
  setRodPower(n: number) { this.rodPower = n; }
  setBagFull(b: boolean) { this.bagFull = b; }
  private rodOut = true; // joran sedang dipegang (hotbar): false = tangan kosong / pegang ikan
  setRodOut(b: boolean) { this.rodOut = b; }
  private pal: Pal = PAL_PLAYER; // gaya karakter sendiri (dari Lemari)
  setProfile(p: Profile) { this.profile = p; this.pal = p.outfit ? palFromOutfit(p.outfit) : PAL_PLAYER; }

  // ---------- mabar ----------
  setClockOffset(ms: number) { this.clockOffset = ms; }
  getWeather(): WeatherId { return this.weatherForce || this.weatherId; }
  devWeather(w: WeatherId | null) { this.weatherForce = w; this.weatherK = 0.5; this.ev.onWeather?.({ id: this.getWeather(), left: 0 }); }

  private syncWeather() {
    const nw = weatherAt(Date.now() + this.clockOffset);
    this.weatherK = nw.k;
    if (nw.id !== this.weatherId) {
      this.weatherId = nw.id;
      if (!this.weatherForce) {
        this.ev.onWeather?.({ id: nw.id, left: nw.left });
        if (nw.id !== 'cerah') this.ev.onToast?.(WEATHER[nw.id].icon + ' ' + WEATHER[nw.id].hint);
      }
    }
  }
  setRemotes(list: RemotePlayer[]) {
    const seen = new Set<string>();
    for (const p of list) {
      seen.add(p.id);
      const cur = this.remotes.get(p.id);
      const pal = palFromCode(p.o) || palForId(p.id); // gaya dari Lemari pemain itu; kalau belum ada, acak dari id
      if (cur) { cur.p = p; cur.pal = pal; }
      else this.remotes.set(p.id, { p, rx: p.x ?? 0, ry: p.y ?? 0, step: 0, moving: !!p.moving, pal });
    }
    for (const id of Array.from(this.remotes.keys())) if (!seen.has(id)) this.remotes.delete(id);
  }
  /** Gelembung chat di atas kepala. id = uid pemain, atau 'me' untuk karakter sendiri. */
  setBubble(id: string, text: string, seconds = 6) {
    this.bubbles.set(id, { text: text.slice(0, 80), until: performance.now() / 1000 + seconds });
  }
  netPose(): NetPose {
    const ph = this.phase;
    const casting = ph === 'cast' || ph === 'wait' || ph === 'bite' || ph === 'reel' || ph === 'catching';
    const tg = this.target;
    const held = ph === 'idle' && this.held ? { s: this.held.species.id, w: this.held.weight } : null;
    return { x: this.px, y: this.py, dir: this.dir, moving: this.moving, casting, bx: tg ? tg.wx : 0, by: tg ? tg.wy : 0, held };
  }
  held: Catch | null = null; // ikan yang sedang dipegang untuk dipamerkan
  setHeld(c: Catch | null) { this.held = c; }
  setMove(x: number, y: number) { this.joyX = x; this.joyY = y; }
  key(code: string, down: boolean) { if (down) this.keys.add(code); else this.keys.delete(code); }

  action(down: boolean) {
    if (this.phase === 'reel') {
      this.holding = down;
      // tap-tap: tiap sentuhan memberi dorongan ke zona hijau (tahan juga tetap bisa). 'Terbalik!' membalik arah dorongan.
      if (down) { const inv = !!(this.reel.gm && this.reel.gm.invert > 0); this.reel.zoneV = clamp(this.reel.zoneV + (inv ? -70 : 70), -85, 85); }
      return;
    }
    if (this.phase === 'idle') {
      if (down) { if (!this.charging) { this.charging = true; this.charge = 0; this.chargeDir = 1; } }
      else if (this.charging) { this.charging = false; this.tryCast(this.charge < 0.34 ? 0 : this.charge < 0.67 ? 1 : 2); }
      return;
    }
    if (!down) return;
    if (this.phase === 'cast' || this.phase === 'wait') { this.cancel(); return; } // tombol "Angkat"
    if (this.phase === 'bite') this.hook();
  }

  cancel() {
    if (this.phase === 'cast' || this.phase === 'wait' || this.phase === 'bite') {
      this.target = null;
      this.fish = null;
      this.setPhase('idle');
      this.ev.onToast?.('Dibatalkan');
    }
  }

  resume() {
    if (this.phase === 'result') {
      this.target = null;
      this.fish = null;
      this.setPhase('idle');
    }
  }

  teleport(tx: number, ty: number, dir: Dir) {
    this.px = (tx + 0.5) * TILE;
    this.py = (ty + 1) * TILE - 3;
    this.dir = dir;
  }

  resize(cssW: number, cssH: number, dpr: number) {
    this.cssW = cssW;
    this.cssH = cssH;
    this.dpr = dpr;
    this.canvas.width = Math.max(1, Math.round(cssW * dpr));
    this.canvas.height = Math.max(1, Math.round(cssH * dpr));
    this.canvas.style.width = cssW + 'px';
    this.canvas.style.height = cssH + 'px';
    const base = Math.min(cssW, cssH) * dpr;
    this.baseS = Math.max(3, base / 180);
    this.S = this.calcScale();
    const c = this.ctx;
    const g = c.createRadialGradient(this.canvas.width / 2, this.canvas.height / 2, Math.min(this.canvas.width, this.canvas.height) * 0.35, this.canvas.width / 2, this.canvas.height / 2, Math.max(this.canvas.width, this.canvas.height) * 0.75);
    g.addColorStop(0, 'rgba(0,10,30,0)');
    g.addColorStop(1, 'rgba(0,10,30,0.38)');
    this.vignette = g;
    this.snapCamera();
  }

  // ---------- zoom ----------
  static readonly ZOOM_MIN = 0.18;
  static readonly ZOOM_MAX = 2.6;

  private calcScale() {
    return Math.max(1, Math.round(this.baseS * this.zoom));
  }

  getZoom() { return this.zoom; }

  setZoom(z: number) {
    const nz = Math.min(FishingEngine.ZOOM_MAX, Math.max(FishingEngine.ZOOM_MIN, Number.isFinite(z) ? z : 1));
    this.zoom = nz;
    const ns = this.calcScale();
    if (ns !== this.S) {
      this.S = ns;
      this.snapCamera();
    }
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    const loop = (now: number) => {
      if (!this.running) return;
      if (this.fpsCap < 60 && now - this.lastDraw < 1000 / this.fpsCap - 2) { this.raf = requestAnimationFrame(loop); return; }
      this.lastDraw = now;
      const raw = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      if (raw > 0) this.fps += (1 / raw - this.fps) * 0.1;
      // timeScale > 1 dipecah jadi langkah kecil supaya fisika gulungan tetap stabil
      let rem = raw * this.timeScale;
      while (rem > 1e-6) { const st = Math.min(rem, 0.033); this.update(st); rem -= st; }
      this.render();
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  setPerf(o: { fps: number; lowFx: boolean }) { this.fpsCap = Math.max(15, Math.min(60, o.fps)); this.lowFx = o.lowFx; }

  destroy() {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  // status untuk HUD (dipanggil berkala oleh React)
  status(): EngineStatus {
    const sh = this.shoal;
    if (!sh) return { shoal: null, inShoal: false };
    const dx = sh.x - this.px;
    const dy = sh.y - this.py;
    return { shoal: { dist: Math.max(1, Math.round(Math.hypot(dx, dy) / TILE)), ang: Math.atan2(dy, dx), left: Math.max(0, sh.until - this.time), kind: sh.kind }, inShoal: this.castInShoal && this.phase !== 'idle' };
  }
  // ---------- Mode Developer (dipakai lewat panel Dev, hanya untuk role Developer) ----------
  auto = false; // auto fishing: lempar, tarik, gulung, lalu ulang sendiri
  timeScale = 1; // pengali kecepatan game (1 = normal)
  instantBite = false; // ikan langsung menggigit setelah lempar
  forceRarity: Rarity | null = null; // paksa rarity ikan berikutnya (uji tampilan / ekonomi)
  forceSize: SizeTier | null = null; // paksa ukuran (kecil / sedang / besar); null = tergantung hoki
  fps = 0;
  private autoT = 0;
  private autoPh: Phase = 'idle';

  setAuto(on: boolean) {
    if (this.auto === on) return;
    this.auto = on;
    this.autoT = 0;
    if (!on) this.holding = false;
    this.ev.onAuto?.(on);
  }
  setTimeScale(n: number) { this.timeScale = clamp(n, 0.25, 6); }
  setInstantBite(b: boolean) { this.instantBite = b; }
  setForceRarity(r: Rarity | null) { this.forceRarity = r; }
  setForceSize(t: SizeTier | null) { this.forceSize = t; }
  devShoal(kind: 'ikan' | 'hiu' | 'raksasa') { this.spawnShoal(true, kind); }
  devInfo() {
    return { fps: Math.round(this.fps), phase: this.phase, level: this.level, luck: this.luck, timeScale: this.timeScale, shoal: !!this.shoal, tileX: Math.floor(this.px / TILE), tileY: Math.floor(this.py / TILE) };
  }

  // Pilih ikan acak dengan rarity tertentu (dipakai forceRarity)
  private rollForced(r: Rarity): Catch {
    let pool = SPECIES.filter((sp) => sp.rarity === r && !sp.eventOnly);
    if (!pool.length) pool = SPECIES.filter((sp) => !sp.eventOnly); // rarity tanpa ikan -> ikan biasa
    const species = pool[Math.floor(Math.random() * pool.length)];
    const raw = species.min + (species.max - species.min) * Math.pow(Math.random(), 1.7);
    const weight = raw < 1 ? Math.round(raw * 1000) / 1000 : Math.round(raw * 100) / 100;
    return { species, weight };
  }

  // Dipanggil tiap langkah update. Meniru pemain: lempar -> tarik saat gigit -> tahan/lepas tombol supaya zona hijau ngikutin ikan.
  private autoStep(dt: number) {
    if (!this.auto) return;
    const ph = this.phase;
    if (ph !== this.autoPh) { this.autoPh = ph; this.autoT = 0; }
    this.autoT += dt;
    if (ph === 'idle') {
      if (this.bagFull || this.moving || this.autoT < 0.45) return; // tas penuh: tunggu UI jual dulu
      this.autoT = 0;
      if (!this.findTarget()) { this.setAuto(false); this.ev.onToast?.('Auto berhenti: hadapkan karakter ke air dulu'); return; }
      this.tryCast();
    } else if (ph === 'bite') {
      if (this.autoT >= 0.12) this.hook(true);
    } else if (ph === 'reel') {
      // Bang-bang controller: bandingkan posisi berhenti zona (kalau direm sekarang) dengan posisi ikan.
      const r = this.reel;
      const center = r.zone + r.zoneH / 2;
      const rest = r.zoneV > 0 ? center + (r.zoneV * r.zoneV) / 380 : center - (r.zoneV * r.zoneV) / 460;
      const aim = r.fishPos + (r.fishTarget - r.fishPos) * 0.15;
      this.holding = (rest < aim) !== !!(r.gm && r.gm.invert > 0);
    } else if (ph === 'result') {
      if (this.autoT >= 0.5) this.resume();
    }
  }

  // untuk pengujian
  forceShoal() { this.spawnShoal(true); }
  forceShark() { this.spawnShoal(true, 'hiu'); }
  castTo(dir: Dir) { this.dir = dir; this.tryCast(); }
  step(dt: number) { this.update(dt); this.render(); }
  debug() { return { phase: this.phase, reel: this.reel, fish: this.fish, px: this.px, py: this.py, dir: this.dir, S: this.S }; }

  // ---------- logika ----------
  private setPhase(p: Phase) {
    this.phase = p;
    this.ev.onPhase?.(p);
  }

  private free(x: number, y: number) {
    const pts: [number, number][] = [[x - 4, y - 3], [x + 4, y - 3], [x - 4, y - 0.5], [x + 4, y - 0.5]];
    for (const [ax, ay] of pts) {
      const tx = Math.floor(ax / TILE);
      const ty = Math.floor(ay / TILE);
      if (tx < 0 || ty < 0 || tx >= this.world.w || ty >= this.world.h) return false;
      if (this.world.blocked[ty][tx]) return false;
    }
    return true;
  }

  private findTarget(tier = 0): Target | null {
    const w = this.world;
    const d = DIRV[this.dir];
    const ptx = Math.floor(this.px / TILE);
    const pty = Math.floor((this.py - 1) / TILE);
    let found: [number, number] | null = null;
    for (let i = 1; i <= 6; i++) {
      const tx = ptx + d.x * i;
      const ty = pty + d.y * i;
      if (tx < 0 || ty < 0 || tx >= w.w || ty >= w.h) return null;
      const t = w.tiles[ty][tx];
      if (isWater(t)) { found = [tx, ty]; break; }
      if (t === 'plank') continue;
      if (w.blocked[ty][tx]) return null;
    }
    if (!found) return null;
    let [tx, ty] = found;
    const extra = tier === 0 ? 1 + Math.floor(Math.random() * 2) : tier === 1 ? 4 : 8;
    for (let k = 0; k < extra; k++) {
      const nx = tx + d.x;
      const ny = ty + d.y;
      if (nx < 0 || ny < 0 || nx >= w.w || ny >= w.h || !isWater(w.tiles[ny][nx])) break;
      tx = nx;
      ty = ny;
    }
    return { tx, ty, wx: (tx + 0.5) * TILE, wy: (ty + 0.5) * TILE };
  }

  private ensureSpots(): [number, number][] {
    const w = this.world;
    if (!this.waterSpots) {
      const spots: [number, number][] = [];
      for (let ty = 2; ty < w.h - 2; ty++) {
        for (let tx = 2; tx < w.w - 2; tx++) {
          if (!isWater(w.tiles[ty][tx])) continue;
          let nearLand = false;
          for (let yy = -3; yy <= 3 && !nearLand; yy++) {
            for (let xx = -3; xx <= 3; xx++) {
              const t = w.tiles[ty + yy]?.[tx + xx];
              if (t === 'sand' || t === 'grass' || t === 'dirt' || t === 'plank') { nearLand = true; break; }
            }
          }
          if (nearLand) spots.push([tx, ty]);
        }
      }
      this.waterSpots = spots;
    }
    return this.waterSpots || [];
  }

  // jadwal gerombolan dihitung dari jam server, jadi SAMA untuk semua pemain
  private sharedEvent(nowMs: number): { id: number; kind: 'ikan' | 'hiu' | 'raksasa'; tx: number; ty: number; end: number } | null {
    const SLOT = 150000;
    const spots = this.ensureSpots();
    if (!spots.length) return null;
    const n = Math.floor(nowMs / SLOT);
    const rnd = mulberry32(((n * 2654435761) >>> 0) ^ 0x5bd1e995);
    if (rnd() > 0.85) return null;
    const kind: 'ikan' | 'hiu' | 'raksasa' = rnd() < 0.3 ? 'hiu' : 'ikan';
    const start = n * SLOT + 5000 + rnd() * 55000;
    const end = start + (kind === 'hiu' ? 80000 : 60000);
    const [tx, ty] = spots[Math.floor(rnd() * spots.length)];
    return nowMs >= start && nowMs < end ? { id: n, kind, tx, ty, end } : null;
  }

  private syncSharedShoal() {
    const nowMs = Date.now() + this.clockOffset;
    const ev = this.sharedEvent(nowMs);
    if (ev) {
      const left = (ev.end - nowMs) / 1000;
      if (!this.shoal || this.shoalId !== ev.id) {
        this.shoal = { x: (ev.tx + 0.5) * TILE, y: (ev.ty + 0.5) * TILE, r: (ev.kind === 'hiu' ? 4 : 3.4) * TILE, until: this.time + left, kind: ev.kind };
        this.shoalId = ev.id;
        this.ev.onToast?.(ev.kind === 'hiu' ? 'Hiu Legendary muncul! Cari bayangannya' : 'Ada gerombolan ikan! Cari yang berkilau di laut');
      } else {
        this.shoal.until = this.time + left;
      }
    } else if (this.shoal && !this.shoalForced) {
      this.shoal = null;
      this.castInShoal = false;
      this.shoalId = -1;
    }
  }

  private spawnShoal(force = false, kind?: 'ikan' | 'hiu' | 'raksasa') {
    const spots = this.ensureSpots();
    if (!spots.length) return;
    const ptx = this.px / TILE;
    const pty = this.py / TILE;
    const far = spots.filter(([x, y]) => { const d = Math.hypot(x - ptx, y - pty); return d >= 9 && d <= 40; });
    const pool = far.length ? far : spots;
    const [tx, ty] = pool[Math.floor(Math.random() * pool.length)];
    const pickKind = (): 'ikan' | 'hiu' | 'raksasa' => {
      if (force) return 'ikan';
      const r = Math.random();
      return r < 0.07 ? 'raksasa' : r < 0.3 ? 'hiu' : 'ikan';
    };
    const k: 'ikan' | 'hiu' | 'raksasa' = kind || pickKind();
    this.shoal = { x: (tx + 0.5) * TILE, y: (ty + 0.5) * TILE, r: (k === 'raksasa' ? 6 : k === 'hiu' ? 4 : 3.4) * TILE, until: this.time + (k === 'raksasa' ? 100 : k === 'hiu' ? 80 : force ? 90 : 60), kind: k };
    this.shoalForced = true;
    this.shoalId = -2;
    if (k === 'hiu') this.ev.onToast?.('Hiu Legendary muncul! Cari bayangannya');
    if (k === 'raksasa') this.ev.onToast?.('Bayangan RAKSASA muncul di laut! Cari dan lempar umpanmu');
  }

  private drawSharkEvent(ctx: CanvasRenderingContext2D, sh: Shoal, t: number) {
    const a = t * 0.45;
    const sx = sh.x + Math.cos(a) * sh.r * 0.5;
    const sy = sh.y + Math.sin(a) * sh.r * 0.28;
    const hd = Math.atan2(Math.cos(a) * 0.28, -Math.sin(a) * 0.5);
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(hd);
    ctx.fillStyle = 'rgba(6,28,60,0.42)';
    ctx.beginPath(); ctx.ellipse(0, 0, 17, 5.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(-24, -7); ctx.lineTo(-22, 0); ctx.lineTo(-24, 7); ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(sx, sy + 1, 9, 3, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#5f7083';
    ctx.beginPath(); ctx.moveTo(sx - 5, sy + 1); ctx.lineTo(sx + 1, sy - 12); ctx.lineTo(sx + 6, sy + 1); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#8fa3b8';
    ctx.fillRect(Math.round(sx), Math.round(sy - 8), 1, 6);
  }

  private drawGiantEvent(ctx: CanvasRenderingContext2D, sh: Shoal, t: number) {
    const a = t * 0.22;
    const sx = sh.x + Math.cos(a) * sh.r * 0.42;
    const sy = sh.y + Math.sin(a) * sh.r * 0.2;
    const hd = Math.atan2(Math.cos(a) * 0.2, -Math.sin(a) * 0.42);
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(hd);
    ctx.fillStyle = 'rgba(6,28,60,0.4)';
    ctx.beginPath(); ctx.ellipse(0, 0, 58, 17, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-46, 0); ctx.lineTo(-84, -22); ctx.lineTo(-76, 0); ctx.lineTo(-84, 22); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(20,70,110,0.35)';
    ctx.beginPath(); ctx.ellipse(8, -2, 34, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    const k = (t * 0.6) % 1;
    ctx.fillStyle = 'rgba(255,255,255,' + (0.75 * (1 - k)).toFixed(3) + ')';
    for (let i = 0; i < 7; i++) {
      const jx = sx + Math.sin(i * 2.1 + t) * (3 + k * 10);
      const jy = sy - 4 - k * 26 + (i / 7) * 6;
      ctx.fillRect(Math.round(jx), Math.round(jy), 2, 2);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(sx, sy + 1, 30, 9, 0, 0, Math.PI * 2); ctx.stroke();
  }

  private tryCast(tier = 0) {
    if (!this.rodOut) { this.rodOut = true; this.ev.onRodOut?.(); }
    if (this.bagFull) { this.ev.onToast?.('Tas penuh! Jual ikan dulu.'); return; }
    const t = this.findTarget(tier);
    if (!t) { this.ev.onToast?.('Hadapkan karakter ke air dulu'); return; }
    this.castTier = tier;
    this.target = t;
    this.castT = 0;
    const sh = this.shoal;
    this.castInShoal = !!sh && Math.hypot(t.wx - sh.x, t.wy - sh.y) <= sh.r;
    this.castKind = sh ? sh.kind : 'ikan';
    this.castBaitLuck = this.baitLuck;
    this.castBaitSpeed = this.baitSpeed;
    this.ev.onCast?.();
    if (this.castInShoal) this.ev.onToast?.(this.castKind === 'raksasa' ? 'Sesuatu yang SANGAT besar menyambar umpanmu!' : this.castKind === 'hiu' ? 'Hiu raksasa menyambar umpanmu!' : 'Kena gerombolan ikan! Peluang langka naik');
    this.setPhase('cast');
  }

  private hook(auto = false) {
    if (!this.fish) return;
    // Perfect Hook: tarik tepat di 0,4 detik pertama setelah ikan menyambar (auto-mancing tidak dapat)
    const perfect = !auto && this.biteMax - this.biteT <= 0.4;
    const e = this.easeEff();
    const diff = Math.max(0.8, RARITY[this.fish.species.rarity].diff * (1 - 0.18 * e));
    this.reel = {
      fishPos: 50, fishTarget: 50, tNext: 0.5,
      zone: 36, zoneV: 0,
      zoneH: 15 + 24 * e + Math.min(6, this.level * 0.2), // zona hijau ikut joran: Joran Kayu kecil (~21), Naga Laut lebar (~45)
      prog: 33 + 12 * e, time: 0, diff,
    };
    const gk: Partial<Record<Rarity, number>> = { legendary: 1, mythic: 1.2, divine: 1.4, secret: 1.6 };
    const k = gk[this.fish.species.rarity];
    if (k) this.reel.gm = { k, mode: 'idle', t: 0, next: 2.4 / k, slot: 0, toSlot: 0, fx: 0, name: '', fake: false, pend: '', burst: 0, shake: 0, invert: 0, shrink: 0, fog: 0, wave: 0, twin: 0, msg: 'Siap!', msgT: 1.1, msgAge: 0, flash: 0, line: 0, zh0: this.reel.zoneH };
    this.pullK = 0;
    if (perfect) {
      this.perfStreak++;
      this.reel.prog = Math.min(80, this.reel.prog + 15 + Math.min(this.perfStreak - 1, 3) * 4); // bekal progres + bonus beruntun
      if (this.target) this.splash(this.target.wx, this.target.wy, 12);
      this.ev.onToast?.(this.perfStreak > 1 ? 'PERFECT HOOK x' + this.perfStreak + '!' : 'PERFECT HOOK!');
    } else this.perfStreak = 0;
    if (this.reel.gm) { this.reel.prog = 15; this.reel.zoneH *= 0.72; this.reel.gm.zh0 = this.reel.zoneH; } // mulai dari bawah & zona hijau lebih sempit (menantang)
    this.holding = true;
    this.setPhase('reel');
  }

  /** Slot posisi bar yang muat di layar: -1 = kiri, 0 = tengah (asli), 1 = kanan. */
  private gmSlots(): number[] {
    const mw = clamp(this.cssH * 0.1, 30, 46);
    const mx = Math.max(130, Math.min(this.cssW * 0.64, this.cssW - 190 - mw));
    const unit = mw + 9 + 26;
    const out = [0];
    if (mx - unit >= 40) out.push(-1);
    if (mx + mw + 10 + 9 + unit <= this.cssW - 170) out.push(1);
    return out;
  }
  private gmUnit(): number { return clamp(this.cssH * 0.1, 30, 46) + 9 + 26; }

  private gmSay(gm: Gm, msg: string, t = 99) { gm.msg = msg; gm.msgT = t; gm.msgAge = 0; if (msg !== 'Ikuti' && msg !== 'Daratkan!') gm.flash = 0.35; }

  /** Mulai efek gangguan (tanpa pindah bar). */
  private gmEffect(gm: Gm, name: string) {
    const d = (a: number, b: number) => (a + Math.random() * b);
    if (name === 'Melaju!') gm.burst = 1.5;
    else if (name === 'Goyang!') gm.shake = 1.4;
    else if (name === 'Terbalik!') gm.invert = 1.5;
    else if (name === 'Kecil!') gm.shrink = 2.2;
    else if (name === 'Kabut!') gm.fog = 1.8;
    else if (name === 'Ombak!') gm.wave = 2.0;
    else if (name === 'Kembar!') gm.twin = 2.2;
    this.gmSay(gm, name, name === 'Kecil!' || name === 'Kembar!' ? 2.0 : 1.5);
    gm.next = d(2.4, 1.6) / gm.k;
  }

  private updateGimmick(r: Reel, gm: Gm, dt: number, inZone: boolean) {
    // geser bar menuju slot tujuan (halus)
    const want = gm.slot * this.gmUnit();
    gm.fx += (want - gm.fx) * Math.min(1, 14 * dt);
    gm.msgAge += dt;
    if (gm.flash > 0) gm.flash -= dt;
    if (gm.msgT > 0) { gm.msgT -= dt; if (gm.msgT <= 0 && gm.mode === 'idle') { gm.msg = 'Ikuti'; gm.msgAge = 0; } }
    if (gm.burst > 0) gm.burst -= dt;
    if (gm.invert > 0) gm.invert -= dt;
    if (gm.shrink > 0) gm.shrink -= dt;
    if (gm.fog > 0) gm.fog -= dt;
    if (gm.twin > 0) gm.twin -= dt;
    if (gm.wave > 0) { gm.wave -= dt; r.zoneV = clamp(r.zoneV + Math.sin(r.time * 7) * 150 * dt, -85, 85); } // ombak mendorong zona
    if (gm.shake > 0) {
      gm.shake -= dt;
      r.fishPos = clamp(r.fishPos + (Math.sin(r.time * 30) - Math.sin((r.time - dt) * 30)) * 6, 0, 100); // bergetar tanpa melenceng
    }
    // zona mengecil / kembali normal (animasi halus)
    const zt = gm.shrink > 0 ? gm.zh0 * 0.58 : gm.zh0;
    r.zoneH += (zt - r.zoneH) * Math.min(1, 7 * dt);
    r.zone = Math.min(r.zone, 100 - r.zoneH);
    // tali: mulai dari 0%, menegang (naik) kalau ikan di luar zona, kendur pelan kalau di dalam
    gm.line = clamp(gm.line + (inZone ? -1.5 : (12 + 6 * gm.k) * (gm.burst > 0 ? 1.5 : 1)) * dt, 0, 100); // tali mulai 0%, naik cepat kalau ikan di luar zona, turun pelan kalau di dalam; putus di 100%

    if (r.prog >= 78) { // tahap akhir: tidak ada gangguan lagi
      gm.mode = 'idle'; gm.next = 99; gm.burst = gm.shake = gm.invert = gm.shrink = gm.fog = gm.wave = gm.twin = 0;
      if (gm.msg !== 'Daratkan!') this.gmSay(gm, 'Daratkan!');
      return;
    }
    if (gm.msg === 'Daratkan!') { this.gmSay(gm, 'Ikuti', 0); gm.next = 1.5 / gm.k; }

    if (gm.mode === 'idle') {
      gm.next -= dt;
      if (gm.next > 0) return;
      const slots = this.gmSlots();
      const roll = Math.random();
      if (slots.length > 1 && roll < 0.3) {
        const fake = roll > 0.24; // sebagian kecil cuma tipuan
        const others = slots.filter((x) => x !== gm.slot);
        let to = others[Math.floor(Math.random() * others.length)];
        let name = Math.abs(to - gm.slot) > 1 ? 'Pindah!' : 'Geser!';
        if (!fake && gm.slot !== 0 && Math.random() < 0.5) { to = 0; name = 'Balik!'; }
        gm.toSlot = to; gm.fake = fake; gm.name = fake ? 'Tipuan!' : name; gm.pend = '';
        gm.mode = 'warn'; gm.t = 0.7; this.gmSay(gm, 'Siap!');
      } else {
        const pool = ['Melaju!', 'Goyang!', 'Terbalik!', 'Kecil!', 'Kabut!', 'Ombak!', 'Kembar!'];
        const name = pool[Math.floor(Math.random() * pool.length)];
        if (name === 'Terbalik!' || name === 'Kecil!') { // dua gangguan yang paling bikin kaget dikasih peringatan dulu
          gm.pend = name; gm.toSlot = gm.slot; gm.fake = true; gm.mode = 'warn'; gm.t = 0.6; this.gmSay(gm, 'Awas!');
        } else this.gmEffect(gm, name);
      }
    } else if (gm.mode === 'warn') {
      gm.t -= dt;
      if (gm.t <= 0) {
        if (gm.pend) { const n = gm.pend; gm.pend = ''; gm.mode = 'idle'; this.gmEffect(gm, n); }
        else { gm.mode = 'tele'; gm.t = 0.95; this.gmSay(gm, gm.name); }
      }
    } else if (gm.mode === 'tele') {
      gm.t -= dt;
      if (gm.t <= 0) {
        if (!gm.fake) {
          gm.slot = gm.toSlot;
          r.zoneV = clamp(r.zoneV + (Math.random() < 0.5 ? -1 : 1) * 55, -85, 85); // bar pindah = zona ikut tersentak
        }
        gm.mode = 'idle';
        if (gm.fake) this.gmSay(gm, 'Tipuan!', 0.6); else this.gmSay(gm, 'Ikuti', 0);
        gm.next = (2.4 + Math.random() * 1.6) / gm.k;
      }
    }
  }

  private escape(msg: string) {
    this.perfStreak = 0;
    if (this.target) this.splash(this.target.wx, this.target.wy, 10);
    this.ev.onToast?.(msg);
    this.target = null;
    this.fish = null;
    this.holding = false;
    this.setPhase('idle');
  }

  private splash(x: number, y: number, n: number) {
    // warna & jumlah percikan mengikuti joran yang dipakai (tiap joran beda)
    const b = rodBurst(this.profile.rodId || 'default');
    const total = Math.round(n * b.nm);
    for (let i = 0; i < total; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
      const v = 20 + Math.random() * 36;
      this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0, max: 0.5 + Math.random() * 0.4, col: b.cols[Math.floor(Math.random() * b.cols.length)], s: b.size });
    }
  }

  // joran naga: naga muncul saat ikan ditangkap, jadi tahap menangkap sedikit lebih lama
  /** Titik tempat ikan/umpan berada: dari titik gigitan, ditarik pelan ke arah karakter sesuai kemajuan tarikan. */
  private pullPoint(): { x: number; y: number } {
    const tg = this.target;
    if (!tg) return { x: this.px, y: this.py };
    return { x: tg.wx + (this.px - tg.wx) * this.pullK, y: tg.wy + (this.py - 14 - tg.wy) * this.pullK };
  }

  private catchDur() {
    const kd = rodCatchKind(this.profile.rodId || 'default');
    return kd === 'dragon' || kd === 'seadragon' ? 2.1 : kd === 'tentacle' ? 1.8 : 1.6; // pelan: ikan ditarik sampai ke tangan dulu baru dihitung tertangkap
  }

  private inputVec(): { x: number; y: number } {
    let x = this.joyX;
    let y = this.joyY;
    const k = this.keys;
    if (k.has('ArrowLeft') || k.has('KeyA')) x -= 1;
    if (k.has('ArrowRight') || k.has('KeyD')) x += 1;
    if (k.has('ArrowUp') || k.has('KeyW')) y -= 1;
    if (k.has('ArrowDown') || k.has('KeyS')) y += 1;
    const m = Math.hypot(x, y);
    if (m < 0.2) return { x: 0, y: 0 };
    if (m > 1) { x /= m; y /= m; }
    return { x, y };
  }

  private update(dt: number) {
    this.time += dt;
    this.autoStep(dt);
    const ph = this.phase;

    // gerak
    const canMove = ph === 'idle' || ph === 'cast' || ph === 'wait';
    const v = canMove ? this.inputVec() : { x: 0, y: 0 };
    this.moving = v.x !== 0 || v.y !== 0;
    if (this.moving) {
      if ((ph === 'cast' || ph === 'wait') && Math.hypot(v.x, v.y) > 0.3) this.cancel();
      const spd = 56;
      const nx = this.px + v.x * spd * dt;
      if (this.free(nx, this.py)) this.px = nx;
      const ny = this.py + v.y * spd * dt;
      if (this.free(this.px, ny)) this.py = ny;
      if (Math.abs(v.x) > Math.abs(v.y)) this.dir = v.x > 0 ? 'right' : 'left';
      else this.dir = v.y > 0 ? 'down' : 'up';
      this.stepT += dt;
    } else {
      this.stepT = 0;
    }

    // dekat Toko Mancing? (hanya prop 'shop' yang fungsional, warung lain cuma dekorasi)
    {
      let near = false;
      for (const p of this.world.props) {
        if (p.kind !== 'shop') continue;
        const cx = (p.x + (p.w || 4) / 2) * TILE;
        const cy = (p.y + (p.h || 3)) * TILE;
        if (Math.hypot(this.px - cx, this.py - cy) < TILE * 3.6) { near = true; break; }
      }
      if (near !== this.nearShopNow) { this.nearShopNow = near; this.ev.onNearShop?.(near); }
    }

    // event Gerombolan Ikan
    if (this.shoal && this.shoalForced) {
      if (this.time >= this.shoal.until) { this.shoal = null; this.castInShoal = false; this.shoalForced = false; this.shoalId = -1; }
    } else {
      this.syncSharedShoal();
    }
    this.syncWeather();
    // pemain lain: geser halus menuju posisi terbaru dari server
    for (const r of this.remotes.values()) {
      const dx = (r.p.x ?? 0) - r.rx;
      const dy = (r.p.y ?? 0) - r.ry;
      const dd = Math.hypot(dx, dy);
      if (dd > 64) { r.rx = (r.p.x ?? 0); r.ry = (r.p.y ?? 0); }
      else { const k = 1 - Math.exp(-dt * 9); r.rx += dx * k; r.ry += dy * k; }
      r.moving = r.p.moving || dd > 1.2;
      if (r.moving) r.step += dt; else r.step = 0;
    }

    if (this.charging) {
      if (this.phase !== 'idle') this.charging = false;
      else {
        this.charge += dt * 0.85; // penuh = mulai lagi dari bawah
        if (this.charge >= 1) this.charge = 0;
      }
    }

    // fase mancing
    if (this.phase === 'cast') {
      this.castT += dt;
      if (this.castT >= 0.5 && this.target) {
        this.waitT = this.instantBite ? 0.2 : (2 + Math.random() * 5) * (this.castInShoal ? 0.45 : 1) * [1, 1.2, 1.45][this.castTier] * (1 - this.skill.speed) / (1 + this.castBaitSpeed);
        this.ripples.push({ x: this.target.wx, y: this.target.wy, t: 0 });
        this.splash(this.target.wx, this.target.wy, 8);
        this.setPhase('wait');
      }
    } else if (this.phase === 'wait' && this.target) {
      this.waitT -= dt;
      if (Math.random() < dt * 0.7) this.ripples.push({ x: this.target.wx + (Math.random() - 0.5) * 6, y: this.target.wy + (Math.random() - 0.5) * 3, t: 0.55 });
      if (this.waitT <= 0) {
        let rolled = this.castInShoal && this.castKind === 'raksasa' && Math.random() < Math.min(0.7, 0.25 + (this.luck + this.tierLuck()) * 0.4 + this.level / 250) ? rollGiant() : this.castInShoal && this.castKind === 'hiu' && Math.random() < Math.min(0.8, 0.15 + (this.luck + this.tierLuck()) * 0.5 + this.level / 200) ? rollShark() : rollFish(this.level, (this.luck + this.tierLuck() + this.castBaitLuck) + (this.castInShoal ? 2 : 0), Math.random, this.rodPower);
        if (this.forceRarity) rolled = this.rollForced(this.forceRarity);
        if (this.forceSize) rolled = withSize(rolled, this.forceSize);
        else if (this.skill.giant > 0 && Math.random() < this.skill.giant) rolled = withSize(rolled, 'besar');
        this.fish = rolled;
        this.fishMut = rollMutation(this.getWeather(), this.luck + this.tierLuck() + this.skill.mut, Math.random);
        this.biteT = 1.5 + 0.9 * this.easeEff();
        this.biteMax = this.biteT;
        this.ripples.push({ x: this.target.wx, y: this.target.wy, t: 0 });
        this.splash(this.target.wx, this.target.wy, 6);
        this.setPhase('bite');
        this.ev.onBite?.();
      }
    } else if (this.phase === 'bite') {
      this.biteT -= dt;
      if (this.target && Math.random() < dt * 8) this.ripples.push({ x: this.target.wx, y: this.target.wy, t: 0.3 });
      if (this.biteT <= 0) this.escape('Terlambat! Ikannya kabur.');
    } else if (this.phase === 'reel') {
      this.updateReel(dt);
    } else if (this.phase === 'catching') {
      this.catchT += dt;
      const kd = rodCatchKind(this.profile.rodId || 'default');
      if (kd && this.target && (kd === 'dragon' || kd === 'seadragon')) {
        // api (naga api) atau tetesan air (naga laut) keluar dari mulut naga
        const kk = Math.min(1, this.catchT / this.catchDur());
        const e = 1 - Math.pow(1 - kk, 2);
        const [hx, hy] = dragonPoint(this.target.wx, this.target.wy, this.px, this.py - 14, e);
        for (let i = 0; i < 2; i++) {
          this.parts.push({ x: hx, y: hy, vx: (Math.random() - 0.5) * 22, vy: -10 - Math.random() * 18, life: 0, max: 0.35 + Math.random() * 0.3, col: kd === 'dragon' ? ['#ffd27a', '#ff7a3a', '#ff6a3a'][Math.floor(Math.random() * 3)] : ['#bff3ff', '#2fd0ff', '#6fe3ff'][Math.floor(Math.random() * 3)], s: 1 + (Math.random() < 0.3 ? 1 : 0) });
        }
      }
      if (this.catchT >= this.catchDur() && this.fish) {
        const c = this.fish;
        this.setPhase('result');
        this.ev.onCatch?.(this.fishMut ? { ...c, mut: this.fishMut } : c);
      }
    }

    // efek
    for (const r of this.ripples) r.t += dt * 1.1;
    this.ripples = this.ripples.filter((r) => r.t < 1);
    for (const p of this.parts) {
      p.life += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 110 * dt;
    }
    this.parts = this.parts.filter((p) => p.life < p.max);

    // kamera
    const vw = (this.cssW * this.dpr) / this.S;
    const vh = (this.cssH * this.dpr) / this.S;
    const wpx = this.world.w * TILE;
    const hpx = this.world.h * TILE;
    const tx = wpx <= vw ? (wpx - vw) / 2 : clamp(this.px - vw / 2, 0, wpx - vw);
    const ty = hpx <= vh ? (hpx - vh) / 2 : clamp(this.py - 10 - vh / 2, 0, hpx - vh);
    const k = Math.min(1, dt * 7);
    this.camX += (tx - this.camX) * k;
    this.camY += (ty - this.camY) * k;
  }

  private snapCamera() {
    const vw = (this.cssW * this.dpr) / this.S;
    const vh = (this.cssH * this.dpr) / this.S;
    const wpx = this.world.w * TILE;
    const hpx = this.world.h * TILE;
    this.camX = wpx <= vw ? (wpx - vw) / 2 : clamp(this.px - vw / 2, 0, wpx - vw);
    this.camY = hpx <= vh ? (hpx - vh) / 2 : clamp(this.py - 10 - vh / 2, 0, hpx - vh);
  }

  private updateReel(dt: number) {
    const r = this.reel;
    r.time += dt;
    if (!this.target || !this.fish) return;

    // ikan bergerak ke titik acak, kadang menyentak ke ujung
    r.tNext -= dt;
    if (r.tNext <= 0) {
      r.fishTarget = 8 + Math.random() * 84;
      if (Math.random() < 0.16 * r.diff) r.fishTarget = Math.random() < 0.5 ? 5 : 95;
      r.tNext = (0.55 + Math.random() * 1.0) / r.diff;
    }
    const dp = r.fishTarget - r.fishPos;
    const spd = r.gm && r.gm.k >= 1.6 ? 0.62 : 1; // ikan Secret diperlambat (sebelumnya terlalu cepat)
    r.fishPos += Math.sign(dp) * Math.min(Math.abs(dp), 34 * r.diff * spd * (r.gm && r.gm.burst > 0 ? (spd < 1 ? 1.5 : 1.9) : 1) * dt);

    // zona hijau: tahan = naik, lepas = turun
    r.zoneV = clamp(r.zoneV + ((this.holding !== !!(r.gm && r.gm.invert > 0)) ? 230 : -190) * dt, -85, 85); // 'Terbalik!' membalik tombol
    r.zone += r.zoneV * dt;
    const maxZone = 100 - r.zoneH;
    if (r.zone < 0) { r.zone = 0; r.zoneV = Math.abs(r.zoneV) * 0.25; }
    if (r.zone > maxZone) { r.zone = maxZone; r.zoneV = -Math.abs(r.zoneV) * 0.25; }

    if (r.gm) this.updateGimmick(r, r.gm, dt, r.fishPos >= r.zone && r.fishPos <= r.zone + r.zoneH);
    const inZone = r.fishPos >= r.zone && r.fishPos <= r.zone + r.zoneH;
    const e = this.easeEff();
    // ikan legendary ke atas (punya meter Tali): bar ngisi jauh lebih lambat (~0.4x, makin sulit di tier atas) dan turunnya sedikit lebih cepat
    const slow = r.gm ? 0.45 / (1 + 0.15 * (r.gm.k - 1)) : 1;
    r.prog = clamp(r.prog + (inZone ? 24 * (1 + 0.3 * e) * slow : -(12 + 6 * r.diff) * (1 - 0.3 * e) * (r.gm ? 0.5 : 1)) * dt, 0, 100); // bar kuning turunnya dipelankan supaya tidak cepat habis
    this.pullK += (0.45 * (r.prog / 100) - this.pullK) * Math.min(1, 2.2 * dt); // ikan ditarik mendekat pelan-pelan

    this.reelRip -= dt;
    if (this.reelRip <= 0) {
      this.reelRip = 0.22;
      const pp = this.pullPoint();
      this.ripples.push({ x: pp.x + (Math.random() - 0.5) * 8, y: pp.y + (Math.random() - 0.5) * 4, t: 0.2 });
      if (inZone) this.splash(pp.x, pp.y, 2);
    }

    if (r.prog >= 100) {
      this.catchT = 0;
      this.splash(this.target.wx, this.target.wy, 16);
      this.holding = false;
      this.setPhase('catching');
    } else if (r.gm && r.gm.line >= 100) {
      this.escape('Talinya putus!');
    } else if (r.prog <= 0 || r.time > (r.gm ? 80 : 40)) {
      this.escape('Yah, ikannya lepas!');
    }
  }

  // ---------- gambar ----------
  private render() {
    const ctx = this.ctx;
    const S = this.S;
    const w = this.world;
    const CW = this.canvas.width;
    const CH = this.canvas.height;
    setCharRes(S); // karakter & joran digambar sesuai resolusi layar (HD), bukan kotak-kotak diperbesar
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#2872b4';
    ctx.fillRect(0, 0, CW, CH);

    const ox = Math.round(this.camX * S);
    const oy = Math.round(this.camY * S);
    ctx.setTransform(S, 0, 0, S, -ox, -oy);
    const vx0 = ox / S;
    const vy0 = oy / S;
    const vw = CW / S;
    const vh = CH / S;

    // terrain bisa beresolusi lebih tinggi dari TILE (versi HD). Yang digambar hanya potongan yang kelihatan
    // di layar (hemat GPU di HP), lalu dihaluskan.
    {
      const WW = w.w * TILE, WH = w.h * TILE;
      const sx = Math.max(0, Math.floor(vx0) - 1), sy = Math.max(0, Math.floor(vy0) - 1);
      const ex = Math.min(WW, Math.ceil(vx0 + vw) + 1), ey = Math.min(WH, Math.ceil(vy0 + vh) + 1);
      if (ex > sx && ey > sy) {
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = this.lowFx ? 'low' : 'high';
        const k = w.terrain.width / WW;
        ctx.drawImage(w.terrain, sx * k, sy * k, (ex - sx) * k, (ey - sy) * k, sx, sy, ex - sx, ey - sy);
        if (w.wash) {
          const kw = w.wash.width / WW;
          ctx.globalAlpha = 0.4 + 0.3 * Math.sin(this.time * 1.6);
          ctx.drawImage(w.wash, sx * kw, sy * kw, (ex - sx) * kw, (ey - sy) * kw, sx, sy, ex - sx, ey - sy);
          ctx.globalAlpha = 1;
        }
        ctx.imageSmoothingEnabled = false;
      }
    }

    // kilau air
    const tx0 = Math.max(0, Math.floor(vx0 / TILE) - 1);
    const ty0 = Math.max(0, Math.floor(vy0 / TILE) - 1);
    const tx1 = Math.min(w.w - 1, Math.ceil((vx0 + vw) / TILE) + 1);
    const ty1 = Math.min(w.h - 1, Math.ceil((vy0 + vh) / TILE) + 1);
    const t = this.time;
    const wx = this.getWeather();
    const isWat = (x: number, y: number) => x >= 0 && y >= 0 && x < w.w && y < w.h && (w.tiles[y][x] === 'deep' || w.tiles[y][x] === 'shallow');
    for (let ty = ty0; ty <= ty1; ty++) {
      for (let tx = tx0; tx <= tx1; tx++) {
        const tt = w.tiles[ty][tx];
        if (tt !== 'deep' && tt !== 'shallow') {
          // daratan: lapisan salju tipis + kilau es saat cuaca salju
          if (wx === 'salju' && (tt === 'sand' || tt === 'grass' || tt === 'dirt')) {
            ctx.fillStyle = 'rgba(244,250,255,0.5)';
            ctx.fillRect(tx * TILE, ty * TILE, TILE, TILE);
            const hh = (tx * 73 + ty * 151) % 17;
            ctx.fillStyle = 'rgba(255,255,255,0.9)';
            ctx.fillRect(tx * TILE + hh % 13, ty * TILE + (hh * 3) % 14, 2, 1);
            if ((tx + ty + Math.floor(t * 2)) % 11 === 0) ctx.fillRect(tx * TILE + 5, ty * TILE + 9, 1, 1);
          }
          continue;
        }
        const X0 = tx * TILE;
        const Y0 = ty * TILE;
        // busa ombak di tepi pantai (putus-putus, bergelombang)
        const sides: [number, number, number, number][] = [[0, -1, 0, 0], [0, 1, 0, TILE - 1], [-1, 0, 1, 0], [1, 0, 1, TILE - 1]];
        if (!w.wash) for (const [dx, dy, vert, off] of sides) {
          if (isWat(tx + dx, ty + dy)) continue;
          const nb = tx + dx >= 0 && ty + dy >= 0 && tx + dx < w.w && ty + dy < w.h;
          if (!nb) continue;
          for (let i = 0; i < TILE; i++) {
            if ((i + Math.floor(t * 3) + tx * 3 + ty) % 4 === 0) continue;
            const wob = Math.round(1.2 + 1.2 * Math.sin(t * 1.7 + i * 0.6 + tx + ty));
            const inset = off === 0 ? wob : -wob;
            ctx.fillStyle = 'rgba(255,255,255,' + (0.5 + 0.2 * Math.sin(t * 2 + i)).toFixed(2) + ')';
            if (vert) ctx.fillRect(X0 + off + inset, Y0 + i, 1, 1);
            else ctx.fillRect(X0 + i, Y0 + off + inset, 1, 1);
          }
        }
        // hujan: cincin riak kecil di air
        if (wx === 'hujan') {
          const hs = (tx * 7 + ty * 13) % 6;
          const ph2 = (t * 1.6 + hs * 0.37) % 1;
          if (hs < 3) {
            const rr = Math.round(1 + ph2 * 3);
            ctx.fillStyle = 'rgba(220,240,255,' + (0.85 * (1 - ph2)).toFixed(2) + ')';
            const cx2 = X0 + 3 + ((tx * 11 + ty * 5) % 10);
            const cy2 = Y0 + 4 + ((tx * 3 + ty * 7) % 8);
            ctx.fillRect(cx2 - rr, cy2, 1, 1); ctx.fillRect(cx2 + rr, cy2, 1, 1);
            ctx.fillRect(cx2 - rr + 1, cy2 - 1, rr * 2 - 1, 1); ctx.fillRect(cx2 - rr + 1, cy2 + 1, rr * 2 - 1, 1);
          }
        }
        // salju: serpihan es mengambang di air
        if (wx === 'salju' && (tx * 5 + ty * 9) % 4 === 0) {
          const sx = X0 + ((tx * 13 + ty * 7 + Math.floor(t * 0.8)) % 12);
          ctx.fillStyle = 'rgba(255,255,255,0.9)';
          ctx.fillRect(sx, Y0 + 5 + ((tx + ty) % 6), 3, 1);
          ctx.fillRect(sx + 1, Y0 + 6 + ((tx + ty) % 6), 1, 1);
        }
        // pelangi/aurora: kilau warna-warni di air
        if ((wx === 'pelangi' || wx === 'aurora') && (tx * 3 + ty * 11 + Math.floor(t * 2)) % 9 === 0) {
          ctx.fillStyle = wx === 'pelangi' ? ['#ff9ad5', '#ffe27a', '#8affc4', '#9ad0ff'][(tx + ty) % 4] : ['#6dffc0', '#8aa8ff', '#c08aff'][(tx + ty) % 3];
          ctx.globalAlpha = 0.8;
          ctx.fillRect(X0 + ((tx * 7 + ty * 3) % 12), Y0 + 7, 3, 1);
          ctx.globalAlpha = 1;
        }
        const ph = tx * 0.9 + ty * 1.7;
        const a = 0.2 + 0.12 * Math.sin(t * 2 + ph);
        const lx = (t * 4 + ph * 5.3) % 10;
        ctx.fillStyle = 'rgba(255,255,255,' + a.toFixed(3) + ')';
        ctx.fillRect(tx * TILE + Math.floor(lx), ty * TILE + ((ty * 5 + tx * 3) % 11) + 3, 5, 1);
        if ((tx * 7 + ty * 13 + Math.floor(t * 2)) % 23 === 0) {
          ctx.fillStyle = 'rgba(255,255,255,0.85)';
          ctx.fillRect(tx * TILE + 6, ty * TILE + 8, 2, 1);
        }
      }
    }

    const sh = this.shoal;
    if (sh && sh.x > vx0 - 70 && sh.x < vx0 + vw + 70 && sh.y > vy0 - 70 && sh.y < vy0 + vh + 70) {
      const k = (t * 0.8) % 1;
      ctx.strokeStyle = 'rgba(255,255,255,' + (0.5 * (1 - k)).toFixed(3) + ')';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(sh.x, sh.y, 8 + k * sh.r * 0.85, 4 + k * sh.r * 0.45, 0, 0, Math.PI * 2);
      ctx.stroke();
      if (sh.kind === 'hiu') this.drawSharkEvent(ctx, sh, t);
      else if (sh.kind === 'raksasa') this.drawGiantEvent(ctx, sh, t);
      for (let i = 0; i < (sh.kind === 'ikan' ? 11 : 3); i++) {
        const dir = i % 2 ? 1 : -1;
        const a = t * 0.7 * dir + i * 0.57;
        const rr = 7 + ((i * 37) % 19) * 1.3;
        const fx = sh.x + Math.cos(a) * rr * 1.7;
        const fy = sh.y + Math.sin(a) * rr * 0.95;
        const heading = Math.atan2(Math.cos(a) * dir * 0.95, -Math.sin(a) * dir * 1.7);
        ctx.save();
        ctx.translate(fx, fy);
        ctx.rotate(heading);
        ctx.fillStyle = 'rgba(8,48,104,0.38)';
        ctx.beginPath(); ctx.ellipse(0, 0, 3.6, 1.7, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.moveTo(-3, 0); ctx.lineTo(-6.2, -1.9); ctx.lineTo(-6.2, 1.9); ctx.closePath(); ctx.fill();
        ctx.restore();
        if ((i + Math.floor(t * 3)) % 7 === 0) { ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fillRect(Math.round(fx + 2), Math.round(fy - 3), 1, 1); }
      }
    }

    for (const r of this.ripples) drawRipple(ctx, r.x, r.y, r.t);

    // posisi umpan
    const ph = this.phase;
    const tg = this.target;
    const rod = ph === 'cast' || ph === 'wait' || ph === 'bite' || ph === 'reel' || ph === 'catching';
    const shake = ph === 'reel' ? Math.sin(t * 40) * 1.2 : ph === 'bite' ? Math.sin(t * 50) * 1.4 : 0;
    const geo = rodGeometry(Math.round(this.px), Math.round(this.py), this.dir, shake);
    let bx = 0;
    let by = 0;
    let showBobber = false;
    if (tg && (ph === 'wait' || ph === 'bite')) {
      bx = tg.wx; by = tg.wy; showBobber = true;
      const dip = ph === 'bite' ? 2.5 + Math.sin(t * 38) * 1.3 : Math.sin(t * 3) * 0.7;
      drawBobber(ctx, bx, by, dip, this.profile.rodId || 'default');
      by += dip;
    } else if (tg && ph === 'cast') {
      const k = Math.min(1, this.castT / 0.5);
      bx = geo.tx + (tg.wx - geo.tx) * k;
      by = geo.ty + (tg.wy - geo.ty) * k - Math.sin(k * Math.PI) * 16;
      showBobber = true;
      drawBobber(ctx, bx, by, 0, this.profile.rodId || 'default');
    } else if (tg && ph === 'reel') {
      const pp = this.pullPoint();
      bx = pp.x; by = pp.y;
      const rk = rodCatchKind(this.profile.rodId || 'default');
      if (rk === 'dragon' || rk === 'seadragon') drawDragonPeek(ctx, bx + 12, by + 2, t, rk);
      if (this.fish) { // bayangan ikan di dalam air ikut ditarik mendekat
        const ac = ctx as CanvasRenderingContext2D & { filter?: string };
        const hf = 'filter' in ac && !this.lowFx;
        if (hf) ac.filter = 'brightness(0)';
        ctx.globalAlpha = this.lowFx ? 0.2 : 0.3;
        drawFish(ctx, this.fish.species, bx, by + 1, 0.42, Math.sin(t * 7) * 0.12, this.px < bx);
        ctx.globalAlpha = 1;
        if (hf) ac.filter = 'none';
      }
    }

    // objek berurutan menurut y
    type Ent = { y: number; f: () => void };
    const ents: Ent[] = [];
    for (const p of w.props) {
      const bxp = p.x * TILE;
      const byp = p.y * TILE;
      const pw = (p.w || 1) * TILE;
      const ph2 = (p.h || 1) * TILE;
      if (bxp + pw < vx0 - 30 || bxp > vx0 + vw + 30 || byp + ph2 < vy0 - 30 || byp > vy0 + vh + 40) continue;
      switch (p.kind) {
        case 'palm': ents.push({ y: byp + 15, f: () => drawPalm(ctx, p, t) }); break;
        case 'rock': ents.push({ y: byp + 13, f: () => drawRock(ctx, p) }); break;
        case 'fountain': ents.push({ y: byp + ph2 - 6, f: () => drawFountain(ctx, p, t) }); break;
        case 'bench': ents.push({ y: byp + 14, f: () => drawBench(ctx, p) }); break;
        case 'table': ents.push({ y: byp + 14, f: () => drawTable(ctx, p, t) }); break;
        case 'stool': ents.push({ y: byp + 14, f: () => drawStool(ctx, p) }); break;
        case 'sign': ents.push({ y: byp + 14, f: () => drawSign(ctx, p) }); break;
        case 'bush': ents.push({ y: byp + 14, f: () => drawBush(ctx, p) }); break;
        case 'npc': ents.push({ y: byp + 15, f: () => drawNpc(ctx, p, t) }); break;
        case 'stall': ents.push({ y: byp + ph2 - 2, f: () => drawStall(ctx, p, t) }); break;
        case 'flowers': ents.push({ y: byp + 8, f: () => drawFlowers(ctx, p) }); break;
        case 'barrel': ents.push({ y: byp + 14, f: () => drawBarrel(ctx, p) }); break;
        case 'crate': ents.push({ y: byp + 14, f: () => drawCrate(ctx, p) }); break;
        case 'net': ents.push({ y: byp + 15, f: () => drawNet(ctx, p, t) }); break;
        case 'umbrella': ents.push({ y: byp + 14, f: () => drawUmbrella(ctx, p) }); break;
        case 'boat': ents.push({ y: byp + 12, f: () => drawBoat(ctx, p, t) }); break;
        case 'giantfish': ents.push({ y: byp + 20, f: () => drawGiantFish(ctx, p, t) }); break;
        case 'shop': ents.push({ y: byp + ph2 - 2, f: () => drawShop(ctx, p, t) }); break;
        case 'pine': ents.push({ y: byp + 15, f: () => drawPine(ctx, p) }); break;
        case 'lighthouse': ents.push({ y: byp + 30, f: () => drawLighthouse(ctx, p, t) }); break;
        case 'bigtree': ents.push({ y: byp + 44, f: () => drawBigTree(ctx, p) }); break;
        default: ents.push({ y: byp + 15, f: () => drawLamp(ctx, p, t) });
      }
    }
    const show = ph === 'idle' ? this.held : null;
    const rodId = this.profile.rodId || 'default';
    ents.push({
      y: this.py,
      f: () => {
        if (show && show.species.giant) drawShowFish(ctx, this.px, this.py, show.species, show.weight);
        drawPlayer(ctx, this.px, this.py, this.dir, this.moving, this.stepT, rod, shake, this.pal, rodId, !rod && !show && this.rodOut, !!show);
        if (show && !show.species.giant) drawShowFish(ctx, this.px, this.py, show.species, show.weight);
      },
    });
    for (const r of this.remotes.values()) {
      if (r.rx < vx0 - 30 || r.rx > vx0 + vw + 30 || r.ry < vy0 - 30 || r.ry > vy0 + vh + 40) continue;
      ents.push({ y: r.ry, f: () => this.drawRemote(ctx, r, t) });
    }
    ents.sort((a, b) => a.y - b.y);
    for (const e of ents) e.f();
    for (const r of this.remotes.values()) {
      if (r.rx < vx0 - 200 || r.rx > vx0 + vw + 200 || r.ry < vy0 - 200 || r.ry > vy0 + vh + 200) continue;
      this.drawRemoteLine(ctx, r, t);
    }

    // tali pancing
    if (rod && tg && ph !== 'catching') {
      const sag = ph === 'reel' ? 2 : ph === 'cast' ? 4 : 7 + Math.sin(t * 2) * 1.2;
      drawLine(ctx, geo.tx, geo.ty, bx, by - (showBobber ? 3 : 0), sag, this.profile.rodId || 'default');
    }
    if (ph === 'bite') {
      drawBubbleAlert(ctx, this.px, this.py - 35, t);
      if (tg) {
        drawRipple(ctx, tg.wx, tg.wy, (t * 1.6) % 1); drawStarPop(ctx, tg.wx, tg.wy - 11, t);
        // cincin emas mengecil = jendela Perfect Hook (tarik sebelum cincin habis)
        const el = this.biteMax - this.biteT;
        if (el < 0.4) {
          ctx.strokeStyle = 'rgba(255,214,90,0.95)';
          ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.arc(tg.wx, tg.wy, 3 + (1 - el / 0.4) * 13, 0, Math.PI * 2); ctx.stroke();
        }
      }
    }

    // ikan melompat ke tangan
    if (ph === 'catching' && tg && this.fish) {
      const k = Math.min(1, this.catchT / this.catchDur());
      const kind = rodCatchKind(this.profile.rodId || 'default');
      const sp0 = this.pullPoint(); // mulai dari posisi ikan terakhir saat ditarik
      if (kind === 'dragon' || kind === 'seadragon') {
        // naga muncul dari air, menggigit ikan lalu melengkung ke karakter
        const [hx, hy] = drawDragon(ctx, sp0.x, sp0.y, this.px, this.py - 14, k, t, kind);
        const sgn = this.px >= tg.wx ? 1 : -1;
        drawFish(ctx, this.fish.species, hx + sgn * 8, hy + 1, 0.4, -0.3 * sgn + Math.sin(t * 14) * 0.15, this.px < tg.wx, this.fishMut);
      } else {
        const x = sp0.x + (this.px - sp0.x) * k;
        const y = sp0.y + (this.py - 14 - sp0.y) * k - Math.sin(k * Math.PI) * 26;
        if (kind === 'tentacle') drawTentacles(ctx, sp0.x, sp0.y, x, y, k, t);
        // arah ikan mengikuti arah terbang: kepala di depan (sprite menghadap kanan; kalau terbang ke kiri, dicerminkan)
        const vx = this.px - sp0.x;
        const vy = (this.py - 14 - sp0.y) - Math.cos(k * Math.PI) * Math.PI * 26;
        const goLeft = vx < 0;
        const ang = goLeft ? Math.atan2(-vy, -vx) : Math.atan2(vy, vx);
        const pitch = Math.max(-1.0, Math.min(1.0, ang)) + Math.sin(k * 20) * 0.1;
        drawFish(ctx, this.fish.species, x, y, 0.55, pitch, goLeft, this.fishMut);
      }
    }

    for (const p of this.parts) {
      const a = 1 - p.life / p.max;
      ctx.globalAlpha = Math.max(0, a);
      ctx.fillStyle = p.col;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.s || 1, p.s || 1);
    }
    ctx.globalAlpha = 1;

    // lapisan layar
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    {
      const wid = this.getWeather();
      const fade = this.weatherForce ? 1 : Math.min(1, this.weatherK / 0.06, (1 - this.weatherK) / 0.06);
      this.fx.draw(ctx, CW, CH, S, t, wid, fade);
    }
    if (this.vignette && !this.lowFx) { ctx.fillStyle = this.vignette; ctx.fillRect(0, 0, CW, CH); }
    this.drawTags(ox, oy);
    if (ph === 'reel') this.drawMeter();
  }

  private drawRemote(ctx: CanvasRenderingContext2D, r: { p: RemotePlayer; rx: number; ry: number; step: number; moving: boolean; pal: Pal }, t: number) {
    const p = r.p;
    const x = Math.round(r.rx);
    const y = Math.round(r.ry);
    const sp = p.held && !p.casting ? SPECIES_BY_ID[p.held.s] : null;
    drawPlayer(ctx, x, y, p.dir, r.moving, r.step, p.casting, 0, r.pal, p.rodId, !p.casting && !sp, !!sp);
    if (sp && p.held) drawShowFish(ctx, x, y, sp, p.held.w);
  }

  /** Umpan + tali pemain lain. Digambar setelah semua objek supaya tidak tertutup pohon/bangunan. */
  private drawRemoteLine(ctx: CanvasRenderingContext2D, r: { p: RemotePlayer; rx: number; ry: number }, t: number) {
    const p = r.p;
    if (!p.casting) return;
    const x = Math.round(r.rx);
    const y = Math.round(r.ry);
    const dir: Dir = (p.dir as Dir) in DIRV ? (p.dir as Dir) : 'down';
    // kalau titik lempar belum terkirim, tebak 2,5 petak di depan karakter supaya tali tetap terlihat
    const hasT = Number(p.bx) > 0 && Number(p.by) > 0;
    const bx = hasT ? Number(p.bx) : x + DIRV[dir].x * TILE * 2.5;
    const by = hasT ? Number(p.by) : y - 1 + DIRV[dir].y * TILE * 2.5;
    const g = rodGeometry(x, y, dir, 0);
    const dip = Math.sin(t * 3 + x);
    drawBobber(ctx, bx, by, dip, p.rodId || 'default');
    drawLine(ctx, g.tx, g.ty, bx, by - 3, 7, p.rodId || 'default');
  }

  private pillText(text: string, cx: number, cy: number, size: number, bg: string, fg: string, padX: number, stroke?: string) {
    const ctx = this.ctx;
    ctx.font = '700 ' + size + 'px "Pixelify Sans", ui-monospace, monospace';
    const tw = ctx.measureText(text).width;
    const h = size * 1.7;
    const w = tw + padX * 2;
    ctx.fillStyle = bg;
    this.rrect(cx - w / 2, cy - h / 2, w, h, h / 2.6);
    ctx.fill();
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = Math.max(1, size * 0.14); ctx.stroke(); }
    ctx.fillStyle = fg;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, cx, cy + size * 0.06);
    return w;
  }

  private outlined(text: string, cx: number, cy: number, size: number, fg: string) {
    const ctx = this.ctx;
    ctx.font = '700 ' + size + 'px "Pixelify Sans", ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(1.5, size * 0.16);
    ctx.strokeStyle = 'rgba(20,14,8,0.35)';
    ctx.strokeText(text, cx, cy);
    ctx.fillStyle = fg;
    ctx.fillText(text, cx, cy);
  }

  // ---------- nama berwarna + lencana sesuai role (dev / admin / premium) ----------
  private roleColors(role?: string): string[] | null {
    return role === 'dev' ? ['#22d3ee', '#818cf8', '#e879f9'] : role === 'admin' ? ['#ff6b6b', '#ffd0d0', '#e5383b'] : role === 'premium' ? ['#f5c84b', '#fff3b0', '#ff9a3c'] : null;
  }

  private drawRoleBadge(role: string, bx: number, by: number, r: number, u: number) {
    const ctx = this.ctx;
    if (role === 'premium') {
      ctx.fillStyle = '#4aa3ff';
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = Math.max(1, u * 0.8);
      ctx.beginPath(); ctx.arc(bx, by, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1.5, u * 1.4);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(bx - r * 0.45, by); ctx.lineTo(bx - r * 0.1, by + r * 0.35); ctx.lineTo(bx + r * 0.5, by - r * 0.35); ctx.stroke();
      return;
    }
    const dev = role === 'dev';
    ctx.save();
    ctx.translate(bx - r, by - r);
    ctx.scale((r * 2) / 24, (r * 2) / 24);
    const g = ctx.createLinearGradient(0, 0, 24, 24);
    (dev ? ['#22d3ee', '#818cf8', '#e879f9'] : ['#ff6b6b', '#e5383b', '#9b111e']).forEach((c, i) => g.addColorStop(i / 2, c));
    ctx.fillStyle = g;
    ctx.fill(new Path2D('M12 1.2l2.5 1.9 3.1-.2 1.1 2.9 2.6 1.8-.9 3 .9 3-2.6 1.8-1.1 2.9-3.1-.2L12 22.8l-2.5-1.9-3.1.2-1.1-2.9-2.6-1.8.9-3-.9-3 2.6-1.8 1.1-2.9 3.1.2z'));
    ctx.fillStyle = '#ffffff';
    if (dev) ctx.fill(new Path2D('M13 5.6L7.6 13h3.5l-1 5.4L16.4 11h-3.6z'));
    else {
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.stroke(new Path2D('M7.5 12.3l3 3 6-6.4'));
    }
    ctx.restore();
  }

  // nama (warna sesuai role) + lencana + teks polos (mis. " · Lv5"), rata tengah di cx. pill = latar kapsul (kalau null: teks bergaris tepi).
  private roleTag(name: string, rest: string, role: string | undefined, cx: number, cy: number, size: number, u: number, pill: { bg: string; stroke: string; fg: string; padX: number } | null) {
    const ctx = this.ctx;
    ctx.font = '700 ' + size + 'px "Pixelify Sans", ui-monospace, monospace';
    const cols = this.roleColors(role);
    const br = cols ? 6.5 * u : 0;
    const gap = cols ? 4 * u : 0;
    const wn = ctx.measureText(name).width;
    const wr = ctx.measureText(rest).width;
    const total = wn + (cols ? gap + br * 2 : 0) + wr;
    if (pill) {
      const h = size * 1.7;
      const w = total + pill.padX * 2;
      ctx.fillStyle = pill.bg;
      this.rrect(cx - w / 2, cy - h / 2, w, h, h / 2.6);
      ctx.fill();
      ctx.strokeStyle = pill.stroke; ctx.lineWidth = Math.max(1, size * 0.14); ctx.stroke();
    }
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    const put = (txt: string, x: number, fg: string | CanvasGradient) => {
      if (!pill) { ctx.lineWidth = Math.max(1.5, size * 0.16); ctx.strokeStyle = 'rgba(20,14,8,0.35)'; ctx.strokeText(txt, x, cy); }
      ctx.fillStyle = fg;
      ctx.fillText(txt, x, cy + (pill ? size * 0.06 : 0));
    };
    let x = cx - total / 2;
    let fg: string | CanvasGradient = pill ? pill.fg : '#ffffff';
    if (cols) { const g = ctx.createLinearGradient(x, 0, x + wn, 0); cols.forEach((c, i) => g.addColorStop(i / (cols.length - 1), c)); fg = g; }
    put(name, x, fg);
    x += wn;
    if (cols && role) { this.drawRoleBadge(role, x + gap + br, cy, br, u); x += gap + br * 2; ctx.font = '700 ' + size + 'px "Pixelify Sans", ui-monospace, monospace'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; }
    if (rest) put(rest, x, pill ? pill.fg : '#ffffff');
  }

  // label nama di atas karakter & NPC (digambar di layar supaya tajam)
  private drawTags(ox: number, oy: number) {
    const ctx = this.ctx;
    const S = this.S;
    const d = this.dpr;
    const u = Math.min(1.7, Math.max(0.8, this.cssH / 360)) * d;
    const sz = 11 * u;
    const sxp = this.px * S - ox;
    // ikan yang diangkat: nama, title & gelembung chat naik di atas ikan supaya ikannya kelihatan
    const lift = this.held && this.phase === 'idle' ? Math.max(0, showFishLift(this.held.species, this.held.weight) * S - 10 * u) : 0;
    const syHead = (this.py - 32 * CHAR_SCALE) * S - oy - lift;
    const syFeet = this.py * S - oy;
    if (this.charging && this.phase === 'idle') {
      // bar tenaga lempar: tegak di samping karakter, hijau (dekat) -> merah (jauh)
      const N = 9;
      const cols = ['#4ade80', '#4ade80', '#4ade80', '#a3e635', '#facc15', '#fb923c', '#f97316', '#ef4444', '#ef4444'];
      const bw = Math.max(11 * u, 4.4 * S);
      const bh = Math.max(74 * u, 31 * S);
      const gap = Math.max(1.4 * u, 0.5 * S);
      const off = Math.max(14 * u, 7 * S);
      let bx = sxp + off;
      if (bx + bw + 8 * u > this.canvas.width - 96 * u) bx = sxp - off - bw; // dekat tombol aksi -> pindah ke kiri karakter
      const by = syFeet - bh + 3 * u;
      const pad = Math.max(2.4 * u, 0.9 * S);
      ctx.fillStyle = '#ffffff';
      this.rrect(bx - pad, by - pad, bw + pad * 2, bh + pad * 2, 5 * u);
      ctx.fill();
      ctx.fillStyle = '#3a3330';
      this.rrect(bx, by, bw, bh, 3.5 * u);
      ctx.fill();
      const fh = Math.max(0, this.charge * bh);
      if (fh > 0) {
        const gr = ctx.createLinearGradient(0, by + bh, 0, by);
        gr.addColorStop(0, '#ffd23f'); gr.addColorStop(0.55, '#ff9f1c'); gr.addColorStop(1, '#ef4a2f');
        ctx.fillStyle = gr;
        this.rrect(bx, by + bh - fh, bw, fh, Math.min(3.5 * u, fh / 2));
        ctx.fill();
      }
      const tr = this.charge < 0.34 ? 0 : this.charge < 0.67 ? 1 : 2;
      this.pillText(['Normal', 'Sedang', 'Jauh'][tr], bx + bw / 2, by - pad - 12 * u, sz * 0.9, 'rgba(18,16,14,0.85)', ['#4ade80', '#facc15', '#ef4444'][tr], 8 * u);
    }
    // label warung dan ikan raksasa
    for (const p of this.world.props) {
      if (p.kind !== 'giantfish') continue; // warung = dekorasi murni, tanpa label
      const lx = (p.x * TILE + ((p.w || 1) * TILE) / 2) * S - ox;
      const ly = (p.y * TILE + (p.kind === 'giantfish' ? 8 : -4)) * S - oy;
      if (lx < -300 || lx > this.canvas.width + 300 || ly < -100 || ly > this.canvas.height + 100) continue;
      this.pillText((p.name || '') + (p.role ? ' · ' + p.role : ''), lx, ly, sz * 0.92, 'rgba(18,16,14,0.82)', p.kind === 'giantfish' ? '#ffd9a0' : '#f3ead8', 8 * u, p.kind === 'giantfish' ? 'rgba(255,170,60,0.95)' : 'rgba(245,196,81,0.9)');
    }
    // pemain lain: nama + gelembung chat
    const nowS = performance.now() / 1000;
    for (const r of this.remotes.values()) {
      const rx = r.rx * S - ox;
      const ry = (r.ry - 32 - (r.p.held && !r.p.casting ? 24 : 0)) * S - oy;
      if (rx < -200 || rx > this.canvas.width + 200 || ry < -100 || ry > this.canvas.height + 100) continue;
      this.roleTag(String(r.p.name || 'Tamu'), ' · Lv' + r.p.level, cleanNameRole(r.p.rl), rx, ry - 10 * u, sz * 0.85, u, { bg: 'rgba(18,16,14,0.82)', stroke: 'rgba(110,200,255,0.9)', fg: '#eaf7ff', padX: 7 * u });
      const b = this.bubbles.get(r.p.id);
      if (b && b.until > nowS) this.pillText(b.text, rx, ry - 34 * u, sz * 0.95, '#ffffff', '#222222', 9 * u, 'rgba(60,60,60,0.35)');
    }
    const mine = this.bubbles.get('me');
    if (mine && mine.until > nowS) this.pillText(mine.text, sxp, syHead - 34 * u, sz * 0.95, '#ffffff', '#222222', 9 * u, 'rgba(60,60,60,0.35)');
    // NPC
    for (const p of this.world.props) {
      if (p.kind !== 'npc') continue;
      const nx = (p.x * TILE + 8) * S - ox;
      const nyHead = (p.y * TILE + 15 - npcHeadH(p.name)) * S - oy;
      if (nx < -200 || nx > this.canvas.width + 200 || nyHead < -200 || nyHead > this.canvas.height + 100) continue;
      const near = Math.hypot(this.px - (p.x * TILE + 8), this.py - (p.y * TILE + 15)) < TILE * 3.6;
      this.pillText((p.name || '') + ' · ' + (p.role || ''), nx, nyHead - 10 * u, sz * 0.92, 'rgba(18,16,14,0.82)', '#f3ead8', 8 * u, 'rgba(245,196,81,0.9)');
      const showTip = near && nyHead > 150 * u; // jangan tampilkan gelembung kalau ketutup HUD atas
      if (!showTip) {
        const qy = nyHead - 38 * u;
        const qr = 9 * u;
        ctx.fillStyle = '#f5c451';
        ctx.strokeStyle = '#6b4a0a';
        ctx.lineWidth = Math.max(1.5, u);
        ctx.beginPath(); ctx.arc(nx, qy, qr, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#4a3206';
        ctx.font = '700 ' + qr * 1.3 + 'px "Pixelify Sans", ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('?', nx, qy + qr * 0.08);
      }
      if (showTip) {
        const tip = TIPS[Math.max(0, Math.floor((Number.isFinite(this.time) ? this.time : 0) / 6)) % TIPS.length] || TIPS[0];
        ctx.font = '700 ' + sz * 0.95 + 'px "Pixelify Sans", ui-monospace, monospace';
        const maxW = 150 * u;
        const words = tip.split(' ');
        const lines: string[] = [];
        let cur = '';
        for (const wd of words) {
          const tt = cur ? cur + ' ' + wd : wd;
          if (ctx.measureText(tt).width > maxW && cur) { lines.push(cur); cur = wd; } else cur = tt;
        }
        if (cur) lines.push(cur);
        const lh = sz * 1.3;
        const bw = Math.min(maxW, Math.max(...lines.map((l) => ctx.measureText(l).width))) + 14 * u;
        const bh = lines.length * lh + 10 * u;
        const bx = nx - bw / 2;
        const by = nyHead - 34 * u - bh;
        ctx.fillStyle = 'rgba(255,255,255,0.96)';
        this.rrect(bx, by, bw, bh, 8 * u);
        ctx.fill();
        ctx.beginPath(); ctx.moveTo(nx - 5 * u, by + bh - 1); ctx.lineTo(nx + 5 * u, by + bh - 1); ctx.lineTo(nx, by + bh + 7 * u); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#2b2118';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        lines.forEach((l, i) => ctx.fillText(l, nx, by + 5 * u + lh * (i + 0.5)));
      }
    }
    // pemain
    const pr = this.profile;
    // role (Developer/Admin/Premium) MENGGANTIKAN title level: kalau punya role, pil title hijau tidak digambar
    const hasRole = !!(this.roleColors(pr.role) && pr.role);
    if (pr.title && !hasRole) {
      const cy = syHead - 46 * u;
      ctx.font = '700 ' + sz * 0.9 + 'px "Pixelify Sans", ui-monospace, monospace';
      const tw = ctx.measureText(pr.title).width;
      const w = tw + 30 * u;
      const h = sz * 1.6;
      ctx.fillStyle = '#d7efd0';
      this.rrect(sxp - w / 2, cy - h / 2, w, h, h / 2.4);
      ctx.fill();
      ctx.strokeStyle = '#5faa66';
      ctx.lineWidth = Math.max(1, u * 0.9);
      ctx.stroke();
      // ikon kecil di kiri
      ctx.fillStyle = '#4aa356';
      this.rrect(sxp - w / 2 + 4 * u, cy - h * 0.32, h * 0.64, h * 0.64, 2 * u);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(sxp - w / 2 + 6.2 * u, cy + h * 0.2);
      ctx.lineTo(sxp - w / 2 + 4 * u + h * 0.32, cy - h * 0.2);
      ctx.lineTo(sxp - w / 2 + 4 * u + h * 0.6, cy + h * 0.2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#2c5a33';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(pr.title, sxp - w / 2 + 20 * u, cy + sz * 0.05);
    }
    // pil role (Developer / Admin / Premium) bentuknya seperti pil gelar, dengan animasi: gradien geser, kilau lewat, glow berdenyut
    const cols = this.roleColors(pr.role);
    if (cols && pr.role) {
      const tt = performance.now() / 1000;
      const label = pr.role === 'dev' ? 'DEVELOPER' : pr.role === 'admin' ? 'ADMIN' : 'PREMIUM';
      ctx.font = '700 ' + sz * 0.9 + 'px "Pixelify Sans", ui-monospace, monospace';
      const tw = ctx.measureText(label).width;
      const w = tw + 30 * u;
      const h = sz * 1.6;
      const cy2 = syHead - 46 * u; // menempati posisi title
      const x0 = sxp - w / 2;
      // gradien berulang yang bergeser pelan
      const shift = (tt * 0.3) % 1;
      const gx = x0 - w * shift;
      const g = ctx.createLinearGradient(gx, 0, gx + w * 2, 0);
      const seq = [...cols, ...cols, cols[0]];
      seq.forEach((c, i) => g.addColorStop(i / (seq.length - 1), c));
      ctx.save();
      ctx.shadowColor = cols[0];
      ctx.shadowBlur = this.lowFx ? 0 : (7 + 4 * Math.sin(tt * 3)) * u;
      ctx.fillStyle = g;
      this.rrect(x0, cy2 - h / 2, w, h, h / 2.4);
      ctx.fill();
      ctx.restore();
      ctx.strokeStyle = 'rgba(255,255,255,0.8)';
      ctx.lineWidth = Math.max(1, u * 0.9);
      this.rrect(x0, cy2 - h / 2, w, h, h / 2.4);
      ctx.stroke();
      // kilau putih miring yang lewat berkala
      ctx.save();
      this.rrect(x0, cy2 - h / 2, w, h, h / 2.4);
      ctx.clip();
      const k = (tt * 0.55) % 2; // 0..1 melintas, 1..2 jeda
      if (k < 1) {
        const sx2 = x0 - h + k * (w + h * 2);
        ctx.fillStyle = 'rgba(255,255,255,0.5)';
        ctx.beginPath();
        ctx.moveTo(sx2 + h * 0.5, cy2 - h / 2);
        ctx.lineTo(sx2 + h * 1.1, cy2 - h / 2);
        ctx.lineTo(sx2 + h * 0.6, cy2 + h / 2);
        ctx.lineTo(sx2, cy2 + h / 2);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      // ikon lencana di kiri (di atas lingkaran putih)
      const ix = x0 + 4 * u + h * 0.34;
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.beginPath(); ctx.arc(ix, cy2, h * 0.37, 0, Math.PI * 2); ctx.fill();
      this.drawRoleBadge(pr.role, ix, cy2, h * 0.29, u);
      ctx.font = '700 ' + sz * 0.9 + 'px "Pixelify Sans", ui-monospace, monospace';
      ctx.fillStyle = pr.role === 'admin' ? '#ffffff' : pr.role === 'premium' ? '#3b2a05' : '#0b0b14';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, x0 + 20 * u, cy2 + sz * 0.05);
    }
    this.roleTag(pr.name || 'Tamu', ' · Lv' + pr.level, pr.role, sxp, syHead - 24 * u, sz * 1.05, u, null);
  }

  private drawMeter() {
    const ctx = this.ctx;
    const r = this.reel;
    const d = this.dpr;
    ctx.setTransform(d, 0, 0, d, 0, 0);
    const gm = r.gm;
    const topOff = this.cssH < 500 ? 62 : 96;
    const avail = this.cssH - topOff - 110;
    const mh = clamp(avail, 110, 220);
    const top = topOff + Math.max(0, (avail - mh) / 2) + 14;
    const pad = 3;
    const inner = mh - pad * 2;
    const ypx = (pos: number) => top + mh - pad - (pos / 100) * inner;
    const mw = clamp(this.cssH * 0.1, 30, 46);
    const mx = Math.max(130, Math.min(this.cssW * 0.64, this.cssW - 190 - mw));
    const pbx = mx + mw + 10;
    const pbw = 9;

    // bayangan putus-putus: tempat bar akan pindah
    if (gm && (gm.mode === 'tele' || gm.mode === 'warn') && gm.toSlot !== gm.slot) {
      const gx = gm.toSlot * this.gmUnit();
      const blink = gm.mode === 'tele' ? 0.55 + 0.4 * Math.sin(r.time * 14) : 0.3;
      ctx.save();
      ctx.globalAlpha = blink;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 5]);
      this.rrect(mx + gx - 3, top - 3, mw + 6, mh + 6, 9); ctx.stroke();
      this.rrect(pbx + gx - 3, top - 3, pbw + 6, mh + 6, 8); ctx.stroke();
      ctx.restore();
    }
    if (gm) {
      ctx.save();
      ctx.translate(gm.fx, gm.wave > 0 ? Math.sin(r.time * 9) * 5 : 0);
      if (gm.invert > 0) ctx.translate(Math.sin(r.time * 40) * 1.6, 0); // bar bergetar kalau tombol terbalik
      // cahaya warna rarity di belakang bar (makin kencang saat ada gangguan)
      const busy = gm.burst > 0 || gm.shake > 0 || gm.invert > 0 || gm.fog > 0 || gm.wave > 0 || gm.twin > 0 || gm.shrink > 0;
      const rc = this.fish ? RARITY[this.fish.species.rarity].color : '#ffffff';
      ctx.save();
      ctx.shadowColor = rc;
      ctx.shadowBlur = this.lowFx ? 0 : (busy ? 16 + 6 * Math.sin(r.time * 12) : 8 + 3 * Math.sin(r.time * 4));
      ctx.fillStyle = 'rgba(255,255,255,0.01)';
      this.rrect(mx - 3, top - 3, mw + 6, mh + 6, 9); ctx.fill();
      ctx.restore();
    }

    // bar air (biru kehijauan) berbingkai putih
    ctx.fillStyle = '#ffffff';
    this.rrect(mx - 3, top - 3, mw + 6, mh + 6, 9);
    ctx.fill();
    const g = ctx.createLinearGradient(0, top, 0, top + mh);
    g.addColorStop(0, '#2b9aa8'); g.addColorStop(1, '#17657e');
    ctx.fillStyle = g;
    this.rrect(mx, top, mw, mh, 7);
    ctx.fill();

    // zona hijau muda
    const inZone = r.fishPos >= r.zone && r.fishPos <= r.zone + r.zoneH;
    const zt = ypx(r.zone + r.zoneH);
    const zh = (r.zoneH / 100) * inner;
    ctx.fillStyle = inZone ? '#9be8ae' : '#7fd195';
    this.rrect(mx + 3, zt, mw - 6, zh, 6);
    ctx.fill();
    ctx.strokeStyle = '#f2fff4';
    ctx.lineWidth = 2;
    ctx.stroke();

    // siluet ikan hitam
    const fy = ypx(r.fishPos);
    const fishK = (mw * 0.95) / 44; // siluet ikan hampir selebar bar (sebelumnya 0.5 = kekecilan, susah dilihat); 44 = lebar sprite ikan
    if (this.fish) {
      const anyCtx = ctx as CanvasRenderingContext2D & { filter?: string };
      const hasF = 'filter' in anyCtx && !this.lowFx;
      if (hasF) anyCtx.filter = 'brightness(0)';
      else if (this.lowFx) ctx.globalAlpha = 0.35;
      const fogA = gm && gm.fog > 0 ? 0.1 + 0.12 * (1 + Math.sin(r.time * 11)) : 1; // 'Kabut!': siluet nyaris hilang
      if (gm && gm.twin > 0) { // 'Kembar!': dua bayangan palsu (sedikit lebih pudar dari yang asli)
        for (let i = 0; i < 2; i++) {
          const dy = clamp(r.fishPos + Math.sin(r.time * (3 + i * 1.7) + i * 2.1) * 32, 4, 96);
          ctx.globalAlpha = 0.55;
          drawFish(ctx, this.fish.species, mx + mw / 2, ypx(dy), fishK, 0, false);
        }
      }
      ctx.globalAlpha = this.lowFx ? 0.35 : fogA;
      drawFish(ctx, this.fish.species, mx + mw / 2, fy, fishK, 0, false);
      ctx.globalAlpha = 1;
      if (hasF) anyCtx.filter = 'none';
      else if (this.lowFx) ctx.globalAlpha = 1;
    }

    // bar kemajuan (kuning -> hijau)
    ctx.fillStyle = '#ffffff';
    this.rrect(pbx - 3, top - 3, pbw + 6, mh + 6, 8);
    ctx.fill();
    ctx.fillStyle = '#2c2a28';
    this.rrect(pbx, top, pbw, mh, 5);
    ctx.fill();
    const ph = (r.prog / 100) * inner;
    if (ph > 0) {
      ctx.fillStyle = r.prog < 45 ? '#f2c230' : '#4cc35a';
      this.rrect(pbx + 1.5, top + mh - pad - ph, pbw - 3, ph, 3);
      ctx.fill();
    }

    // label rarity di atas bar
    const sp = this.fish ? this.fish.species : null;
    if (sp) {
      const nm = sp.rarity.charAt(0).toUpperCase() + sp.rarity.slice(1);
      ctx.font = '700 12px "Pixelify Sans", ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(20,20,24,0.85)';
      ctx.strokeText(nm, mx + (mw + pbw + 10) / 2, top - 14);
      ctx.fillStyle = sp.rarity === 'common' ? '#ffffff' : RARITY[sp.rarity].color;
      ctx.fillText(nm, mx + (mw + pbw + 10) / 2, top - 14);

      // ucapan ikan di kiri bar
      const lines: Record<string, string> = {
        common: 'Baru belajar, jangan buru-buru malu.',
        uncommon: 'Lumayan, tapi belum cukup.',
        rare: 'Yakin sanggup menarikku?',
        epic: 'Jorannmu bisa patah!',
        legendary: 'Aku bukan ikan biasa!',
        mythic: 'Semua yang mencoba pulang kosong.',
        divine: 'Cahayaku bukan untuk sembarang pemancing.',
        secret: 'Tak ada yang pernah menarikku sampai ke darat.',
      };
      const text = lines[sp.rarity] || lines.common;
      const fs = 11;
      ctx.font = '700 ' + fs + 'px "Pixelify Sans", ui-monospace, monospace';
      const tw = ctx.measureText(text).width + 22;
      const cx2 = mx - 14 - tw / 2;
      this.pillText(text, cx2, fy, fs, '#fffdf7', '#2b2b2b', 11, 'rgba(60,60,60,0.35)');
      ctx.fillStyle = '#fffdf7';
      ctx.beginPath(); ctx.moveTo(mx - 15, fy - 4); ctx.lineTo(mx - 15, fy + 4); ctx.lineTo(mx - 7, fy); ctx.closePath(); ctx.fill();
    }
    if (gm) {
      // meter tali + aba-aba di bawah bar
      const cxm = mx + (mw + pbw + 10) / 2;
      const lw = mw + pbw + 10;
      const ly = top + mh + 12;
      ctx.fillStyle = '#ffffff';
      this.rrect(mx - 3, ly - 3, lw + 6, 11, 5); ctx.fill();
      ctx.fillStyle = '#233b52';
      this.rrect(mx, ly, lw, 5, 3); ctx.fill();
      if (gm.line > 0) {
        ctx.fillStyle = gm.line < 45 ? '#5ec0ff' : gm.line < 75 ? '#f2c230' : '#ee5a4a';
        this.rrect(mx, ly, Math.max(4, (lw * gm.line) / 100), 5, 3); ctx.fill();
      }
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; // tulisan "Tali xx%" dihapus, meter tetap ada
      const MC: Record<string, string> = { 'Siap!': '#ffe27a', 'Awas!': '#ff9a5a', 'Pindah!': '#ffb26b', 'Geser!': '#ffb26b', 'Balik!': '#ffb26b', 'Melaju!': '#ff7a7a', 'Goyang!': '#c9a7ff', 'Tipuan!': '#7df9ff', 'Terbalik!': '#ff9ae6', 'Kecil!': '#ffd27a', 'Kabut!': '#c4d2e2', 'Ombak!': '#6fd3ff', 'Kembar!': '#e0a0ff', 'Daratkan!': '#7dff9a', 'Ikuti': '#f1d9a0' };
      const pul = (1 + 0.06 * Math.sin(r.time * 12)) * (1 + 0.55 * Math.max(0, 1 - gm.msgAge / 0.22)); // muncul membesar lalu mengecil
      ctx.save();
      ctx.translate(cxm, ly + 38);
      ctx.scale(pul, pul);
      ctx.font = '700 16px "Pixelify Sans", ui-monospace, monospace';
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(20,20,24,0.9)';
      ctx.strokeText(gm.msg, 0, 0);
      ctx.fillStyle = MC[gm.msg] || '#f1d9a0';
      ctx.fillText(gm.msg, 0, 0);
      ctx.restore();
      if (gm.flash > 0) { // kilatan saat gangguan baru muncul
        ctx.globalAlpha = Math.min(0.55, gm.flash * 1.6);
        ctx.fillStyle = '#ffffff';
        this.rrect(mx - 3, top - 3, lw + 6, mh + 6, 9); ctx.fill();
        ctx.globalAlpha = 1;
      }
      ctx.restore(); // balikkan translate geser bar
    }
    ctx.textAlign = 'start';
    ctx.textBaseline = 'alphabetic';
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  private rrect(x: number, y: number, w: number, h: number, rad: number) {
    const c = this.ctx;
    const r = Math.min(rad, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }
}
