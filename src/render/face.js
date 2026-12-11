// 顔（12-11 02:35「キャラクターの顔をもっとリアル寄りに作り込んで。自キャラは顔をキャラメイクできるように」）:
//  頭は楕円の輪を重ねた形に、顔の起伏（鼻筋と鼻先・小鼻・目のくぼみ・眉の骨・頬骨・唇・口の線・あご・ほうれい線・こめかみ）を
//  なめらかな山とくぼみで足して作る。顔の前は細かく（鼻や唇の形が出るように）、後ろは粗く。目は白目と黒目の玉、眉は毛の帯、耳は平たい殻。
//  顔の形の値（-1〜1）: jaw あごの幅・chin あご先・nose 鼻の大きさ・brow 眉の骨・cheek 頬骨・lip 唇の厚さ・eye 目の大きさ
//  座標は頭の骨（首の上が原点、Y=上、Z=顔の前、X=左）
import { LAYER } from './textures.js';

// 頭の輪（y・横半径・前後半径・前後のずれ）。男の基本
const RING = [
  [-0.046, 0.012, 0.012, 0.064], [-0.036, 0.034, 0.03, 0.07], [-0.01, 0.055, 0.06, 0.045], [0.03, 0.068, 0.088, 0.02],
  [0.075, 0.074, 0.1, 0.012], [0.105, 0.076, 0.103, 0.008], [0.135, 0.077, 0.104, 0.004], [0.175, 0.07, 0.095, -0.004],
  [0.205, 0.05, 0.07, -0.01], [0.222, 0.012, 0.016, -0.012],
];
export function ringAt(y) {
  const R = RING;
  if (y <= R[0][0]) return R[0].slice(1);
  for (let i = 0; i + 1 < R.length; i++) {
    const a = R[i], b = R[i + 1]; if (y > b[0]) continue;
    // なめらかに（となりの輪の傾きを使う 3 次の補い）
    const p = R[Math.max(0, i - 1)], q = R[Math.min(R.length - 1, i + 2)], t = (y - a[0]) / (b[0] - a[0]), t2 = t * t, t3 = t2 * t;
    const out = [];
    for (let k = 1; k < 4; k++) {
      const m0 = (b[k] - p[k]) / Math.max(1e-6, b[0] - p[0]) * (b[0] - a[0]) * 0.5, m1 = (q[k] - a[k]) / Math.max(1e-6, q[0] - a[0]) * (b[0] - a[0]) * 0.5;
      out.push((2 * t3 - 3 * t2 + 1) * a[k] + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * b[k] + (t3 - t2) * m1);
    }
    return out;
  }
  return R[R.length - 1].slice(1);
}
const G = (x, y, x0, y0, sx, sy) => { const a = (x - x0) / sx, b = (y - y0) / sy; return Math.exp(-a * a - b * b); };
const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// 顔の起伏（外へ +）。x は左右（0 が真ん中）、y は高さ。f: 顔の形の値、fem: 女
function relief(x, y, f, fem) {
  const ax = Math.abs(x), nk = (1 + 0.28 * f.nose) * (fem ? 0.86 : 1);
  let d = 0;
  // 鼻筋と鼻先: 眉間（0.118）から鼻先（0.07）へ高くなり、鼻の下（0.056）で唇へ戻る
  const tip = 0.07, top = 0.118;
  if (y > 0.05 && y < 0.13) {
    const u = Math.max(0, Math.min(1, (top - y) / (top - tip)));
    const h = y > tip ? 0.006 + 0.019 * u * u * (0.6 + 0.4 * u) : 0.025 * sm(0.054, tip, y);
    const sx = (0.0065 + 0.0075 * u) * (0.9 + 0.15 * f.nose);
    d += h * nk * Math.exp(-(x / sx) * (x / sx));
  }
  // 小鼻（鼻先の横）と鼻の穴の影はくぼみで
  d += 0.0085 * nk * G(ax, y, 0.0145 * (0.95 + 0.1 * f.nose), 0.064, 0.0065, 0.0058);
  // 目のくぼみ（目の玉が入る）
  const eh = 0.104;
  d -= (0.0095 + 0.001 * f.eye) * G(ax, y, 0.033, eh, 0.0155, 0.0105);
  // 上のまぶた（目の上の少しのふくらみ）
  d += 0.0025 * G(ax, y, 0.034, 0.112, 0.013, 0.0035);
  // 眉の骨と眉間
  d += (fem ? 0.0022 : 0.0042) * (1 + 0.4 * f.brow) * G(ax, y, 0.031, 0.122, 0.022, 0.0062);
  d += 0.0028 * G(x, y, 0, 0.121, 0.01, 0.007);
  // 頬骨
  d += 0.0052 * (1 + 0.45 * f.cheek) * G(ax, y, 0.05, 0.084, 0.015, 0.012);
  // ほうれい線（鼻の横から口の横へ）
  d -= 0.0022 * G(ax - 0.024, y - 0.054, 0, 0, 0.005, 0.012);
  // 唇（上・下）と口の線
  const lk = (1 + 0.35 * f.lip) * (fem ? 1.2 : 1);
  d += 0.0043 * lk * G(x, y, 0, 0.0435, 0.0185, 0.0042);
  d += 0.0052 * lk * G(x, y, 0, 0.0305, 0.0165, 0.0046);
  d -= 0.0032 * G(x, y, 0, 0.0372, 0.0215, 0.0017);
  // 鼻の下のみぞ
  d -= 0.0012 * G(x, y, 0, 0.05, 0.003, 0.004);
  // あご先・あごの下のくぼみ
  d += (fem ? 0.0045 : 0.0062) * (1 + 0.5 * f.chin) * G(x, y, 0, 0.006, 0.017, 0.011);
  d -= 0.0018 * G(x, y, 0, 0.018, 0.012, 0.004);
  // こめかみ
  d -= 0.0028 * G(ax, y, 0.068, 0.125, 0.008, 0.02);
  return d;
}

