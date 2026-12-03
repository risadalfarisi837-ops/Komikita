// Ikon pixel art buku koleksi (gambar sendiri). Tiap huruf = satu warna di PAL, '.' = kosong.
export const ICON_PAL: Record<string, string> = {"o": "#1b2430", "O": "#4a2e12", "k": "#2a2f3a", "w": "#ffffff", "W": "#dfe8f2", "b": "#2f7de0", "B": "#1c58b8", "c": "#7fc4ff", "C": "#c4e7ff", "n": "#0f3f86", "g": "#4caf50", "G": "#2e7d32", "h": "#9be07a", "y": "#ffd23f", "Y": "#d99a14", "r": "#e74c3c", "R": "#a82a20", "p": "#f06ab0", "P": "#b02c7c", "m": "#f6a8da", "v": "#8e5be0", "V": "#5a35a0", "t": "#b07a3e", "T": "#6b4423", "s": "#f3dc9c", "S": "#cfa95c", "a": "#a9b2bf", "A": "#5d6675", "e": "#ff9a3c", "E": "#c96a14", "l": "#7fe0d0", "L": "#2aa597", "u": "#4a3d6b", "U": "#2b2447", "x": "#8a3fd0"};
export const ICONS: Record<string, string[]> = {
  book: ["................", "..oooooooooooo..", ".onbbbbbbbbbbbo.", ".onbcccccccbbbo.", ".onbbbbbbbbbbbo.", ".onbbyyyyyybbbo.", ".onbbbbbbbbbbbo.", ".onbbbbbbbbbbbo.", ".onbbbbbbbbbbbo.", ".onBBBBBBBBBBBo.", ".onWWWWWWWWWWWo.", ".onwwwwwwwwwwwo.", "..oooooooooooo.."],
  palm: ["..gg..hhhg......", ".gGGgghGGGg.....", "gGggGgGgggGg....", ".ggg.gGtgg.g....", "......GtTg......", ".......tT.......", ".......tT.......", ".......tT.......", "...sssstTsss....", ".sssssssTssSss..", "sSssssssssssSss.", ".SSssssssssSSs..", ".cCccwCccCcwcc..", "cCcwccccCccccC.."],
  coral: [".p..p......e..e.", ".pp.pp....ee.ee.", "..ppp.p..ee.ee..", "..pP.pp..eeeee..", "...pPpP...eEe...", "...ppPp..eEe....", "....pPpp.eEE....", ".....ppPpeE.....", "..mm..pPeEe.....", ".cCCcmpPeEeCcc..", "cCcwccccccccCcc."],
  band: ["................", "...uuuuuuuuuu...", "..uUUuuuuuuuUu..", ".uUuuuuuuuuuuuU.", ".uuuaaaaaaauuu..", ".uuaAwWWWWAauu..", ".uuaAWkWkWAauu..", ".uuaAWWWWWAauu..", ".uuuaaaaaaauuu..", "..uuuuuuuuuuuu..", "...rrRuuuuRrr...", "..rRr......rRr.."],
  hood: [".....vvvv.......", "....vVvvVv......", "...vVvkkvVv.....", "...vVkkkkVv.....", "...vVkykykVv....", "....vVkkkVv.....", "...vvVvvvVvv....", "..vVvvvvvvVvv...", "..vVvvvvvvvVv...", "..vVvvVvvvvVv...", ".vVvvvVvvvvvVv..", ".vVvvvVvvvvvVv..", ".VVVVVVVVVVVVV.."],
  mask: [".W..........W...", ".WW........WW...", ".WwW......WwW...", ".WwwWWWWWWwwW...", "..WwwwwwwwwwW...", "..WwbbwwwwbbW...", "..WwbcwwwwcbW...", "..WwwwwWwwwwW...", "...WwwwrrwwwW...", "....WwwwwwwW....", ".....WWWWWW....."],
  hat: ["................", "......eeee......", "....eeEeeeEee...", "...eeeeeeeeeEe..", "..eeeeeeeeeeeEe.", "..eerrrrrrrrreE.", "..eerRRRRRRRreE.", ".eeeeeeeeeeeeeEe", "eeEeeeeeeeeeeEEe", ".EEeeeeeeeeeEE..", "..EEEEEEEEEE...."],
  hero: ["..gg.hh.........", ".gGggGgh........", ".gGgggGgg.......", "..gwwwwwWg......", ".gwwwwwwwWg.....", ".wwwcwwcwwwW....", ".wwwwwwwwwwW....", "..wwwwWwwwcl....", "...WWwwwWWlL...."],
  pond: ["................", "..oooooooooo....", ".oLLLLLLLLLLo...", "oLllllLLllllLLo.", "oLlllpplllllLLo.", "oLlllhpphlllLLo.", "oLlghhhhhglLLLo.", ".oLLgggggLLLLo..", "..oooooooooo...."],
  wave: [".....cccccc.....", "...ccCCCCCCcc...", "..ccCbbbbbbCcc..", ".ccCbBBBBBBbCc..", ".cCbBCCccCBbbCc.", "cCbBCc..cCBbbbc.", "cCbBC....CbbbBc.", ".cbBBcc..cbBBc..", "..bbBBbbbbBBb...", "...bbbbbbbbb...."],
  chest: [".oooooooooooo...", "oBbbbbbbbbbbBo..", "obbbbbwwbbbbbo..", "obbbbwwwwbbbbo..", "obbbbbwwbbbbbo..", "oBBBBwwwwBBBBo..", "obbbwbwwbwbbbo..", "oBbbbwwwwbbbBo..", ".oooooooooooo..."],
  orb: ["....oooooo......", "..ooVvvvvVoo....", ".oVvmmvvvvvVo...", ".oVvmvvvyvvVo...", "oVvvvvvvvvvvVo..", "oVvvvyvvvvvvVo..", ".oVvvvvvvvvVo...", "..oooVVVVooo....", "...oTttttTo.....", "..oTttttttTo...."],
  whale: ["................", "...oooooo.......", ".ooBbbbbboo.....", "oBbbbbbbbbbo..oo", "oBbbbwbbbbbbooBo", "oBbbbbbbbbbbbbbo", ".oBCCCCCCCCbbBo.", "..oooooooooooo.."],
  gift: ["...yyy..yyy...", "..yYYyyyyYYy..", "..yyyyyyyyyy..", "rrrrryyyyrrrrr", "rRrrryyyyrrrRr", "rRrrryyyyrrrRr", "rrrrryyyyrrrrr", "rRrrryyyyrrrRr", "RRRRRyyyyRRRRR"],
  crystal: ["...cccc...", "..cCCbbc..", ".cCCbbbBc.", "cCCbbbbBBc", ".cCbbbBBc.", "..cCbBBc..", "...cBBc...", "....cc...."],
  gem: ["...mmmm...", "..mwwppm..", ".mwwpppPm.", "mwwppppPPm", ".mwpppPPm.", "..mwpPPm..", "...mPPm...", "....mm...."],
  lock: ["..YYYY..", ".YyyyyY.", ".Yy..yY.", ".Yy..yY.", "YYYYYYYY", "YyyyyyyY", "YyyOOyyY", "YyyyOyyY", "YYYYYYYY"],
  bolt: ["...YY", "..yyY", ".yyy.", "yyyyy", "..yy.", ".yy..", "yY..."],
  star: ["....yy....", "....yy....", "yyyyyyyyyy", ".yyyyyyyy.", "..yyyyyy..", "..yyyyyy..", ".yyY..Yyy.", ".yy....yy."],
  lotus: ["..oooooo..", ".oWWWWWWo.", "oWWppppWWo", "oWpppPpWWo", "oWWhhhhWWo", ".oLLggLLo.", "..oooooo.."],
};
