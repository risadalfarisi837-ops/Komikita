import type { Metadata } from 'next';
import LegalPage from '@/components/LegalPage';

export const metadata: Metadata = { title: 'Syarat & Ketentuan · Komikita' };

export default function Page() {
  return (
    <LegalPage
      title="Syarat & Ketentuan"
      intro="Dengan memakai Komikita, kamu setuju dengan ketentuan berikut."
      sections={[
        { h: 'Layanan', p: [
          'Komikita adalah aplikasi web untuk membaca komik dengan fitur tambahan seperti level, misi, chat, dan game mancing. Layanan diberikan apa adanya dan bisa berubah, terhenti, atau diperbarui sewaktu-waktu.',
        ] },
        { h: 'Konten komik', p: [
          'Komik, gambar, dan judul yang tampil berasal dari sumber pihak ketiga dan hak ciptanya dimiliki pemilik masing-masing. Komikita tidak mengklaim kepemilikan atas konten tersebut. Pemilik hak yang keberatan bisa melapor lewat halaman Kontak.',
        ] },
        { h: 'Item digital (Gems, Crystal, Premium)', p: [
          'Gems, Crystal, item game, dan Premium adalah item digital di dalam Komikita. Semuanya tidak bernilai uang, tidak bisa ditarik, dan tidak bisa dipindahtangankan atau dijual ke pihak lain.',
          'Premium dibayar satu kali untuk periode yang dipilih dan tidak diperpanjang otomatis.',
        ] },
        { h: 'Aturan pemakaian', p: [
          'Dilarang memakai bot, skrip, celah sistem, atau cara curang lain untuk mendapat item, level, atau peringkat; dilarang melecehkan pengguna lain, spam, atau mengunggah konten yang melanggar hukum.',
          'Akun yang melanggar bisa dibatasi atau ditutup, dan item hasil kecurangan bisa dihapus tanpa penggantian.',
        ] },
        { h: 'Tanggung jawab', p: [
          'Kami berusaha menjaga layanan tetap berjalan dan data tersimpan aman, tetapi tidak bisa menjamin layanan selalu bebas gangguan atau kesalahan.',
        ] },
        { h: 'Perubahan', p: [
          'Ketentuan ini bisa diperbarui sewaktu-waktu. Dengan terus memakai Komikita setelah pembaruan, kamu dianggap menyetujuinya.',
        ] },
      ]}
    />
  );
}