// 1 つの頭を B（PartB）へ足す。o.face: 顔の形の値、o.sex。PAL の色板の番号を pal で受け取る
export function sculptHead(B, o, PAL, lod) {
  const fem = o.sex === 'f', f = Object.assign({ jaw: 0, chin: 0, nose: 0, brow: 0, cheek: 0, lip: 0, eye: 0 }, o.face || {});
  const kx = fem ? 0.94 : 1;
  // 輪の高さ（顔のある所は細かく）と、ぐるりの分け方（前を細かく）
  const YS = lod ? [-0.046, -0.03, -0.01, 0.01, 0.03, 0.05, 0.07, 0.09, 0.105, 0.12, 0.145, 0.175, 0.205, 0.222]
    : [-0.046, -0.04, -0.03, -0.02, -0.01, 0, 0.008, 0.016, 0.024, 0.03, 0.036, 0.042, 0.048, 0.054, 0.06, 0.066, 0.072, 0.078, 0.085, 0.092, 0.098, 0.104, 0.11, 0.116, 0.122, 0.128, 0.136, 0.148, 0.162, 0.177, 0.192, 0.205, 0.215, 0.222];
  const NI = lod ? 18 : 40;
  const PH = []; for (let k = 0; k <= NI; k++) { const u = -1 + 2 * k / NI; PH.push(Math.PI / 2 + Math.PI * (0.42 * u + 0.58 * u * u * u)); }
  const NJ = YS.length;
  const pos = new Float32Array(NJ * (NI + 1) * 3), pal = new Uint8Array(NJ * (NI + 1));
  for (let j = 0; j < NJ; j++) {
    const y = YS[j];
    let [rx, rz, cz] = ringAt(y);
    rx *= kx;
    // あごの幅（下の方だけ）・あご先の出
    const lowK = 1 - sm(0.02, 0.07, y);
    rx *= 1 + (0.1 * f.jaw - (fem ? 0.04 : 0)) * lowK;
    cz += 0.005 * f.chin * (1 - sm(-0.02, 0.02, y));
    for (let k = 0; k <= NI; k++) {
      const ph = PH[k], c = Math.cos(ph), s = Math.sin(ph);
      let x = rx * c, z = cz + rz * s;
      // 顔の前（s > 0）だけ起伏を足す。外向きは楕円の法線
      let d = 0;
      if (s > 0 && j > 0 && j < NJ - 1) d = relief(x, y, f, fem) * sm(0.15, 0.6, s);
      const nx = c / rx, nz = s / rz, nl = Math.hypot(nx, nz) || 1;
      x += nx / nl * d; z += nz / nl * d;
      const i = j * (NI + 1) + k;
      pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
      // 色: 唇・目の帯（目出し帽で隠れない）・上と下（目出し帽・バンダナの色）
      const ax = Math.abs(x);
      const lips = s > 0.6 && ax < 0.02 && y > 0.026 && y < 0.048 && G(x, y, 0, 0.037, 0.02, 0.0095) > 0.35;
      pal[i] = lips ? PAL.lips : (y > 0.093 && y < 0.121 && s > 0.2) ? PAL.skin : y >= 0.121 ? PAL.faceU : PAL.faceL;
    }
  }
  // 頂点と法線（となりの点から）
  const base = B.n, P = (j, k) => { const i = (Math.max(0, Math.min(NJ - 1, j)) * (NI + 1) + k) * 3; return [pos[i], pos[i + 1], pos[i + 2]]; };
  for (let j = 0; j < NJ; j++) for (let k = 0; k <= NI; k++) {
    const kp = k === NI ? 1 : k + 1, km = k === 0 ? NI - 1 : k - 1;
    const a = P(j, kp), b = P(j, km), c = P(j + 1, k), d = P(j - 1, k), p = P(j, k);
    const tu = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], tv = [c[0] - d[0], c[1] - d[1], c[2] - d[2]];
    let n = [tu[1] * tv[2] - tu[2] * tv[1], tu[2] * tv[0] - tu[0] * tv[2], tu[0] * tv[1] - tu[1] * tv[0]];
    const out = [p[0], p[1] - 0.09, p[2] - 0.01];
    if (n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0) n = [-n[0], -n[1], -n[2]];
    const l = Math.hypot(n[0], n[1], n[2]) || 1; n = [n[0] / l, n[1] / l, n[2] / l];
    if (j === 0) n = [0, -1, 0]; else if (j === NJ - 1) n = [0, 1, 0];
    // くぼみ（目・鼻の下・口の線）は少し暗く
    const ao = 1 - Math.min(0.35, Math.max(0, -relief(p[0], p[1], f, fem)) * 28);
    B.vert(p, n, k / NI * 2, p[1] * 4, LAYER.skin, B.c(pal[j * (NI + 1) + k]), ao);
  }
  for (let j = 0; j + 1 < NJ; j++) for (let k = 0; k < NI; k++) {
    const a = base + j * (NI + 1) + k, b = a + NI + 1;
    B.i.push(a, b, b + 1, a, b + 1, a + 1);
  }
  if (lod) return;
  // 目（白目の玉と黒目。目のくぼみの奥に置き、前が少し出る）
  const eh = 0.104, ex = 0.033 * kx;
  for (const sx of [1, -1]) {
    const [rx0, rz0, cz0] = ringAt(eh), rxk = rx0 * kx, t = Math.max(-0.99, Math.min(0.99, ex / rxk));
    const zf = cz0 + rz0 * Math.sqrt(1 - t * t) - 0.0095 - 0.001 * f.eye;
    const r = 0.0118 * (1 + 0.06 * f.eye), cz = zf - r + 0.0072;
    B.loft([0, 0.25, 0.5, 0.75, 1].map((q) => { const a = -Math.PI / 2 + Math.PI * q; return { y: eh + Math.sin(a) * r, rx: Math.max(0.0008, Math.cos(a) * r), rz: Math.max(0.0008, Math.cos(a) * r), cx: sx * ex, cz, col: B.c(PAL.eyeW) }; }), 10, LAYER.plain, B.c(PAL.eyeW), { capTop: true, capBot: true });
    // まぶた（12-11: 白目の玉が丸ごと見えて目が飛び出して見えた）: 玉より少し大きい肌の殻で上と下を覆い、
    //  見える所を横長の切れ目（上 4.2mm・下 4.6mm）にする。上のまぶたは目の大きさの値で少し開く
    const R = r + 0.0009, up = 0.0040 + 0.0008 * f.eye, dn = 0.0046 + 0.0005 * f.eye;
    const lid = (a0, a1, n) => Array.from({ length: n }, (_, i) => { const a = a0 + (a1 - a0) * i / (n - 1); return { y: eh + Math.sin(a) * R, rx: Math.max(0.0008, Math.cos(a) * R), rz: Math.max(0.0008, Math.cos(a) * R), cx: sx * ex, cz }; });
    B.loft(lid(Math.asin(up / R), Math.PI / 2, 4), 12, LAYER.skin, B.c(PAL.skin), { capTop: true });
    B.loft(lid(-Math.PI / 2, -Math.asin(dn / R), 3), 12, LAYER.skin, B.c(PAL.skin), { capBot: true });
    // 黒目（前の円板）
    B.tube([sx * ex, eh, cz + r - 0.0009], [sx * ex, eh, cz + r + 0.0006], 0.0052, 0.0049, 10, LAYER.plain, B.c(PAL.iris), { caps: true });
    // 眉（毛の帯: 目の上の骨に沿って内から外へ、少し上がってから下がる）
    const brow = [[0.012, 0.1255], [0.026, 0.129], [0.041, 0.1285], [0.053, 0.124]].map(([x, y]) => {
      const xx = x * kx, [bx, bz, bc] = ringAt(y), tt = Math.max(-0.99, Math.min(0.99, xx / (bx * kx)));
      const z = bc + bz * Math.sqrt(1 - tt * tt) + relief(xx, y, f, fem) + 0.0016;
      return [sx * xx, y, z];
    });
    B.sweep(brow, fem ? 0.0018 : 0.0026, 5, LAYER.fabric, B.c(PAL.hair), { up: [0, 0, 1], flat: 0.45 });
  }
  // 耳（平たい殻。頭の横で少し後ろへ寝る）
  for (const sx of [1, -1]) {
    const [rx1] = ringAt(0.09), x0 = sx * (rx1 * kx + 0.003);
    B.loft([
      { y: 0.058, rx: 0.003, rz: 0.004, cx: x0, cz: 0.0 },
      { y: 0.066, rx: 0.0055, rz: 0.012, cx: x0 + sx * 0.002, cz: -0.002 },
      { y: 0.088, rx: 0.0065, rz: 0.017, cx: x0 + sx * 0.004, cz: -0.006 },
      { y: 0.106, rx: 0.006, rz: 0.015, cx: x0 + sx * 0.004, cz: -0.009 },
      { y: 0.116, rx: 0.003, rz: 0.006, cx: x0 + sx * 0.002, cz: -0.01 },
    ], 8, LAYER.skin, B.c(PAL.skin), { capTop: true, capBot: true });
  }
}

