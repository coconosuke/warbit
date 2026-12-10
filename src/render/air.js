// 航空機・物資の箱・落下傘・爆弾・残骸を描く（war/air.js の S.air・S.drops・S.wrecks、S.nades の爆弾）。
//  形はこの作品の物（実在の機体の写しではない）: 輸送機は高翼の 4 発プロペラ機（上へ反った後ろの胴・後ろの扉・脚の張り出し）、
//  攻撃機は直線翼で、後ろの胴の上に 2 発のジェット、尾翼の左右の端に縦の翼。色はつやのない灰緑・灰色、印は描かない
import { MeshBuilder, hex, mulc, mixc, nrm, cross } from './build.js';
import { LAYER } from './textures.js';
import { makeWorldMesh, drawMesh, delMesh } from './renderer.js';
import { AIR, DROP, WRECK, airBasis } from '../war/air.js';

// 先細りの翼（上から見た 4 隅 [x, z]、根もとの厚さ・先の厚さ、y は真ん中の高さ。先は dy 上がる）
function wing(B, rootX, tipX, rLE, rTE, tLE, tTE, y, thR, thT, dy, col, layer = LAYER.metal) {
  const P = (x, z, th, top) => { const k = (x - rootX) / (tipX - rootX || 1), yy = y + dy * k + (top ? th / 2 : -th / 2); return [x, yy, z]; };
  const a = [rootX, rLE], b = [rootX, rTE], c = [tipX, tTE], d = [tipX, tLE];
  const T = [P(a[0], a[1], thR, 1), P(b[0], b[1], thR, 1), P(c[0], c[1], thT, 1), P(d[0], d[1], thT, 1)];
  const Bo = [P(a[0], a[1], thR, 0), P(b[0], b[1], thR, 0), P(c[0], c[1], thT, 0), P(d[0], d[1], thT, 0)];
  const sg = tipX > rootX ? 1 : -1, uv = [0, 0, 1, 0, 1, 1, 0, 1];
  const nT = nrm([0, 1, -dy * sg / Math.abs(tipX - rootX) * 0]);
  if (sg > 0) { B.quad(T[0], T[3], T[2], T[1], nT, uv, layer, col); B.quad(Bo[0], Bo[1], Bo[2], Bo[3], [0, -1, 0], uv, layer, mulc(col, 0.85)); }
  else { B.quad(T[0], T[1], T[2], T[3], nT, uv, layer, col); B.quad(Bo[0], Bo[3], Bo[2], Bo[1], [0, -1, 0], uv, layer, mulc(col, 0.85)); }
  // 前縁（丸めの代わりに 2 面）・後縁・先端
  const edge = (p0, p1, q1, q0, n) => B.quad(p0, p1, q1, q0, n, uv, layer, col);
  const fz = [0, 0, 1], bz = [0, 0, -1];
  if (sg > 0) { edge(T[3], T[0], Bo[0], Bo[3], fz); edge(T[1], T[2], Bo[2], Bo[1], bz); edge(T[2], T[3], Bo[3], Bo[2], [1, 0, 0]); }
  else { edge(T[0], T[3], Bo[3], Bo[0], fz); edge(T[2], T[1], Bo[1], Bo[2], bz); edge(T[3], T[2], Bo[2], Bo[3], [-1, 0, 0]); }
}
// 縦の翼（尾翼）: 根もと z0..z1（y0）、先 z2..z3（y1）、厚さ th、x の位置
function fin(B, x, y0, y1, z0, z1, z2, z3, th, col) {
  const L = [[x + th / 2, y0, z1], [x + th / 2, y0, z0], [x + th / 2, y1, z2], [x + th / 2, y1, z3]];
  const R = L.map(p => [x - th / 2, p[1], p[2]]), uv = [0, 0, 1, 0, 1, 1, 0, 1];
  B.quad(L[0], L[3], L[2], L[1], [1, 0, 0], uv, LAYER.metal, col);
  B.quad(R[0], R[1], R[2], R[3], [-1, 0, 0], uv, LAYER.metal, mulc(col, 0.9));
  B.quad(L[3], L[0], R[0], R[3], [0, 0, 1], uv, LAYER.metal, col);
  B.quad(L[1], L[2], R[2], R[1], [0, 0, -1], uv, LAYER.metal, col);
  B.quad(L[2], L[3], R[3], R[2], [0, 1, 0], uv, LAYER.metal, col);
}
// 胴（z にそった断面の並び: [z, y, 半径, 平たさ]）
function fuselage(B, rows, seg, col) {
  const pts = rows.map(r => [0, r[1], r[0]]), rad = rows.map(r => r[2]);
  B.sweep(pts, rad, seg, LAYER.metal, col, { caps: true, flat: rows[2] ? rows[2][3] || 0 : 0, up: [1, 0, 0], rot: Math.PI / seg });
}

