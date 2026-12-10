// 手続きのテクスチャ（外部の画像なし）。BattleBit のように低い解像度でやわらかい質感。128×128 のテクスチャ配列の各層
export const TEX = 128;
export const LAYER = {
  plain: 0, concrete: 1, brick: 2, plaster: 3, woodfloor: 4, tile: 5, carpet: 6, asphalt: 7, grass: 8, dirt: 9, metal: 10, wood: 11, fabric: 12, ceiling: 13, skin: 14, cloth: 15, plywood: 16, sidewalk: 17, nylon: 18, paint: 19, rubber: 20, leaves: 21, siding: 22, foliage: 23, needles: 24, tuft: 25,
};
export const NLAYER = 26;
// 23〜25 は抜きのある板（透明 a=0 の所はシェーダーで描かない）: 葉の房・針葉の枝・草の株（BattleBit の植物は葉の絵の板を重ねた作り。research の 20）
export const CUT_LAYERS = [23, 24, 25];

function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
// 繰り返しのある値ノイズ
function vnoise(N, cells, seed) {
  const r = rng(seed), g = new Float32Array(cells * cells);
  for (let i = 0; i < g.length; i++) g[i] = r();
  const out = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const fx = x / N * cells, fy = y / N * cells, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
    const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
    const a = g[(iy % cells) * cells + ix % cells], b = g[(iy % cells) * cells + (ix + 1) % cells], c = g[((iy + 1) % cells) * cells + ix % cells], d = g[((iy + 1) % cells) * cells + (ix + 1) % cells];
    out[y * N + x] = (a * (1 - sx) + b * sx) * (1 - sy) + (c * (1 - sx) + d * sx) * sy;
  }
  return out;
}
function fbm(N, seed, oct = 4, base = 4) {
  const out = new Float32Array(N * N);
  let amp = 0.5, tot = 0;
  for (let o = 0; o < oct; o++) { const n = vnoise(N, base << o, seed + o * 101); for (let i = 0; i < out.length; i++) out[i] += n[i] * amp; tot += amp; amp *= 0.5; }
  for (let i = 0; i < out.length; i++) out[i] /= tot;
  return out;
}
const cl = (v) => v < 0 ? 0 : v > 255 ? 255 : v;

