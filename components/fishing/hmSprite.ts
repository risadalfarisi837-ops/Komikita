// Karakter pemain "Anak Rambut Hitam Jaket Teal" — diambil dari referensi 5073.jpg (rambut hitam acak, jaket teal di atas kaos putih,
// celana hitam). Sprite 26x48 piksel; 1 piksel sprite = 0.5 satuan dunia (sama seperti sprite sebelumnya, jadi ukuran di game hampir sama).
// 4 arah: bawah (depan), atas (punggung), kiri/kanan (samping). Samping digambar menghadap KIRI; kanan = kiri yang dicerminkan
// oleh pemanggil (drawPlayerRaw). Tiap arah punya 4 frame jalan: diam, melangkah, diam, melangkah (urutan seperti di referensi).
// Titik tengah kaki = kolom 13, kaki menapak di baris 47 -> posisi joran, bayangan, & nama tidak bergeser.
// Warna bawaan = tampilan referensi; kalau pemain memilih warna lain di Lemari (kulit / rambut / baju / topi), bagian itu ikut berubah.
import type { Pal, Dir } from './art';
import { limitedPixels } from './limitedOverlay';

function mixHex(a: string, b: string, t: number): string {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const ch = (s: number) => {
    const ca = (pa >> s) & 255, cb = (pb >> s) & 255;
    return Math.round(ca + (cb - ca) * t);
  };
  return '#' + [16, 8, 0].map((s) => ch(s).toString(16).padStart(2, '0')).join('');
}
const lighten = (c: string, t: number) => mixHex(c, '#ffffff', t);
const darken = (c: string, t: number) => mixHex(c, '#000000', t);

// Huruf peta: 0-3 hitam/abu gelap (garis tepi, celana) · H/I/J/K rambut (gelap -> terang) · W/w/v putih (kaos) · t/u/y jaket teal (gelap -> terang)
// s/k/b kulit (terang/bayangan/pipi) · e/f mata & bayangan teal · n/m coklat (tangan) · g emas · r merah
const BASE: Record<string, string> = {
  '0': '#171918',
  '1': '#2c2d2c',
  '2': '#434544',
  '3': '#686a68',
  'W': '#fcfcfa',
  'w': '#dcd9d0',
  'v': '#a9aea9',
  't': '#3c5a58',
  'u': '#5a7a77',
  'y': '#7bb0ae',
  's': '#fdecdc',
  'k': '#f1c7b4',
  'b': '#d9978c',
  'e': '#4e6e75',
  'f': '#8eb2a9',
  'n': '#574642',
  'm': '#7a5b52',
  'g': '#d8b878',
  'r': '#8e4d4d',
  'H': '#171918',
  'I': '#2c2d2c',
  'J': '#434544',
  'K': '#686a68'
};

