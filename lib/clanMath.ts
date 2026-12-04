// Rumus clan yang murni (tanpa Firebase klien), dipakai tampilan dan server (/api/econ).
export const CREATE_COST = 1000;
export const DAILY_CAP = 1000;
export const ROLE_BONUS = { leader: 0.25, vice: 0.2, admiral: 0.15, officer: 0.1, member: 0 } as const;

export const needFor = (lv: number) => 150 * lv * lv;
export function levelOf(xp: number): { level: number; into: number; need: number } {
  let level = 1;
  let rem = Math.max(0, Math.floor(xp) || 0);
  while (level < 999 && rem >= needFor(level)) { rem -= needFor(level); level++; }
  return { level, into: rem, need: needFor(level) };
}

export const GRADES = [
  { g: 'I', min: 0, bonus: 0.2 },
  { g: 'II', min: 300, bonus: 0.3 },
  { g: 'III', min: 600, bonus: 0.4 },
  { g: 'IV', min: 1000, bonus: 0.5 },
];
export function gradeOf(donatedToday: number) {
  let i = 0;
  for (let k = 0; k < GRADES.length; k++) if (donatedToday >= GRADES[k].min) i = k;
  const cur = GRADES[i], nx = GRADES[i + 1] || null;
  return { cur, next: nx, left: nx ? nx.min - donatedToday : 0 };
}
export const claimReward = (clanLevel: number, donatedToday: number, roleBonus = 0) => Math.round(Math.max(50, clanLevel * 3) * (1 + gradeOf(donatedToday).cur.bonus + roleBonus));
export const claimTarget = (reward: number) => Math.ceil(reward * 0.8);

export const dayKey = (t = Date.now()) => {
  const d = new Date(t + 7 * 3600000); // hari mengikuti WIB
  return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0') + '-' + String(d.getUTCDate()).padStart(2, '0');
};

// Minggu mulai hari Senin (WIB)
export const weekKey = (t = Date.now()) => {
  const d = new Date(t + 7 * 3600000);
  const back = (d.getUTCDay() + 6) % 7;
  const m = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - back));
  return m.getUTCFullYear() + '-' + String(m.getUTCMonth() + 1).padStart(2, '0') + '-' + String(m.getUTCDate()).padStart(2, '0');
};