// ---- 表面の細部（12-10 12:44「グラフィックは全てにおいて、表面の細かい模様、質感、傷、風合い、劣化などを細かく描写するように。
//  マットにした分一色だとのっぺりして安っぽさは消えない」）: 明るさの板（L）と色の寄せ（T。錆・汚れ・水染み・日焼け）に、
//  傷・ひび・欠け・しみ・雨だれ・細かい穴を描く。どれも繰り返しの端をまたいでつながる（タイルの継ぎ目が見えない）
const sm01 = (t) => { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); };
function Surf(N, seed) {
  const L = new Float32Array(N * N), T = new Float32Array(N * N * 3).fill(1), R = rng(seed);
  const at = (x, y) => (((Math.floor(y) % N) + N) % N) * N + (((Math.floor(x) % N) + N) % N);
  // 一筆の線（点の列）: 画素ごとに覆う割合の最大だけを足す（つなぎ目が濃くならない）。amp > 0 明るく・< 0 暗く。強さ f(i) で途中を抜ける
  const stroke = (pts, w, amp, c, ck = 1, fk = null) => {
    const cov = new Map(), W = Math.ceil(w);
    for (let j = 0; j + 1 < pts.length; j++) {
      const [x0, y0] = pts[j], [x1, y1] = pts[j + 1], d = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.ceil(d * 2)), f = fk ? fk(j / Math.max(1, pts.length - 1)) : 1;
      for (let i = 0; i <= n; i++) { const t = i / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t; for (let ox = -W; ox <= W; ox++) for (let oy = -W; oy <= W; oy++) { const px = Math.floor(x) + ox, py = Math.floor(y) + oy, k = (1 - Math.hypot(px + 0.5 - x, py + 0.5 - y) / (w + 0.5)) * f; if (k <= 0) continue; const q = at(px, py); if (!(cov.get(q) >= k)) cov.set(q, k); } }
    }
    for (const [q, k] of cov) { L[q] += amp * k; if (c) { T[q * 3] += (c[0] - 1) * k * ck; T[q * 3 + 1] += (c[1] - 1) * k * ck; T[q * 3 + 2] += (c[2] - 1) * k * ck; } }
  };
  const S = {
    L, T, R, N,
    stroke,
    // 引っかき傷: 少し曲がった細い線。両端は抜ける
    scratches(n, l0, l1, amp, w = 0.45, dir = null, c = null, ck = 1) {
      for (let k = 0; k < n; k++) {
        let x = R() * N, y = R() * N, a = dir == null ? R() * Math.PI * 2 : dir + (R() - 0.5) * 0.5; const pts = [[x, y]];
        const len = l0 + R() * (l1 - l0), cv = (R() - 0.5) * 0.05;
        for (let t = 0; t < len; t++) { x += Math.cos(a); y += Math.sin(a); a += cv; pts.push([x, y]); }
        stroke(pts, w, amp * (0.5 + R() * 0.7), c, ck, (u) => 0.35 + 0.65 * Math.sin(Math.PI * u));
      }
    },
    // ひび: 折れ曲がって進み、ときどき枝分かれする細い暗い線
    cracks(n, len, amp, w = 0.45) {
      const walk = (x, y, a, l, s, depth) => { const pts = [[x, y]]; for (let t = 0; t < l; t++) { a += (R() - 0.5) * 0.7; x += Math.cos(a); y += Math.sin(a); pts.push([x, y]); if (depth < 2 && R() < 0.035) walk(x, y, a + (R() < 0.5 ? 1 : -1) * (0.6 + R() * 0.6), l * (0.3 + R() * 0.3), s * 0.7, depth + 1); } stroke(pts, w, s, null, 0, (u) => 1 - u * 0.6); };
      for (let k = 0; k < n; k++) walk(R() * N, R() * N, R() * Math.PI * 2, len * (0.6 + R() * 0.6), amp, 0);
    },
    // しみ・まだら: ふちがでこぼこのやわらかい丸（c があれば色も寄せる）
    blot(cx, cy, r, amp, c = null, ck = 1, rough = 0.45) {
      const R0 = Math.ceil(r * 1.5), ph = R() * 6.28, ph2 = R() * 6.28;
      for (let oy = -R0; oy <= R0; oy++) for (let ox = -R0; ox <= R0; ox++) {
        const a = Math.atan2(oy, ox), rr = r * (1 + rough * 0.5 * Math.sin(a * 3 + ph) + rough * 0.3 * Math.sin(a * 7 + ph2)), d = Math.hypot(ox, oy);
        const k = sm01((rr - d) / Math.max(1, rr * 0.45)); if (k <= 0) continue;
        const q = at(cx + ox, cy + oy); L[q] += amp * k; if (c) { T[q * 3] += (c[0] - 1) * k * ck; T[q * 3 + 1] += (c[1] - 1) * k * ck; T[q * 3 + 2] += (c[2] - 1) * k * ck; }
      }
    },
    stains(n, r0, r1, a0, a1, c = null, ck = 1) { for (let k = 0; k < n; k++) S.blot(R() * N, R() * N, r0 + R() * (r1 - r0), a0 + R() * (a1 - a0), c, ck); },
    // 欠け: 角ばった小さなかけら（地の色と、片側のふちの影）
    chips(n, r0, r1, amp, c = null, ck = 1) {
      for (let k = 0; k < n; k++) { const x = R() * N, y = R() * N, r = r0 + R() * (r1 - r0); S.blot(x + 0.7, y - 0.7, r * 1.12, -Math.abs(amp) * 0.4, null, 0, 0.9); S.blot(x, y, r, amp, c, ck, 0.9); }
    },
    // 雨だれ・すすの筋: 上から下へ細く流れて薄くなる（テクスチャの行が増える向き＝上）
    streaks(n, l0, l1, amp, c = null, ck = 1) {
      for (let k = 0; k < n; k++) { let x = R() * N; const y0 = R() * N, len = l0 + R() * (l1 - l0), w = 0.6 + R() * 1.3, pts = []; for (let t = 0; t < len; t++) { x += (R() - 0.5) * 0.35; pts.push([x, y0 - t]); } stroke(pts, w, amp * (0.5 + R() * 0.6), c, ck, (u) => 1 - u); }
    },
    // 細かい穴・点（気泡・砂粒・ほこり）
    pores(n, amp, size = 0.8) { for (let k = 0; k < n; k++) S.blot(R() * N, R() * N, size * (0.6 + R() * 0.8), amp * (0.4 + R() * 0.8), null, 0, 0.2); },
    noise(arr, k, off = 0.5) { for (let i = 0; i < N * N; i++) L[i] += (arr[i] - off) * k; },
    set(fn) { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) L[y * N + x] += fn(x, y, y * N + x); },
  };
  return S;
}

