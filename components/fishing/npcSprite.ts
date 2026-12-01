// Sprite NPC dari gambar referensi (5074.jpg & 5075.jpg), menghadap depan. Tiap sprite punya ukuran sendiri:
// w x h = jumlah piksel sprite, u = satuan dunia per piksel (jadi ukuran di game = w*u x h*u). Titik tengah kaki = tengah bawah sprite.
//   marina = anak rambut kuning, overall biru + beruang (Marina, Pemandu Pulau)
//   pinku  = anak rambut pink panjang, jaket pink (penjual Toko Mancing)
export interface NpcSprite { w: number; h: number; u: number; pal: Record<string, string>; rows: string[] }

export const NPC_SPRITES: Record<string, NpcSprite> = {
  marina: {
    w: 32, h: 50, u: 0.5,
    pal: { a: '#fffffc', b: '#fffe8c', c: '#fdf88a', d: '#fde26d', e: '#f8dcac', f: '#fede69', g: '#f8d0b2', h: '#eec796', i: '#e6a554', j: '#c5b5bb', k: '#61a6bf', l: '#d68f44', m: '#858ea2', n: '#976d5f', o: '#51779e', p: '#3e5379', q: '#5b3240', r: '#42283a', s: '#481d30', t: '#411c30' },
    rows: [
      '.........rssssssssssssr.........',
      '.........hfillllllllifh.........',
      '.......tsncdfilllliffcdst.......',
      '.....rtnncbbdflliifdcbbnntr.....',
      '.....ttdbbbbbdiiffdcbbbbdtt.....',
      '.....stcbbbbbbiiffcbbbbbcssn....',
      '..tttsffdbbbbbbbbbbbbbbcffitt...',
      '.mttsqfddcbbbbbbbbbbbbcdffist...',
      'tsdillippnbcllllbbbbbbcdiiist...',
      'tsdillippnddllllddcbddfffiist...',
      '.mtldiridnppggggllddiifffiiiltt.',
      '..tnfdpiilppggggllfdiliffiiiitt.',
      '..sndddnqlhjggggllfdillffiffitt.',
      '..sndddrpnhgggggllliillfdidditt.',
      '..snddflnnnmmjgghilnnnldfidditt.',
      '..snfffliqqqqqggggqqqqqdfifditt.',
      '..tndfdlqqjoooggggooojqqiidditt.',
      '..tnfifinmjoooggggooojjqlfdfitn.',
      '...rsiddeaakkkggggkkkaagilllidqs',
      '...rsiffegakkkggggkkkaggilllidqt',
      '..tscfilnjgjjggggggggggnllddstq.',
      '..ssddillljgggggggggggnlllddsst.',
      '...mrssssssqqqqqqqqqqrssssttn...',
      '....tsssssrpmmmmmmmmprsttsss....',
      '.......rpmppjagjjgajppmpr.......',
      '......rnjjjpjaajjaaaoojjnq......',
      '......taaajpojajjaaoooaaat......',
      '......taaajpmmjaajjmpoaaas......',
      '.......qjjmpjppppppmoojaq.......',
      '......tjmmopokmmmmmkopmmjt......',
      '......sgjnrpkmnnnnmkopqjgs......',
      '.....sggjnrpkknnnnkkopsjggt.....',
      '.....tgggnrpokmjjmkoppqgggt.....',
      '....rjggmpoopooooooppopjggjr....',
      '....sgggspkkpkokokkpkkpsgggs....',
      '....sggjpokookokkkkkokopnggs....',
      '....rjjtokkpkkokkokkpkkotjjr....',
      '.....strokkpkkokkokkpokorts.....',
      '......rpooopkkkkkkkkopoopr......',
      '......tjppppkkokkkkkppppjt......',
      '......ttaajppppooppppjjatt......',
      '........rsqnajajjajajqsr........',
      '.........sqgnntrstnnjmt.........',
      '.........rqgggt..smggjs.........',
      '.........sqaggs..sgggjs.........',
      '.........rqaaat..saaajs.........',
      '.........rqjjms..snjjqs.........',
      '.........rsqqqs..sqqqqs.........',
      '.........rqqqqs..sqnqqr.........',
      '..........qssss..qsssq..........',
    ],
  },
  pinku: {
    w: 20, h: 25, u: 1,
    pal: { a: '#ffffff', b: '#ebbddd', c: '#ff9dd6', d: '#fd9dd6', e: '#fd9cd5', f: '#fc95d1', g: '#f37dbf', h: '#f177bb', i: '#ee76ba', j: '#d57dbe', k: '#ea70b5', l: '#dc6cb1', m: '#c35a9d', n: '#81537c', o: '#4d3b54', p: '#28293c', q: '#202738', r: '#212537', s: '#1f2537', t: '#1e2537', u: '#202437', v: '#1e2435' },
    rows: [
      '......ruuuuuuu......',
      '....ummjhhhhimrr....',
      '...tmeccccccccdls...',
      '..qmfdcccccccccemr..',
      '..tlecfdccccegccer..',
      '.vtfcfedcccecegcduv.',
      '.rmdchdfecegcchccus.',
      '.smcciekieihdilcius.',
      '.smcgmimmgkmhhmhhvs.',
      '.smhhmpqmkmmppmlhvs.',
      '.smhhiqumaamuujihss.',
      '.smlhannbaaannahhvt.',
      '.simidbbaaaabbdhnnt.',
      '.silkkeaaaaaabllmlu.',
      '.pihirnnlgblnnrlkkp.',
      'rmhhinllicaikipkkkmu',
      'tihiobiffbaffiapkiiv',
      'vihrbgiffbaffigauiiv',
      'vkhrkhpifcbffqhhukkv',
      '.rkpbmpohjjilrmdrmr.',
      '..qnaapooooootaans..',
      '....rrooooqooorr....',
      '......upopqoot......',
      '......vnnopnnu......',
      '......uooopoov......',
    ],
  },
};

