// Pembayaran manual via QRIS. Ubah harga / nomor di sini saja.
export const QRIS_IMAGE = '/qris-only.jpg'; // hanya kotak QR (tanpa kop)
export const QRIS_NAME = 'Risyadh All Store';
// Nomor yang ditampilkan di bawah QRIS (kosongkan '' kalau tidak mau ditampilkan)
export const PAY_NUMBER = 'p851-3981-0531';

export type TopupKind = 'gems' | 'crystal';
export interface TopupPack { id: string; kind: TopupKind; jumlah: number; harga: number; }

export const TOPUP_PACKS: TopupPack[] = [
  { id: 'g100', kind: 'gems', jumlah: 100, harga: 3000 },
  { id: 'g350', kind: 'gems', jumlah: 350, harga: 10000 },
  { id: 'g800', kind: 'gems', jumlah: 800, harga: 20000 },
  { id: 'c1000', kind: 'crystal', jumlah: 1000, harga: 2000 },
  { id: 'c5500', kind: 'crystal', jumlah: 5500, harga: 10000 },
  { id: 'c12000', kind: 'crystal', jumlah: 12000, harga: 20000 },
];
export const getTopupPack = (id: string) => TOPUP_PACKS.find((p) => p.id === id);
export const rp = (n: number) => 'Rp' + Math.round(n).toLocaleString('id-ID');
