// Aplikasi didesain selebar 448 piksel CSS (max-w-md). Di layar yang lebih lebar (HP dengan ukuran tampilan "kecil",
// zoom halaman < 100%, dll), aplikasi tampil 448 px di tengah dengan sisa kiri-kanan kosong, jadi semuanya tampak kecil.
// Dua lapis perbaikan, keduanya hanya untuk HP layar sentuh dalam posisi potret:
//  1. Viewport dipaksa selebar 448 (browser memperbesar seluruh halaman). Tidak dipakai kalau browser mengabaikannya
//     (WebView APK tanpa wide-viewport) atau lebar layar tidak terbaca benar (zoom halaman Chrome).
//  2. Cadangan: kalau setelah itu lebar viewport masih > 448, seluruh halaman diperbesar dengan CSS zoom sebesar lebar/448.
// HP biasa (<= 448), landscape, dan tablet besar tidak disentuh. Tambahkan ?vp=1 di alamat untuk melihat angka diagnosisnya.
export const FIT_BASE = 448;      // lebar desain aplikasi
export const FIT_MAX = 600;       // di atas ini dianggap tablet/desktop: jangan diperbesar
const DEFAULT_VP = 'width=device-width, initial-scale=1';

// Dijalankan sebagai skrip inline paling awal di <body> (sebelum halaman tergambar).
export const FIT_VIEWPORT_JS = `(function(){
  var BASE = ${FIT_BASE}, MAX = ${FIT_MAX}, DEF = '${DEFAULT_VP}', de = document.documentElement;
  function setMeta(c){
    var m = document.querySelector('meta[name="viewport"]');
    if (!m) { m = document.createElement('meta'); m.setAttribute('name', 'viewport'); document.head.appendChild(m); }
    if (m.getAttribute('content') !== c) m.setAttribute('content', c);
  }
  function portrait(){ return window.matchMedia('(orientation: portrait)').matches; }
  function touch(){ return window.matchMedia('(pointer: coarse)').matches; }
  function zoomFallback(){
    try {
      de.style.zoom = ''; // ukur dulu tanpa zoom supaya hasilnya tidak berubah-ubah
      var w = window.innerWidth;
      var z = (touch() && portrait() && w > BASE + 8 && w <= MAX) ? w / BASE : 1;
      if (z !== 1) de.style.zoom = String(z);
      debug(w, z);
    } catch (e) {}
  }
  function fit(){
    try {
      var sw = Math.min(screen.width, screen.height); // lebar layar potret dalam dp, tidak terpengaruh isi meta
      setMeta((touch() && portrait() && sw > BASE + 8 && sw <= MAX) ? 'width=' + BASE : DEF);
    } catch (e) {}
    zoomFallback();
    setTimeout(zoomFallback, 400); // setelah browser selesai memakai meta baru
  }
  function debug(w, z){
    try {
      if (location.search.indexOf('vp=1') < 0) return;
      var d = document.getElementById('vp-debug');
      if (!d) { d = document.createElement('pre'); d.id = 'vp-debug'; d.style.cssText = 'position:fixed;left:4px;top:60px;z-index:2147483647;margin:0;padding:6px 8px;background:#000c;color:#0f0;font:11px/1.35 monospace;white-space:pre-wrap;max-width:90%;pointer-events:none'; (document.body || de).appendChild(d); }
      var m = document.querySelector('meta[name="viewport"]');
      d.textContent = 'innerWidth ' + w + '\\nscreen ' + screen.width + 'x' + screen.height + '\\ndpr ' + window.devicePixelRatio + '\\nmeta ' + (m && m.getAttribute('content')) + '\\nzoom ' + z + '\\ncoarse ' + touch() + ' portrait ' + portrait() + '\\n' + navigator.userAgent;
    } catch (e) {}
  }
  fit();
  window.addEventListener('orientationchange', function(){ setTimeout(fit, 150); });
  window.addEventListener('resize', fit);
})();`;
