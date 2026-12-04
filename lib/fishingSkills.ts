// Pohon Skill game Mancing: 6 cabang x 8 node, tiap node maksimal level 5.
// Poin skill = level pemain - total level skill yang sudah dibeli (1 poin per level pemain).
export const SKILL_MAX = 5;

export type SkillStat = 'luck' | 'giant' | 'mut' | 'speed' | 'reel' | 'xp' | 'money';
export type BranchId = 'hoki' | 'raksasa' | 'mutasi' | 'cepat' | 'rezeki' | 'teknik';

export interface SkillNode { name: string; desc: string; stat: SkillStat; pct: number; icon: string }
export interface SkillBranch { id: BranchId; name: string; icon: string; color: string; nodes: SkillNode[] }
export type SkillLv = Record<string, number>;

export const STAT_LABEL: Record<SkillStat, string> = {
  luck: 'Peluang ikan langka',
  giant: 'Peluang ikan ukuran Besar',
  mut: 'Peluang mutasi',
  speed: 'Ikan lebih cepat nyambar',
  reel: 'Tarikan lebih mudah',
  xp: 'Bonus XP',
  money: 'Bonus harga jual',
};
export const STAT_ICON: Record<SkillStat, string> = { luck: '🍀', giant: '🐋', mut: '✨', speed: '⚡', reel: '🎣', xp: '📘', money: '💎' };

// Posisi node di kanvas (persen) dan jalur antar node. Node 0 dan 5 terbuka dari awal;
// node lain terbuka kalau salah satu node tetangganya sudah level Maks.
export const SKILL_POS: [number, number][] = [[10, 17], [30, 17], [70, 17], [50, 50], [90, 50], [10, 84], [30, 84], [70, 84]];
export const SKILL_EDGES: [number, number][] = [[0, 1], [1, 3], [3, 2], [2, 4], [4, 7], [7, 6], [6, 5], [6, 3]];
export const SKILL_ROOTS = [0, 5];

// Bonus (persen) tiap node pada level Maks, per jenis efek
const TBL: Record<SkillStat, number[]> = {
  luck: [5, 5, 6, 8, 8, 10, 10, 12],
  giant: [5, 5, 5, 6, 6, 7, 7, 9],
  mut: [5, 5, 6, 8, 8, 10, 10, 12],
  speed: [5, 5, 6, 6, 6, 8, 8, 10],
  reel: [5, 5, 5, 6, 6, 7, 7, 9],
  xp: [5, 5, 6, 8, 8, 10, 10, 12],
  money: [5, 5, 6, 6, 6, 8, 8, 10],
};

function mk(stat: SkillStat[], rows: [string, string, string][]): SkillNode[] {
  return rows.map(([name, desc, icon], i) => ({ name, desc, icon, stat: stat[i], pct: TBL[stat[i]][i] }));
}
const same = (s: SkillStat): SkillStat[] => [s, s, s, s, s, s, s, s];