export function makeTextures() {
  const N = TEX, out = new Uint8Array(N * N * 4 * NLAYER);
  const n1 = fbm(N, 11, 4, 4), n2 = fbm(N, 23, 3, 8), n3 = fbm(N, 37, 2, 16), grain = fbm(N, 51, 2, 32);
  const r = rng(99);
  const white = new Float32Array(N * N); for (let i = 0; i < white.length; i++) white[i] = r();
  // 色の寄せ（明るさにかける。頂点の色にさらにかかる）
  const RUST = [1.22, 0.86, 0.62], DIRT = [1.05, 0.98, 0.86], SOOT = [0.92, 0.93, 0.96], WATER = [1.04, 1.0, 0.86], MOSS = [0.9, 1.06, 0.84], GREY = [0.97, 0.99, 1.03], PRIMER = [1.08, 1.02, 0.9];
  // 層を作る: base(x, y, i) で地の明るさ（0〜1 程度）、det(S) で細部。最後に明るさの平均を 0.85（無地は 0.92）にそろえ、色の寄せをかける
  const make = (layer, seed, base, det) => {
    const S = Surf(N, seed);
    S.set(base);
    if (det) det(S);
    const L = S.L, T = S.T;
    let sum = 0; for (let q = 0; q < N * N; q++) sum += L[q];
    const k = (layer === LAYER.plain ? 0.92 : 0.85) / (sum / (N * N) || 1), o = layer * N * N * 4;
    for (let q = 0; q < N * N; q++) { const v = Math.max(0, L[q] * k), j = o + q * 4; out[j] = cl(v * T[q * 3] * 255); out[j + 1] = cl(v * T[q * 3 + 1] * 255); out[j + 2] = cl(v * T[q * 3 + 2] * 255); out[j + 3] = 255; }
  };
  // 0 無地（塗った物の面）: ごくかすかなまだら・ほこり・細い擦り傷
  make(LAYER.plain, 1, (x, y, i) => 0.93 + (n1[i] - 0.5) * 0.06 + (white[i] - 0.5) * 0.02, (S) => { S.stains(6, 6, 16, -0.03, 0.02); S.scratches(10, 6, 20, 0.05); S.pores(30, -0.05, 0.6); });
  // 1 コンクリート: 骨材のつぶ・気泡の穴・細いひび・水のしみ（色が黄ばむ）・型枠の板の跡（横の筋）・雨だれ
  make(LAYER.concrete, 2, (x, y, i) => 0.8 + (n1[i] - 0.5) * 0.22 + (n3[i] - 0.5) * 0.08 + (white[i] - 0.5) * 0.06 + ((y % 32) < 1 ? -0.05 : 0), (S) => {
    S.pores(260, -0.12, 0.7); S.pores(120, 0.06, 0.6); S.cracks(5, 34, -0.22); S.stains(7, 8, 22, -0.1, -0.03, WATER, 0.6); S.streaks(14, 18, 60, -0.08, SOOT, 0.5); S.chips(6, 1.2, 3, 0.07);
  });
  // 2 れんが: 1 枚ごとの焼きむら・目地は引っ込んで暗い・角の欠け・すすの筋・白い粉（白華）・表面の細かい穴
  make(LAYER.brick, 3, (x, y, i) => {
    const row = Math.floor(y / 8), off = (row % 2) * 16, bx = (x + off) % 32, mortar = (y % 8) < 1 || bx < 1;
    if (mortar) return 0.6 + (n3[i] - 0.5) * 0.1 - 0.05;
    const id = (Math.floor((x + off) / 32) + row * 7) % 13, edge = (y % 8) === 1 || (y % 8) === 7 || bx === 1 || bx === 31;
    return 0.82 + (id / 13 - 0.5) * 0.2 + (n2[i] - 0.5) * 0.14 + (white[i] - 0.5) * 0.07 - (edge ? 0.04 : 0);
  }, (S) => { S.pores(220, -0.1, 0.6); S.chips(26, 0.8, 2.2, -0.12); S.streaks(10, 20, 70, -0.1, SOOT, 0.7); S.stains(5, 6, 14, 0.08, 0.14, [1.06, 1.08, 1.1], 0.8); });
  // 3 しっくい・塗った壁: 刷毛のむら・細いひび・補修の跡（少し明るい四角）・下の方の汚れ・はがれ（下地が見える）
  make(LAYER.plaster, 4, (x, y, i) => 0.92 + (n2[i] - 0.5) * 0.06 + (grain[i] - 0.5) * 0.05, (S) => {
    S.cracks(2, 46, -0.13, 0.4); S.stains(5, 12, 26, 0.03, 0.06); S.stains(3, 16, 30, -0.05, -0.02, WATER, 0.5); S.streaks(12, 20, 64, -0.07, DIRT, 0.6); S.chips(10, 1, 3.2, -0.14, PRIMER, 0.6); S.pores(60, -0.05, 0.6);
  });
  // 4 木の床（板）: 板ごとの色・木目・板の継ぎ目・釘の穴・擦り傷・歩いて薄れた所
  make(LAYER.woodfloor, 5, (x, y, i) => {
    const plank = Math.floor(x / 16), seg = Math.floor((y + plank * 37) / 96), edge = (x % 16) < 1 || ((y + plank * 37) % 96) < 1;
    const id = (plank * 5 + seg * 3) % 7, ring = Math.sin((y * 0.35 + n2[i] * 9 + plank * 3)) * 0.5 + 0.5;
    const nail = ((y + plank * 37) % 96 === 4 || (y + plank * 37) % 96 === 92) && (x % 16 === 3 || x % 16 === 12);
    return 0.75 + id * 0.035 + ring * 0.08 + (grain[i] - 0.5) * 0.08 - (edge ? 0.28 : 0) - (nail ? 0.25 : 0);
  }, (S) => { S.scratches(40, 5, 26, 0.08, 0.4, 0); S.stains(5, 10, 24, 0.05, 0.08, GREY, 0.5); S.stains(4, 4, 10, -0.08, -0.04, DIRT, 0.6); });
  // 5 タイル: 目地の汚れ・角の欠け・しみ
  make(LAYER.tile, 6, (x, y, i) => { const g = (x % 32) < 1 || (y % 32) < 1, id = (Math.floor(x / 32) * 3 + Math.floor(y / 32) * 5) % 4; return g ? 0.52 + (n3[i] - 0.5) * 0.1 : 0.9 + id * 0.015 + (n3[i] - 0.5) * 0.05; }, (S) => { S.chips(10, 0.8, 2, -0.15); S.stains(6, 5, 14, -0.06, -0.02, WATER, 0.5); S.scratches(14, 6, 18, 0.05); });
  // 6 カーペット: 毛足・しみ・すり減った通り道
  make(LAYER.carpet, 7, (x, y, i) => 0.8 + (white[i] - 0.5) * 0.18 + (n2[i] - 0.5) * 0.1, (S) => { S.stains(8, 5, 16, -0.12, -0.05, DIRT, 0.7); S.stains(3, 18, 34, 0.04, 0.07); });
  // 7 アスファルト: 骨材（白と黒の粒）・ひび（亀甲）・補修の黒い四角・油のしみ
  make(LAYER.asphalt, 8, (x, y, i) => 0.28 + (white[i] - 0.5) * 0.12 + (n1[i] - 0.5) * 0.1 + (white[i] > 0.97 ? 0.12 : 0), (S) => {
    S.pores(300, 0.07, 0.6); S.pores(200, -0.06, 0.7); S.cracks(7, 40, -0.1, 0.55); S.stains(5, 8, 20, -0.06, -0.03, [0.96, 0.95, 0.98], 0.6);
    for (let k = 0; k < 2; k++) { const x0 = S.R() * N, y0 = S.R() * N, w = 14 + S.R() * 26, h = 10 + S.R() * 20; S.stroke([[x0, y0], [x0 + w, y0], [x0 + w, y0 + h], [x0, y0 + h], [x0, y0]], 0.6, -0.05); for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) S.L[((Math.floor(y0 + yy) % N + N) % N) * N + ((Math.floor(x0 + xx) % N + N) % N)] -= 0.035; }
  });
  // 8 草・9 土（地面は地形の側でも色を混ぜる）: 土は小石と乾いたひび
  make(LAYER.grass, 9, (x, y, i) => n1[i] * 0.5 + n3[i] * 0.3 + white[i] * 0.2);
  make(LAYER.dirt, 10, (x, y, i) => 0.5 + (n1[i] * 0.6 + white[i] * 0.4) * 0.3, (S) => { S.pores(140, 0.08, 0.9); S.pores(140, -0.08, 0.8); S.cracks(4, 20, -0.08); });
  // 10 金属: 圧延・研磨の細い筋・引っかき傷（明るい地の金属）・へこみ（明暗の対）・錆の点と流れ・細かい腐食の穴
  make(LAYER.metal, 11, (x, y, i) => 0.78 + (vnoiseLine(x, y) - 0.5) * 0.08 + (n2[i] - 0.5) * 0.08, (S) => {
    S.scratches(46, 6, 30, 0.12, 0.4); S.scratches(20, 4, 14, -0.08, 0.4);
    for (let k = 0; k < 6; k++) { const x = S.R() * N, y = S.R() * N, r = 3 + S.R() * 5; S.blot(x - r * 0.3, y + r * 0.3, r, 0.05); S.blot(x + r * 0.3, y - r * 0.3, r, -0.06); }
    S.stains(8, 2, 7, -0.08, -0.02, RUST, 0.9); S.streaks(6, 10, 34, -0.04, RUST, 0.6); S.pores(80, -0.08, 0.5);
  });
  // 11 木（家具・板・柵）: 木目・節（暗い輪）・木目にそった割れ・日焼けで灰色がかる・擦り傷
  make(LAYER.wood, 12, (x, y, i) => { const ring = Math.sin(x * 0.25 + n2[i] * 12) * 0.5 + 0.5; return 0.8 + ring * 0.12 + (grain[i] - 0.5) * 0.1; }, (S) => {
    for (let k = 0; k < 3; k++) { const x = S.R() * N, y = S.R() * N; S.blot(x, y, 2.5 + S.R() * 2, -0.22, null, 0, 0.2); S.blot(x, y, 5 + S.R() * 3, -0.06, null, 0, 0.3); }
    for (let k = 0; k < 6; k++) { const x0 = S.R() * N, y0 = S.R() * N, l = 10 + S.R() * 30, pts = []; for (let t = 0; t < l; t++) pts.push([x0 + Math.sin(t * 0.2) * 0.6, y0 + t]); S.stroke(pts, 0.45, -0.2, null, 0, (u) => Math.sin(Math.PI * u)); }
    S.stains(5, 12, 30, 0.03, 0.06, GREY, 0.8); S.scratches(18, 5, 18, 0.07);
  });
  // 12 布（土のうの袋・テント・HESCO の袋）: 粗い織り目・太い糸の筋・土の汚れ（茶色）・すり切れ
  make(LAYER.fabric, 13, (x, y, i) => ((x + y) % 4 < 2 ? 0.03 : -0.03) + ((x % 3 === 0) ? 0.02 : 0) + 0.86 + (n2[i] - 0.5) * 0.1, (S) => {
    S.stains(10, 5, 18, -0.12, -0.04, DIRT, 1.0); S.stains(4, 3, 8, 0.06, 0.1); S.pores(60, -0.06, 0.6); S.streaks(6, 10, 30, -0.05, DIRT, 0.7);
  });
  // 13 天井板: 格子・小さな穴・雨漏りのしみ（黄ばんだ輪）
  make(LAYER.ceiling, 14, (x, y, i) => { const g = (x % 64) < 2 || (y % 64) < 2; return g ? 0.7 : 0.94 + (white[i] - 0.5) * 0.06 - (white[i] > 0.9 ? 0.05 : 0); }, (S) => { for (let k = 0; k < 2; k++) { const x = S.R() * N, y = S.R() * N, r = 8 + S.R() * 10; S.blot(x, y, r, -0.05, WATER, 1.2); S.blot(x, y, r * 0.8, 0.03, null); } });
  // 14 肌: わずかなむら・毛穴
  make(LAYER.skin, 15, (x, y, i) => 0.95 + (n2[i] - 0.5) * 0.06, (S) => { S.pores(140, -0.025, 0.5); S.stains(6, 6, 14, -0.02, 0.02, [1.03, 0.98, 0.97], 0.8); });
  // 15 制服の生地: 綾織りの筋・縫い目・泥のしみ（ひざ・すそに多い形は出せないので散らす）・色あせ・しわ
  make(LAYER.cloth, 16, (x, y, i) => 0.9 + (((x + y) & 3) < 2 ? 0.025 : -0.025) + (n3[i] - 0.5) * 0.08 + ((y % 64) === 0 ? -0.08 : 0), (S) => {
    S.stains(9, 5, 16, -0.1, -0.03, DIRT, 1.1); S.stains(5, 10, 26, 0.04, 0.07, GREY, 0.6);
    for (let k = 0; k < 8; k++) { const x0 = S.R() * N, y0 = S.R() * N, a = (S.R() - 0.5) * 1.2 + Math.PI / 2, l = 8 + S.R() * 20; S.stroke([[x0, y0], [x0 + Math.cos(a) * l, y0 + Math.sin(a) * l]], 1.2, -0.05, null, 0, (u) => Math.sin(Math.PI * u)); }
  });
  // 16 ベニヤ: 木目・板の継ぎ目・しみ・擦り傷・ねじの穴
  make(LAYER.plywood, 17, (x, y, i) => { const g = (x % 64) < 1; return 0.82 + (Math.sin(y * 0.15 + n1[i] * 10) * 0.5 + 0.5) * 0.1 + (grain[i] - 0.5) * 0.08 - (g ? 0.2 : 0); }, (S) => { S.stains(6, 6, 18, -0.08, -0.03, DIRT, 0.7); S.scratches(20, 5, 20, 0.06); S.pores(16, -0.25, 0.7); });
  // 17 歩道（1m の目地）: ひび・ガムの黒い点・しみ・角の欠け・目地の苔
  make(LAYER.sidewalk, 18, (x, y, i) => { const g = (x % 128) < 2 || (y % 64) < 2; return (g ? 0.55 : 0.72) + (n1[i] - 0.5) * 0.12 + (white[i] - 0.5) * 0.05; }, (S) => {
    S.cracks(4, 24, -0.14); S.pores(40, -0.14, 0.9); S.stains(6, 6, 16, -0.07, -0.02, WATER, 0.5); S.chips(8, 1, 2.6, -0.1);
    for (let x = 0; x < N; x++) for (const y of [0, 1, 64, 65]) if (S.R() < 0.5) S.blot(x, y, 1.2, -0.04, MOSS, 1.2, 0.3);
  });
  // 18 ナイロン（装備）: 織りの筋・縫い目・汚れ・すれて毛羽立った明るい所
  make(LAYER.nylon, 19, (x, y, i) => 0.88 + ((y % 6) < 3 ? 0.04 : -0.04) + (white[i] - 0.5) * 0.06 + ((x % 32) === 0 ? -0.06 : 0), (S) => { S.stains(8, 4, 12, -0.1, -0.03, DIRT, 0.9); S.stains(5, 3, 8, 0.06, 0.1); });
  // 19 塗装（車・銃・コンテナ）: 吹きつけのむら・塗装の欠け（下地の明るい所と、錆が出た所）・引っかき傷・ほこりの点・雨だれ
  make(LAYER.paint, 20, (x, y, i) => 0.95 + (n3[i] - 0.5) * 0.05 + (n2[i] - 0.5) * 0.04, (S) => {
    S.chips(26, 0.7, 2.4, 0.1, PRIMER, 0.6); S.chips(10, 0.8, 2.2, -0.1, RUST, 1.0); S.scratches(34, 5, 26, 0.1); S.pores(90, 0.04, 0.5); S.streaks(10, 12, 50, -0.05, DIRT, 0.7); S.stains(6, 8, 20, -0.05, -0.02, DIRT, 0.6);
  });
  // 20 ゴム・樹脂: 細かい肌・擦れて明るい所・細かいひび
  make(LAYER.rubber, 21, (x, y, i) => 0.9 + (white[i] - 0.5) * 0.12, (S) => { S.stains(6, 5, 14, 0.05, 0.1); S.scratches(16, 4, 12, 0.08); S.cracks(2, 12, -0.08); });
  // 21 葉（木）
  make(LAYER.leaves, 22, (x, y, i) => n2[i] * 0.6 + white[i] * 0.4);
  // 22 下見板（住宅の外壁）: 1 枚 16cm。下の縁が張り出して明るく、その下に影。塗装のはがれ・雨だれ・節
  make(LAYER.siding, 23, (x, y, i) => {
    const bh = 128 / 6.25, yy = y % bh, f = yy / bh;
    let v = 0.86 + f * 0.08 + (grain[i] - 0.5) * 0.05 + (n2[i] - 0.5) * 0.04;
    if (f > 0.9) v += 0.06; if (f < 0.08) v -= 0.3;
    return v;
  }, (S) => { S.chips(14, 1, 3.4, -0.12, [0.98, 0.95, 0.9], 0.8); S.streaks(14, 14, 50, -0.08, DIRT, 0.8); S.stains(4, 10, 24, 0.04, 0.06, GREY, 0.6); });
  cutCards(out, N);
  return out;
}

