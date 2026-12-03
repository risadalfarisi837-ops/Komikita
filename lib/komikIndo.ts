// Scraper untuk Komikcast (komikcast.info — manga/manhwa/manhua) + Kiryuu (cadangan) — semua bahasa Indonesia.
// Format output sama dengan lib/mangadex.ts supaya routes tidak perlu diubah.

import * as cheerio from 'cheerio';

const KOMIKCAST = (process.env.KOMIKCAST_URL || 'https://komikcast.info').replace(/\/+$/, '');
const KIRYUU    = (process.env.KIRYUU_URL || 'https://kiryuu.net').replace(/\/+$/, '');

// Header agar tidak diblokir
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124 Safari/537.36';
const HEADERS = {
    'User-Agent': UA,
    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    'Accept-Language': 'id-ID,id;q=0.9',
    'Referer': KOMIKCAST + '/',
};

async function get(url: string): Promise<string> {
    const host = new URL(url).hostname;
    if (!/(^|\.)(komikcast|kiryuu)\./.test(host)) {
        throw new Error('Komik ini berasal dari sumber lama (MangaDex) dan sudah tidak tersedia. Hapus dari favorit/riwayat lalu cari ulang.');
    }
    let lastErr = '';
    for (let attempt = 0; attempt < 3; attempt++) {
        try {
            const res = await fetch(url, { headers: HEADERS, cache: 'no-store' });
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

// ─── UNIFIED API (dipanggil dari routes) ─────────────────────────────────────

function sourceOf(url: string): 'kiryuu' | 'komikcast' {
    if (url.includes('kiryuu')) return 'kiryuu';
    if (url.includes('komikcast')) return 'komikcast';
    throw new Error('Komik ini berasal dari sumber lama (MangaDex) dan sudah tidak tersedia. Hapus dari favorit/riwayat lalu cari ulang.');
}

// komikcast.info sudah memuat manga + manhwa + manhua, jadi beranda/jelajah/cari cukup dari sana.
// Kiryuu hanya dipakai untuk link lama (detail/chapter) yang masih menunjuk ke kiryuu.
export async function homeCategories() {
    return komikcastHome();
}

export async function browse(filter: any, _opts?: any) {
    return komikcastBrowse(filter);
}

export async function searchManga(q: string, _opts?: any) {
    return komikcastSearch(q);
}

export async function getDetail(url: string) {
    return sourceOf(url) === 'kiryuu' ? kiryuuDetail(url) : komikcastDetail(url);
}

export async function getChapter(url: string, _opts?: any) {
    return sourceOf(url) === 'kiryuu' ? kiryuuChapter(url) : komikcastChapter(url);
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