// 顔の型（ボットは種から選ぶ。12-11 02:36「aiのキャラメイク…パターンを作っておいてランダムに」）
export const FACES_M = [
  { jaw: 0, chin: 0, nose: 0, brow: 0, cheek: 0, lip: 0, eye: 0 },
  { jaw: 0.6, chin: 0.4, nose: 0.3, brow: 0.6, cheek: 0.2, lip: -0.3, eye: -0.2 },
  { jaw: -0.4, chin: -0.2, nose: -0.3, brow: -0.2, cheek: 0.5, lip: 0.2, eye: 0.3 },
  { jaw: 0.3, chin: -0.4, nose: 0.7, brow: 0.3, cheek: -0.3, lip: 0, eye: 0 },
  { jaw: 0.9, chin: 0.7, nose: 0.1, brow: 0.9, cheek: 0.4, lip: -0.5, eye: -0.4 },
  { jaw: -0.2, chin: 0.5, nose: -0.6, brow: 0.1, cheek: 0.1, lip: 0.4, eye: 0.2 },
  { jaw: 0.4, chin: 0.1, nose: 0.5, brow: -0.4, cheek: 0.7, lip: 0.6, eye: 0.1 },
  { jaw: -0.7, chin: -0.5, nose: 0.2, brow: 0.4, cheek: -0.5, lip: -0.2, eye: 0.5 },
];
export const FACES_F = [
  { jaw: 0, chin: 0, nose: 0, brow: 0, cheek: 0, lip: 0, eye: 0 },
  { jaw: -0.5, chin: -0.3, nose: -0.4, brow: -0.3, cheek: 0.5, lip: 0.5, eye: 0.4 },
  { jaw: 0.3, chin: 0.3, nose: 0.2, brow: 0.2, cheek: 0.2, lip: -0.2, eye: -0.2 },
  { jaw: -0.2, chin: 0.2, nose: -0.6, brow: 0, cheek: 0.7, lip: 0.8, eye: 0.2 },
];
export const FACE_KEYS = ['jaw', 'chin', 'nose', 'brow', 'cheek', 'lip', 'eye'];
export const faceKey = (f) => f ? FACE_KEYS.map(k => Math.round((f[k] || 0) * 4)).join(',') : '';

