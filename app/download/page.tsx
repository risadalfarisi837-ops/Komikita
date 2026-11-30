'use client';

import { useEffect, useState } from 'react';

const APK_URL = '/komikita.apk';

const INFO = [
  { k: 'Versi', v: '1.0.0' },
  { k: 'Ukuran', v: '1,2 MB' },
  { k: 'Platform', v: 'Android' },
];

const STEPS = [
  { t: 'Unduh file APK', d: 'Tap tombol Unduh di atas. File komikita.apk tersimpan di folder Download.' },
  { t: 'Buka file-nya', d: 'Tap notifikasi unduhan, atau buka lewat aplikasi File Manager.' },
  { t: 'Izinkan dan pasang', d: 'Kalau Android bertanya, izinkan pemasangan dari sumber ini, lalu tap Pasang.' },
];

const FAQ = [
  {
    q: 'Apa bedanya dengan membuka lewat browser?',
    a: 'Isinya sama persis. Bedanya aplikasi tampil layar penuh tanpa address bar dan punya ikon di layar utama. Saat web diperbarui, aplikasi ikut diperbarui tanpa perlu pasang ulang.',
  },
  {
    q: 'Perlu internet?',
    a: 'Ya. Komik, akun, dan game mancing dimuat langsung dari server Komikita.',
  },
  {
    q: 'Muncul peringatan aplikasi tidak dikenal?',
    a: 'Itu wajar untuk APK yang dipasang di luar Play Store. Pilih izinkan dari sumber ini, lalu lanjutkan pemasangan.',
  },
];

type Phase = 'idle' | 'busy' | 'done';

export default function DownloadPage() {
  const [phase, setPhase] = useState<Phase>('idle');
  const [inApp, setInApp] = useState(false);

  useEffect(() => {
    setInApp(
      window.matchMedia('(display-mode: standalone)').matches ||
        document.referrer.startsWith('android-app://'),
    );
  }, []);

  useEffect(() => {
    if (phase !== 'busy') return;
    const t = setTimeout(() => setPhase('done'), 2400);
    return () => clearTimeout(t);
  }, [phase]);

  const label =
    phase === 'idle' ? 'Unduh komikita.apk' : phase === 'busy' ? 'Mengunduh…' : 'Sudah terunduh. Unduh lagi';

  return (
    <main className="w-full max-w-5xl px-6 pt-14 pb-24 text-[#F3F1F7]">
      <section className="grid items-center gap-12 md:grid-cols-[1.15fr_0.85fr]">
        <div>
          <h1 className="text-[2.5rem] font-extrabold leading-[1.05] tracking-tight sm:text-6xl">
            Komikita sekarang ada sebagai aplikasi.
          </h1>
          <p className="mt-5 max-w-md text-base font-medium leading-relaxed text-[#9D98AB]">
            Baca manga, manhwa, dan manhua gratis dalam layar penuh, tanpa address bar, langsung dari layar utama HP.
          </p>

          {inApp ? (
            <div className="mt-8 max-w-md rounded-2xl border border-white/10 bg-[#26242D] px-5 py-4 text-sm font-bold">
              Kamu sudah memakai aplikasi Komikita. Bagikan halaman ini ke temanmu supaya mereka bisa memasangnya juga.
            </div>
          ) : (
            <a
              href={APK_URL}
              download="komikita.apk"
              onClick={() => phase === 'idle' && setPhase('busy')}
              className="relative mt-8 flex w-full max-w-md items-center justify-center overflow-hidden rounded-2xl bg-[#C9B8FF] px-6 py-5 text-base font-extrabold text-[#1B1A20] transition-transform active:scale-[0.98] motion-reduce:transition-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
            >
              <span aria-live="polite">{label}</span>
              <span
                aria-hidden
                className="absolute inset-x-0 bottom-0 h-1 bg-[#1B1A20]/15"
              >
                <span
                  className="block h-full bg-[#1B1A20] transition-[width] ease-linear motion-reduce:transition-none"
                  style={{ width: phase === 'idle' ? '0%' : '100%', transitionDuration: phase === 'busy' ? '2400ms' : '0ms' }}
                />
              </span>
            </a>
          )}

          <dl className="mt-6 grid max-w-md grid-cols-3 divide-x divide-white/10 rounded-2xl border border-white/10">
            {INFO.map((i) => (
              <div key={i.k} className="px-4 py-3">
                <dt className="text-xs font-medium text-[#9D98AB]">{i.k}</dt>
                <dd className="mt-0.5 text-sm font-extrabold">{i.v}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div aria-hidden className="mx-auto w-[230px] rounded-[40px] border border-white/10 bg-[#26242D] p-3">
          <div className="flex flex-col items-center gap-4 rounded-[30px] bg-[#1B1A20] px-5 pb-8 pt-12">
            <img src="/icon-512.png" alt="" className="h-24 w-24 rounded-[24px]" />
            <div className="text-lg font-extrabold">Komikita</div>
            <div className="flex w-full flex-col gap-2">
              {['Manga', 'Manhwa', 'Manhua'].map((g) => (
                <div key={g} className="rounded-xl bg-[#26242D] px-4 py-2.5 text-sm font-bold text-[#9D98AB]">
                  {g}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="mt-20 max-w-2xl">
        <h2 className="text-2xl font-extrabold tracking-tight">Cara memasang</h2>
        <ol className="mt-6 flex flex-col gap-3">
          {STEPS.map((s, i) => (
            <li key={s.t} className="flex gap-4 rounded-2xl border border-white/10 bg-[#26242D] p-5">
              <span className="flex h-8 w-8 flex-none items-center justify-center rounded-full bg-[#4A4458] text-sm font-extrabold">
                {i + 1}
              </span>
              <div>
                <div className="font-extrabold">{s.t}</div>
                <p className="mt-1 text-sm font-medium leading-relaxed text-[#9D98AB]">{s.d}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-16 max-w-2xl">
        <h2 className="text-2xl font-extrabold tracking-tight">Pertanyaan umum</h2>
        <div className="mt-6 divide-y divide-white/10 rounded-2xl border border-white/10">
          {FAQ.map((f) => (
            <details key={f.q} className="group px-5 py-4">
              <summary className="cursor-pointer list-none font-extrabold focus-visible:outline focus-visible:outline-2 focus-visible:outline-white">
                {f.q}
              </summary>
              <p className="mt-2 text-sm font-medium leading-relaxed text-[#9D98AB]">{f.a}</p>
            </details>
          ))}
        </div>
      </section>
    </main>
  );
}
