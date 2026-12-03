// スコープのきらめきの大きさ（12-03 16:48「敵のスコープの反射の光が大き過ぎる。光で体全体隠れてる。ちゃんとスコープの反射にとどめて」）
//  前: 見かけの角度で決めていた（芯の半径 ≒ 距離×0.016。100m で 1.6m、にじみはその 2.6 倍）→ 体より大きな光の玉。
//  いま（粒子の大きさは半径・世界の m）:
//   芯   = 画面で 2 画素。ただし頭ほど（0.22m）まで。対物レンズより小さくはしない。遠くても 1.4 画素は残す（見えなくならない）
//   にじみ = 芯の 2 倍まで・画面で 3.5 画素まで・肩幅の半分（0.45m）まで。うすく
//  のぞいて拡大している人から見ると画素が細かくなるので、光はレンズの大きさに近づき、体ははっきり見える
export const GLINT = { lens: 0.03, corePx: 2, coreMax: 0.22, coreMinPx: 1.4, haloPx: 3.5, haloMax: 0.45, haloK: 2 };
// 距離 d（m）の所の 1 画素が世界で何 m か（縦の画角 fov・画面の高さ h 画素）
export function glintPx(d, fov, h) { return d * 2 * Math.tan(fov / 2) / Math.max(1, h); }
// px: 1 画素（CSS の画素）の世界の大きさ、pxB: 描く画像の 1 画素（解像度を下げていると大きい。なければ px）
// k: 向きの強さ（0..1。真っすぐこちらを向くと 1）、lens: 対物レンズの半径（銃の形から）
export function glintSize(d, px, k = 1, lens = GLINT.lens, pxB = px) {
  const G = GLINT, minPx = Math.max(G.coreMinPx * px, 1.1 * pxB);
  const core = Math.max(lens, Math.min(G.corePx * px, G.coreMax), minPx) * (0.7 + 0.3 * k);
  const halo = Math.max(core * 1.15, Math.min(core * G.haloK, G.haloPx * px, G.haloMax));
  return { core, halo };
}
