// Scraper untuk Komikindo (sumber utama) + Komikcast & Kiryuu (hanya untuk link lama) — semua bahasa Indonesia.
// Alamat Komikindo sering berpindah: ganti lewat env KOMIKINDO_URL (alamat resmi terbaru: komikindo.to).
// Format output sama dengan lib/mangadex.ts supaya routes tidak perlu diubah.

import * as cheerio from 'cheerio';

const KOMIKCAST = (process.env.KOMIKCAST_URL || 'https://komikcast.info').replace(/\/+$/, '');
const KIRYUU    = (process.env.KIRYUU_URL || 'https://kiryuu.net').replace(/\/+$/, '');
const KOMIKINDO = (process.env.KOMIKINDO_URL || 'https://s1.komikindo.ceo').replace(/\/+$/, '');

// Header agar tidak diblokir
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124 Safari/537.36';
const HEADERS = {
    'User-Agent': UA,
    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    'Accept-Language': 'id-ID,id;q=0.9',
};

async function get(url: string): Promise<string> {
    const host = new URL(url).hostname;
    if (!/(^|\.)(komikindo|komikcast|kiryuu)\./.test(host)) {
        throw new Error('Komik ini berasal dari sumber lama (MangaDex) dan sudah tidak tersedia. Hapus dari favorit/riwayat lalu cari ulang.');
    }
    let lastErr = '';
    for (let attempt = 0; attempt < 3; attempt++) {
        try {
            const res = await fetch(url, { headers: { ...HEADERS, Referer: new URL(url).origin + '/' }, cache: 'no-store' });
            if (res.ok) {
                const text = await res.text();
                // Halaman tantangan Cloudflare = bukan halaman asli, coba lagi
                if (!/Just a moment|cf-chl|challenge-platform/i.test(text.slice(0, 4000)) || attempt === 2) return text;
                lastErr = 'diblokir Cloudflare';
            } else {
                lastErr = `status ${res.status}`;
                if (res.status === 404) break;
            }
        } catch (e: any) {
            lastErr = e?.message || 'network error';
        }
        await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
    }
    throw new Error(`Gagal mengambil ${url} (${lastErr})`);
}

const clean = (s?: string) => (s || '').replace(/\s+/g, ' ').trim();

// ─── Util chapter: tanggal & urutan ─────────────────────────────────────────
const DATE_RE = /(Today|Yesterday|Hari ini|Kemarin|\d+\s+(?:menit|jam|hari|minggu|bulan|tahun)\s+(?:lalu|ago)|\d+\s+(?:minutes?|hours?|days?|weeks?|months?|years?)\s+ago|\d{1,2}\s+[A-Za-z]{3,}\s+20\d{2})/i;
const MONTHS: Record<string, number> = { jan: 0, feb: 1, mar: 2, apr: 3, mei: 4, may: 4, jun: 5, jul: 6, agu: 7, agt: 7, aug: 7, sep: 8, okt: 9, oct: 9, nov: 10, des: 11, dec: 11 };

// Teks kartu chapter sering menempel: "Chapter 5" + "8 Okt 2026" -> "Chapter 58 Okt 2026".
// Buang prefix "Chapter <num>" dulu sebelum mencari tanggal supaya angka bab tidak ikut terbaca sebagai hari.
function stripChapterPrefix(t: string, num: string) {
    if (!/^chapter/i.test(t)) return t;
    let rest = t.replace(/^Chapter\s*/i, '');
    if (num && rest.startsWith(num)) rest = rest.slice(num.length);
    return clean(rest);
}

function extractChapterDate(leaves: string[], full: string, num: string): string {
    for (const t of leaves) {
        const m = stripChapterPrefix(t, num).match(DATE_RE);
        if (m) return m[1];
    }
    return (stripChapterPrefix(full, num).match(DATE_RE) || [])[1] || '';
}

// "8 Okt 2026" / "3 jam lalu" / "Today" -> ISO string (kosong kalau tidak bisa dibaca)
function chapterDateToISO(d: string): string {
    if (!d) return '';
    const now = Date.now();
    if (/^(today|hari ini)$/i.test(d)) return new Date(now).toISOString();
    if (/^(yesterday|kemarin)$/i.test(d)) return new Date(now - 86400000).toISOString();
    const abs = d.match(/^(\d{1,2})\s+([A-Za-z]{3,})\s+(20\d{2})$/);
    if (abs) {
        const mon = MONTHS[abs[2].slice(0, 3).toLowerCase()];
        const day = Number(abs[1]);
        if (mon === undefined || day < 1 || day > 31) return '';
        return new Date(Date.UTC(Number(abs[3]), mon, day, 5)).toISOString();
    }
    const rel = d.match(/^(\d+)\s+([A-Za-z]+)/);
    if (rel) {
        const n = Number(rel[1]);
        const u = rel[2].toLowerCase();
        const ms = /^(menit|minute)/.test(u) ? 60e3 : /^(jam|hour)/.test(u) ? 3600e3 : /^(hari|day)/.test(u) ? 86400e3 : /^(minggu|week)/.test(u) ? 604800e3 : /^(bulan|month)/.test(u) ? 2592e6 : /^(tahun|year)/.test(u) ? 31536e6 : 0;
        return ms ? new Date(now - n * ms).toISOString() : '';
    }
    return '';
}

const chapterNumVal = (num: string) => {
    const v = parseFloat(String(num || '').replace('-', '.'));
    return Number.isNaN(v) ? null : v;
};

// Urut terbaru -> terlama berdasarkan nomor chapter (angka, bukan teks), stabil kalau nomor sama / tidak ada.
function sortChaptersDesc<T extends { num: string }>(list: T[]): T[] {
    return list
        .map((c, i) => ({ c, i, v: chapterNumVal(c.num) }))
        .sort((a, b) => (a.v === null || b.v === null ? a.i - b.i : b.v - a.v || a.i - b.i))
        .map((x) => x.c);
}


// ─── KOMIKCAST (komikcast.info) ──────────────────────────────────────────────
// Situs ini tidak memakai class WordPress lagi (.bsx/.utao dst), jadi parsing berbasis pola link:
//   kartu  : <a href="/manga/{slug}"> + link "/manga/{slug}/chapter/{n}" + teks "Status…", "Type…", "Rating ★ …"
//   detail : /manga/{slug}            chapter: /manga/{slug}/chapter/{n}
//   daftar : /manga?page=N&genre=slug   cari: /manga?search=…  (lihat komikcastSearch)

