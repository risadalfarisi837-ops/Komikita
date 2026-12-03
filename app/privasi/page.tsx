import type { Metadata } from 'next';
import LegalPage from '@/components/LegalPage';
import { OWNER_NAME } from '@/lib/site';

export const metadata: Metadata = { title: 'Kebijakan Privasi · Komikita' };

export default function Page() {
  return (
    <LegalPage
      title="Kebijakan Privasi"
      intro={`Halaman ini menjelaskan data apa yang dikumpulkan Komikita (dikelola oleh ${OWNER_NAME}), untuk apa dipakai, dan bagaimana kamu bisa mengontrolnya.`}
      sections={[
        { h: 'Data yang kami kumpulkan', p: [
          'Saat masuk dengan Google: nama, alamat email, dan foto profil dari akun Google kamu.',
          'Aktivitas di Komikita: favorit, riwayat baca, komentar, pesan chat, level dan EXP, item serta kemajuan di game mancing, dan riwayat pembelian.',
          'Data teknis dasar seperti jenis perangkat, pengaturan tampilan, dan status online, supaya fitur seperti chat dan teman bisa berjalan.',
        ] },
        { h: 'Untuk apa data dipakai', p: [
          'Menjalankan akun, menyimpan progres, menampilkan profil dan peringkat, serta memproses pembelian Gems, Crystal, dan Premium.',
          'Menjaga keamanan layanan dan mencegah kecurangan atau penyalahgunaan.',
          'Kami tidak menjual data pribadimu, dan Komikita tidak menampilkan iklan.',
        ] },
        { h: 'Pembayaran', p: [
          'Pembayaran diproses oleh penyedia pembayaran pihak ketiga (Midtrans, termasuk QRIS). Data kartu, e-wallet, atau rekening kamu diproses oleh mereka dan tidak disimpan oleh Komikita. Kami hanya menyimpan catatan pesanan (paket, nominal, status).',
        ] },
        { h: 'Penyimpanan dan layanan pihak ketiga', p: [
          'Data akun dan aktivitas disimpan di Firebase (Google). Web dijalankan di Vercel. Konten komik berasal dari sumber pihak ketiga dan dimuat langsung dari sana.',
        ] },
        { h: 'Hak kamu', p: [
          'Kamu bisa meminta salinan, perbaikan, atau penghapusan data akunmu lewat halaman Kontak. Menghapus akun berarti progres, item, dan saldo Gems atau Crystal yang tersisa ikut hilang dan tidak dapat dikembalikan.',
        ] },
        { h: 'Perubahan kebijakan', p: [
          'Kebijakan ini bisa diperbarui sewaktu-waktu. Tanggal pembaruan terakhir tertulis di bagian atas halaman.',
        ] },
      ]}
    />
  );
}
