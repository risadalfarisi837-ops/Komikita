// Sprite ikan gambar tangan (pixel art 44x28, menghadap kanan). '.' = kosong. Garis tepi digambar otomatis oleh fishSprite().
// Bentuk badan, sirip, sisik, dan pewarnaan mengikuti ikan aslinya (countershading punggung gelap -> perut terang), tetap bergaya pixel.
export interface FishArt { p: Record<string, string>; r: string[] }
export const FISH_ART: Record<string, FishArt> = {
  // Paus Retak Samudra [Secret]
  pausretak: {
    p: { A: '#3f6fa8', B: '#2c4f82', C: '#2a3a66', D: '#403a62', Q: '#e4d3b2', R: '#c4324c', P: '#1f2d52', K: '#0a0a10', Y: '#f2c14a' },
    r: [
      '............................................',
      '............................................',
      '............................................',
      '............................................',
      '......................D.....................',
      '.....................DDD....................',
      '....................DDDDD...................',
      '...................DDDDBBBBBBB..............',
      '..................BBBBBBBBBBBBBBB...........',
      '.C.............BBBBBBBBBBBBBBBPQQQQB........',
      '..C..........BBBBBBBBBBBBBBBBPQQQQQQB.......',
      '..CCC......AAAAAAAAAAAAAAAAAPAQQQQQQAAA.....',
      '...CCCCC..AAAARRAAAAARRAAAAPAAAQQQQAAQAA....',
      '...CCCCCCAAAAAAARRAARAARAAAAAAAAAAAAQKKYA...',
      '....CCCCAAAAAAAAAARRAAAARAAARAAAAAAAAAKAAA..',
      '....CCCCAAAAARAAAAAAAAAARAARAAAPAAAAAAAAQQ..',
      '...CCCCCCAAARAAAARAAAAAAARRAAAAAPAAAARRRRR..',
      '...CCCCCC.AAAAARRAAAAAPAAAAAAAAAAPRRRQQQQ...',
      '..CCCCC....CCCCCCCCCCCAAAACCCCCCCQQQQQQQ....',
      '..CCC.........CCCCCCCCCAAAAAAAACQQQQQQ......',
      '..C..............CCCCACCAAAAAADDQQQQQ.......',
      '.C...................ACRCCAAAADDDD..........',
      '.....................CCCRRCAAAAD............',
      '....................ACCCCCRAAAA.............',
      '....................ACCCRCAAAA..............',
      '.....................AACCAAA................',
      '........................AAA.................',
      '............................................',
    ],
  },
};
