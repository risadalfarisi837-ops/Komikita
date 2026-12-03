import type { Metadata } from 'next';
import LegalPage from '@/components/LegalPage';
import { CONTACT_EMAIL, CONTACT_PHONE, CONTACT_WA, OWNER_NAME } from '@/lib/site';

export const metadata: Metadata = { title: 'Kontak & Lapor · Komikita' };

export default function Page() {
  return (
    <LegalPage
      title="Kontak & Lapor"
      intro="Butuh bantuan, mau melapor, atau ada pertanyaan tentang akunmu? Hubungi kami lewat jalur di bawah."
      sections={[
        { h: 'Hubungi kami', p: [
          `Pengelola: ${OWNER_NAME}`,
          <>Email: <a href={`mailto:${CONTACT_EMAIL}`} style={{ color: '#3B9BFF' }}>{CONTACT_EMAIL}</a></>,
          <>WhatsApp: <a href={CONTACT_WA} style={{ color: '#3B9BFF' }}>{CONTACT_PHONE}</a></>,
          'Kamu juga bisa kirim pesan lewat fitur Chat di dalam aplikasi Komikita.',
          'Untuk masalah pembayaran, sertakan bukti bayar, waktu transaksi, dan akun yang dipakai.',
        ] },
        { h: 'Permintaan data dan penghapusan akun', p: [
          'Kirim permintaan lewat jalur di atas dari akun yang sama dengan akun Komikita-mu supaya kami bisa memastikan kepemilikannya.',
        ] },
        { h: 'Laporan hak cipta', p: [
          'Komikita menampilkan konten dari sumber pihak ketiga. Jika kamu pemilik hak dan menemukan konten yang melanggar hakmu, kirim laporan yang memuat: alamat halaman (URL) kontennya, bukti bahwa kamu pemilik hak atau wakil resminya, dan cara menghubungimu. Kami akan meninjau dan menyembunyikan konten yang terbukti melanggar.',
        ] },
        { h: 'Melaporkan bug', p: [
          'Bisa juga lewat tombol "Laporkan Bug" di halaman Pengaturan.',
        ] },
      ]}
    />
  );
}