type Kind = 'down' | 'up' | 'side';
const FRAMES: Record<Kind, string[][]> = {
  down: [
    [
      '..........................',
      '..........................',
      '..........HHIIJ...........',
      '.....KK..JJJJJJJJK........',
      '.....KH..HJKJKJHHI........',
      '.......HIJKKJJJJJJIKKH....',
      '.....KKJJKKJJJJKJJJKK.....',
      '.....KHKKKKJJJKKKKKJI.....',
      '....IJJKKKKKKKKKKKJJJI....',
      '....HJKKKKJJKKKJKKJKJH....',
      '....IJJKKJIIKKJIJKKKJH....',
      '..KIJJJJJJkvJJKkJJJJJJII..',
      '..KJIIJJJIbKJJKvIIJJIIIH..',
      '....012210002110002210....',
      '....01202v23w112v30t30....',
      '....t2123weus33ewv23ut....',
      '.....t0fvWfvsswvWwf3t.....',
      '.......n3swwsswkvbnu......',
      '.......2msssssskbm13......',
      '.......wv2wsssssnmv.......',
      '..........n2n332vvv.......',
      '........v.000110wwv.......',
      '.......11122nt221003......',
      '......ueuu11123vvu2tu.....',
      '.....e1yfw011tvWsv3nt.....',
      '....0uyyu03uWWWW3vWWv0....',
      '....0tuyu0vvwwwwvvvv31....',
      '....02tyu0Wsvvvvsv3tnr....',
      '....1vWyu0WWWWWWswvwv1....',
      '....13vyu0WWWWWWswvwv2....',
      '....101yu0WWWWWWswvfuu....',
      '..22sssut1WWWWWWswvwWWm1..',
      '..22sssue1wsWWWWWwvwssm1..',
      '..22ssWuetvkWWWsWwvwssm1..',
      '....333222333uu3332333.u..',
      '......u0133212222223.u....',
      '.......013220013223.......',
      '.......01312..31222.......',
      '.......01302..u0220.......',
      '.......01312..30220.......',
      '.......01312..30220.......',
      '.......01312..30220.......',
      '.......01202..30211.......',
      '.......01202..30211.......',
      '.......01202..30211.......',
      '.......01202..30210u......',
      '.....3200112..3111023.....',
      '.....3111113..u111113.....'
    ],
    [
      '..........................',
      '..........................',
      '..........................',
      '...........KJKKK..........',
      '...........HHIIK..........',
      '.......H.KHJJKKJHHI.......',
      '.......KKJJKKJJJJJJK..K...',
      '........HIKKJKJJJKKI..H...',
      '.......HJJKKJJJKKKJJII....',
      '.....KKIKKKKJJKKKKKKJJu...',
      '.....HIKKKKKKKKKJKKKJKH...',
      '.....IIKKKKIJKKJIJKKKJH...',
      '....KIIJJJJKKJJKKJJJJJIKK.',
      '...u0222222wv223sm2222200.',
      '.....012210222222002220u..',
      '.....00212n123n10221tt0...',
      '.....0020mw2us312vv0uf0t..',
      '......u0uvWyvskvywsutt....',
      '.......0fwWfvsswfssf21....',
      '........2usssssskbb2......',
      '.........bmwsssssmr3......',
      '.........b1sssWssn2.......',
      '.........vw100120vw.......',
      '........33u112221332......',
      '........11122nntt110v.....',
      '.......0yvw0001uWWW300....',
      '.....uueyf32muvvWvvvfu3...',
      '.....02yye03vWWWWuusss0...',
      '.....002ye0Wwvvvvws321m...',
      '....3n33ut0Wswwwwssu33n...',
      '...m2sss210WWWWWWssvws23..',
      '...m2sss210WWWWWWssvuuu...',
      '...u3vvv210WWWWWWssvff3...',
      '.....1113t0WWWWWWssvss1...',
      '........332vwWWWWssv33u...',
      '........222ufvvvvvv33.....',
      '........123322222330......',
      '........123321122222......',
      '........123222122223......',
      '........01313..u0220......',
      '........01313..30220......',
      '........01302..30220v.....',
      '........01213..3022023....',
      '........11213..3012022....',
      '........11213..3012000....',
      '.........3002..3000000....',
      '...............30000f.....',
      '...............u1000......'
    ],
    [
      '..........................',
      '..........................',
      '..........HHIIJ...........',
      '.....KJ.KJJJJJJJJK........',
      '.....JH.KHJKJKJHHI........',
      '.......HJJKJJJJJJJI.KH....',
      '.....KKJJKKJJJJKKJJKKK....',
      '.....JHKKKKJJKKKJKKIK.....',
      '....HJJKKKKKKKKKKKKJIHK...',
      '....HJKKKKJKKKKJKKKJIH....',
      '....IJJKKKIJKKJIKKJKJI....',
      '..JIJJJJJJkKJJKvJJJJJJIK..',
      '..JJIJJJIIvKJJKuIIJJIIJJ..',
      '....012200011210002210....',
      '....01203v2fv112v30u20....',
      '....2112vwevwm3uwv2uet....',
      '.....20fwWfwsswvWwf2u.....',
      '.......nvswssswkbb2.......',
      '.......1vsssssskbm1.......',
      '........m2wssssk1m........',
      '........vvnnn33nvv........',
      '........ws000211sw........',
      '.......11122ntn1000.......',
      '.....uueuu11123vf323u.....',
      '.....t1yvk111tfWsw32u.....',
      '....0yyy203wWWWs3vWW30....',
      '....0euyt0vwwwwwvvvvm1....',
      '....02tyt1WwvvvwWw3nnr....',
      '....1wWf21WWWWWWswvs31....',
      '....1vvy20WWWWWWswvwu2....',
      '....100yt0WWWWWWswvuuu....',
      '..n2sWWu20WWWWWWswvsWWmm..',
      '..n2ssWu21wWWWWWswvsssmm..',
      '..n2ssWu3tvwWWWsswvsssmm..',
      '....333223333u33u32333....',
      '......30233212222223......',
      '.......023310012223.......',
      '.......0231u..31221.......',
      '.......0230u..u1320.......',
      '.......0220...u1320.......',
      '.......0220...u1320.......',
      '.......0220...u1320.......',
      '.......0120...u1210.......',
      '.......0120...u1210.......',
      '.......0120...u1210.......',
      '.......1120...u1210.......',
      '.....330111u..u11102......',
      '.....2111012..u11111u.....'
    ],
    [
      '..........................',
      '..........................',
      '..........................',
      '.........KJKK.............',
      '.........IHIIK............',
      '....KJ.KHJJKKJHHK.........',
      '.....KKJJJKKJJJJJK..K.....',
      '......HIJKJKJJKJJHKvH.....',
      '....KIJJKKJJJJKKJKJJ......',
      '...KKJKKKKJJKKKKKJJJK.....',
      '...HIKKKKKKKKKJKKJJJHI....',
      '...IJKKKKIJKKJIJKKJJHK....',
      '..KIJJJJJKKJJKKJJJJJIKK...',
      '.20222221wv22usm2222211...',
      '...012210122222012210u....',
      '...012122123211221tt0u....',
      '...0110twtus212vu0uu02....',
      '....u1uvWyvskvywwu33......',
      '....u1fwWvvsswfswf3t......',
      '......1usssssswb31u.......',
      '.......bmwsssssmmu........',
      '.......b1wsWWssnnv........',
      '.......vw100210vwv........',
      '......t3u21222133nu.......',
      '......112122tnn110u.......',
      '....u2yvs1001uWWw311......',
      '...ueuyy323uvvWvvvvuu.....',
      '...0tyye03vWWWWuvssv02....',
      '...00tyu0wwvvvvsv322r.....',
      '...02uyu0wswwwwsvn333v....',
      '...1uwyu0wWWWWWsv1vss3n...',
      '...001yu0wWWWWWsv1vss3n...',
      '...013ye0wWWWWWsvnvvv33...',
      '...1uwet0wWWWWWswvm11n....',
      '.....3332vwWWWWswv........',
      '.....3223uvvvvvvv3........',
      '......013322322220........',
      '......013321122222........',
      '......013222222223u.......',
      '......01311..30220........',
      '......01311..20220........',
      '......01311..20220........',
      '.....201211..202103.......',
      '.....201211..201103.......',
      '....u001211..201113.......',
      '.....000001..3003.........',
      '......00011...............',
      '......01111...............'
    ]
  ],
  up: [
    [
      '..........................',
      '............JJJI..........',
      '............IIIH..........',
      '.........HHIKKKKHH.KJ.....',
      '....K..KKIIJJJKKJJKK......',
      '....Hu.IIKKJJJKKKJHK......',
      '.....KIKKKKKJJJJKKKII.....',
      '....KKJKKKKKKJKKKKKJJK....',
      '....HJJJKKKKKKKKKKKKJH....',
      '....HJJKKKKKKKKKKKKKJH....',
      '...KIJJJJJJJJJJJJJJJJIKK..',
      '..IHJJJJJJJJJJJJJJJJJJHH..',
      '....HIJJJJJJJJJJJJJJIHv...',
      '....HIJJJJJJJJJJJJJJIH....',
      '....HIJJJJJJJJJJJJJJIH....',
      '.....KJJJJJJJJJJJJJIJ.....',
      '.....KJJJJJJJJJJJJJIK.....',
      '.......IIJJJJJJJJJI.......',
      '........KIJJJJJJJKg.......',
      '........KIJJJJJJJK........',
      '........vsHHJHHHwwv.......',
      '.......JJJIJJJJIJJJ.......',
      '.......11233t221222u......',
      '.....t03vWWw2000fyye2.....',
      '....uu3vvvWwu3m1euyue.....',
      '....1uwwwusssswu02yyu0....',
      '....r213uWvvvvwW1tye10....',
      '....nmuuvswwwwwW1tyy31....',
      '....1vsvwsWWWWWW1tywv1....',
      '....3uuvwsWWWWWW1tye10....',
      '....ffvvwsWWWWWW1tyu33f...',
      '..32sssvwsWWWWWW12uvsWm1..',
      '..32sssvwssWWWWW12uvssm1..',
      '...3vvvufvvvvvvv22tuvv33..',
      '....111013222222320111....',
      '......v322221123320u......',
      '.......222223222220u......',
      '.......01302...02203......',
      '.......01312..30220.......',
      '.......01312..30221.......',
      '.......01312..30220.......',
      '.......01202..30220.......',
      '.......01202..30210.......',
      '.......01202..30210.......',
      '.......01202..u0210.......',
      '.......01212..30110.......',
      '.......01113...1110u......',
      '..........uu...u..........'
    ],
    [
      '..........................',
      '..........................',
      '..........................',
      '.............HIHH.........',
      '..........KKKJJJIKK..K....',
      '.........KHHIJKKKIH.JH....',
      '.....HJ.IJKKJIJKKKJH......',
      '.....JKKJJKKJJJJKKJIKK....',
      '.......IKKJKJJJJKJJKHH....',
      '.....JJJKKKKKKKKKKKKJJJ...',
      '.....HIKJKKKKKKKKKKKKKH...',
      '.....IIKKKKKKKKKKKKKKJIv..',
      '...KIJJJJJJJJJJJJJJJJJJII.',
      '...JIIJJJJJJJJJJJJJJJJIII.',
      '.....HHJJJJJJJJJJJJJJJH...',
      '.....HHJJJJJJJJJJJJJJJH...',
      '.....HIJJJJJJJJJJJJJJJH...',
      '.......IJJJJJJJJJJJJHH....',
      '........JJJJJJJJJJJI......',
      '........JJJJJJJJJJJI......',
      '.........KIJJJJJJII.......',
      '.........vvIIJIHHvv.......',
      '.........fv112100fvu......',
      '........00022tmn2000......',
      '........2n3u32211tttuu....',
      '......f2uvwWv3210uuyt2....',
      '.....0mWWv3WWWWw300yff0...',
      '.....1mvvvvwwwwwv10yuu0...',
      '.....rn13vsvvvvwW20y210...',
      '.....223vwsWWWWWW21yww1...',
      '.....3uvuvsWWWWWW21yvv1...',
      '....1sss1usWWWWWW21f100...',
      '....2sss2usWWWWWW21uvk1...',
      '....3vvvmvsWWWWWW21ews2...',
      '.....111vwssWWWWW213ws1...',
      '........23333u33u22123....',
      '........22222222333033....',
      '........322320013330......',
      '........222232231230......',
      '........02313..u0230......',
      '........02303..30230......',
      '........02313..30230......',
      '........01213..30220......',
      '........01213..30120......',
      '........11103..30110......',
      '........11113..30000......',
      '................0000......',
      '..........................'
    ],
    [
      '..........................',
      '............KJJIK.........',
      '............JIIHJ.........',
      '.........JHHJKKKJHK.H.....',
      '.....K..KJJIJJKKJIJKK.....',
      '....KI.KIJKKJJJJKKJI......',
      '......IIKKKKKJIJKJKJH.....',
      '.....KJJJKKJKKJJKKKKIKK...',
      '.....HKKKKKJKKKKKKKKKHH...',
      '....KIKKKKKJKKKKKKKKKII...',
      '...KKIJJJJJJJJJJJJJJJII...',
      '...HHJJJJJJJJJJJJJJJJJJHK.',
      '....KHJJJJJJJJJJJJJJJHI...',
      '....KHJJJJJJJJJJJJJJJHH...',
      '....KHJJJJJJJJJJJJJJJHH...',
      '......IJJJJJJJJJJJJJHv....',
      '......JJJJJJJJJJJJJIH.....',
      '.......KIJJJJJJJJJJJ......',
      '.........JJJJJJJJJK.......',
      '.........JJJJJJJJIK.......',
      '.........wvHIIHHIsw.......',
      '.......KIJJIJJJJIKJJ......',
      '......uu12n3tn211222......',
      '......013wWW31001ffy0.....',
      '......3uvvwWvu322euytu....',
      '....31wwwvvssssv30eyy11...',
      '.....r223wwvvvvsw0ey200...',
      '.....nuuuwswwwwsw0efu11...',
      '....u2WwvwWWWWWWw0efWn2...',
      '.....3ufvwWWWWWWw0ey101...',
      '...u.ffvvwWWWWWWw0ey333...',
      '...13sWwvwWWWWWWw0tusss1..',
      '...13sswvwssWWWWw0tuWsw1u.',
      '...3uvvvuvvvvvvvv123vvv3..',
      '....3111022122222320112...',
      '.......3322211123321......',
      '........222222222321......',
      '........0220...31321......',
      '........0220u..31321......',
      '........0220...31321......',
      '........0220...31321......',
      '........0220...31211......',
      '........0110...31211......',
      '........0110...31211......',
      '........0110...31211......',
      '........0110...31211......',
      '.......30011u..31101......',
      '........3.................'
    ],
    [
      '..........................',
      '..........................',
      '..........................',
      '..........KIIHH...........',
      '........KKKJJJIK..KK......',
      '.......KHHIKKJKIK.KJ......',
      '...HK.HJKKJIJKKKJH........',
      '...KKKJJKKJJJJJKJIK.......',
      '....KIKKJKKKJJKJKKIJ......',
      '...JJJKKKKKKKKJKKKJJI.....',
      '...HIJJKKKKKKKJKKKKJHK....',
      '...IJKKKKKKKKKKKKKKJHK....',
      '.JIIJJJJJJJJJJJJJJJJIIJ...',
      '.JIIJJJJJJJJJJJJJJJJIIJ...',
      '...HIJJJJJJJJJJJJJJIHK....',
      '...HIJJJJJJJJJJJJJJIHJ....',
      '...IIJJJJJJJJJJJJJIIHK....',
      '.....IJJJJJJJJJJJJHJ......',
      '......IJJJJJJJJJJIf.......',
      '......IJJJJJJJJJJI........',
      '.......KIJJJJJJJK.........',
      '.......vvIIJIHHvvv........',
      '......ufv112100fvu........',
      '......00022t3n2000........',
      '.....31n3u3n211tttu.......',
      '....unuvwWv3210uyytt......',
      '...0uWWv3sWWWw312yyy0u....',
      '...13vvvvwwwwwv12yue0u....',
      '...rn23vsvvvvwW2tf310.....',
      '...23wvwsWWWWWW212vwwu3...',
      '...2uvvwsWWWWWW211vss3n...',
      '...uuuvwsWWWWWW211vss3n...',
      '...2uwvwsWWWWWW223mnn.....',
      '...3bvvwsWWWWWW22u333u....',
      '....32vwssWWWWW223........',
      '......22333333u221........',
      '......122222123320........',
      '......322220013320........',
      '......122122221220........',
      '......02311..20220........',
      '......01311..20220........',
      '......01211..20220........',
      '......01211..20110........',
      '......01211..20210........',
      '......01111..20110........',
      '......00011..u1111........',
      '......00011...............',
      '.........u................'
    ]
  ],
  side: [
    [
      '..............JJ..........',
      '..........KKJKJJK.........',
      '..........HHHHJJH.........',
      '........JIJJJJKKJIHHK.HK..',
      '...KK...JJKJKKJJKJIIKfKK..',
      '...KI.KHJJKKKJJJKKKKII....',
      '.....HIKJKKKJIJJJKKKII....',
      '.....IIKKKKKKJKKJJJKJI....',
      '.....IIKKKKKKKKKIJKKKJHK..',
      '.....IIJJJJJJJJKwJHJJJHK..',
      '.....IIJJJJJJJIJvKKJIIIK..',
      '...KHJJJJJJJJJHHHvsJHI....',
      '.....IIJJJJJIHKuJvsIJ.....',
      '.....012222210vv2vs1u.....',
      '......3013sm3sswfwW2......',
      '........1tvvkssswssn3.....',
      '........3tuvksssswv3......',
      '..........01mssssm1.......',
      '..........u2233u3un.......',
      '.........wk200210f........',
      '........20001ttt200.......',
      '.......uueeet223v20.......',
      '......u1yyyyu123W30.......',
      '.....1eyyyyyyfwwvu30u.....',
      '.....1eyyyuyyywswvu03.....',
      '.....1eyyu0yyywWswv1......',
      '.....112210uyuwWWwv0t.....',
      '.....13vv31uyewWWwvtu.....',
      '.....1uWsv1fyewWWwvu......',
      '......unn202tuwWWwvwu3....',
      '......3t123u3nvwWwvs32....',
      '........n3ssv1bvWwvs32....',
      '........n3ssv1n3u3n3uu....',
      '........n3wwv122n21n......',
      '........21111001233.......',
      '........21212321221.......',
      '........21312.21310.......',
      '........21312.21310.......',
      '........21312.21310.......',
      '........21312.21310.......',
      '........21212.21210.......',
      '........21212.21210.......',
      '........21212.21210.......',
      '........21212.21210.......',
      '........21112.21110u......',
      '........210111110011......',
      '..........................',
      '..........................'
    ],
    [
      '..........................',
      '..............KK..........',
      '..............JK..........',
      '..........HHHHJJHK........',
      '........KJIIIIJJIJKK..KK..',
      '........HIKKKKJJKIHHK.IK..',
      '...KH.KHKKKKKKJJKKKKII....',
      '....HfKIKKKKJJJJKKKKII....',
      '.....HIKKJJKJIJKKKKKII....',
      '.....IIKJKKKKKKKJJKKKJJK..',
      '.....IIJJJKKKKKKKJJKKJHK..',
      '.....IIJJJJJJJJvsJHJJIHK..',
      '...KJIIJJJJJJJIIJvvJII....',
      '...30222222222000vw201....',
      '.....112222210fu2vk0......',
      '......1023v23vwvyww1u.....',
      '......u213w3usswvww1......',
      '........02fsssssWsw1u.....',
      '........12t3bssssvuu......',
      '..........11mkkww33.......',
      '..........w000110u........',
      '........03301122123.......',
      '........11111ttnn11.......',
      '......t1fyyyu01vW31.......',
      '......2tyyyyy22vs32u......',
      '.....1eyyyyyyywwvu30......',
      '.....1122tyyyywWswv0......',
      '....uuff1tyyyuwWWwv23u....',
      '...u0wsw02yyyuwWWwvu22....',
      '...u02nn02yyyuwWWwvwvv3...',
      '...u13u312yyyuwWWwkssw1u..',
      '...u1wsw1tyyyuwWWwvssw1u..',
      '...u1wsw1tyyytvwWwvm33....',
      '...3nkkk1nyyutuvwvvnnm....',
      '.....21101132222212.......',
      '.......u01232112223.......',
      '.......v11322111233.......',
      '......2033201222312.......',
      '......30333.v012312.......',
      '......31333..112311.......',
      '.....123211...3122200003..',
      '....212222....2122211103..',
      '...u022223....3122211113..',
      '...u111103......111212....',
      '....u11102u.....11113u....',
      '.....100101....u0000u.....',
      '..........................',
      '..........................'
    ],
    [
      '..............JK..........',
      '..........KKKKJJJK........',
      '..........HHHHJIH.........',
      '........HIJJJJKJJIHH..H...',
      '.......KIJKKKKJJKJIIKfJ...',
      '...KJ.JIKKKJJJJJJKKKHI....',
      '....wHIKKJKKJIJKJKKKHI....',
      '.....HIKKKKKKJKKJJKKIIK...',
      '.....HIKKKKKKKKJIJKKKKH...',
      '.....HIJJJJJJJJKwKIJJJH...',
      '....KHIJJJJJJJIKvKKJIII...',
      '...KHJJJJJJJJJHHHvwJHI....',
      '.....HIJJJJJIHKKJvwHv.....',
      '.....012222210vu2vk0......',
      '......3023w2vsWwyww1......',
      '.......u02vvwssswsw1......',
      '........2tuvksssswvm......',
      '..........01bssss32.......',
      '..........31n333333.......',
      '.........wv0001103........',
      '........00002t32201.......',
      '.......ueeeet223v21.......',
      '......t1yyyye12vW31.......',
      '.....0eyyyyyyywwvum0......',
      '.....0eyyyuyyywwwv30......',
      '.....0eyyu1yyywWswv0......',
      '.....012211yyuwWWwv0......',
      '.....0tvvu1fyuwWWwv2......',
      '.....0uWWv2fyuwWWwv3......',
      '......tnn20ttuwWWwvw33....',
      '......u3123u3nvsWwks22....',
      '........1msw31uwWwvs22....',
      '........1mssb1n3u3n3vu....',
      '........1mww3212n112......',
      '........01111001233.......',
      '........01213.21222.......',
      '........0120u.32312.......',
      '........0120u.32311.......',
      '........0120u.32312.......',
      '........0120u.32211.......',
      '........0120u.31212.......',
      '........0120u.31212.......',
      '........0120u.31212.......',
      '........0120u.31212.......',
      '........01103.21111.......',
      '........110011110111......',
      '..........................',
      '..........................'
    ],
    [
      '..........................',
      '...............J..........',
      '..............KH..........',
      '..........IHHHIJIJ........',
      '.........KJIIIJKIJKK...K..',
      '.........HJKKJJJJJHHJ.KI..',
      '....IK.HHKKKKKJIJKKKJHJ...',
      '.....J.IIKKKKJJJJJKKJHK...',
      '.....KHJKKKKKJJJJKKKJHI...',
      '.....KHJKJKKKKKKJJKKKJJI..',
      '.....KHJJJKKKKKKKKJJKJJH..',
      '.....KHJJJJJJJJIvvHHJJIH..',
      '....KJIJJJJJJJIHIKvKJHJ...',
      '....t1222222221002sv10t...',
      '.....u022222202we3su2.....',
      '.......112vv2vksfysvn.....',
      '.......t21wwmwsWwwsvm.....',
      '.........0yfsssssssvm.....',
      '.........3tt3ksssw333.....',
      '..........211vkwwvn3......',
      '...........w100102........',
      '.........3u3112n120.......',
      '.........11112tnn203......',
      '.......11yyyy211ww03......',
      '.......ttyyyyet2wv13......',
      '......1yyyyyyyyWwv322.....',
      '......0yy2yyyyyWWwv32.....',
      '......0eufwwyyuWWsv32.....',
      '......122sWWfuuWWsv32.....',
      '......0vvW3n2euWWsvuu.....',
      '......uuuu113vvvwsvf3.....',
      '.......10012ssv1vsvut.....',
      '.........012ssv1vsv.......',
      '.........012kkb1vwv.......',
      '.........01111122203......',
      '.........01121112223......',
      '........v0113210123v......',
      '.......102222w.122212.....',
      '.......212220..112223.....',
      '.......222221..112223w....',
      '.....3012201....32222320..',
      '....321221v.....31221110..',
      '....211220......21211000..',
      '......0110......2111103...',
      '......u110u.....u3111uu...',
      '.......11001......012.....',
      '..........................',
      '..........................'
    ]
  ]
};

