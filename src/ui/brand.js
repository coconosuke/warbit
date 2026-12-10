// STRONGPOINT の名前の形とアイコン（12-11 03:41「ストロングポイントにしよう。アプリアイコンやメニュー画面、タイトルロゴのフォントや色味も刷新して。
//  ゲームの雰囲気に合わせて硬派な雰囲気で」）。
//  文字: 高さ 10・太さ 2 の線で組んだ細めの角ばった文字。曲がり角は面取り（削った鋼板・装甲の角）。書体に頼らないので、どの端末でも同じ形。
//  印: 拠点（strongpoint）の地図記号のような、太い面取りの枠・四辺の中ほどの目盛り・真ん中の点。色は BRAND から
export const BRAND = { slate: '#141916', bone: '#e2e4da', khaki: '#c9b98c', olive: '#5d6650' };
export const TITLE = 'STRONGPOINT';

// 文字の芯の線（stroke-width 2・stroke-linejoin bevel・butt）。w: 幅
const G = {
  S: { w: 6, d: 'M6,1H1V5H5V9H0' },
  T: { w: 6, d: 'M0,1H6M3,1V10' },
  R: { w: 6, d: 'M1,10V1H5V5H1M3.2,5L5,6.8V10' },
  O: { w: 6, d: 'M1,1H5V9H1Z' },
  N: { w: 6, d: 'M1,10V1L5,9V0' },
  G: { w: 6, d: 'M5.6,1H1V9H5V5.2H3.1' },
  P: { w: 6, d: 'M1,10V1H5V5.6H1' },
  I: { w: 2, d: 'M1,0V10' },
  A: { w: 6, d: 'M1,10V1H5V10M1,5.6H5' },
  B: { w: 6, d: 'M1,10V1H4.2V5M1,5H5V9H1' },
  W: { w: 8, d: 'M1,0V9H7V0M4,3.6V9' },
};
const GAP = 1.35, SPACE = 3.6;

// 一行の文字（x, y の位置へ。戻り値: { d: 線の path, w: 幅 }）
export function wordPath(text, x0 = 0, y0 = 0) {
  let x = x0; const ds = [];
  for (const ch of text) {
    if (ch === ' ') { x += SPACE - GAP; continue; }
    const g = G[ch]; if (!g) continue;
    ds.push(g.d.replace(/([MLHV])([-\d.]+)(?:,([-\d.]+))?/g, (m, c, a, b) => c === 'H' ? 'H' + (+a + x) : c === 'V' ? 'V' + (+a + y0) : c + (+a + x) + ',' + (+b + y0)).replace(/Z/g, 'Z'));
    x += g.w + GAP;
  }
  return { d: ds.join(''), w: x - x0 - GAP };
}
// 印（10×10）: 太い面取りの枠・四辺の中ほどの内向きの目盛り・真ん中の点
export function markSvg(x = 0, y = 0, col = BRAND.khaki, pt = BRAND.bone, sw = 1.5) {
  const e = sw / 2, c = 2.6;
  return `<path d="M${x + c},${y + e}H${x + 10 - e}V${y + 10 - e}H${x + e}V${y + c}Z" fill="none" stroke="${col}" stroke-width="${sw}" stroke-linejoin="miter"/>` +
    `<path d="M${x + 5},${y + sw}V${y + 2.6}M${x + 5},${y + 10 - sw}V${y + 7.4}M${x + sw},${y + 5}H${x + 2.6}M${x + 10 - sw},${y + 5}H${x + 7.4}" stroke="${col}" stroke-width="${sw * 0.55}"/>` +
    `<rect x="${x + 3.9}" y="${y + 3.9}" width="2.2" height="2.2" fill="${pt}"/>`;
}
// タイトル・読み込みの名前（印＋STRONGPOINT）。影は形の右下に薄く（3D の景色の上でも読める）
export function brandLogo() {
  const wp = wordPath(TITLE, 13.2, 0), W = 13.2 + wp.w;
  const st = (c, o = '') => `<path d="${wp.d}" fill="none" stroke="${c}" stroke-width="2" stroke-linejoin="bevel" stroke-linecap="butt"${o}/>`;
  return `<svg class="wlogo" viewBox="-0.6 -0.6 ${(W + 1.6).toFixed(1)} 11.8" role="img" aria-label="${TITLE}">` +
    `<g transform="translate(.4,.4)" opacity=".5">${st('#000')}${markSvg(0, 0, '#000', '#000')}</g>` +
    markSvg(0, 0) + st(BRAND.bone) + '</svg>';
}
// アイコン（正方形。tools/mkicon.mjs が絵にする）: 暗いスレートの地に、大きな印（枠・目盛り・点）。下に小さく名前。
//  maskable は角で切れないよう小さめ
export function iconSvg(S = 512, maskable = false) {
  const k = maskable ? 0.58 : 0.74, F = S * k, x0 = (S - F) / 2, y0 = x0 - S * (maskable ? 0.04 : 0.06), u = F / 10;
  const wp = wordPath(TITLE, 0, 0), sc = (F * 1.02) / wp.w, wx = (S - wp.w * sc) / 2, wy = y0 + F + S * (maskable ? 0.035 : 0.045);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}" viewBox="0 0 ${S} ${S}"><rect width="${S}" height="${S}" fill="${BRAND.slate}"/>` +
    `<g transform="translate(${x0.toFixed(2)},${y0.toFixed(2)}) scale(${u.toFixed(4)})">${markSvg(0, 0, BRAND.khaki, BRAND.bone, 1.05)}</g>` +
    `<path transform="translate(${wx.toFixed(2)},${wy.toFixed(2)}) scale(${sc.toFixed(4)})" d="${wp.d}" fill="none" stroke="${BRAND.bone}" stroke-width="2" stroke-linejoin="bevel" stroke-linecap="butt"/>` +
    '</svg>';
}
