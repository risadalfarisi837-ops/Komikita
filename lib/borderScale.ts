// Ukuran lapisan border relatif terhadap foto profil. Kebanyakan border pas di 130%.
// Border "malaikat" punya sayap yang menjulur jauh di luar cincin, jadi kanvasnya dibuat lebih besar:
// cincin emasnya (62% lebar gambar) tepat menutupi tepi foto kalau lapisannya 162%.
export const BORDER_SCALE: Record<string, number> = { malaikat: 162 };
export const borderSize = (key?: string | null, base = 130) => (key && BORDER_SCALE[key] ? BORDER_SCALE[key] : base) + '%';
// Dipakai pratinjau toko: foto mengecil mengikuti cincin border (kotak pratinjau = lebar gambar)
export const previewAvatar = (key: string | undefined, normal: number) => (key === 'malaikat' ? 0.62 : normal);