const SW = 26, SH = 48;     // ukuran sprite (piksel)
const TOP = 14;             // ruang kosong di atas kepala (topi, tangan terangkat)
const CUT = 36;             // baris batas badan atas (bergerak naik-turun) dan kaki (tetap menapak)
const OVL = 4;              // kaki digambar mulai CUT-OVL supaya tidak ada celah saat badan naik
const CX = 13;              // kolom tengah kaki
const U = 0.5;              // satuan dunia per piksel sprite

// Warna bawaan Lemari (kalau masih ini, pakai warna asli referensi)
const DEF_HAIR = ['#5a3a28', '#6b4426'], DEF_SKIN = '#fbd5bb', DEF_SHIRT = '#2f6fd0';

function colorsFor(pal: Pal): Record<string, string> {
  const m: Record<string, string> = { ...BASE };
  if (!DEF_HAIR.includes(pal.hair)) {
    m.H = darken(pal.hair, 0.55); m.I = darken(pal.hair, 0.32); m.J = pal.hair; m.K = lighten(pal.hair, 0.28);
  }
  if (pal.skin !== DEF_SKIN) {
    m.s = lighten(pal.skin, 0.12); m.k = pal.skinD; m.b = darken(pal.skinD, 0.12);
  }
  if (pal.ltd) {
    m.t = darken(pal.shirt, 0.35); m.u = darken(pal.shirt, 0.1); m.y = lighten(pal.shirt, 0.25);
    m.g = pal.ltd === 'night' ? '#35e6ff' : pal.ltd === 'kado' ? '#ffd23a' : '#ff8a2a';
  } else if (pal.shirt !== DEF_SHIRT) {
    m.t = darken(pal.shirt, 0.4); m.u = pal.shirt; m.y = lighten(pal.shirt, 0.3);
  }
  return m;
}