// nama NPC (Prop.name) -> sprite
export const NPC_BY_NAME: Record<string, string> = { Marina: 'marina' };

const cache = new Map<string, HTMLCanvasElement>();
function canvasFor(id: string): HTMLCanvasElement {
  let c = cache.get(id);
  if (c) return c;
  const s = NPC_SPRITES[id];
  c = document.createElement('canvas');
  c.width = s.w; c.height = s.h;
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  for (let y = 0; y < s.h; y++) {
    for (let x = 0; x < s.w; x++) {
      const ch = s.rows[y][x];
      if (ch === '.') continue;
      g.fillStyle = s.pal[ch];
      g.fillRect(x, y, 1, 1);
    }
  }
  cache.set(id, c);
  return c;
}

/** tinggi sprite NPC di dunia (untuk posisi label nama); 21 = tinggi NPC lama */
export function npcHeadH(name?: string): number {
  const id = name ? NPC_BY_NAME[name] : undefined;
  return id ? NPC_SPRITES[id].h * NPC_SPRITES[id].u : 21;
}

/**
 * gambar sprite NPC dengan animasi idle; (x, y) = tengah kaki.
 * t = waktu (detik). Tanpa t -> gambar statis seperti dulu.
 * Animasi (semuanya per-piksel supaya tetap gaya pixel art):
 *  - napas: badan + kepala naik 1 piksel dunia secara berkala (kaki diam, badan melar)
 *  - kepala menoleh kiri/kanan sebentar tiap beberapa detik
 */
export function drawNpcSprite(ctx: CanvasRenderingContext2D, id: string, x: number, y: number, t?: number) {
  const s = NPC_SPRITES[id];
  const src = canvasFor(id);
  const was = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;
  const W = s.w * s.u;
  const H = s.h * s.u;
  const left = Math.round(x - W / 2);
  const bottom = Math.round(y);
  if (t === undefined) {
    ctx.drawImage(src, left, bottom - H, W, H);
    ctx.imageSmoothingEnabled = was;
    return;
  }
  const ph = (x * 0.173 + y * 0.291) % 6.28; // tiap NPC beda fase
  // napas: siklus ~2.6 dtk, naik 1px selama separuh siklus
  const b = Math.sin(t * 2.4 + ph) > 0.15 ? 1 : 0;
  // menoleh: tiap ~5 dtk, geser kepala 1px ke kiri / kanan selama ~0.7 dtk
  const cyc = (t + ph) % 5.2;
  const look = cyc > 2.2 && cyc < 2.9 ? -1 : cyc > 4.1 && cyc < 4.8 ? 1 : 0;

  const headEnd = Math.round(s.h * 0.44);  // baris 0..headEnd = kepala
  const legStart = Math.round(s.h * 0.64); // baris legStart..h = kaki (diam)
  const dh = headEnd * s.u;
  const dt = (legStart - headEnd) * s.u;
  const dl = (s.h - legStart) * s.u;
  const legTop = bottom - dl;
  const torsoTop = legTop - dt - b;
  // kaki (diam)
  ctx.drawImage(src, 0, legStart, s.w, s.h - legStart, left, legTop, W, dl);
  // badan (melar 1px saat napas)
  ctx.drawImage(src, 0, headEnd, s.w, legStart - headEnd, left, torsoTop, W, dt + b);
  // kepala (naik + menoleh)
  ctx.drawImage(src, 0, 0, s.w, headEnd, left + look, torsoTop - dh, W, dh);
  ctx.imageSmoothingEnabled = was;
}
