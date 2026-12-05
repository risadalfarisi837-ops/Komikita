// Aplikasi didesain selebar 448 piksel CSS (max-w-md). HP yang lebarnya lebih dari itu (misal ukuran tampilan
// "kecil" di Samsung/Xiaomi, lebar ±500 dp) sebelumnya menampilkan aplikasi 448 px di tengah dengan sisa kiri-kanan
// kosong, jadi semuanya tampak kecil. Solusinya: paksa lebar viewport 448 supaya browser memperbesar seluruh halaman
// sampai pas selebar layar. HP biasa (<= 448 dp), layar landscape, dan tablet tidak disentuh.
export const FIT_BASE = 448;      // lebar desain aplikasi
export const FIT_MAX = 720;       // di atas ini dianggap tablet/desktop: jangan diperbesar
const DEFAULT_VP = 'width=device-width, initial-scale=1';

// Dijalankan sebagai skrip inline paling awal di <body> (sebelum halaman tergambar) dan diulang saat layar diputar.
export const FIT_VIEWPORT_JS = `(function(){
  function fit(){
    try {
      var m = document.querySelector('meta[name="viewport"]');
      if (!m) { m = document.createElement('meta'); m.setAttribute('name', 'viewport'); document.head.appendChild(m); }
      var portrait = window.matchMedia('(orientation: portrait)').matches;
      var w = Math.min(screen.width, screen.height); // lebar layar potret dalam dp, tidak terpengaruh isi meta
      var want = (portrait && w > ${FIT_BASE} + 8 && w <= ${FIT_MAX}) ? 'width=${FIT_BASE}' : '${DEFAULT_VP}';
      if (m.getAttribute('content') !== want) m.setAttribute('content', want);
    } catch (e) {}
  }
  fit();
  window.addEventListener('orientationchange', fit);
  window.addEventListener('resize', fit);
})();`;