function mk(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

function drawHat(c: CanvasRenderingContext2D, pal: Pal, kind: Kind, mirror: boolean) {
  if (pal.nohat) return;
  // kotak topi dihitung dari titik tengah kepala; tampak samping topi bergeser sedikit ke arah hadap
  const sh = kind === 'side' ? (mirror ? -1 : 1) : 0;
  const rx = (x: number, y: number, w: number, h: number, col: string) => {
    c.fillStyle = col;
    c.fillRect(CX - w / 2 + x + sh, TOP + y, w, h);
  };
  if (pal.cap) {
    rx(0, 0, 18, 8, pal.hat);
    rx(-9, 3, 1, 4, pal.hat); rx(8, 3, 1, 4, pal.hat);
    rx(0, 7, 20, 1, pal.band);
    rx(0, 8, 20, 1, pal.hatD);
    rx(-4, 0, 5, 1, lighten(pal.hat, 0.3));
    if (kind === 'down') rx(0, 9, 12, 2, pal.hatD);
    else if (kind === 'side') rx(mirror ? -8 : 8, 8, 7, 3, pal.hatD);
  } else {
    rx(0, -2, 14, 8, pal.hat);
    rx(0, 4, 14, 1, pal.band);
    rx(-3, -2, 4, 1, lighten(pal.hat, 0.35));
    rx(0, 6, 24, 2, pal.hat);
    rx(0, 8, 22, 1, pal.hatD);
  }
}


// ---- Gaya rambut cowok (Lemari > Tubuh) ----
// 0 = Acak (asli sprite), 1 = Rapi (jumbai dibuang), 2 = Cepak (jidat terlihat), 3 = Jabrik (rapi + duri di atas).
// Dibuat dengan mengubah peta piksel kepala (huruf H/I/J/K = rambut) sebelum digambar, jadi ikut semua arah & frame jalan.
const HAIR_CH = 'HIJK';
export function hairVariant(rows: string[], kind: Kind, hs: number): string[] {
  if (!hs) return rows;
  const g = rows.map((r) => r.split(''));
  const H = g.length, W = g[0].length;
  const faceY = kind === 'up' ? 17 : 13; // mulai baris ini ke bawah bukan rambut kepala lagi
  const hair = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && HAIR_CH.includes(g[y][x]);
  const rowSpan = (y: number): [number, number, number] => {
    let l = -1, r = -1, n = 0;
    for (let x = 0; x < W; x++) if (hair(x, y)) { if (l < 0) l = x; r = x; n++; }
    return [l, r, n];
  };
  const topRow = () => { for (let y = 0; y < faceY; y++) if (rowSpan(y)[2] > 0) return y; return 0; };
  // rapi: buang duri di puncak & jumbai lepas
  const tidy = () => {
    const t0 = topRow();
    for (let y = t0; y <= t0 + 3 && y < faceY; y++) if (rowSpan(y)[2] <= 6) for (let x = 0; x < W; x++) if (hair(x, y)) g[y][x] = '.';
    for (let pass = 0; pass < 2; pass++) {
      const kill: [number, number][] = [];
      for (let y = 0; y < faceY; y++) for (let x = 0; x < W; x++) {
        if (!hair(x, y)) continue;
        const nb = (hair(x - 1, y) ? 1 : 0) + (hair(x + 1, y) ? 1 : 0) + (hair(x, y - 1) ? 1 : 0) + (hair(x, y + 1) ? 1 : 0);
        const rim = g[y][x] === 'K' && (!hair(x - 1, y) || !hair(x + 1, y)); // jumbai terang di tepi siluet
        if (nb <= 1 || rim) kill.push([x, y]);
      }
      kill.forEach(([x, y]) => { g[y][x] = '.'; });
    }
  };
  tidy();
  if (hs === 2 && kind !== 'up') {
    const t0 = topRow();
    for (let y = t0 + 6; y < faceY; y++) {
      const [l, r] = rowSpan(y);
      if (l < 0) continue;
      for (let x = l; x <= r; x++) {
        if (!hair(x, y)) continue;
        const outer = x < l + 2 || x > r - 2;
        const backOfHead = kind === 'side' && x < 14;
        if (outer || backOfHead) continue;
        g[y][x] = 's';
      }
    }
  } else if (hs === 3) {
    const t0 = topRow();
    const [l, r] = rowSpan(t0 + 1);
    let i = 0;
    for (let x = l + 1; x <= r - 1; x += 3, i++) {
      const hgt = i % 2 === 0 ? 2 : 1;
      for (let k = 1; k <= hgt; k++) if (t0 - k >= 0) g[t0 - k][x] = k === hgt ? 'K' : 'J';
    }
  }
  return g.map((r) => r.join(''));
}

interface Built { upper: HTMLCanvasElement; lower: HTMLCanvasElement; upper4: HTMLCanvasElement; lower4: HTMLCanvasElement }

// Scale2x (EPX): memperbesar pixel-art 2x dengan sudut/diagonal yang dihaluskan (tanpa blur). Dipanggil 2x -> 4x,
// jadi karakter tampil tajam & halus (HD) di layar beresolusi tinggi, bukan kotak-kotak besar.
function scale2x(src: HTMLCanvasElement): HTMLCanvasElement {
  const w = src.width, h = src.height;
  const id = (src.getContext('2d') as CanvasRenderingContext2D).getImageData(0, 0, w, h);
  const s = new Uint32Array(id.data.buffer);
  const out = mk(w * 2, h * 2);
  const octx = out.getContext('2d') as CanvasRenderingContext2D;
  const od = octx.createImageData(w * 2, h * 2);
  const d = new Uint32Array(od.data.buffer);
  const px = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : s[y * w + x]);
  const w2 = w * 2;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const P = px(x, y), A = px(x, y - 1), B = px(x + 1, y), C = px(x - 1, y), D = px(x, y + 1);
      let e0 = P, e1 = P, e2 = P, e3 = P;
      if (A !== D && C !== B) {
        e0 = C === A ? C : P; e1 = A === B ? B : P;
        e2 = C === D ? C : P; e3 = D === B ? B : P;
      }
      const o = y * 2 * w2 + x * 2;
      d[o] = e0; d[o + 1] = e1; d[o + w2] = e2; d[o + w2 + 1] = e3;
    }
  }
  octx.putImageData(od, 0, 0);
  return out;
}
const hd4 = (c: HTMLCanvasElement) => scale2x(scale2x(c));
const cache = new Map<string, Built>();