function vnoiseLine(x, y) { return (Math.sin(y * 1.7 + Math.sin(x * 0.05) * 3) * 0.5 + 0.5); }

// ---- 抜きのある板（葉の房・針葉の枝・草の株）。明るさ（灰色）と抜き（a）。抜いた所の色は葉の平均にして、遠くでふちが黒くならないように
function cutCards(out, N) {
  const r = rng(4242);
  const layer = (L, draw) => {
    const lum = new Float32Array(N * N).fill(-1), al = new Float32Array(N * N);
    const dot = (x, y, v, a = 1) => { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= N || y >= N) return; const q = y * N + x; if (a >= al[q]) { lum[q] = v; al[q] = a; } };
    draw(dot);
    let sum = 0, n = 0; for (let q = 0; q < N * N; q++) if (al[q] > 0) { sum += lum[q]; n++; }
    const mean = n ? sum / n : 0.8, k0 = 0.85 / mean;
    const o = L * N * N * 4;
    for (let q = 0; q < N * N; q++) { const v = al[q] > 0 ? Math.min(1, lum[q] * k0) : 0.85; const k = o + q * 4; out[k] = out[k + 1] = out[k + 2] = Math.round(v * 255); out[k + 3] = al[q] > 0 ? 255 : 0; }
  };
  // 葉の房: 丸い範囲に小さな葉（向きと明るさがばらばら）。真ん中ほど込む。細い小枝が数本
  layer(23, (dot) => {
    for (let k = 0; k < 4; k++) { const a = r() * 6.28, L = 30 + r() * 25; for (let t = 0; t < L; t++) dot(64 + Math.cos(a) * t, 64 + Math.sin(a) * t, 0.35); }
    for (let k = 0; k < 330; k++) {
      const a = r() * 6.28, d = Math.pow(r(), 0.7) * 58, cx = 64 + Math.cos(a) * d, cy = 64 + Math.sin(a) * d;
      const ang = r() * 3.14, len = 5 + r() * 6, wid = 2 + r() * 2.2, v = 0.55 + r() * 0.45 - d / 58 * 0.1, ca = Math.cos(ang), sa = Math.sin(ang);
      for (let u = -len; u <= len; u += 0.5) { const w = wid * Math.sqrt(Math.max(0, 1 - (u / len) ** 2)); for (let s2 = -w; s2 <= w; s2 += 0.5) dot(cx + ca * u - sa * s2, cy + sa * u + ca * s2, v * (0.88 + 0.12 * (1 - Math.abs(s2) / Math.max(0.5, w)))); }
    }
  });
  // 針葉の枝（上から見た枝）: 左（幹の側）から右へ伸びる太い枝に、前へ斜めの小枝が並び、小枝のまわりに短い針がびっしり。先ほど細い
  layer(24, (dot) => {
    const stem = (x) => 64 + 6 * (x / 124) * (x / 124);
    for (let x = 0; x < 124; x++) for (let s2 = -1.6; s2 <= 1.6; s2 += 0.5) dot(x, stem(x) + s2, 0.3);
    for (let x0 = 6; x0 < 118; x0 += 7) for (const sd of [-1, 1]) {
      const t0 = x0 / 124, L = (46 - 34 * t0) * (0.8 + r() * 0.35), ang = sd * (0.75 + (r() - 0.5) * 0.25);
      const ca = Math.cos(ang), sa = Math.sin(ang);
      for (let u = 0; u < L; u += 1) {
        const tx = x0 + ca * u, ty = stem(x0) + sa * u;
        dot(tx, ty, 0.34);
        for (let q = 0; q < 3; q++) {
          const na = ang + (r() < 0.5 ? 1 : -1) * (0.6 + r() * 0.7), nl = 4 + r() * 5 * (1 - u / L * 0.5), v = 0.5 + r() * 0.5;
          for (let w = 0.5; w < nl; w += 0.6) dot(tx + Math.cos(na) * w, ty + Math.sin(na) * w, v * (0.8 + 0.2 * w / nl));
        }
      }
    }
  });
  // 草の株: 下の真ん中から上へ、少し曲がった細い葉。根もとは暗く、先は明るい
  layer(25, (dot) => {
    for (let k = 0; k < 34; k++) {
      const x0 = 24 + r() * 80, H = 50 + r() * 74, bend = (r() - 0.5) * 50, w0 = 1.5 + r() * 1.6, v0 = 0.55 + r() * 0.35;
      for (let t = 0; t <= 1; t += 1 / H) {
        const x = x0 + bend * t * t, y = N - 1 - t * H, w = w0 * (1 - t * 0.85);
        for (let s2 = -w; s2 <= w; s2 += 0.5) dot(x + s2, y, v0 * (0.6 + 0.55 * t));
      }
    }
  });
}
