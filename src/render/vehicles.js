// 乗り物の形と描き方（12-04）。この作品の形（実物の大きさ・つくりに合わせた箱と押し出し。ロゴ・記号なし）
//  HUMVEE: 低く幅広い。平たいボンネット・ほぼ立った前の窓・4 枚の扉の窓・後ろは荷台（低い囲いと後ろ向きの腰かけ）
//  ガスタイガー: 背が高い箱。前へ下がるボンネット・寝た前の窓・小さい横の窓・縦の格子・丸い前照灯
//  車の向き: +z 前・+x 左・y は地面から（src/war/vehicles.js と同じ）。車輪は別の形で、回る・前は切れる
import { MeshBuilder, hex } from './build.js';
import { LAYER } from './textures.js';
import { makeWorldMesh, drawMesh, delMesh } from './renderer.js';
import { VEH, vehRot } from '../war/vehicles.js';

const GLASS = '#252c31', DARK = '#26282a', TIRE = '#1c1d1e', LAMP = '#e9e2c4', TAIL = '#8a1f18';

function bodyHumvee(B, col, dk) {
  const P = hex(col), D = hex(dk), K = hex(DARK), G = hex(GLASS);
  // 下回り（枠）
  B.box(-1.02, 0.6, -2.42, 1.02, 0.8, 2.42, LAYER.metal, K);
  // ボンネットと車室の下（横から見た形を押し出す）
  B.prismX([[-1.38, 0.78], [2.45, 0.78], [2.45, 1.02], [2.36, 1.12], [0.85, 1.24], [-1.38, 1.26]], -1.1, 1.1, LAYER.paint, P, { bevel: 0.03 });
  // 車室の上: 前の窓・横の窓（ガラス）・後ろの壁
  B.prismX([[-1.38, 1.26], [0.8, 1.26], [0.7, 1.84], [-1.34, 1.86]], -1.04, 1.04, LAYER.paint, P, { edgeCols: [P, G, P, P], capCol: G });
  // 屋根
  B.bbox(-1.08, 1.84, -1.42, 1.08, 1.93, 0.88, 0.03, LAYER.paint, P);
  // 柱（前・真ん中・後ろ）と窓の枠
  for (const sx of [1, -1]) {
    const x0 = sx > 0 ? 1.03 : -1.065, x1 = sx > 0 ? 1.065 : -1.03;
    for (const [z0, z1] of [[0.64, 0.8], [-0.44, -0.3], [-1.38, -1.22]]) B.box(x0, 1.25, z0, x1, 1.85, z1, LAYER.paint, P);
    B.box(x0, 1.25, -1.38, x1, 1.32, 0.8, LAYER.paint, P);
    // 扉の合わせ目（細い暗い線）・取っ手
    const xs = sx > 0 ? 1.102 : -1.102, xs1 = sx > 0 ? 1.108 : -1.108;
    for (const z of [0.78, -0.37, -1.36]) B.box(Math.min(xs, xs1), 0.84, z - 0.008, Math.max(xs, xs1), 1.25, z + 0.008, LAYER.metal, K);
    for (const z of [0.2, -0.95]) B.box(Math.min(xs, xs1) - (sx > 0 ? 0 : 0.01), 1.08, z - 0.08, Math.max(xs, xs1) + (sx > 0 ? 0.01 : 0), 1.11, z + 0.08, LAYER.metal, K);
    // 車輪の囲い（暗い）
    for (const z of [1.65, -1.65]) B.box(sx > 0 ? 1.0 : -1.112, 0.6, z - 0.56, sx > 0 ? 1.112 : -1.0, 0.98, z + 0.56, LAYER.metal, hex('#1a1b1c'));
    // 鏡
    B.box(sx * 1.1 - 0.02, 1.36, 0.68, sx * 1.1 + 0.02, 1.4, 0.72, LAYER.metal, K);
    B.box(sx > 0 ? 1.12 : -1.26, 1.36, 0.66, sx > 0 ? 1.26 : -1.12, 1.56, 0.7, LAYER.metal, K);
  }
  // 荷台: 床・低い囲い・後ろの戸・腰かけ（背は車室の側）
  B.box(-1.0, 0.76, -2.4, 1.0, 0.8, -1.38, LAYER.metal, D);
  for (const sx of [1, -1]) B.bbox(sx > 0 ? 0.98 : -1.1, 0.78, -2.45, sx > 0 ? 1.1 : -0.98, 1.24, -1.38, 0.02, LAYER.paint, P);
  B.bbox(-1.0, 0.78, -2.45, 1.0, 1.18, -2.36, 0.02, LAYER.paint, P);
  B.box(-0.9, 0.8, -2.12, 0.9, 1.18, -1.76, LAYER.fabric, hex('#3b3a30'));
  B.box(-0.9, 1.18, -1.8, 0.9, 1.6, -1.72, LAYER.fabric, hex('#3b3a30'));
  // 前: 格子・前照灯・バンパー・けん引のかぎ
  B.box(-0.62, 0.82, 2.45, 0.62, 1.02, 2.47, LAYER.metal, K);
  for (let k = -5; k <= 5; k++) B.box(k * 0.1 - 0.015, 0.83, 2.465, k * 0.1 + 0.015, 1.01, 2.475, LAYER.metal, D);
  for (const sx of [1, -1]) B.box(sx * 0.82 - 0.09, 0.9, 2.44, sx * 0.82 + 0.09, 1.0, 2.47, LAYER.plain, hex(LAMP));
  B.box(-1.05, 0.56, 2.42, 1.05, 0.72, 2.6, LAYER.metal, K);
  for (const sx of [1, -1]) B.box(sx * 0.55 - 0.05, 0.6, 2.6, sx * 0.55 + 0.05, 0.7, 2.66, LAYER.metal, K);
  // ボンネットの点検口の線・空気の口
  B.box(-0.58, 1.215, 1.0, 0.58, 1.23, 2.1, LAYER.paint, D);
  // 後ろ: バンパー・尾灯
  B.box(-1.05, 0.58, -2.58, 1.05, 0.72, -2.42, LAYER.metal, K);
  for (const sx of [1, -1]) B.box(sx * 0.92 - 0.07, 0.95, -2.47, sx * 0.92 + 0.07, 1.08, -2.44, LAYER.plain, hex(TAIL));
  // 無線のアンテナ（後ろの角）
  B.tube([0.98, 1.24, -1.52], [0.98, 3.3, -1.62], 0.012, 0.006, 5, LAYER.metal, K);
}
function bodyTigr(B, col, dk) {
  const P = hex(col), D = hex(dk), K = hex(DARK), G = hex(GLASS);
  B.box(-1.08, 0.64, -2.62, 1.08, 0.84, 2.62, LAYER.metal, K);
  B.prismX([[-1.5, 0.82], [2.65, 0.82], [2.65, 1.14], [2.48, 1.36], [1.0, 1.44], [-1.5, 1.46]], -1.15, 1.15, LAYER.paint, P, { bevel: 0.05 });
  // 車室: 寝た前の窓。横は鉄板に小さい窓
  B.prismX([[-1.5, 1.46], [0.98, 1.44], [0.62, 2.04], [-1.46, 2.08]], -1.12, 1.12, LAYER.paint, P, { edgeCols: [P, G, P, P], bevel: 0.03 });
  B.bbox(-1.14, 2.04, -1.54, 1.14, 2.15, 0.7, 0.04, LAYER.paint, P);
  for (const sx of [1, -1]) {
    const xa = sx > 0 ? 1.118 : -1.128, xb = sx > 0 ? 1.128 : -1.118;
    for (const [z0, z1] of [[0.12, 0.72], [-1.0, -0.2]]) B.box(xa, 1.58, z0, xb, 1.9, z1, LAYER.plain, G);
    for (const z of [0.9, -0.08, -1.2]) B.box(Math.min(xa, xb) + (sx > 0 ? 0.03 : -0.02), 0.86, z - 0.008, Math.max(xa, xb) + (sx > 0 ? 0.03 : -0.02), 2.0, z + 0.008, LAYER.metal, K);
    for (const z of [1.7, -1.6]) B.box(sx > 0 ? 1.04 : -1.17, 0.62, z - 0.6, sx > 0 ? 1.17 : -1.04, 1.06, z + 0.6, LAYER.metal, hex('#1a1b1c'));
    B.box(sx > 0 ? 1.15 : -1.3, 1.5, 0.82, sx > 0 ? 1.3 : -1.15, 1.72, 0.86, LAYER.metal, K);
    // 横の踏み板
    B.box(sx > 0 ? 1.0 : -1.22, 0.7, -1.3, sx > 0 ? 1.22 : -1.0, 0.76, 0.95, LAYER.metal, K);
  }
  // 荷台
  B.box(-1.05, 0.8, -2.6, 1.05, 0.84, -1.5, LAYER.metal, D);
  for (const sx of [1, -1]) B.bbox(sx > 0 ? 1.03 : -1.15, 0.82, -2.65, sx > 0 ? 1.15 : -1.03, 1.3, -1.5, 0.02, LAYER.paint, P);
  B.bbox(-1.05, 0.82, -2.65, 1.05, 1.22, -2.56, 0.02, LAYER.paint, P);
  B.box(-0.92, 0.84, -2.27, 0.92, 1.22, -1.9, LAYER.fabric, hex('#35392c'));
  B.box(-0.92, 1.22, -1.94, 0.92, 1.66, -1.86, LAYER.fabric, hex('#35392c'));
  // 前: 縦の格子・丸い前照灯・高いバンパー
  B.box(-0.6, 0.9, 2.64, 0.6, 1.12, 2.66, LAYER.metal, K);
  for (let k = -6; k <= 6; k++) B.box(k * 0.09 - 0.02, 0.9, 2.66, k * 0.09 + 0.02, 1.12, 2.68, LAYER.metal, D);
  for (const sx of [1, -1]) { B.tube([sx * 0.86, 1.02, 2.6], [sx * 0.86, 1.02, 2.68], 0.09, 0.09, 10, LAYER.metal, K); B.tube([sx * 0.86, 1.02, 2.68], [sx * 0.86, 1.02, 2.69], 0.075, 0.075, 10, LAYER.plain, hex(LAMP)); }
  B.box(-1.12, 0.62, 2.6, 1.12, 0.8, 2.8, LAYER.metal, K);
  B.box(-0.7, 1.43, 1.2, 0.7, 1.46, 2.3, LAYER.paint, D);
  B.box(-1.1, 0.62, -2.78, 1.1, 0.78, -2.62, LAYER.metal, K);
  for (const sx of [1, -1]) B.box(sx * 0.98 - 0.07, 1.0, -2.67, sx * 0.98 + 0.07, 1.12, -2.64, LAYER.plain, hex(TAIL));
  B.tube([1.0, 2.15, -1.3], [1.0, 4.0, -1.4], 0.012, 0.006, 5, LAYER.metal, K);
}
// 車輪（軸は x）: 溝のあるタイヤ・ホイール・ボルト（回って見える）
function wheel(B, r, wd, hubCol) {
  const T = hex(TIRE), H = hex(hubCol), seg = 18;
  B.tube([-wd / 2, 0, 0], [wd / 2, 0, 0], r, r, seg, LAYER.rubber, T);
  for (const sx of [1, -1]) {
    const x = sx * wd / 2, pts = [];
    for (let k = 0; k < seg; k++) { const a = k / seg * Math.PI * 2; pts.push([x, Math.cos(a) * r, Math.sin(a) * r]); }
    B.poly(pts, [sx, 0, 0], LAYER.rubber, T);
    const hp = []; for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; hp.push([x + sx * 0.012, Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55]); }
    B.poly(hp, [sx, 0, 0], LAYER.metal, H);
    for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2, cy = Math.cos(a) * r * 0.34, cz = Math.sin(a) * r * 0.34; B.box(x + (sx > 0 ? 0.01 : -0.035), cy - 0.025, cz - 0.025, x + (sx > 0 ? 0.035 : -0.01), cy + 0.025, cz + 0.025, LAYER.metal, hex(DARK)); }
  }
  // 溝（タイヤの外に小さな山）
  for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); B.tube([-wd / 2 + 0.03, c * r, s * r], [wd / 2 - 0.03, c * r, s * r], 0.018, 0.018, 4, LAYER.rubber, T); }
}
const LOOK = { humvee: { col: '#a3946a', dk: '#7d714f', hub: '#6f6a52', body: bodyHumvee }, tigr: { col: '#4f5b3b', dk: '#3c4630', hub: '#454d36', body: bodyTigr } };

