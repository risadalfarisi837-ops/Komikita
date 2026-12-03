// Scraper untuk Komikcast (manga/komik umum) + Kiryuu (manhwa/manhua) — semua bahasa Indonesia.
// Format output sama dengan lib/mangadex.ts supaya routes tidak perlu diubah.

import * as cheerio from 'cheerio';

const KOMIKCAST = (process.env.KOMIKCAST_URL || 'https://komikcast.app').replace(/\/+$/, '');
const KIRYUU    = (process.env.KIRYUU_URL || 'https://kiryuu.io').replace(/\/+$/, '');

// Header agar tidak diblokir
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124 Safari/537.36';
const HEADERS = { 'User-Agent': UA, 'Accept-Language': 'id-ID,id;q=0.9' };

async function get(url: string): Promise<string> {
    const host = new URL(url).hostname;
    if (!/(^|\.)(komikcast|kiryuu)\./.test(host)) {
        throw new Error('Komik ini berasal dari sumber lama (MangaDex) dan sudah tidak tersedia. Hapus dari favorit/riwayat lalu cari ulang.');
    }
    const res = await fetch(url, { headers: HEADERS, cache: 'no-store' });
    if (!res.ok) throw new Error(`Gagal mengambil ${url} (${res.status})`);
    return res.text();
}

function timeAgo(dateStr?: string) {
    if (!dateStr) return '';
    const s = Math.max(0, (Date.now() - new Date(dateStr).getTime()) / 1000);
    if (s < 60) return 'baru saja';
    const units: [number, string][] = [[60,'menit'],[3600,'jam'],[86400,'hari'],[604800,'minggu'],[2592000,'bulan'],[31536000,'tahun']];
    let label = 'menit', div = 60;
    for (const [d, l] of units) { if (s >= d) { label = l; div = d; } }
    return `${Math.floor(s / div)} ${label} yang lalu`;
}

// ─── KOMIKCAST ───────────────────────────────────────────────────────────────

function parseKomikcastCards($: cheerio.CheerioAPI, selector: string) {
    const items: any[] = [];
    $(selector).each((_, el) => {
        const $el = $(el);
        const title = $el.find('.title, h3, .series-title').first().text().trim();
        const link  = $el.find('a').first().attr('href') || '';
        const thumb = $el.find('img').first().attr('src') || $el.find('img').first().attr('data-src') || '';
        const chapter = $el.find('.chapter, .latest-chapter').first().text().trim();
        const type  = $el.find('.type').first().text().trim() || 'Manga';
        if (title && link) items.push({ title, link, thumb, chapter, type, desc: '', time: '', views: '', score: 'N/A' });
    });
    return items;
}

export async function komikcastHome() {
    const html = await get(KOMIKCAST);
    const $ = cheerio.load(html);
    const categories: { category: string; items: any[] }[] = [];

    // Update terbaru
    const latest = parseKomikcastCards($, '.list-update .list-update_item, .bsx, .utao');
    if (latest.length) categories.push({ category: 'Update Terbaru', items: latest.slice(0, 15) });

    // Popular
    const popular = parseKomikcastCards($, '.popular-list .popular-item, .bsx');
    if (popular.length) categories.push({ category: 'Populer', items: popular.slice(0, 15) });

    return categories;
}

export async function komikcastBrowse(opts: { page?: number; genre?: string; type?: string; status?: string; order?: string }) {
    const page = opts.page || 1;
    let url = '';

    if (opts.genre) {
        url = `${KOMIKCAST}/genres/${opts.genre}/page/${page}/`;
    } else if (opts.type) {
        url = `${KOMIKCAST}/type/${opts.type}/page/${page}/`;
    } else if (opts.status === 'completed') {
        url = `${KOMIKCAST}/daftar-komik/?status=completed&orderby=${opts.order === 'update' ? 'update' : 'popular'}&page=${page}`;
    } else {
        url = `${KOMIKCAST}/daftar-komik/?orderby=${opts.order === 'update' ? 'update' : 'popular'}&page=${page}`;
    }

    const html = await get(url);
    const $ = cheerio.load(html);
    const items = parseKomikcastCards($, '.bsx, .list-update_item, .utao');
    const hasMore = !!$('a.next, .next-page, [rel="next"]').length;
    return { items, hasMore, total: items.length, page };
}