function build(pal: Pal, kind: Kind, mirror: boolean, frame: number, armsUp: boolean): Built {
  const col = colorsFor(pal);
  const rows = hairVariant(FRAMES[kind][frame], kind, pal.hs || 0);
  const flip = kind === 'side' && mirror; // sprite samping asli menghadap kanan -> cermin jadi menghadap kiri
  const up = mk(SW, TOP + CUT), lo = mk(SW, SH - (CUT - OVL));
  const cu = up.getContext('2d') as CanvasRenderingContext2D, cl = lo.getContext('2d') as CanvasRenderingContext2D;
  for (let y = 0; y < SH; y++) {
    const r = rows[y];
    for (let x = 0; x < SW; x++) {
      const ch = r[flip ? SW - 1 - x : x];
      if (ch === '.') continue;
      // tangan terangkat: lengan samping badan dihapus (depan/belakang), diganti lengan ke atas di bawah
      if (armsUp && kind !== 'side' && y >= 22 && y <= 36 && (x <= 5 || x >= SW - 6)) continue;
      cu.fillStyle = cl.fillStyle = col[ch];
      if (y < CUT) cu.fillRect(x, TOP + y, 1, 1);
      if (y >= CUT - OVL) cl.fillRect(x, y - (CUT - OVL), 1, 1);
    }
  }
  // Baju Limited: bentuk bajunya (armor / jubah api / jas kurir) digambar di atas badan, bukan cuma ganti warna
  if (pal.ltd) {
    for (const p of limitedPixels(pal.ltd, kind, FRAMES[kind][frame])) {
      if (armsUp && kind !== 'side' && p.y >= 22 && p.y <= 33 && (p.x <= 5 || p.x >= SW - 6)) continue;
      const x = flip ? SW - 1 - p.x : p.x;
      cu.fillStyle = cl.fillStyle = p.c;
      if (p.y < CUT) cu.fillRect(x, TOP + p.y, 1, 1);
      if (p.y >= CUT - OVL) cl.fillRect(x, p.y - (CUT - OVL), 1, 1);
    }
  }
  if (armsUp) {
    const arms = kind === 'side' ? [CX - 2] : [3, SW - 6];
    for (const a0 of arms) {
      for (let y = -3; y <= 24; y++) {
        cu.fillStyle = col['0']; cu.fillRect(a0 - 1, TOP + y, 1, 1); cu.fillRect(a0 + 3, TOP + y, 1, 1);
        for (let k = 0; k < 3; k++) { cu.fillStyle = y < 0 ? col.s : k === 0 ? col.y : k === 2 ? col.t : col.u; cu.fillRect(a0 + k, TOP + y, 1, 1); }
      }
      cu.fillStyle = col['0']; cu.fillRect(a0 - 1, TOP - 4, 5, 1);
    }
  }
  drawHat(cu, pal, kind, flip);
  return { upper: up, lower: lo, upper4: hd4(up), lower4: hd4(lo) };
}

