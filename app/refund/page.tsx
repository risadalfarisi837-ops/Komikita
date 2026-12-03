import type { Metadata } from 'next';
import LegalPage from '@/components/LegalPage';

export const metadata: Metadata = { title: 'Kebijakan Refund · Komikita' };

export default function Page() {
  return (
    <LegalPage
      title="Kebijakan Refund"
      intro="Semua pembelian di Komikita adalah item digital yang langsung masuk ke akunmu."
      sections={[
        { h: 'Prinsip umum', p: [
          'Pembelian Gems, Crystal, paket promo, dan Premium tidak dapat dibatalkan atau di-refund setelah berhasil dibayar dan item masuk ke akun. Premium adalah pembayaran satu kali, bukan langganan, sehingga tidak ada perpanjangan otomatis.',
        ] },
        { h: 'Kalau ada masalah', p: [
          'Hubungi kami lewat halaman Kontak bila pembayaran berhasil tetapi item belum masuk, atau kamu terbayar lebih dari sekali untuk pesanan yang sama. Sertakan bukti bayar dan akun yang dipakai. Kami akan memeriksa dan mengirim item yang kurang, atau mengembalikan dana bila memang terjadi pembayaran ganda.',
        ] },
        { h: 'Tidak termasuk', p: [
          'Item yang sudah dipakai (misalnya Gems yang sudah dibelanjakan atau diputar di gacha) dan hasil gacha tidak dapat dikembalikan.',
        ] },
      ]}
    />
  );
}