function buildCargo() {
  const B = new MeshBuilder(), body = hex('#5c6354'), under = hex('#6f7468'), dark = hex('#2b2d2a'), glass = hex('#1c2326'), black = hex('#1e1f1e');
  // 胴: 前は丸い鼻、後ろは上へ反って細くなる（後ろの扉の所）
  fuselage(B, [[14.6, -0.85, 0.35], [14.1, -0.6, 1.05], [13.2, -0.35, 1.6], [11.6, -0.15, 1.95], [9, -0.1, 2.05], [-6, -0.1, 2.05], [-9.5, 0.05, 1.95], [-12, 0.55, 1.6], [-14.2, 1.15, 1.1], [-16.2, 1.65, 0.5]], 12, body);
  // 腹の脚の張り出し（左右）
  for (const sx of [1, -1]) B.bbox(sx > 0 ? 1.55 : -2.5, -2.0, -3.4, sx > 0 ? 2.5 : -1.55, -0.6, 3.2, 0.25, LAYER.metal, under);
  // 操縦室の窓（鼻の上に横長の帯・横の小窓）
  B.bbox(-1.05, 0.55, 12.3, 1.05, 1.15, 13.25, 0.12, LAYER.plain, glass);
  for (const sx of [1, -1]) B.box(sx > 0 ? 1.55 : -1.72, 0.25, 11.5, sx > 0 ? 1.72 : -1.55, 0.75, 12.4, LAYER.plain, glass);
  // 横の扉・窓の列（胴の横に薄い枠）
  for (const sx of [1, -1]) for (let k = 0; k < 6; k++) B.box(sx > 0 ? 2.0 : -2.08, 0.35, 6 - k * 2.4, sx > 0 ? 2.08 : -2.0, 0.65, 6.35 - k * 2.4, LAYER.plain, glass);
  // 後ろの扉の継ぎ目（暗い線）
  B.box(-1.4, 0.2, -12.4, 1.4, 0.3, -12.3, LAYER.plain, dark);
  // 主翼（高翼。胴の上）と、胴とのつなぎ
  wing(B, 1.6, 20.2, 2.7, -2.3, 1.7, -0.8, 2.2, 0.6, 0.26, 0.45, body);
  wing(B, -1.6, -20.2, 2.7, -2.3, 1.7, -0.8, 2.2, 0.6, 0.26, 0.45, body);
  B.bbox(-1.8, 1.6, -2.6, 1.8, 2.5, 2.9, 0.3, LAYER.metal, body);
  // エンジン（翼の下の筒）
  for (const cx of [5.4, -5.4, 10.7, -10.7]) {
    const y = 1.55, k = Math.abs(cx) > 8 ? 0.92 : 1;
    B.sweep([[cx, y, 4.6], [cx, y, 4.1], [cx, y + 0.05, 2.4], [cx, y + 0.2, -0.6], [cx, y + 0.35, -1.6]], [0.32 * k, 0.6 * k, 0.66 * k, 0.55 * k, 0.3 * k], 10, LAYER.metal, body, { caps: true });
    B.cyl(cx, 4.75, y - 0.25, y + 0.25, 0.25, 0.08, 8, LAYER.metal, black); // 回転の中心（スピナーは前向きの円すいの代わり）
  }
  // 尾翼: 水平（左右）と縦
  wing(B, 0.5, 7.8, -13.4, -16.6, -15.2, -16.7, 2.45, 0.32, 0.16, 0.12, body);
  wing(B, -0.5, -7.8, -13.4, -16.6, -15.2, -16.7, 2.45, 0.32, 0.16, 0.12, body);
  fin(B, 0, 2.0, 9.7, -11.2, -16.6, -14.2, -16.9, 0.34, body);
  return B;
}
// プロペラ（羽根 4 枚。回す）
function buildProp() {
  const B = new MeshBuilder(), c = hex('#232423');
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI / 2, ca = Math.cos(a), sa = Math.sin(a), w = 0.13, L = 2.05;
    const p0 = [ca * 0.2 - sa * w, sa * 0.2 + ca * w, 0], p1 = [ca * L - sa * w * 0.6, sa * L + ca * w * 0.6, -0.03], p2 = [ca * L + sa * w * 0.6, sa * L - ca * w * 0.6, 0.03], p3 = [ca * 0.2 + sa * w, sa * 0.2 - ca * w, 0];
    B.quad(p0, p1, p2, p3, [0, 0, 1], [0, 0, 1, 0, 1, 1, 0, 1], LAYER.plain, c);
    B.quad(p3, p2, p1, p0, [0, 0, -1], [0, 0, 1, 0, 1, 1, 0, 1], LAYER.plain, c);
  }
  return B;
}
function buildAttack(bombs) {
  const B = new MeshBuilder(), body = hex('#676e72'), dark = hex('#2a2c2d'), glass = hex('#202a2e'), bombC = hex('#4f5446');
  fuselage(B, [[7.95, -0.05, 0.12], [7.2, 0, 0.45], [5.8, 0.05, 0.8], [3.5, 0.05, 0.95], [-2, 0.05, 0.95], [-5.5, 0.15, 0.7], [-7.6, 0.3, 0.35]], 10, body);
  // 操縦席の覆い（泡のような形）
  B.sweep([[0, 0.75, 6.1], [0, 0.95, 5.4], [0, 1.05, 4.4], [0, 0.95, 3.4], [0, 0.75, 2.9]], [0.1, 0.42, 0.5, 0.42, 0.12], 10, LAYER.plain, glass, { caps: true });
  // 主翼（低い所の直線翼）
  wing(B, 0.8, 8.8, 2.0, -1.7, 1.3, -0.9, -0.35, 0.42, 0.18, 0.18, body);
  wing(B, -0.8, -8.8, 2.0, -1.7, 1.3, -0.9, -0.35, 0.42, 0.18, 0.18, body);
  // ジェット（後ろの胴の上、左右）
  for (const cx of [1.55, -1.55]) {
    B.sweep([[cx, 1.25, -1.9], [cx, 1.25, -2.2], [cx, 1.25, -4.4], [cx, 1.25, -5.4]], [0.55, 0.64, 0.6, 0.48], 12, LAYER.metal, body, { caps: true });
    B.cyl(cx, -1.88, 0.9, 1.6, 0.5, 0.5, 10, LAYER.plain, dark, { capT: false });
    B.tube([cx * 0.6, 0.85, -3.6], [cx, 1.0, -3.6], 0.12, 0.12, 6, LAYER.metal, body);
  }
  // 尾翼: 水平と、左右の端の縦の翼
  wing(B, 0.3, 3.3, -6.7, -8.6, -7.3, -8.7, 0.62, 0.22, 0.12, 0.05, body);
  wing(B, -0.3, -3.3, -6.7, -8.6, -7.3, -8.7, 0.62, 0.22, 0.12, 0.05, body);
  for (const cx of [3.0, -3.0]) fin(B, cx, 0.3, 2.7, -6.8, -8.65, -7.6, -8.8, 0.16, body);
  // 翼の下の爆弾（落とす前だけ。左右 2 発ずつ）
  if (bombs) for (const cx of [2.8, -2.8, 4.4, -4.4]) { bombMesh(B, cx, -0.95, 0.4, bombC); B.box(cx - 0.05, -0.75, -0.2, cx + 0.05, -0.55, 0.9, LAYER.metal, dark); }
  return B;
}
// 250kg 爆弾（長さ 2.2m・太さ 0.27m、後ろに十字の羽根）
function bombMesh(B, cx, cy, cz, col) {
  B.sweep([[cx, cy, cz + 1.1], [cx, cy, cz + 0.85], [cx, cy, cz + 0.3], [cx, cy, cz - 0.55], [cx, cy, cz - 1.1]], [0.04, 0.12, 0.137, 0.12, 0.05], 8, LAYER.metal, col, { caps: true });
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4, ca = Math.cos(a), sa = Math.sin(a); B.quad([cx + ca * 0.05, cy + sa * 0.05, cz - 0.7], [cx + ca * 0.26, cy + sa * 0.26, cz - 0.95], [cx + ca * 0.26, cy + sa * 0.26, cz - 1.12], [cx + ca * 0.05, cy + sa * 0.05, cz - 1.12], nrm([-sa, ca, 0]), [0, 0, 1, 0, 1, 1, 0, 1], LAYER.metal, col); B.quad([cx + ca * 0.05, cy + sa * 0.05, cz - 1.12], [cx + ca * 0.26, cy + sa * 0.26, cz - 1.12], [cx + ca * 0.26, cy + sa * 0.26, cz - 0.95], [cx + ca * 0.05, cy + sa * 0.05, cz - 0.7], nrm([sa, -ca, 0]), [0, 0, 1, 0, 1, 1, 0, 1], LAYER.metal, col); }
}
// 物資の箱: パレット・合板の箱（板の継ぎ目）・締め帯・上の吊り具
function buildCrate() {
  const B = new MeshBuilder(), h = DROP.w / 2, wood = hex('#6b6247'), ply = hex('#5d6248'), strap = hex('#2f3126'), pal = hex('#7a6a4c');
  for (const z of [-h + 0.08, 0, h - 0.08]) B.box(-h, 0, z - 0.06, h, 0.12, z + 0.06, LAYER.wood, pal);
  B.box(-h, 0.12, -h, h, 0.16, h, LAYER.wood, pal);
  B.bbox(-h + 0.03, 0.16, -h + 0.03, h - 0.03, DROP.h - 0.02, h - 0.03, 0.03, LAYER.plywood, ply);
  for (const y of [0.45, 0.85]) B.box(-h + 0.01, y, -h + 0.01, h - 0.01, y + 0.012, h - 0.01, LAYER.plain, mulc(ply, 0.7));
  for (const x of [-0.35, 0.35]) { B.box(x - 0.025, 0.14, -h - 0.004, x + 0.025, DROP.h + 0.004, h + 0.004, LAYER.plain, strap); }
  for (const z of [-0.35, 0.35]) B.box(-h - 0.004, 0.14, z - 0.025, h + 0.004, DROP.h + 0.006, z + 0.025, LAYER.plain, strap);
  B.box(-0.1, DROP.h, -0.1, 0.1, DROP.h + 0.08, 0.1, LAYER.metal, strap);
  // 横の印（白い帯の札）
  B.box(-0.3, 0.55, -h - 0.006, 0.3, 0.75, -h, LAYER.plain, hex('#c9c6b5'));
  return B;
}
// 落下傘（直径 11m の丸い傘。布は 2 色の継ぎ合わせ・縁から吊り索が箱の上へ）: 原点は箱の上の吊り具、傘の頂は上 13m
function buildChute() {
  const B = new MeshBuilder(), cA = hex('#59603f'), cB = hex('#6e6a4e'), line = hex('#3a3a32');
  const R = 5.5, H = 3.2, top = 13.2, N = 16, rings = 6;
  const P = (k, j) => { const a = k / N * Math.PI * 2, t = j / rings, rr = R * Math.sin(t * Math.PI / 2) * (1 + 0.04 * Math.sin(a * 8)), y = top - H * (1 - Math.cos(t * Math.PI / 2)); return [Math.cos(a) * rr, y, Math.sin(a) * rr]; };
  for (let k = 0; k < N; k++) for (let j = 0; j < rings; j++) {
    const p0 = P(k, j), p1 = P(k + 1, j), p2 = P(k + 1, j + 1), p3 = P(k, j + 1), col = k % 2 ? cA : cB;
    const n = nrm(cross([p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]], [p1[0] - p3[0], p1[1] - p3[1], p1[2] - p3[2]]));
    B.quad(p0, p3, p2, p1, [-n[0], -n[1], -n[2]], [0, 0, 1, 0, 1, 1, 0, 1], LAYER.nylon, col);
    B.quad(p0, p1, p2, p3, n, [0, 0, 1, 0, 1, 1, 0, 1], LAYER.nylon, mulc(col, 0.7));
  }
  for (let k = 0; k < N; k += 2) { const p = P(k, rings); B.tube([0, 0.05, 0], p, 0.012, 0.012, 3, LAYER.plain, line); }
  return B;
}
// 残骸（焦げた胴の前後・折れた翼）
function buildWreck(k) {
  const B = new MeshBuilder(), soot = hex('#262321'), burnt = hex('#3b3530'), metal = hex('#5a5753');
  const big = k === 'cargo', L = big ? 12 : 6.5, R = big ? 1.9 : 0.85;
  B.sweep([[0, R * 0.7, 0.5], [0, R * 0.8, L * 0.5], [0, R * 0.7, L]], [R * 0.95, R, R * 0.7], 10, LAYER.metal, soot, { caps: true, flat: 0.25 });
  B.sweep([[0.4, R * 0.6, -1.2], [0.6, R * 0.7, -L * 0.55], [1.2, R * 0.9, -L]], [R * 0.9, R * 0.85, R * 0.5], 10, LAYER.metal, burnt, { caps: true, flat: 0.3 });
  wing(B, R * 0.8, R * 0.8 + (big ? 14 : 7), 1.5, -1.5, 0.8, -0.7, R * 0.35, 0.45, 0.2, -0.3, burnt);
  for (let i = 0; i < 10; i++) { const z = (i - 5) * L * 0.18, x = ((i * 37) % 7 - 3) * R * 0.5; B.box(x - 0.3, 0, z - 0.4, x + 0.3, 0.25 + (i % 3) * 0.15, z + 0.4, LAYER.metal, i % 2 ? metal : soot); }
  return B;
}