export const SKILL_BRANCHES: SkillBranch[] = [
  {
    id: 'hoki', name: 'Hoki', icon: '🍀', color: '#E8B923',
    nodes: mk(same('luck'), [
      ['Daun Pertama', 'Daun kecil, rezeki mulai nyangkut.', '🍀'],
      ['Semanggi Kembar', 'Dua daun, dua kali harapan.', '☘️'],
      ['Buku Keberuntungan', 'Catatan tangkapan yang bikin hoki.', '📗'],
      ['Bintang Hoki', 'Bintang jatuh tepat di pelampung.', '🌠'],
      ['Ranting Beruntung', 'Ranting tua penarik rezeki.', '🌿'],
      ['Bulan Sabit', 'Malam tenang, ikan langka muncul.', '🌙'],
      ['Semanggi Samudra', 'Hoki dari tujuh lautan.', '🍃'],
      ['Bulan Purnama', 'Terang benderang, yang langka berdatangan.', '🌕'],
    ]),
  },
  {
    id: 'raksasa', name: 'Raksasa', icon: '🐋', color: '#E8803A',
    nodes: mk(same('giant'), [
      ['Umpan Gemuk', 'Umpan besar, ikan ikut besar.', '🐟'],
      ['Tali Kokoh', 'Tali kuat, berani lawan yang besar.', '🪢'],
      ['Timbangan Kecil', 'Biar tahu seberapa berat tangkapanmu.', '⚖️'],
      ['Perut Buncit', 'Ikan kenyang tumbuh lebih besar.', '🐡'],
      ['Sirip Lebar', 'Sirip lebar, badan pun melebar.', '🦈'],
      ['Sisik Tebal', 'Sisik tebal tanda ikan tua.', '🐠'],
      ['Bayangan Dalam', 'Ada sesuatu besar di bawah sana.', '🌊'],
      ['Sang Raksasa', 'Yang terbesar menghampirimu.', '🐋'],
    ]),
  },
  {
    id: 'mutasi', name: 'Mutasi', icon: '✨', color: '#9B6BFF',
    nodes: mk(same('mut'), [
      ['Sisik Aneh', 'Satu sisik beda bikin penasaran.', '✨'],
      ['Sisik Berkilau', 'Berkilau tak biasa di bawah matahari.', '💜'],
      ['Cahaya Ganjil', 'Cahaya aneh muncul dari air.', '🔮'],
      ['Gen Liar', 'Gen yang tidak mau diam.', '🧬'],
      ['Kabut Ungu', 'Kabut tipis, ikan pun berubah.', '☁️'],
      ['Arus Aneh', 'Arus berputar, hasil tangkapan ikut berputar.', '🌀'],
      ['Lumut Ajaib', 'Lumut yang bikin ikan bersinar.', '🌱'],
      ['Bintang Mutasi', 'Setiap tangkapan bisa jadi kejutan.', '⭐'],
    ]),
  },
  {
    id: 'cepat', name: 'Cepat', icon: '⚡', color: '#EF6A5A',
    nodes: mk(same('speed'), [
      ['Pelampung Gesit', 'Pelampung tak betah menunggu.', '🎈'],
      ['Umpan Wangi', 'Wanginya sampai ke dasar kolam.', '🪱'],
      ['Cacing Lincah', 'Menggeliat, ikan pun tergoda.', '🐛'],
      ['Arus Cepat', 'Arus membawa ikan lebih dekat.', '💨'],
      ['Kail Tajam', 'Sekali sentuh langsung nyangkut.', '🪝'],
      ['Pancing Ringan', 'Ringan di tangan, cepat di air.', '🎣'],
      ['Gulungan Licin', 'Tali lancar tanpa hambatan.', '🧵'],
      ['Kilat Biru', 'Secepat kilat menyambar.', '⚡'],
    ]),
  },
  {
    id: 'rezeki', name: 'Rezeki', icon: '💰', color: '#4C9BE8',
    nodes: mk(['xp', 'xp', 'xp', 'money', 'money', 'money', 'money', 'xp'], [
      ['Buku Saku', 'Satu tangkapan, satu catatan kecil.', '📘'],
      ['Catatan Kecil', 'Makin rajin mencatat, makin banyak belajar.', '📒'],
      ['Tinta Emas', 'Catatan penting ditulis pakai tinta emas.', '🖋️'],
      ['Kristal Biru', 'Pembeli rela bayar lebih untuk yang berkilau.', '💎'],
      ['Peti Bintang', 'Peti kecil penuh keberuntungan.', '🧰'],
      ['Permata Pelabuhan', 'Pedagang pelabuhan kenal kualitas.', '🔷'],
      ['Kantong Tebal', 'Dompet makin berat setiap hari.', '👛'],
      ['Brankas Nelayan', 'Simpanan nelayan sejati.', '🏦'],
    ]),
  },
  {
    id: 'teknik', name: 'Teknik', icon: '🎣', color: '#3FB59A',
    nodes: mk(same('reel'), [
      ['Sentak Luwes', 'Jari santai, gulungan tetap jalan.', '🎣'],
      ['Gulungan Mulus', 'Putaran halus, ikan susah kabur.', '🧶'],
      ['Tangan Mantap', 'Tidak gemetar saat ikan menarik.', '🤚'],
      ['Perisai Sabar', 'Tenang menghadapi ikan yang ngotot.', '🛡️'],
      ['Napas Panjang', 'Tarikan panjang tak bikin lelah.', '🫁'],
      ['Kuda-kuda', 'Berdiri kokoh di tepi dermaga.', '🦶'],
      ['Mata Elang', 'Zona tarik terlihat lebih jelas.', '🦅'],
      ['Jari Emas', 'Setiap sentakan tepat sasaran.', '🏅'],
    ]),
  },
];
export const SKILL_BRANCH_BY_ID: Record<BranchId, SkillBranch> = Object.fromEntries(SKILL_BRANCHES.map((b) => [b.id, b])) as Record<BranchId, SkillBranch>;