const MANGA_HREF = /\/manga\/([^/?#]+)\/?(?:[?#].*)?$/;
const CHAPTER_HREF = /\/manga\/([^/?#]+)\/chapter\/([^/?#]+)/;

function abs(href: string | undefined, base = KOMIKCAST) {
    if (!href) return '';
    try { return new URL(href, base + '/').toString(); } catch { return ''; }
}

function imgOf($el: cheerio.Cheerio<any>) {
    const img = $el.find('img').first();
    if (!img.length) return '';
    const cands = (img.attr('srcset') || '').split(',').map((x) => x.trim().split(/\s+/)).filter((x) => x[0]);
    const best = cands.sort((a, b) => (parseFloat(b[1]) || 0) - (parseFloat(a[1]) || 0))[0];
    const srcset = best?.[0];
    return abs(srcset || img.attr('data-src') || img.attr('data-lazy-src') || img.attr('src') || '');
}

// Cari pembungkus satu kartu: naik dari link sampai induknya memuat >1 komik berbeda
function cardOf($: cheerio.CheerioAPI, a: any) {
    let el = $(a);
    for (let i = 0; i < 8; i++) {
        const parent = el.parent();
        if (!parent.length || parent.is('body')) break;
        const slugs = new Set<string>();
        parent.find('a[href*="/manga/"]').each((_, x) => {
            const m = ($(x).attr('href') || '').match(/\/manga\/([^/?#]+)/);
            if (m) slugs.add(m[1]);
        });
        if (slugs.size > 1) break;
        el = parent;
    }
    return el;
}

function splitChapterText(text: string, num: string) {
    // "Chapter 214 jam lalu" (angka bab menempel dengan waktu) -> chapter "Chapter 21", time "4 jam lalu"
    let rest = clean(text).replace(/^Chapter\s*/i, '');
    if (num && rest.startsWith(num)) rest = rest.slice(num.length);
    return { chapter: `Chapter ${num}`, time: clean(rest) };
}

function parseKomikcastCards($: cheerio.CheerioAPI) {
    const items: any[] = [];
    const seen = new Set<string>();
    $('a[href*="/manga/"]').each((_, a) => {
        const href = $(a).attr('href') || '';
        if (CHAPTER_HREF.test(href)) return;
        const m = href.match(MANGA_HREF);
        if (!m || seen.has(m[1])) return;
        seen.add(m[1]);

        const $card = cardOf($, a);
        const link = abs(href);
        let title = '';
        $card.find('a[href*="/manga/' + m[1] + '"]').each((_, x) => {
            const t = clean($(x).text());
            if (!title && t && !CHAPTER_HREF.test($(x).attr('href') || '')) title = t;
        });
        if (!title) title = clean($card.find('img').first().attr('alt'));
        const thumb = imgOf($card);

        let chapter = '', time = '';
        const ch = $card.find('a[href*="/chapter/"]').first();
        if (ch.length) {
            const cm = (ch.attr('href') || '').match(CHAPTER_HREF);
            if (cm) ({ chapter, time } = splitChapterText(ch.text(), decodeURIComponent(cm[2])));
        }

        const txt = clean($card.text());
        const status = (txt.match(/Status\s*(Ongoing|Tamat|Completed|Hiatus|Dropped)/i) || [])[1] || '';
        const type = (txt.match(/Type\s*(Manhwa|Manhua|Manga|Novel)/i) || [])[1] || 'Manga';
        const score = (txt.match(/Rating\s*★?\s*([\d.]+)/i) || [])[1] || 'N/A';

        if (title && link) items.push({ title, link, thumb, chapter, type, status, desc: '', time, views: '', score });
    });
    return items;
}

export async function komikcastHome() {
    const html = await get(KOMIKCAST);
    const $ = cheerio.load(html);
    let items = parseKomikcastCards($);
    // Kalau beranda tidak memuat kartu (layout berubah), pakai katalog halaman 1 (urut update terbaru)
    if (!items.length) items = (await komikcastBrowse({ page: 1 })).items;
    const categories: { category: string; items: any[] }[] = [];
    if (items.length) categories.push({ category: 'Update Terbaru', items: items.slice(0, 18) });
    const byType = (t: string) => items.filter(i => i.type.toLowerCase() === t);
    const manhwa = byType('manhwa'), manhua = byType('manhua'), manga = byType('manga');
    if (manhwa.length) categories.push({ category: 'Manhwa Terbaru', items: manhwa.slice(0, 15) });
    if (manhua.length) categories.push({ category: 'Manhua Terbaru', items: manhua.slice(0, 15) });
    if (manga.length) categories.push({ category: 'Manga Terbaru', items: manga.slice(0, 15) });
    return categories;
}

export async function komikcastBrowse(opts: { page?: number; genre?: string; type?: string; status?: string; order?: string }) {
    const page = opts.page || 1;
    const qs = new URLSearchParams();
    if (page > 1) qs.set('page', String(page));
    if (opts.genre) qs.set('genre', opts.genre);
    if (opts.type) qs.set('type', opts.type);
    if (opts.status) qs.set('status', opts.status);
    const url = `${KOMIKCAST}/manga${qs.toString() ? '?' + qs.toString() : ''}`;

    const html = await get(url);
    const $ = cheerio.load(html);
    let items = parseKomikcastCards($);
    // Jaga-jaga kalau parameter type diabaikan server: saring sendiri berdasarkan label Type di kartu
    if (opts.type) {
        const want = opts.type.toLowerCase();
        const filtered = items.filter(i => i.type.toLowerCase() === want);
        if (filtered.length) items = filtered;
    }
    const hasMore = $('a').toArray().some(a => /Berikutnya|Next/i.test($(a).text()) && /page=\d+/.test($(a).attr('href') || ''));
    return { items, hasMore, total: items.length, page };
}

export async function komikcastSearch(q: string) {
    // Pencarian katalog memakai parameter ?search=; kalau kosong coba ?q=
    for (const key of ['search', 'q']) {
        const html = await get(`${KOMIKCAST}/manga?${key}=${encodeURIComponent(q)}`);
        const items = parseKomikcastCards(cheerio.load(html));
        if (items.length) return items;
    }
    return [];
}

export async function komikcastDetail(url: string) {
    const html = await get(url);
    const $ = cheerio.load(html);

    const title = clean($('h1').first().text());
    const thumb = abs($('meta[property="og:image"]').attr('content')) || imgOf($('body'));

    // Sinopsis: teks setelah judul "SYNOPSIS"; cadangan meta description
    let synopsis = '';
    $('h1,h2,h3,h4,p,div,span').each((_, el) => {
        if (synopsis) return;
        const $el = $(el);
        if ($el.children().length === 0 && /^synopsis$/i.test(clean($el.text()))) {
            const next = $el.nextAll().filter((_, n) => clean($(n).text()).length > 20).first();
            synopsis = clean(next.text());
        }
    });
    if (!synopsis) synopsis = clean($('meta[name="description"]').attr('content'));
    synopsis = (synopsis || 'Tidak ada sinopsis.').replace(/\s*Tampilkan selengkapnya\s*$/i, '');

    // Penulis / tipe / status = teks daun setelah <h1>
    const leaves: string[] = [];
    $('h1').first().parent().find('*').each((_, el) => {
        const $el = $(el);
        if ($el.children().length === 0) { const t = clean($el.text()); if (t) leaves.push(t); }
    });
    const type = leaves.find(t => /^(Manga|Manhwa|Manhua|Novel)$/i.test(t)) || 'Manga';
    const status = leaves.find(t => /^(Ongoing|Tamat|Completed|Hiatus|Dropped)$/i.test(t)) || '';
    const author = leaves.find(t => t !== title && !/^(Manga|Manhwa|Manhua|Novel|Ongoing|Tamat|Completed|Hiatus|Dropped|Back to home)$/i.test(t) && t.length < 80) || '';
    const rating = parseFloat((clean($('body').text()).match(/([\d.]+)\s*\/\s*10/) || [])[1] || '') || null;

    const genres: string[] = [];
    $('a[href*="genre="]').each((_, el) => { const g = clean($(el).text()); if (g && !genres.includes(g)) genres.push(g); });

    const chapters: any[] = [];
    const seen = new Set<string>();
    const slug = (url.match(/\/manga\/([^/?#]+)/) || [])[1];
    $('a[href*="/chapter/"]').each((_, el) => {
        const $el = $(el);
        const href = $el.attr('href') || '';
        const m = href.match(CHAPTER_HREF);
        if (!m || (slug && m[1] !== slug) || seen.has(m[2])) return;
        seen.add(m[2]);
        const num = decodeURIComponent(m[2]);
        const txt = clean($el.text());
        // contoh: "Chapter 259 Today17 VIEWS" / "Chapter 232 12 Mei 2026226 VIEWS"
        const leaves: string[] = [];
        $el.find('*').each((_, n) => { const $n = $(n); if ($n.children().length === 0) { const t = clean($n.text()); if (t) leaves.push(t); } });
        const date = extractChapterDate(leaves, txt, num);
        chapters.push({ title: `Chapter ${num}`, link: abs(href), date, num, at: chapterDateToISO(date), pages: 1 });
    });
    chapters.splice(0, chapters.length, ...sortChaptersDesc(chapters));

    return { title, thumb, synopsis, status, type, genres, author, artist: author, chapters, rating, follows: null, nativeTitle: '' };
}

// Gambar chapter dirender lewat JavaScript di komikcast.info, jadi dicari dari semua tempat yang mungkin:
// tag <img>, atribut lazy-load, dan URL gambar yang tertanam di <script>/JSON.
const NOT_PAGE_IMG = /cover_komik|logo|favicon|avatar|histats|banner|icon|sprite|emoji|placeholder/i;
const IMG_URL = /https?:\\?\/\\?\/[^"'\s\\<>)]+?\.(?:webp|jpe?g|png|avif)(?:\?[^"'\s\\<>)]*)?/gi;

// Halaman baca komikcast.info membawa data chapter sebagai JSON (di-escape &quot;) dengan bentuk:
//   "images":[{"order":0,"image_path":"https://img.komiku.org/...","r2_url":"https://direct-stor.berkasdrive.com/...jpg"}, ...]
// Ambil dari sana, urut berdasarkan "order". Ini sumber paling akurat.
function imagesFromJson(html: string): string[] {
    const variants = [
        html.replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\\\//g, '/'),
        html.replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\\"/g, '"').replace(/\\\//g, '/'),
    ];
    for (const flat of variants) {
        let idx = 0;
        while ((idx = flat.indexOf('"images":[', idx)) !== -1) {
            const start = flat.indexOf('[', idx);
            let depth = 0, end = -1, inStr = false;
            for (let i = start; i < flat.length; i++) {
                const ch = flat[i];
                if (inStr) { if (ch === '\\') i++; else if (ch === '"') inStr = false; continue; }
                if (ch === '"') { inStr = true; continue; }
                if (ch === '[') depth++;
                else if (ch === ']') { depth--; if (depth === 0) { end = i; break; } }
            }
            idx = start + 1;
            if (end < 0) continue;
            try {
                const arr = JSON.parse(flat.slice(start, end + 1));
                if (!Array.isArray(arr)) continue;
                const urls = arr
                    .filter((x: any) => x && typeof x === 'object')
                    .sort((a: any, b: any) => (Number(a.order) || 0) - (Number(b.order) || 0))
                    .map((x: any) => String(x.r2_url || x.image_path || x.url || x.src || ''))
                    .filter((u: string) => /^https?:\/\//i.test(u));
                if (urls.length) return Array.from(new Set(urls));
            } catch { /* coba varian / array berikutnya */ }
        }
    }
    return [];
}

function extractChapterImages($: cheerio.CheerioAPI, html: string) {
    const out: string[] = [];
    const push = (u?: string) => {
        if (!u) return;
        const url = abs(u.replace(/\\\//g, '/').replace(/&amp;/g, '&'));
        if (url && !NOT_PAGE_IMG.test(url) && !out.includes(url)) out.push(url);
    };
    // 0) JSON data chapter (sumber utama)
    for (const u of imagesFromJson(html)) push(u);
    if (out.length) return out;
    // 1) <img> di area baca (kalau ada), lalu semua <img> lain
    $('#readerarea img, .reader-area img, [class*="reader"] img, [id*="reader"] img').each((_, el) => {
        const $i = $(el);
        push($i.attr('data-src') || $i.attr('data-lazy-src') || $i.attr('src'));
    });
    if (!out.length) {
        $('img').each((_, el) => {
            const $i = $(el);
            push($i.attr('data-src') || $i.attr('data-lazy-src') || $i.attr('src'));
        });
    }
    // 2) URL gambar yang tertanam di script / JSON (termasuk payload Next.js)
    if (!out.length) {
        for (const m of html.replace(/&quot;/g, '"').replace(/&amp;/g, '&').matchAll(IMG_URL)) push(m[0]);
    }
    // 4) JSON dengan array gambar: "images":[...] / "pages":[...]
    if (!out.length) {
        const flat = html.replace(/\\"/g, '"').replace(/\\\//g, '/');
        const arr = flat.match(/"(?:images|pages|chapter_images|imgs)"\s*:\s*\[([^\]]+)\]/i);
        if (arr) for (const m of arr[1].matchAll(/"((?:https?:)?\/\/[^"]+|\/[^"]+)"/g)) push(m[1]);
    }
    return out;
}

export async function komikcastChapter(url: string) {
    const slug = (url.match(/\/manga\/([^/?#]+)/) || [])[1] || '';
    const cur = decodeURIComponent((url.match(CHAPTER_HREF) || [])[2] || '');
    const mangaLink = slug ? `${KOMIKCAST}/manga/${slug}` : null;

    // Halaman chapter + halaman komik (untuk judul & prev/next yang pasti benar) diambil bersamaan
    const [html, detail] = await Promise.all([
        get(url),
        mangaLink ? komikcastDetail(mangaLink).catch(() => null) : Promise.resolve(null),
    ]);
    const $ = cheerio.load(html);
    const images = extractChapterImages($, html);
    if (!images.length) {
        const diag = [
            `html=${html.length}b`,
            `img=${$('img').length}`,
            `script=${$('script').length}`,
            /Just a moment|cf-chl|challenge-platform/i.test(html) ? 'cloudflare=ya' : 'cloudflare=tidak',
            `title=${clean($('title').text()).slice(0, 40)}`,
        ].join(', ');
        console.error('[komikcast chapter kosong]', url, diag);
        throw new Error(`Gambar chapter tidak ditemukan (${diag})`);
    }

    const mangaTitle = detail?.title || clean($('h1').first().text());
    let prev: string | null = null, next: string | null = null;
    if (detail?.chapters?.length) {
        const list = detail.chapters; // terbaru -> terlama
        const i = list.findIndex((c: any) => c.num === cur);
        if (i >= 0) {
            next = i > 0 ? list[i - 1].link : null;
            prev = i < list.length - 1 ? list[i + 1].link : null;
        }
    }
    return { title: `${mangaTitle} Chapter ${cur}`.trim(), chapterNumber: cur, mangaTitle, images, prev, next, mangaLink };
}

// ─── KIRYUU (manhwa / manhua) ─────────────────────────────────────────────────

function parseKiryuuCards($: cheerio.CheerioAPI, selector: string) {
    const items: any[] = [];
    $(selector).each((_, el) => {
        const $el  = $(el);
        const title   = $el.find('.series-title, h3, .title').first().text().trim();
        const link    = $el.find('a').first().attr('href') || '';
        const thumb   = $el.find('img').first().attr('src') || $el.find('img').first().attr('data-src') || '';
        const chapter = $el.find('.chapter, .latest-chapter, .series-chapter').first().text().trim();
        const type    = $el.find('.type').first().text().trim() || 'Manhwa';
        if (title && link) items.push({ title, link, thumb, chapter, type, desc: '', time: '', views: '', score: 'N/A' });
    });
    return items;
}

export async function kiryuuHome() {
    const html = await get(KIRYUU);
    const $ = cheerio.load(html);
    const categories: { category: string; items: any[] }[] = [];

    const manhwa = parseKiryuuCards($, '.bsx, .utao, .list-update_item');
    if (manhwa.length) {
        categories.push({ category: 'Manhwa Terbaru', items: manhwa.filter(i => i.type.toLowerCase().includes('manhwa')).slice(0, 15) });
        categories.push({ category: 'Manhua Terbaru', items: manhwa.filter(i => i.type.toLowerCase().includes('manhua')).slice(0, 15) });
        if (!manhwa.some(i => i.type.toLowerCase().includes('manhwa') || i.type.toLowerCase().includes('manhua'))) {
            categories.push({ category: 'Update Manhwa & Manhua', items: manhwa.slice(0, 15) });
        }
    }
    return categories;
}

export async function kiryuuBrowse(opts: { page?: number; genre?: string; type?: string; status?: string; order?: string }) {
    const page = opts.page || 1;
    let url = '';
    if (opts.genre) {
        url = `${KIRYUU}/genres/${opts.genre}/page/${page}/`;
    } else if (opts.type) {
        url = `${KIRYUU}/type/${opts.type}/page/${page}/`;
    } else {
        url = `${KIRYUU}/daftar-komik/?orderby=${opts.order === 'update' ? 'update' : 'popular'}&page=${page}`;
    }
    const html = await get(url);
    const $ = cheerio.load(html);
    const items = parseKiryuuCards($, '.bsx, .utao, .list-update_item');
    const hasMore = !!$('a.next, .next-page, [rel="next"]').length;
    return { items, hasMore, total: items.length, page };
}

export async function kiryuuSearch(q: string) {
    const html = await get(`${KIRYUU}/?s=${encodeURIComponent(q)}`);
    const $ = cheerio.load(html);
    return parseKiryuuCards($, '.bsx, .utao, .list-update_item');
}

export async function kiryuuDetail(url: string) {
    const html = await get(url);
    const $ = cheerio.load(html);

    const title   = $('h1.entry-title, .seriestuhead h1').first().text().trim();
    const thumb   = $('.thumb img, .sertothumb img').first().attr('src') || '';
    const synopsis = $('.entry-content p, .sinopsis p').first().text().trim() || 'Tidak ada sinopsis.';
    const status  = $('.imptdt:contains("Status") i').first().text().trim();
    const type    = $('.imptdt:contains("Type") i').first().text().trim() || 'Manhwa';
    const author  = $('.imptdt:contains("Author") i').first().text().trim();
    const genres: string[] = [];
    $('.mgen a').each((_, el) => { genres.push($(el).text().trim()); });

    const chapters: any[] = [];
    $('#chapterlist li, .chapterlist li').each((_, el) => {
        const $el = $(el);
        const link    = $el.find('a').first().attr('href') || '';
        const chTitle = $el.find('.chapternum, span').first().text().trim();
        const date    = $el.find('.chapterdate').first().text().trim();
        if (link) chapters.push({ title: chTitle, link, date, num: (chTitle.match(/\d+(?:\.\d+)?/) || [''])[0], at: chapterDateToISO(date), pages: 1 });
    });
    chapters.splice(0, chapters.length, ...sortChaptersDesc(chapters));

    return { title, thumb, synopsis, status, type, genres, author, artist: author, chapters, rating: null, follows: null, nativeTitle: '' };
}

export async function kiryuuChapter(url: string) {
    const html = await get(url);
    const $ = cheerio.load(html);

    const images: string[] = [];
    $('#readerarea img, .reader-area img').each((_, el) => {
        const src = $(el).attr('src') || $(el).attr('data-src') || '';
        if (src) images.push(src);
    });

    const title   = $('h1.entry-title, .headpost h1').first().text().trim();
    const prev    = $('a.prev_page, .navlef a').first().attr('href') || null;
    const next    = $('a.next_page, .navrig a').first().attr('href') || null;
    const mangaLink = $('.allc a').first().attr('href') || null;
    const mangaTitle = title.replace(/\s*Chapter\s*[\d.]+.*/i, '').trim();
    const chNum   = (title.match(/Chapter\s*([\d.]+)/i) || [])[1] || '';

    return { title, chapterNumber: chNum, mangaTitle, images, prev, next, mangaLink };
}

// ─── KOMIKINDO (s1.komikindo.ceo) — sumber utama ─────────────────────────────
// Situs WordPress. Parsing berbasis pola link/teks (bukan class CSS) supaya tahan perubahan tema:
//   seri   : /komik/{slug}/              bab    : /{slug}-chapter-{n}/   (teks link "Ch. 4" / "Chapter 4")
//   daftar : /daftar-manga/page/N/       populer: /komik-populer/page/N/    terbaru: /komik-terbaru/page/N/
//   genre  : /genres/{slug}/page/N/      jenis  : /manga/ /manhwa/ /manhua/ (+ page/N/)
//   gambar : <img alt="… — halaman N"> dengan URL /media/… di domain CDN yang sering berganti

const KI_SERIES = /\/komik\/([^/?#]+)\/?(?:[?#].*)?$/;
const KI_DATE_ONLY = new RegExp('^(?:' + DATE_RE.source + ')$', 'i');
const KI_IMG_OK = /\.(?:png|jpe?g|webp|avif|gif)(?:[?#]|$)|\/wp-content\/uploads\//i;
const KI_IMG_BAD = /\/ki3\/|mark\.svg|blank|placeholder|loading|spinner|1x1|blogger\.googleusercontent|\/ads?\/|favicon|logo/i;

const cap = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1).toLowerCase() : '');

// WordPress menyajikan thumbnail kecil "nama-223x319.png"; file aslinya "nama.png" selalu ada.
// Cover dipakai tanpa optimasi, jadi tanpa ini gambarnya ditarik dari 223px dan terlihat pecah.
function kiFullSize(u: string): string {
    return /\/wp-content\/uploads\//.test(u) ? u.replace(/-\d{2,4}x\d{2,4}(\.(?:png|jpe?g|webp|avif|gif))(?=[?#]|$)/i, '$1') : u;
}

// Cover kartu: atribut lazy-load berbeda-beda antar tema, jadi cek <img>, lalu atribut apa pun yang berisi URL gambar,
// lalu background-image, lalu <noscript>.
function kiThumb($: cheerio.CheerioAPI, $c: cheerio.Cheerio<any>): string {
    const pick = (v?: string) => {
        if (!v) return '';
        // srcset: ambil kandidat terbesar (deskriptor "300w"); atribut biasa: satu URL
        let best = '', bestW = -1;
        for (const part of v.split(/,\s+(?=\S)|,$/)) {
            const [u, d] = part.trim().split(/\s+/);
            if (!u || u.startsWith('data:') || !KI_IMG_OK.test(u) || KI_IMG_BAD.test(u)) continue;
            const w = parseInt(d || '', 10) || 0;
            if (w > bestW) { best = u; bestW = w; }
        }
        return best ? kiFullSize(abs(best, KOMIKINDO)) : '';
    };
    let found = '';
    $c.find('img').each((_: number, el: any) => {
        if (found) return;
        const $i = $(el);
        found = pick($i.attr('srcset')) || pick($i.attr('data-srcset')) || pick($i.attr('data-src')) || pick($i.attr('data-lazy-src')) || pick($i.attr('data-original')) || pick($i.attr('src'));
    });
    if (found) return found;
    $c.find('*').each((_: number, el: any) => {
        if (found) return;
        const attrs: Record<string, string> = el.attribs || {};
        for (const [k, v] of Object.entries(attrs)) {
            if (k === 'href' || k === 'class' || k === 'id' || k === 'title' || k === 'alt') continue;
            const u = pick(k === 'style' ? (v.match(/url\(['"]?([^'")]+)/) || [])[1] : v);
            if (u) { found = u; return; }
        }
    });
    if (found) return found;
    $c.find('noscript').each((_: number, el: any) => {
        if (found) return;
        const m = ($(el).html() || $(el).text() || '').match(/(?:data-src|src)=["']([^"']+)["']/i);
        found = pick(m ? m[1] : '');
    });
    return found;
}

// Waktu rilis yang ditulis tepat setelah link bab ("Ch. 4" lalu "8 jam lalu")
function timeAfter($: cheerio.CheerioAPI, el: any): string {
    let txt = '';
    let n: any = el.nextSibling;
    for (let i = 0; n && i < 3; i++, n = n.nextSibling) txt += ' ' + $(n).text();
    let m = clean(txt).match(DATE_RE);
    if (m) return m[1];
    const rest = clean($(el).parent().text().replace($(el).text(), ' '));
    m = rest.match(DATE_RE);
    return m ? m[1] : '';
}

// Teks elemen dengan spasi di antara tag (cheerio .text() menempelkan teks antar-elemen: "8 jam laluOngoing")
function kiText($: cheerio.CheerioAPI, $el: cheerio.Cheerio<any>): string {
    return clean(($.html($el) || '').replace(/<(script|style|noscript)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&'));
}

// Pembungkus satu kartu: naik dari link seri sampai induknya memuat >1 seri berbeda
function kiCardOf($: cheerio.CheerioAPI, a: any) {
    let el = $(a);
    for (let i = 0; i < 8; i++) {
        const parent = el.parent();
        if (!parent.length || parent.is('body')) break;
        const slugs = new Set<string>();
        parent.find('a[href*="/komik/"]').each((_: number, x: any) => {
            const m = ($(x).attr('href') || '').match(KI_SERIES);
            if (m) slugs.add(m[1]);
        });
        if (slugs.size > 1) break;
        el = parent;
    }
    return el;
}

// Daftar kartu komik. Kartu tanpa link bab (menu, ranking samping) dibuang.
export function parseKomikindoList(html: string) {
    const $ = cheerio.load(html);
    const raw: any[] = [];
    const doneCards = new Set<any>();
    $('a[href*="/komik/"]').each((_: number, a: any) => {
        const href = $(a).attr('href') || '';
        if (!KI_SERIES.test(href)) return;
        const $c = kiCardOf($, a);
        if (doneCards.has($c[0])) return;
        doneCards.add($c[0]);

        let chapter = '', time = '';
        $c.find('a').each((_: number, x: any) => {
            if (chapter) return;
            const hx = $(x).attr('href') || '';
            if (!hx || KI_SERIES.test(hx)) return;
            const cm = clean($(x).text()).match(/^Ch\.?\s*(\S.*)$/i);
            if (!cm) return;
            chapter = `Chapter ${cm[1]}`;
            time = timeAfter($, x);
        });
        if (!chapter) return;

        let title = clean($c.find('h3, h2, h4').first().text());
        if (!title) title = clean($(a).attr('title')).replace(/^Komik\s+/i, '');
        if (!title) title = clean($c.find('img').first().attr('alt')).replace(/^Komik\s+/i, '');
        if (!title) return;

        const full = kiText($, $c);
        const thumbA = $c.find('a[href*="/komik/"]').filter((_: number, x: any) => /^Komik\s/i.test(clean($(x).text()))).first();
        const tm = clean(thumbA.text()).match(/(Manga|Manhwa|Manhua)\s*(\d+(?:\.\d+)?)?\s*$/i);
        const type = tm ? cap(tm[1]) : cap((full.match(/\b(Manga|Manhwa|Manhua)\b/i) || [])[1] || 'Manga');
        const score = (tm && tm[2]) || (full.match(/★\s*(\d+(?:\.\d+)?)/) || [])[1] || 'N/A';
        const status = cap((full.match(/\b(Ongoing|Completed)\b/i) || [])[1] || '');

        raw.push({ title, link: abs(href, KOMIKINDO), thumb: kiThumb($, $c), chapter, type, status, desc: '', time, views: '', score });
    });

    // Satu seri bisa muncul di beberapa bagian halaman: pertahankan yang punya waktu & cover
    const out = new Map<string, any>();
    for (const it of raw) {
        const prev = out.get(it.link);
        if (!prev) out.set(it.link, it);
        else if (!prev.time && it.time) out.set(it.link, { ...prev, ...it, thumb: it.thumb || prev.thumb });
        else if (!prev.thumb && it.thumb) prev.thumb = it.thumb;
    }
    return Array.from(out.values());
}

// Teks setelah label tebal, mis. <b>Pengarang:</b> Sing-Shong, UMI
function kiLabel($: cheerio.CheerioAPI, label: string): string {
    let val = '';
    const re = new RegExp('^' + label + '\\s*:?$', 'i');
    $('b, strong, dt').each((_: number, el: any) => {
        if (val || !re.test(clean($(el).text()))) return;
        let n: any = el.nextSibling, txt = '';
        while (n && !(n.type === 'tag' && /^(b|strong|br)$/i.test(n.name))) { txt += ' ' + $(n).text(); n = n.nextSibling; }
        val = clean(txt) || clean($(el).next().text());
    });
    return val;
}

const kiStatus = (s: string) => (/berjalan|ongoing/i.test(s) ? 'Ongoing' : /selesai|tamat|complete/i.test(s) ? 'Completed' : clean(s));

export function parseKomikindoDetail(html: string) {
    const $ = cheerio.load(html);
    const h1 = $('h1').first();
    const title = clean(h1.text()).replace(/^Komik\s+/i, '');

    let thumb = abs($('meta[property="og:image"]').attr('content'), KOMIKINDO);
    if (!thumb) thumb = kiThumb($, $('img').filter((_: number, x: any) => /^Komik\s/i.test($(x).attr('alt') || '')).first().parent());

    // Blok header: ancestor terdekat h1 yang memuat link genre (menu situs ada di luar blok ini)
    let head = h1;
    for (let i = 0; i < 5; i++) {
        const p = head.parent();
        if (!p.length || p.is('body')) break;
        head = p;
        if (head.find('a[href*="/genres/"]').length) break;
    }
    const genres: string[] = [];
    head.find('a[href*="/genres/"]').each((_: number, el: any) => { const g = clean($(el).text()); if (g && !genres.includes(g)) genres.push(g); });

    const typeLink = head.find('a').filter((_: number, x: any) => /\/(manga|manhwa|manhua)\/?$/i.test($(x).attr('href') || '')).first();
    const type = cap(clean(typeLink.text())) || cap((kiLabel($, 'Jenis Komik').match(/Manga|Manhwa|Manhua/i) || [])[0] || '') || 'Manga';
    const rating = parseFloat((clean(typeLink.parent().text()).match(/(\d+(?:\.\d+)?)/) || [])[1] || '') || null;
    const status = kiStatus(kiLabel($, 'Status') || (clean(head.text()).match(/Berjalan|Ongoing|Selesai|Tamat|Completed/i) || [])[0] || '');
    const author = kiLabel($, 'Pengarang');
    const artist = kiLabel($, 'Ilustrator') || author;

    let synopsis = '';
    $('h2').each((_: number, el: any) => {
        if (synopsis || !/^Sinopsis/i.test(clean($(el).text()))) return;
        const nxt = $(el).nextAll('p, div').filter((_: number, n: any) => clean($(n).text()).length > 20).first();
        synopsis = clean(nxt.text());
        if (!synopsis) synopsis = clean($(el).parent().text().replace($(el).text(), ''));
    });
    if (!synopsis) synopsis = clean($('meta[name="description"]').attr('content'));
    synopsis = synopsis || 'Tidak ada sinopsis.';

    // Daftar bab: link dengan teks "Chapter N" / "Ch. N"; waktunya ada di link lain dengan href yang sama
    const byHref = new Map<string, { link: string; num: string; date: string }>();
    $('a').each((_: number, el: any) => {
        const href = $(el).attr('href') || '';
        if (!href || href.startsWith('#') || KI_SERIES.test(href) || /\/(genres|akun|manga|manhwa|manhua)\/?(?:[?#]|$)/.test(href)) return;
        const t = clean($(el).text());
        const link = abs(href, KOMIKINDO);
        const rec = byHref.get(link) || { link, num: '', date: '' };
        const cm = t.match(/^(?:Chapter|Ch\.?)\s*((?:\d|Ex\b|Extra\b).*)$/i);
        if (cm) { if (!rec.num) rec.num = clean(cm[1].replace(/\s+(?:UP|NEW|HOT)$/i, '')); }
        else if (KI_DATE_ONLY.test(t)) rec.date = t;
        byHref.set(link, rec);
    });
    const seen = new Set<string>();
    const chapters: any[] = [];
    for (const r of byHref.values()) {
        if (!r.num || seen.has(r.num)) continue;
        seen.add(r.num);
        chapters.push({ title: `Chapter ${r.num}`, link: r.link, date: r.date, num: r.num, at: chapterDateToISO(r.date), pages: 1 });
    }
    chapters.splice(0, chapters.length, ...sortChaptersDesc(chapters));

    return { title, thumb, synopsis, status, type, genres, author, artist, chapters, rating, follows: null, nativeTitle: '' };
}

// Gambar halaman: <img alt="… — halaman N">. Cadangan: semua <img> /media/…, lalu URL /media/… di HTML mentah.
export function parseKomikindoImages(html: string): string[] {
    const $ = cheerio.load(html);
    const srcOf = ($i: cheerio.Cheerio<any>) => $i.attr('data-src') || $i.attr('data-lazy-src') || $i.attr('src') || '';
    let found: { url: string; n: number }[] = [];
    $('img').each((_: number, el: any) => {
        const $i = $(el);
        const pm = ($i.attr('alt') || '').match(/halaman\s*(\d+)/i);
        const src = srcOf($i);
        if (pm && src && !src.startsWith('data:')) found.push({ url: abs(src, KOMIKINDO), n: Number(pm[1]) });
    });
    if (!found.length) {
        $('img').each((_: number, el: any) => {
            const src = srcOf($(el));
            if (/\/media\/\d+\//.test(src)) found.push({ url: abs(src, KOMIKINDO), n: found.length });
        });
    }
    if (!found.length) {
        const flat = html.replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\\\//g, '/');
        for (const m of flat.matchAll(/https?:\/\/[^"'\s\\<>)]+\/media\/\d+\/[^"'\s\\<>)]+\.(?:webp|jpe?g|png|avif)[^"'\s\\<>)]*/gi)) {
            found.push({ url: m[0], n: found.length });
        }
    }
    found = found.sort((a, b) => a.n - b.n);
    return Array.from(new Set(found.map((f) => f.url)));
}

function kiPageUrl(base: string, page: number, qs = '') {
    return `${KOMIKINDO}${page > 1 ? `${base}page/${page}/` : base}${qs ? '?' + qs : ''}`;
}

const kiHasMore = (html: string, page: number) => new RegExp(`/page/${page + 1}/?(?:["'?#]|$)`).test(html);

export async function komikindoBrowse(opts: { page?: number; genre?: string; type?: string; status?: string; order?: string }) {
    const page = opts.page || 1;
    const order = opts.order === 'update' ? 'update' : 'popular';
    let base: string, qs = '';
    if (opts.genre) base = `/genres/${opts.genre}/`;
    else if (opts.type) base = `/${opts.type}/`;
    else if (opts.status) { base = '/daftar-manga/'; qs = `status=${cap(opts.status)}&order=${order}`; }
    else base = order === 'update' ? '/komik-terbaru/' : '/komik-populer/';

    const html = await get(kiPageUrl(base, page, qs));
    let items = parseKomikindoList(html);
    // Parameter bisa diabaikan situs, jadi saring sendiri berdasarkan label di kartu
    if (opts.type) items = items.filter((i) => i.type.toLowerCase() === opts.type!.toLowerCase());
    if (opts.status) {
        const want = /^(comp|tamat|selesai)/i.test(opts.status) ? 'completed' : 'ongoing';
        items = items.filter((i) => i.status.toLowerCase() === want);
    }
    return { items, hasMore: kiHasMore(html, page), total: items.length, page };
}

export async function komikindoSearch(q: string) {
    const enc = encodeURIComponent(q);
    const tokens = q.toLowerCase().split(/\s+/).filter(Boolean);
    // Nama parameter pencarian tidak bisa dipastikan; coba beberapa. Hasil harus memuat kata kunci di judul,
    // supaya halaman beranda (kalau parameter diabaikan) tidak ikut terbaca sebagai hasil.
    for (const path of [`/?s=${enc}`, `/daftar-manga/?title=${enc}`, `/?s=${enc}&post_type=manga`]) {
        try {
            const items = parseKomikindoList(await get(KOMIKINDO + path)).filter((i) => tokens.every((t) => i.title.toLowerCase().includes(t)));
            if (items.length) return items;
        } catch { /* coba pola berikutnya */ }
    }
    return [];
}

export async function komikindoHome() {
    const [homeRes, popRes] = await Promise.allSettled([get(KOMIKINDO + '/'), komikindoBrowse({ page: 1, order: 'popular' })]);
    const all = homeRes.status === 'fulfilled' ? parseKomikindoList(homeRes.value) : [];
    let fresh = all.filter((i) => i.time);
    // Kalau beranda berubah layout / diblokir, pakai halaman "Komik Terbaru"
    if (!fresh.length) fresh = (await komikindoBrowse({ page: 1, order: 'update' })).items;

    const categories: { category: string; items: any[] }[] = [];
    if (fresh.length) categories.push({ category: 'Update Terbaru', items: fresh.slice(0, 18) });
    const byType = (t: string) => fresh.filter((i) => i.type.toLowerCase() === t);
    const manhwa = byType('manhwa'), manhua = byType('manhua'), manga = byType('manga');
    if (manhwa.length) categories.push({ category: 'Manhwa Terbaru', items: manhwa.slice(0, 15) });
    if (manhua.length) categories.push({ category: 'Manhua Terbaru', items: manhua.slice(0, 15) });
    if (manga.length) categories.push({ category: 'Manga Terbaru', items: manga.slice(0, 15) });
    const pop = popRes.status === 'fulfilled' ? popRes.value.items : all.filter((i) => !i.time);
    if (pop.length) categories.push({ category: 'Populer', items: pop.slice(0, 15) });
    return categories;
}

export async function komikindoDetail(url: string) {
    return parseKomikindoDetail(await get(url));
}

export async function komikindoChapter(url: string) {
    const html = await get(url);
    const $ = cheerio.load(html);
    const images = parseKomikindoImages(html);
    if (!images.length) {
        const diag = [
            `html=${html.length}b`,
            `img=${$('img').length}`,
            /Just a moment|cf-chl|challenge-platform/i.test(html) ? 'cloudflare=ya' : 'cloudflare=tidak',
            `title=${clean($('title').text()).slice(0, 40)}`,
        ].join(', ');
        console.error('[komikindo chapter kosong]', url, diag);
        throw new Error(`Gambar chapter tidak ditemukan (${diag})`);
    }

    // Link ke halaman seri (untuk judul + bab sebelumnya/berikutnya yang pasti benar)
    let mangaLink = abs($('a').filter((_: number, a: any) => /Kembali ke seri/i.test(clean($(a).text()))).first().attr('href'), KOMIKINDO);
    if (!mangaLink) {
        mangaLink = abs($('a[href*="/komik/"]').filter((_: number, a: any) => $(a).find('img').length > 0 && KI_SERIES.test($(a).attr('href') || '')).first().attr('href'), KOMIKINDO);
    }
    const detail: any = mangaLink ? await komikindoDetail(mangaLink).catch(() => null) : null;

    const norm = (u: string) => u.replace(/\/+$/, '').toLowerCase();
    const list: any[] = detail?.chapters || [];
    const i = list.findIndex((c) => norm(c.link) === norm(abs(url, KOMIKINDO)));
    const h1 = clean($('h1').first().text());
    const cur = i >= 0 ? String(list[i].num) : (h1.match(/Chapter\s*(\S+)/i) || [])[1] || '';
    const mangaTitle = detail?.title || h1.replace(/^Komik\s+/i, '').replace(/\s*Chapter\s*\S+.*$/i, '').trim();

    let prev: string | null = null, next: string | null = null;
    if (i >= 0) {
        next = i > 0 ? list[i - 1].link : null;      // list: terbaru -> terlama
        prev = i < list.length - 1 ? list[i + 1].link : null;
    } else {
        const nav = (re: RegExp) => {
            const h = $('a').filter((_: number, a: any) => re.test(clean($(a).text()))).first().attr('href');
            return h && !h.startsWith('#') ? abs(h, KOMIKINDO) : null;
        };
        prev = nav(/Sebelumnya|Previous/i);
        next = nav(/Selanjutnya|Berikutnya|Next/i);
    }
    return { title: `${mangaTitle} Chapter ${cur}`.trim(), chapterNumber: cur, mangaTitle, images, prev, next, mangaLink: mangaLink || null };
}

// Diagnosa struktur HTML: buka /api/manga/debug?path=/komik-terbaru/ untuk melihat kartu pertama apa adanya.
export async function listDebug(path: string) {
    const html = await get(KOMIKINDO + (path.startsWith('/') ? path : '/' + path));
    const $ = cheerio.load(html);
    const items = parseKomikindoList(html);
    const first = $('a[href*="/komik/"]').filter((_: number, a: any) => items.some((it) => it.link === abs($(a).attr('href'), KOMIKINDO))).first();
    return {
        htmlLength: html.length,
        title: clean($('title').text()),
        cloudflare: /Just a moment|cf-chl|challenge-platform/i.test(html),
        itemCount: items.length,
        sample: items.slice(0, 3),
        firstCardHtml: first.length ? ($.html(kiCardOf($, first[0])) || '').slice(0, 3500) : '',
        imgTags: $('img').toArray().slice(0, 8).map((el: any) => ({ ...(el.attribs || {}) })),
    };
}

// ─── UNIFIED API (dipanggil dari routes) ─────────────────────────────────────

function sourceOf(url: string): 'komikindo' | 'kiryuu' | 'komikcast' {
    if (url.includes('komikindo')) return 'komikindo';
    if (url.includes('kiryuu')) return 'kiryuu';
    if (url.includes('komikcast')) return 'komikcast';
    throw new Error('Komik ini berasal dari sumber lama dan sudah tidak tersedia. Hapus dari favorit/riwayat lalu cari ulang.');
}

// Beranda/jelajah/cari semuanya dari Komikindo. Komikcast & Kiryuu hanya dipakai untuk link lama (detail/chapter).
export async function homeCategories() {
    return komikindoHome();
}

export async function browse(filter: any, _opts?: any) {
    return komikindoBrowse(filter);
}

export async function searchManga(q: string, _opts?: any) {
    return komikindoSearch(q);
}

export async function getDetail(url: string) {
    const src = sourceOf(url);
    return src === 'komikindo' ? komikindoDetail(url) : src === 'kiryuu' ? kiryuuDetail(url) : komikcastDetail(url);
}

export async function getChapter(url: string, _opts?: any) {
    const src = sourceOf(url);
    return src === 'komikindo' ? komikindoChapter(url) : src === 'kiryuu' ? kiryuuChapter(url) : komikcastChapter(url);
}

// Fungsi ini dipakai route /api/manga/latest — tidak relevan untuk scraper, return kosong saja
export async function latestInfo(_ids: string[]) { return {}; }

// Diagnosa: buka /api/manga/chapter?url=...&debug=1 untuk melihat apa saja yang ada di HTML halaman baca.
export async function chapterDebug(url: string) {
    const html = await get(url);
    const $ = cheerio.load(html);
    const uniq = (a: string[]) => Array.from(new Set(a));
    const flat = html.replace(/\\"/g, '"').replace(/\\\//g, '/');
    return {
        htmlLength: html.length,
        title: clean($('title').text()),
        cloudflare: /Just a moment|cf-chl|challenge-platform/i.test(html),
        extracted: extractChapterImages($, html),
        imgTags: $('img').toArray().slice(0, 15).map((el) => ({ src: $(el).attr('src') || '', dataSrc: $(el).attr('data-src') || '', alt: ($(el).attr('alt') || '').slice(0, 40) })),
        imageUrlsInHtml: uniq(Array.from(flat.matchAll(/https?:\/\/[^"'\s\\<>)]+?\.(?:webp|jpe?g|png|avif)[^"'\s\\<>)]*/gi)).map((m) => m[0])).slice(0, 30),
        apiHints: uniq(Array.from(flat.matchAll(/(?:https?:\/\/[^"'\s<>]+)?\/api\/[^"'\s<>]*/gi)).map((m) => m[0])).slice(0, 20),
        scriptSrc: $('script[src]').toArray().slice(0, 15).map((el) => $(el).attr('src') || ''),
        hasNextData: !!$('#__NEXT_DATA__').length || html.includes('self.__next_f'),
        bodyTextStart: clean($('body').text()).slice(0, 300),
    };
}