export class AirRender {
  constructor(r) {
    this.r = r; this.gl = r.gl; this.M = new Float32Array(16);
    const mk = (B) => makeWorldMesh(this.gl, B);
    this.cargo = mk(buildCargo()); this.prop = mk(buildProp());
    this.attack = mk(buildAttack(true)); this.attack0 = mk(buildAttack(false));
    { const B = new MeshBuilder(); bombMesh(B, 0, 0, 0, hex('#4f5446')); this.bomb = mk(B); }
    this.crate = mk(buildCrate()); this.chute = mk(buildChute());
    this.wreckC = mk(buildWreck('cargo')); this.wreckA = mk(buildWreck('attack'));
    this.S = null; this._fxT = 0;
    this._off = [r.hook('opaque', (rr, f) => this.draw(f)), r.hook('shadow', () => this.drawShadow())];
  }
  setState(S) { this.S = S; }
  dispose() {
    for (const f of this._off || []) f(); this._off = [];
    for (const k of ['cargo', 'prop', 'attack', 'attack0', 'bomb', 'crate', 'chute', 'wreckC', 'wreckA']) { try { delMesh(this.gl, this[k]); } catch (e) { /* なし */ } this[k] = null; }
    this.S = null;
  }
  // 影: 箱と残骸（近くだけ。機体は高く飛んでいて影の地図の外）
  drawShadow() {
    const S = this.S; if (!S || !((S.drops && S.drops.length) || (S.wrecks && S.wrecks.length))) return;
    const r = this.r, gl = this.gl, P = r.P.shadow;
    gl.useProgram(P.p); gl.uniformMatrix4fv(P.u.uVP, false, r.shVP);
    const keep = S.air; S.air = []; const keepN = S.nades; S.nades = [];
    try { this.draw(null, P); } finally { S.air = keep; S.nades = keepN; }
    const M = this.M; M.fill(0); M[0] = M[5] = M[10] = M[15] = 1; gl.uniformMatrix4fv(P.u.uModel, false, M);
  }
  // 機体の行列（左・上・前の向き × 大きさ）
  _set(P, L, U, F, x, y, z, s = 1) {
    const M = this.M;
    M[0] = L[0] * s; M[1] = L[1] * s; M[2] = L[2] * s; M[3] = 0;
    M[4] = U[0] * s; M[5] = U[1] * s; M[6] = U[2] * s; M[7] = 0;
    M[8] = F[0] * s; M[9] = F[1] * s; M[10] = F[2] * s; M[11] = 0;
    M[12] = x; M[13] = y; M[14] = z; M[15] = 1;
    this.gl.uniformMatrix4fv(P.u.uModel, false, M);
  }
  draw(f, shadow) {
    const S = this.S; if (!S) return;
    const A = S.air || [], D = S.drops || [], W = S.wrecks || [], N = (S.nades || []).filter(n => n.type === 'bomb');
    if (!A.length && !D.length && !W.length && !N.length) return;
    const r = this.r, gl = this.gl, P = shadow || r.P.world;
    if (!shadow) { r._bindLight(P, f); gl.uniformMatrix4fv(P.u.uVP, false, r.vp); if (P.u.uRoomOverride) gl.uniform1f(P.u.uRoomOverride, 1); gl.uniform3f(P.u.uTint, 1, 1, 1); }
    const now = performance.now() / 1000;
    for (const p of A) {
      const [L, U, F] = airBasis(p, [0, 0, 0], [0, 0, 0], [0, 0, 0]);
      this._set(P, L, U, F, p.x, p.y, p.z);
      if (p.k === 'cargo') {
        drawMesh(gl, this.cargo);
        // プロペラ（回る。落ちる時はゆっくり）
        const spin = now * (p.st === 'fall' ? 2 : 7.3) * Math.PI * 2;
        for (const cx of [5.4, -5.4, 10.7, -10.7]) {
          const c = Math.cos(spin + cx), s = Math.sin(spin + cx), M = this.M;
          // 回り（機体の前の向きを軸に）: 左右・上の向きを回す
          const Lx = [L[0] * c + U[0] * s, L[1] * c + U[1] * s, L[2] * c + U[2] * s], Ux = [U[0] * c - L[0] * s, U[1] * c - L[1] * s, U[2] * c - L[2] * s];
          const ox = p.x + L[0] * cx + U[0] * 1.55 + F[0] * 4.85, oy = p.y + L[1] * cx + U[1] * 1.55 + F[1] * 4.85, oz = p.z + L[2] * cx + U[2] * 1.55 + F[2] * 4.85;
          this._set(P, Lx, Ux, F, ox, oy, oz); drawMesh(gl, this.prop);
        }
      } else drawMesh(gl, p.bombs > 0 ? this.attack : this.attack0);
    }
    for (const n of N) {
      const sp = Math.hypot(n.vx, n.vy, n.vz) || 1, F = [n.vx / sp, n.vy / sp, n.vz / sp], up0 = Math.abs(F[1]) < 0.95 ? [0, 1, 0] : [1, 0, 0];
      const Lv = nrm(cross(up0, F)), Uv = cross(F, Lv);
      this._set(P, Lv, Uv, F, n.x, n.y, n.z); drawMesh(gl, this.bomb);
    }
    for (const q of D) {
      if (q.st === 'gone') continue;
      const c = Math.cos(q.yaw || 0), s = Math.sin(q.yaw || 0), sw = q.sw || 0;
      // 箱（落ちる間は少し揺れる）
      const L = [c, 0, -s], F = [s, 0, c], U = [0, 1, 0];
      const Ls = [L[0], Math.sin(sw), L[2]], Us = [-Math.sin(sw) * c, Math.cos(sw), Math.sin(sw) * s];
      this._set(P, q.st === 'fall' ? Ls : L, q.st === 'fall' ? Us : U, F, q.x, q.y, q.z); drawMesh(gl, this.crate);
      // 落下傘: 開く間は細く伸び、開ききると丸い傘。着いたら横にしぼんで倒れる（20 秒）
      if (shadow) continue;
      if (q.st === 'fall' && q.t > DROP.open * 0.6) {
        const op = Math.min(1, (q.t - DROP.open * 0.6) / (DROP.openT + 0.3)), sx = 0.15 + 0.85 * op * op, sy = 1.25 - 0.25 * op;
        const M = this.M; this._set(P, [L[0] * sx, 0, L[2] * sx], [0, sy, 0], [F[0] * sx, 0, F[2] * sx], q.x, q.y + DROP.h + 0.08, q.z);
        drawMesh(gl, this.chute);
      } else if (q.st === 'land' && (S.t - q.lt) * S.dt < 20) {
        const k = Math.min(1, (S.t - q.lt) * S.dt / 2.5), sy = 1 - 0.97 * k, off = 6 * k;
        this._set(P, [L[0], 0, L[2]], [0, sy, 0], F, q.x + L[0] * off, q.y + 0.05 + (1 - k) * DROP.h, q.z + L[2] * off);
        drawMesh(gl, this.chute);
      }
    }
    for (const w of W) {
      const c = Math.cos(w.yaw), s = Math.sin(w.yaw);
      this._set(P, [c, 0, -s], [0, 1, 0], [s, 0, c], w.x, w.y - 0.4, w.z); drawMesh(gl, w.k === 'cargo' ? this.wreckC : this.wreckA);
    }
    if (!shadow) { const M = this.M; M.fill(0); M[0] = M[5] = M[10] = M[15] = 1; gl.uniformMatrix4fv(P.u.uModel, false, M); if (P.u.uRoomOverride) gl.uniform1f(P.u.uRoomOverride, -1); }
  }
  // 火と煙（毎こま。粒を少しずつ足す）: 撃たれたエンジン・落ちる機体の火と煙の尾・残骸の火（90 秒）と煙（3 分）
  fx(fx, dt, cam) {
    const S = this.S; if (!S || !fx) return;
    this._fxT += dt; if (this._fxT < 1 / 20) return; const k = this._fxT; this._fxT = 0;
    for (const p of S.air || []) {
      if (!(p.fire > 0.05)) continue;
      const [L, U, F] = airBasis(p, [0, 0, 0], [0, 0, 0], [0, 0, 0]);
      const ex = p.k === 'cargo' ? [5.4, -10.7] : [1.55];
      for (const cx of ex) {
        const x = p.x + L[0] * cx - F[0] * 2, y = p.y + L[1] * cx + U[1] * 1.4 - F[1] * 2, z = p.z + L[2] * cx - F[2] * 2;
        // 速く動くので、前のこまからの間に何粒か並べる（煙の尾が途切れて点の列にならないように）
        const n = p.st === 'fall' ? 4 : 2, vx = p.dx * p.v, vy = p.vy || 0, vz = p.dz * p.v;
        for (let j = 0; j < n; j++) {
          const b = j / n * k, xx = x - vx * b, yy = y - vy * b, zz = z - vz * b;
          if (p.fire > 0.4 || p.st === 'fall') fx.flame(xx, yy, zz, p.st === 'fall' ? 2.2 : 1.2);
          fx.smoke(xx, yy, zz, p.st === 'fall' ? 3.4 : 2, [0.1, 0.095, 0.09], 0.55 * Math.min(1, p.fire), p.st === 'fall' ? 10 : 6);
        }
      }
    }
    for (const w of S.wrecks || []) {
      const age = (S.t - w.t) * S.dt; if (age > WRECK.smoke || Math.hypot(w.x - cam[0], w.z - cam[2]) > 700) continue;
      const big = w.k === 'cargo';
      if (age < WRECK.fire) for (let i = 0; i < (big ? 3 : 2); i++) fx.flame(w.x + fx.rs(big ? 6 : 3), w.y + 0.6, w.z + fx.rs(big ? 6 : 3), (big ? 2.4 : 1.4) * (1 - age / WRECK.fire * 0.6));
      if (fx.rnd() < 0.7) fx.smoke(w.x + fx.rs(4), w.y + 2 + fx.rnd() * 3, w.z + fx.rs(4), big ? 3.2 : 2, age < WRECK.fire ? [0.09, 0.085, 0.08] : [0.32, 0.31, 0.3], 0.5 * (1 - age / WRECK.smoke), 14);
    }
  }
}