export async function komikcastSearch(q: string) {
    const html = await get(`${KOMIKCAST}/?s=${encodeURIComponent(q)}`);
    const $ = cheerio.load(html);
    return parseKomikcastCards($, '.bsx, .list-update_item');
}

export async function komikcastDetail(url: string) {
    const html = await get(url);
    const $ = cheerio.load(html);

    const title   = $('h1.entry-title, .seriestuhead h1').first().text().trim();
    const thumb   = $('.thumb img, .sertothumb img').first().attr('src') || '';
    const synopsis = $('.entry-content p, .sinopsis p').first().text().trim() || 'Tidak ada sinopsis.';
    const status  = $('.imptdt:contains("Status") i, .tsinfo .imptdt:nth-child(1) i').first().text().trim();
    const type    = $('.imptdt:contains("Type") i, .tsinfo .imptdt:nth-child(2) i').first().text().trim() || 'Manga';
    const author  = $('.imptdt:contains("Author") i, .tsinfo .imptdt:nth-child(3) i').first().text().trim();
    const genres: string[] = [];
    $('.mgen a, .genre-info a').each((_, el) => { genres.push($(el).text().trim()); });

    const chapters: any[] = [];
    $('#chapterlist li, .chapterlist li').each((_, el) => {
        const $el = $(el);
        const link    = $el.find('a').first().attr('href') || '';
        const chTitle = $el.find('.chapternum, span').first().text().trim();
        const date    = $el.find('.chapterdate').first().text().trim();
        if (link) chapters.push({ title: chTitle, link, date, num: chTitle.replace(/\D+/g, ''), at: '', pages: 1 });
    });

    return { title, thumb, synopsis, status, type, genres, author, artist: author, chapters, rating: null, follows: null, nativeTitle: '' };
}

export async function komikcastChapter(url: string) {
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
    const mangaLink = $('.allc a, .headpost .allc a').first().attr('href') || null;
    const mangaTitle = title.replace(/\s*Chapter\s*[\d.]+.*/i, '').trim();
    const chNum   = (title.match(/Chapter\s*([\d.]+)/i) || [])[1] || '';

    return { title, chapterNumber: chNum, mangaTitle, images, prev, next, mangaLink };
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
        if (link) chapters.push({ title: chTitle, link, date, num: chTitle.replace(/\D+/g, ''), at: '', pages: 1 });
    });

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

export async function homeCategories() {
    const [kc, ky] = await Promise.allSettled([komikcastHome(), kiryuuHome()]);
    const result: any[] = [];
    if (kc.status === 'fulfilled') result.push(...kc.value);
    if (ky.status === 'fulfilled') result.push(...ky.value);
    return result;
}

export async function browse(filter: any, _opts?: any) {
    // Manhwa/Manhua → Kiryuu, sisanya → Komikcast
    if (filter.type === 'manhwa' || filter.type === 'manhua') {
        return kiryuuBrowse(filter);
    }
    return komikcastBrowse(filter);
}

export async function searchManga(q: string, _opts?: any) {
    const [kc, ky] = await Promise.allSettled([komikcastSearch(q), kiryuuSearch(q)]);
    const items: any[] = [];
    if (kc.status === 'fulfilled') items.push(...kc.value);
    if (ky.status === 'fulfilled') items.push(...ky.value);
    // Deduplikasi berdasarkan link
    const seen = new Set<string>();
    return items.filter(i => { if (seen.has(i.link)) return false; seen.add(i.link); return true; });
}

export async function getDetail(url: string) {
    return sourceOf(url) === 'kiryuu' ? kiryuuDetail(url) : komikcastDetail(url);
}

export async function getChapter(url: string, _opts?: any) {
    return sourceOf(url) === 'kiryuu' ? kiryuuChapter(url) : komikcastChapter(url);
}

// Fungsi ini dipakai route /api/manga/latest — tidak relevan untuk scraper, return kosong saja
export async function latestInfo(_ids: string[]) { return {}; }
