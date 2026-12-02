import { cleanNameRole } from '@/lib/premium';
import { ISLAND_CAP, MAIN_ROOM } from '@/lib/fishingIslands';

export interface NetPose {
  x: number;
  y: number;
  facing?: number;
  moving?: boolean;
  step?: number;
  [key: string]: any;
}

export interface RemotePlayer {
  id: string;
  name?: string;
  x?: number;
  y?: number;
  facing?: number;
  moving?: boolean;
  step?: number;
  [key: string]: any;
}

// ---------- mabar: satu pulau = satu ruangan (Firebase Realtime Database) ----------
// Hemat data: pose dikirim lewat update() (hanya field yang perlu), data statis (nama, level, outfit) cukup tiap ±10 dtk.
// Penerima memakai child_added/changed/removed + throttle, bukan listener 'value' yang memproses ulang semua pemain tiap gerakan.
export interface NetChat { uid: string; who: string; msg: string; t: number; mine: boolean; rl?: string }
export interface NetOptions {
  db: any;
  uid: string;
  room?: string;
  getSelf: () => { name: string; level: number; rodId: string; outfit?: string; role?: string };
  getPose: () => NetPose | null;
  onPlayers: (list: RemotePlayer[]) => void;
  onChat: (m: NetChat) => void;
  onOffset: (ms: number) => void;
  onFull?: () => void; // pulau sudah penuh saat mau masuk
}

export type SendResult = 'ok' | 'wait' | 'empty';

const POSE_MS = 250;        // seberapa sering pose dicek untuk dikirim
const BEAT_MS = 8000;       // kirim penanda "masih online" walau diam
const FULL_MS = 10000;      // kirim ulang data lengkap (jaga-jaga entri sempat terhapus)
const EMIT_MS = 100;        // batas daftar pemain ke game (maks 10x/detik)
const STALE_MS = 30000;     // pemain dianggap pergi
const GC_MS = 90000;        // entri basi sebesar ini dihapus siapa saja yang melihatnya
const LOBBY_FRESH = 25000;  // sama dengan fishingIslands
const CHAT_KEEP_MS = 600000; // chat lebih tua dari 10 menit dihapus
const HARD_CAP = ISLAND_CAP + 5; // pagar cadangan di sisi klien (selisih kecil karena balapan masuk bersamaan)

