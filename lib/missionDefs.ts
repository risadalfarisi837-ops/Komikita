// Definisi misi & hadiah cek-in (murni, dipakai tampilan dan server /api/econ).
export interface Mission {
  id: string;
  scope: 'd' | 'w';          // d = harian, w = mingguan
  title: string;
  sub: string;
  stat: 'read' | 'comment' | 'night' | 'days';
  target: number;
  crystal?: number;
  token?: number;
  exp?: number;              // EXP profil (200 EXP = 1 level)
}

export const MISSIONS: Mission[] = [
  { id: 'd_read1',    scope: 'd', title: 'Baca 1 chapter',          sub: 'Chapter baru, bukan baca ulang', stat: 'read',    target: 1,  crystal: 10, exp: 25 },
  { id: 'd_read3',    scope: 'd', title: 'Baca 3 chapter',          sub: 'Maraton kecil hari ini',         stat: 'read',    target: 3,  crystal: 30, exp: 50 },
  { id: 'd_comment',  scope: 'd', title: 'Tulis 1 komentar',        sub: 'Di chapter mana saja',           stat: 'comment', target: 1,  token: 1, exp: 15 },
  { id: 'd_night',    scope: 'd', title: 'Baca 1 chapter malam',    sub: 'Antara 22.00 dan 04.59',         stat: 'night',   target: 1,  crystal: 15, exp: 25 },
  { id: 'w_read20',   scope: 'w', title: 'Baca 20 chapter',         sub: 'Minggu ini',                     stat: 'read',    target: 20, crystal: 150, exp: 100 },
  { id: 'w_days5',    scope: 'w', title: 'Aktif 5 hari berbeda',    sub: 'Baca minimal 1 chapter per hari', stat: 'days',   target: 5,  token: 3, exp: 60 },
  { id: 'w_comment5', scope: 'w', title: 'Tulis 5 komentar',        sub: 'Minggu ini',                     stat: 'comment', target: 5,  crystal: 100, exp: 60 },
];


// Hadiah cek-in mingguan, indeks 0 = Senin ... 6 = Minggu
export const CHECKIN_REWARD: { c?: number; t?: number; e?: number }[] = [{ c: 5, e: 20 }, { c: 5, e: 20 }, { c: 10, e: 30 }, { c: 10, e: 30 }, { c: 15, e: 40 }, { c: 15, e: 40 }, { c: 30, t: 1, e: 100 }];
