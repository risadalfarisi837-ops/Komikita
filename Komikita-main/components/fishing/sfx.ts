// Efek suara game Mancing: dibuat langsung dengan WebAudio (tanpa file audio).
// Nyala/mati disimpan di localStorage, bawaannya nyala.
let ctx: AudioContext | null = null;
const KEY = 'komikita-fish-sfx';

export const sfxOn = (): boolean => {
  try { return localStorage.getItem(KEY) !== '0'; } catch { return true; }
};
export const setSfxOn = (on: boolean): void => {
  try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* abaikan */ }
};

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    if (!ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch { return null; }
}

function tone(c: AudioContext, freq: number, at: number, dur: number, type: OscillatorType, vol: number, slideTo?: number) {
  const t0 = c.currentTime + at;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g);
  g.connect(c.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.03);
}

export type Sfx = 'cast' | 'bite' | 'catch' | 'rare' | 'epic' | 'level' | 'fail';

export function playSfx(k: Sfx): void {
  if (!sfxOn()) return;
  const c = getCtx();
  if (!c) return;
  try {
    if (k === 'cast') tone(c, 620, 0, 0.2, 'triangle', 0.07, 170);
    else if (k === 'bite') { tone(c, 880, 0, 0.09, 'sine', 0.1); tone(c, 1175, 0.1, 0.12, 'sine', 0.1); }
    else if (k === 'catch') { tone(c, 659, 0, 0.09, 'triangle', 0.09); tone(c, 880, 0.09, 0.16, 'triangle', 0.09); }
    else if (k === 'rare') [523, 659, 784].forEach((f, i) => tone(c, f, i * 0.09, 0.18, 'triangle', 0.1));
    else if (k === 'epic') [523, 659, 784, 1047, 1319].forEach((f, i) => tone(c, f, i * 0.08, 0.22, 'triangle', 0.11));
    else if (k === 'level') [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(c, f, i * 0.07, 0.2, 'sine', 0.1));
    else if (k === 'fail') tone(c, 330, 0, 0.28, 'sawtooth', 0.045, 150);
  } catch { /* abaikan */ }
}