export const skillKey = (b: BranchId, i: number) => `${b}_${i}`;
export function parseSkillKey(k: string): { b: BranchId; i: number } | null {
  const m = /^([a-z]+)_(\d)$/.exec(k);
  if (!m) return null;
  const b = m[1] as BranchId;
  const i = Number(m[2]);
  return SKILL_BRANCH_BY_ID[b] && i >= 0 && i < 8 ? { b, i } : null;
}

// Bersihkan data dari Firebase: hanya node yang dikenal dengan level 1..SKILL_MAX
export function sanitizeSkills(raw: unknown): SkillLv {
  const out: SkillLv = {};
  if (raw && typeof raw === 'object') {
    for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
      const n = Math.floor(Number(v));
      if (parseSkillKey(k) && Number.isFinite(n) && n > 0) out[k] = Math.min(SKILL_MAX, n);
    }
  }
  return out;
}

export const skillSpent = (lv?: SkillLv): number => Object.values(lv || {}).reduce((s, n) => s + (Number(n) || 0), 0);
export const branchSpent = (b: BranchId, lv?: SkillLv): number => {
  let t = 0;
  for (let i = 0; i < 8; i++) t += (lv && lv[skillKey(b, i)]) || 0;
  return t;
};
export const skillPoints = (playerLevel: number, lv?: SkillLv): number => Math.max(0, Math.floor(playerLevel) - skillSpent(lv));

export const nodeLevel = (b: BranchId, i: number, lv?: SkillLv): number => Math.min(SKILL_MAX, (lv && lv[skillKey(b, i)]) || 0);
export function nodeOpen(b: BranchId, i: number, lv?: SkillLv): boolean {
  if (SKILL_ROOTS.includes(i)) return true;
  return SKILL_EDGES.some(([a, c]) => (a === i && nodeLevel(b, c, lv) >= SKILL_MAX) || (c === i && nodeLevel(b, a, lv) >= SKILL_MAX));
}
export function canUpgradeSkill(key: string, lv: SkillLv, playerLevel: number): boolean {
  const p = parseSkillKey(key);
  if (!p) return false;
  return nodeLevel(p.b, p.i, lv) < SKILL_MAX && nodeOpen(p.b, p.i, lv) && skillPoints(playerLevel, lv) > 0;
}

// Bonus node pada level sekarang (persen)
export const nodePct = (b: BranchId, i: number, level: number): number => (SKILL_BRANCH_BY_ID[b].nodes[i].pct * Math.min(SKILL_MAX, level)) / SKILL_MAX;

export interface SkillBonus { luck: number; giant: number; mut: number; speed: number; reel: number; xp: number; money: number }
// Total bonus dari semua node. Semua dalam pecahan (0.05 = 5%); `mut` dalam satuan luck (5% mutasi = 0.1 luck).
export function skillBonus(lv?: SkillLv): SkillBonus {
  const t: SkillBonus = { luck: 0, giant: 0, mut: 0, speed: 0, reel: 0, xp: 0, money: 0 };
  if (!lv) return t;
  for (const br of SKILL_BRANCHES) {
    br.nodes.forEach((n, i) => {
      const p = nodePct(br.id, i, nodeLevel(br.id, i, lv)) / 100;
      if (p > 0) t[n.stat] += n.stat === 'mut' ? p * 2 : p;
    });
  }
  t.giant = Math.min(0.8, t.giant);
  t.speed = Math.min(0.5, t.speed);
  t.reel = Math.min(0.5, t.reel);
  return t;
}