// 髪（12-11: 前は箱を重ねた形で、近くで見ると角ばった塊だった）: 頭の輪（ringAt）に沿って少し外へ浮かせた殻。
//  生え際は向きで高さが変わる（額 14cm・こめかみ・耳の上 8.5cm・うなじ 2.5cm）。long: 後ろと横に肩までの髪（顔の前は開ける）
function hairGrid(B, pos, NJ, NK, col, ao) {
  const base = B.n, P = (j, k) => { const i = (Math.max(0, Math.min(NJ - 1, j)) * NK + Math.max(0, Math.min(NK - 1, k))) * 3; return [pos[i], pos[i + 1], pos[i + 2]]; };
  for (let j = 0; j < NJ; j++) for (let k = 0; k < NK; k++) {
    const a = P(j, k + 1), b = P(j, k - 1), c = P(j + 1, k), d = P(j - 1, k), p = P(j, k);
    const tu = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], tv = [c[0] - d[0], c[1] - d[1], c[2] - d[2]];
    let n = [tu[1] * tv[2] - tu[2] * tv[1], tu[2] * tv[0] - tu[0] * tv[2], tu[0] * tv[1] - tu[1] * tv[0]];
    const out = [p[0], p[1] - 0.09, p[2] + 0.01];
    if (n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0) n = [-n[0], -n[1], -n[2]];
    const l = Math.hypot(n[0], n[1], n[2]) || 1;
    B.vert(p, [n[0] / l, n[1] / l, n[2] / l], k / (NK - 1) * 3, p[1] * 6, LAYER.fabric, col, ao ? ao(j, k) : 1);
  }
  for (let j = 0; j + 1 < NJ; j++) for (let k = 0; k + 1 < NK; k++) {
    const a = base + j * NK + k, b = a + NK;
    B.i.push(a, b, b + 1, a, b + 1, a + 1, a, b + 1, b, a, a + 1, b + 1);
  }
}
export function sculptHair(B, PAL, o = {}) {
  const fem = o.sex === 'f', kx = fem ? 0.94 : 1, long = !!o.long, col = B.c(PAL.hair);
  const NK = 25, NJ = 7, top = 0.224, th = long ? 0.011 : 0.0065;
  // 生え際（s: 前 1・横 0・後ろ -1）
  const hl = (s) => s >= 0 ? 0.086 + (0.141 - 0.086) * Math.pow(s, 0.8) : 0.086 + (0.026 - 0.086) * Math.pow(-s, 1.1);
  const at = (phi, y, t) => { const [rx, rz, cz] = ringAt(Math.min(y, top - 0.002)), c = Math.cos(phi), s = Math.sin(phi), X = rx * kx * c, Z = cz + rz * s, nx = c / (rx * kx), nz = s / rz, nl = Math.hypot(nx, nz) || 1; return [X + nx / nl * t, y, Z + nz / nl * t]; };
  const pos = new Float32Array(NJ * NK * 3);
  for (let k = 0; k < NK; k++) {
    const phi = -Math.PI / 2 + 2 * Math.PI * k / (NK - 1), s = Math.sin(phi), h = hl(s);
    for (let j = 0; j < NJ; j++) {
      const v = j / (NJ - 1), y = h + (top - h) * (1 - Math.pow(1 - v, 1.6));
      // 生え際で薄く、上で厚い。頭の上の真ん中で閉じる
      const t = th * (0.45 + 0.55 * Math.min(1, v * 3)), p = j === NJ - 1 ? [0, top + th * 0.6, ringAt(top)[2]] : at(phi, y, t);
      pos.set(p, (j * NK + k) * 3);
    }
  }
  hairGrid(B, pos, NJ, NK, col, (j) => 0.85 + 0.15 * j / (NJ - 1));
  if (!long) return;
  // 長い髪: 横（顔の脇）から後ろを回って反対の横まで、生え際から下へ垂れる（あごの高さ 〜 後ろは肩）。下ほど少し外へ広がる
  const NK2 = 15, NJ2 = 6, p0 = Math.PI * 0.62, p1 = Math.PI * 2.38, pos2 = new Float32Array(NJ2 * NK2 * 3);
  for (let k = 0; k < NK2; k++) {
    const phi = p0 + (p1 - p0) * k / (NK2 - 1), s = Math.sin(phi), y0 = Math.min(hl(s), 0.11) + 0.012, y1 = -0.01 + (-0.14 + 0.01) * Math.max(0, -s);
    for (let j = 0; j < NJ2; j++) {
      const v = j / (NJ2 - 1), y = y0 + (y1 - y0) * v, yr = Math.max(y, 0.085), flare = 0.004 + 0.016 * v;
      pos2.set(at(phi, yr, th + flare).map((q, i) => i === 1 ? y : q), (j * NK2 + k) * 3);
    }
  }
  hairGrid(B, pos2, NJ2, NK2, col, (j) => 0.95 - 0.25 * j / (NJ2 - 1));
}