export function drawHmBody(ctx: CanvasRenderingContext2D, ox: number, oy: number, dir: Dir, moving: boolean, step: number, pal: Pal, armsUp: boolean, ub: number, _act = false) {
  const kind: Kind = dir === 'down' ? 'down' : dir === 'up' ? 'up' : 'side';
  const mirror = kind === 'side';
  // fase jalan 0..3 (satu siklus langkah = 0.64 detik): 0 & 2 diam, 1 & 3 melangkah (urutan frame seperti referensi)
  const ph = moving ? Math.floor((((step % 0.64) + 0.64) % 0.64) / 0.64 * 4) % 4 : 0;
  const key = [kind, mirror ? 1 : 0, ph, armsUp ? 1 : 0, pal.hair, pal.hs || 0, pal.skin, pal.skinD, pal.shirt, pal.ltd || '', pal.nohat ? 1 : 0, pal.cap ? 1 : 0, pal.hat, pal.hatD, pal.band].join('|');
  let b = cache.get(key);
  if (!b) { b = build(pal, kind, mirror, ph, armsUp); cache.set(key, b); }
  // badan atas naik-turun pelan (napas saat diam, hentakan saat jalan); kaki tetap menapak
  let dyPx = moving ? (ph === 1 || ph === 3 ? -1 : 0) : Math.round(ub * 2);
  dyPx = Math.max(-2, Math.min(1, dyPx));
  const sx = ox + 10 - CX * U;
  const sy = oy + 29 - SH * U;
  const was = ctx.imageSmoothingEnabled, wasQ = ctx.imageSmoothingQuality;
  ctx.imageSmoothingEnabled = true; // versi 4x (Scale2x) dihaluskan saat dipasang ke kanvas HD karakter
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(b.lower4, sx, sy + (CUT - OVL) * U, SW * U, (SH - (CUT - OVL)) * U);
  ctx.drawImage(b.upper4, sx, sy - TOP * U + dyPx * U, SW * U, (TOP + CUT) * U);
  ctx.imageSmoothingEnabled = was;
  ctx.imageSmoothingQuality = wasQ;
}
