// WAR BIT の名前の形（12-10 18:48「作風、グラフィックに合わせてタイトルやアイコン、uiの作りとカラーも刷新してより硬派かつ洗練されたものに」）。
//  この作品の文字: 高さ 10・太さ 2 の線で組んだ細めの角ばった文字。曲がり角は面取り（削った鋼板・装甲の角）。書体に頼らないので、どの端末でも同じ形。
//  印: 面取りした四角の枠（陣地）と、その中の小さな四角（ビット）。色は全部 brand の色（BRAND）から
export const BRAND = { slate: '#161b18', bone: '#e2e4da', khaki: '#cbb98b', olive: '#5d6650' };

// 文字の芯の線（stroke-width 2・stroke-linejoin bevel・butt）。w: 幅
const G = {
  W: { w: 8, d: 'M1,0V9H7V0M4,3.6V9' },
  A: { w: 6, d: 'M1,10V1H5V10M1,5.6H5' },
  R: { w: 6, d: 'M1,10V1H5V5H1M3.2,5L5,6.8V10' },
  B: { w: 6, d: 'M1,10V1H4.2V5M1,5H5V9H1' },
  I: { w: 2, d: 'M1,0V10' },
  T: { w: 6, d: 'M0,1H6M3,1V10' },
};
const GAP = 1.4, SPACE = 3.6;

// 一行の文字（x, y の位置へ。戻り値: { d: 線の path, w: 幅 }）
export function wordPath(text, x0 = 0, y0 = 0) {
  let x = x0; const ds = [];
  for (const ch of text) {
    if (ch === ' ') { x += SPACE - GAP; continue; }
    const g = G[ch]; if (!g) continue;
    ds.push(g.d.replace(/([MLHV])([-\d.]+)(?:,([-\d.]+))?/g, (m, c, a, b) => c === 'H' ? 'H' + (+a + x) : c === 'V' ? 'V' + (+a + y0) : c + (+a + x) + ',' + (+b + y0)));
    x += g.w + GAP;
  }
  return { d: ds.join(''), w: x - x0 - GAP };
}
// 印（10×10）: 面取りした枠と中の四角
export function markSvg(x = 0, y = 0, col = BRAND.khaki, bit = BRAND.bone) {
  return `<path d="M${x + 3.2},${y + 0.8}H${x + 9.2}V${y + 9.2}H${x + 0.8}V${y + 3.2}Z" fill="none" stroke="${col}" stroke-width="1.6" stroke-linejoin="miter"/>` +
    `<rect x="${x + 5}" y="${y + 5}" width="2.4" height="2.4" fill="${bit}"/>`;
}
// タイトル・読み込みの名前（印＋WAR BIT）。影は形の右下に薄く（3D の景色の上でも読める）
export function warLogo() {
  const wp = wordPath('WAR BIT', 13, 0), W = 13 + wp.w;
  const st = (c, o = '') => `<path d="${wp.d}" fill="none" stroke="${c}" stroke-width="2" stroke-linejoin="bevel" stroke-linecap="butt"${o}/>`;
  return `<svg class="wlogo" viewBox="-0.6 -0.6 ${(W + 1.6).toFixed(1)} 11.8" role="img" aria-label="WAR BIT">` +
    `<g transform="translate(.4,.4)" opacity=".5">${st('#000')}<path d="M3.2,.8H9.2V9.2H.8V3.2Z" fill="none" stroke="#000" stroke-width="1.6"/></g>` +
    markSvg(0, 0) + st(BRAND.bone) + '</svg>';
}
// アイコン（正方形。tools/mkicon.mjs が絵にする）: 暗い地に面取りした枠、その中に WAR / BIT の 2 段。maskable は角で切れないよう小さめ
export function iconSvg(S = 512, maskable = false) {
  const k = maskable ? 0.62 : 0.8, F = S * k, x0 = (S - F) / 2, u = F / 30; // 枠の中を 30 単位に
  const a = wordPath('WAR', 0, 0), b = wordPath('BIT', 0, 0), tw = Math.max(a.w, b.w);
  const sc = (u * 22) / tw, ax = x0 + (F - a.w * sc) / 2, bx = x0 + (F - b.w * sc) / 2, hy = 10 * sc, gap = u * 2.6, y1 = x0 + (F - hy * 2 - gap) / 2;
  const word = (p, x, y) => `<path transform="translate(${x.toFixed(2)},${y.toFixed(2)}) scale(${sc.toFixed(4)})" d="${p.d}" fill="none" stroke="${BRAND.bone}" stroke-width="2" stroke-linejoin="bevel" stroke-linecap="butt"/>`;
  const c = u * 4.2, t = u * 1.15, e = t / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}" viewBox="0 0 ${S} ${S}"><rect width="${S}" height="${S}" fill="${BRAND.slate}"/>` +
    `<path d="M${x0 + c + e},${x0 + e}H${x0 + F - e}V${x0 + F - e}H${x0 + e}V${x0 + c + e}Z" fill="none" stroke="${BRAND.khaki}" stroke-width="${t.toFixed(2)}"/>` +
    word(a, ax, y1) + word(b, bx, y1 + hy + gap) + '</svg>';
}