export class WarVehicles {
  constructor(r) {
    this.r = r; this.gl = r.gl;
    this.mesh = {};
    for (const [type, L] of Object.entries(LOOK)) {
      const D = VEH[type], B = new MeshBuilder(), W = new MeshBuilder();
      L.body(B, L.col, L.dk);
      wheel(W, D.wr, 0.34, L.hub);
      this.mesh[type] = { body: makeWorldMesh(this.gl, B), wheel: makeWorldMesh(this.gl, W) };
    }
    this.M = new Float32Array(16); this.W = new Float32Array(16);
    this.list = [];
    this._off = [r.hook('opaque', (rr, f) => this.draw(f)), r.hook('shadow', (rr, pl) => this.drawShadow(pl))];
  }
  // list: 描く車の様子（補間した位置）[{ type, x, y, z, yaw, pitch, roll, wheel, steer, dead }]
  set(list) { this.list = list || []; }
  dispose() {
    for (const f of this._off || []) f(); this._off = [];
    for (const m of Object.values(this.mesh)) { try { delMesh(this.gl, m.body); delMesh(this.gl, m.wheel); } catch (e) { /* 消えている */ } }
    this.mesh = {}; this.list = [];
  }
  _mat(v) {
    const M = this.M, c0 = vehRot(v, 1, 0, 0), c1 = vehRot(v, 0, 1, 0), c2 = vehRot(v, 0, 0, 1);
    M[0] = c0[0]; M[1] = c0[1]; M[2] = c0[2]; M[3] = 0;
    M[4] = c1[0]; M[5] = c1[1]; M[6] = c1[2]; M[7] = 0;
    M[8] = c2[0]; M[9] = c2[1]; M[10] = c2[2]; M[11] = 0;
    M[12] = v.x; M[13] = v.y; M[14] = v.z; M[15] = 1;
    return M;
  }
  // 車輪の行列: 車の行列 × 位置 × 切れ角（前だけ、y 軸）× 回り（x 軸）
  _wheelMat(M, lx, ly, lz, steer, spin) {
    const W = this.W, cs = Math.cos(steer), ss = Math.sin(steer), cw = Math.cos(spin), sw = Math.sin(spin);
    // 車の中の向き: 軸 x' = (cs, 0, -ss)、y' = (ss*sw, cw, cs*sw)、z' = (ss*cw, -sw, cs*cw)
    const ax = [cs, 0, -ss], ay = [ss * sw, cw, cs * sw], az = [ss * cw, -sw, cs * cw];
    const col = (a, o) => { for (let i = 0; i < 3; i++) W[o + i] = M[i] * a[0] + M[4 + i] * a[1] + M[8 + i] * a[2]; };
    col(ax, 0); col(ay, 4); col(az, 8); W[3] = W[7] = W[11] = 0;
    for (let i = 0; i < 3; i++) W[12 + i] = M[i] * lx + M[4 + i] * ly + M[8 + i] * lz + M[12 + i];
    W[15] = 1;
    return W;
  }
  _each(fn) {
    const r = this.r;
    for (const v of this.list) {
      if (!this.mesh[v.type]) continue;
      if (Math.hypot(v.x - r.camPos[0], v.z - r.camPos[2]) > Math.min(700, r.viewDist || 900)) continue;
      fn(v);
    }
  }
  _drawOne(v, P, gl, tint) {
    const D = VEH[v.type], m = this.mesh[v.type], M = this._mat(v);
    gl.uniformMatrix4fv(P.u.uModel, false, M);
    if (tint) { const k = v.dead ? 0.22 : 1; gl.uniform3f(P.u.uTint, k, k * 0.96, k * 0.92); }
    drawMesh(gl, m.body);
    const hw = D.tr / 2, hl = D.wb / 2, st = -(v.steer || 0) * D.steer * 0.8;
    for (const [lx, lz, s] of [[hw, hl, st], [-hw, hl, st], [hw, -hl, 0], [-hw, -hl, 0]]) {
      gl.uniformMatrix4fv(P.u.uModel, false, this._wheelMat(M, lx, D.wr, lz, s, v.wheel || 0));
      drawMesh(gl, m.wheel);
    }
  }
  draw(f) {
    if (!this.list.length) return;
    const r = this.r, gl = this.gl, P = r.P.world;
    r._bindLight(P, f);
    gl.uniformMatrix4fv(P.u.uVP, false, r.vp);
    if (P.u.uRoomOverride) gl.uniform1f(P.u.uRoomOverride, 1);
    this._each(v => this._drawOne(v, P, gl, true));
    gl.uniform3f(P.u.uTint, 1, 1, 1);
    const I = this.M; I.fill(0); I[0] = I[5] = I[10] = I[15] = 1; gl.uniformMatrix4fv(P.u.uModel, false, I);
  }
  drawShadow() {
    if (!this.list.length) return;
    const r = this.r, gl = this.gl, P = r.P.shadow;
    gl.useProgram(P.p);
    gl.uniformMatrix4fv(P.u.uVP, false, r.shVP);
    this._each(v => { if (Math.hypot(v.x - r.camPos[0], v.z - r.camPos[2]) < 90) this._drawOne(v, P, gl, false); });
    const I = this.M; I.fill(0); I[0] = I[5] = I[10] = I[15] = 1; gl.uniformMatrix4fv(P.u.uModel, false, I);
  }
}