export function startFishingNet(o: NetOptions): { stop: () => void; send: (msg: string) => SendResult } {
  const room = o.room || MAIN_ROOM;
  const base = o.db.ref('fishingRoom/' + room);
  const me = base.child('players/' + o.uid);
  const playersRef = base.child('players');
  const lobbyRoom = o.db.ref('fishingLobby/' + room);
  const lobbyMe = lobbyRoom.child(o.uid);
  const SV = (window as any).firebase.database.ServerValue.TIMESTAMP;
  let offset = 0;
  const raw = new Map<string, any>();
  let alive = true;
  let joinedRoom = false;
  let emitTimer: ReturnType<typeof setTimeout> | null = null;
  let lastEmit = 0;
  let pub: ReturnType<typeof setInterval> | null = null;
  let tick: ReturnType<typeof setInterval> | null = null;
  let chatQ: any = null;
  let lastPose = '';
  let lastStat = '';
  let lastBeat = 0;
  let lastFull = 0;
  let lastChat = 0;
  const sentAt: number[] = [];
  let lastMsg = '';
  let lastMsgAt = 0;
  const lastIn = new Map<string, { msg: string; t: number }>();
  const seen = new Set<string>(); // satu pesan cukup muncul sekali
  const joined = Date.now();

  const offRef = o.db.ref('.info/serverTimeOffset');
  const onOff = (s: any) => { offset = Number(s.val()) || 0; o.onOffset(offset); };
  offRef.on('value', onOff);

  const emit = () => {
    if (!alive) return;
    const now = Date.now() + offset;
    const list: RemotePlayer[] = [];
    raw.forEach((v, id) => {
      if (id === o.uid || !v || typeof v.x !== 'number' || typeof v.y !== 'number') return;
      if (now - (Number(v.t) || 0) > STALE_MS) return;
      list.push({ id, name: String(v.name || 'Tamu').slice(0, 20), level: Number(v.level) || 1, ...v });
    });
    o.onPlayers(list);
  };
  const schedule = () => {
    if (emitTimer || !alive) return;
    emitTimer = setTimeout(() => { emitTimer = null; lastEmit = Date.now(); emit(); }, Math.max(0, EMIT_MS - (Date.now() - lastEmit)));
  };

  const onAdd = (s: any) => { if (s.key) { raw.set(s.key, s.val()); schedule(); } };
  const onRemove = (s: any) => { if (s.key) { raw.delete(s.key); schedule(); } };

  const onChat = (s: any) => {
    const v = s.val();
    if (!v || typeof v.msg !== 'string') return;
    if (s.key) { if (seen.has(s.key)) return; seen.add(s.key); if (seen.size > 100) seen.delete(seen.values().next().value as string); }
    const t = Number(v.t) || Date.now() + offset;
    if (t < joined + offset - 3000) return; // lewati pesan lama
    const uid = String(v.uid || '');
    const msg = v.msg.slice(0, 80);
    const prev = lastIn.get(uid);
    if (uid !== o.uid && prev && prev.msg === msg && t - prev.t < 5000) return; // pesan sama berulang = spam
    lastIn.set(uid, { msg, t });
    if (lastIn.size > 60) lastIn.delete(lastIn.keys().next().value as string);
    o.onChat({ uid, who: String(v.name || 'Tamu').slice(0, 20), msg, t, mine: uid === o.uid, rl: cleanNameRole(v.rl) });
  };

  const go = () => {
    if (!alive) return;
    joinedRoom = true;
    me.onDisconnect().remove();
    lobbyMe.onDisconnect().remove();
    lobbyMe.set(SV).catch(() => {});
    playersRef.on('child_added', onAdd, () => {});
    playersRef.on('child_changed', onAdd, () => {});
    playersRef.on('child_removed', onRemove, () => {});
    chatQ = base.child('chat').orderByChild('t').startAt(joined + offset - 3000).limitToLast(30);
    chatQ.on('child_added', onChat, () => {});
    // bersihkan chat lama (siapa saja boleh menghapus yang sudah > 10 menit, lihat firebase-rules.json)
    base.child('chat').orderByChild('t').endAt(Date.now() + offset - CHAT_KEEP_MS).limitToFirst(25).once('value')
      .then((s: any) => { s.forEach((c: any) => { c.ref.remove().catch(() => {}); }); })
      .catch(() => {});

    pub = setInterval(() => {
      if (!alive) return;
      const pose = o.getPose();
      if (!pose) return;
      const now = Date.now();
      const self = o.getSelf();
      const stat = [self.name, self.level, self.rodId, self.outfit || '', self.role || ''].join('|');
      const key = [Math.round(pose.x), Math.round(pose.y), pose.dir, pose.moving ? 1 : 0, pose.casting ? 1 : 0, pose.held ? pose.held.s : '', Math.round(pose.bx || 0), Math.round(pose.by || 0)].join('|');
      const full = !lastFull || stat !== lastStat || now - lastFull >= FULL_MS;
      if (!full && key === lastPose && now - lastBeat < BEAT_MS) return;
      lastPose = key;
      lastBeat = now;
      const data: any = { x: Math.round(pose.x * 10) / 10, y: Math.round(pose.y * 10) / 10, dir: pose.dir || 'down', moving: !!pose.moving, casting: !!pose.casting, bx: Math.round(pose.bx || 0), by: Math.round(pose.by || 0), held: pose.held || null, t: SV };
      if (full) {
        lastFull = now;
        lastStat = stat;
        const all: any = { ...data, name: self.name, level: self.level, rodId: self.rodId };
        if (!all.held) delete all.held;
        if (self.outfit) all.o = self.outfit; // gaya karakter dari Lemari
        if (self.role) all.rl = self.role;    // role untuk warna nama + lencana
        me.set(all).catch(() => {});
        lobbyMe.set(SV).catch(() => {});
      } else {
        me.update(data).catch(() => {});
      }
    }, POSE_MS);

    tick = setInterval(() => {
      const now = Date.now() + offset;
      let n = 0;
      raw.forEach((v, id) => { // entri basi (tab ditutup paksa) dihapus supaya tidak menumpuk
        if (id !== o.uid && n < 3 && now - (Number(v && v.t) || 0) > GC_MS) { n++; playersRef.child(id).remove().catch(() => {}); }
      });
      emit();
    }, 5000);
  };

  // cek kapasitas pulau dulu (pulau utama tidak dibatasi), sekalian bersihkan entri lobi yang basi
  lobbyRoom.once('value').then((s: any) => {
    if (!alive) return;
    const now = Date.now() + offset;
    let n = 0;
    s.forEach((c: any) => {
      const age = now - (Number(c.val()) || 0);
      if (c.key === o.uid) return;
      if (age > GC_MS) c.ref.remove().catch(() => {});
      else if (age < LOBBY_FRESH) n++;
    });
    if (room !== MAIN_ROOM && n >= HARD_CAP) { alive = false; o.onFull?.(); return; }
    go();
  }).catch(() => go());

  return {
    send(msg: string): SendResult {
      const text = msg.trim().slice(0, 80);
      const now = Date.now();
      if (!text) return 'empty';
      if (now - lastChat < 1000) return 'wait'; // kolom ketik jangan dikosongkan, pesannya belum terkirim
      while (sentAt.length && now - sentAt[0] > 8000) sentAt.shift();
      if (sentAt.length >= 4) return 'wait';    // maks 4 pesan per 8 detik
      if (text === lastMsg && now - lastMsgAt < 10000) return 'wait'; // pesan sama berulang
      lastChat = now; lastMsg = text; lastMsgAt = now; sentAt.push(now);
      const rl = o.getSelf().role;
      base.child('chat').push({ uid: o.uid, name: o.getSelf().name, msg: text, t: SV, ...(rl ? { rl } : {}) }).catch(() => {});
      return 'ok';
    },
    stop() {
      alive = false;
      if (pub) clearInterval(pub);
      if (tick) clearInterval(tick);
      if (emitTimer) clearTimeout(emitTimer);
      offRef.off('value', onOff);
      if (joinedRoom) {
        playersRef.off('child_added', onAdd);
        playersRef.off('child_changed', onAdd);
        playersRef.off('child_removed', onRemove);
        if (chatQ) chatQ.off('child_added', onChat);
        me.onDisconnect().cancel();
        lobbyMe.onDisconnect().cancel();
        me.remove().catch(() => {});
        lobbyMe.remove().catch(() => {});
      }
    },
  };
}
