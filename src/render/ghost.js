// 建てる物を置く前の半透明の形（12-10 19:02「選択した後半透明の表示が出て置き方（向きなど）置き場所を確認して調整してから決定したら置く仕様がいい」）
//  ガラスの描き方の中で描く（shaders.js の vEmit 4.5〜: 5 土のうの面・6 HESCO の面・7 縁）。色は uTint（置ける＝緑・置けない＝赤）。
//  形は長い辺を x に向けた決まった大きさで作り、置く所・向き（90° 回す）・高さ（地面の段で少し変わる）は行列で合わせる
import { MeshBuilder } from './build.js';
import { LAYER } from './textures.js';
import { makeWorldMesh, drawMesh, delMesh } from './renderer.js';
import { buildDim } from '../war/callin.js';

// 面（uv は m。段・升目の線を面の上の長さで引く）と縁（太さ 2.5cm の角材）
function ghostMesh(B, L, T, H) {
  const x0 = -L / 2, x1 = L / 2, z0 = -T / 2, z1 = T / 2, y0 = 0, y1 = H, ly = LAYER.plain ?? 0, c = [1, 1, 1];
  const q = (p0, p1, p2, p3, n, w, h) => B.quad(p0, p1, p2, p3, n, [0, 0, w, 0, w, h, 0, h], ly, c);
  q([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], L, H);
  q([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], L, H);
  q([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], T, H);
  q([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], T, H);
  q([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], L, T);
  const e = 0.0125, sv = B.emit; B.emit = 7;
  for (const x of [x0, x1]) for (const z of [z0, z1]) B.box(x - e, y0, z - e, x + e, y1 + e, z + e, ly, c);
  for (const y of [y1]) { for (const z of [z0, z1]) B.box(x0 - e, y - e, z - e, x1 + e, y + e, z + e, ly, c); for (const x of [x0, x1]) B.box(x - e, y - e, z0 - e, x + e, y + e, z1 + e, ly, c); }
  // 足もとの線（地面に埋まる所の目安）
  for (const z of [z0, z1]) B.box(x0 - e, 0.13, z - e, x1 + e, 0.17, z + e, ly, c);
  B.emit = sv;
}

export class GhostRender {
  constructor(r) {
    this.r = r; this.gl = r.gl; this.mesh = {}; this.cur = null; this.M = new Float32Array(16);
    this._off = [r.hook('transparent', (rr, f) => this.draw(f))];
  }
  _mesh(k) {
    if (this.mesh[k]) return this.mesh[k];
    const { L, T, H } = buildDim(k), B = new MeshBuilder(); B.room = 1; B.emit = k === 'hesco' ? 6 : 5;
    ghostMesh(B, L, T, H + 0.15);
    return (this.mesh[k] = makeWorldMesh(this.gl, B));
  }
  // o: { k, box: {x0..z1, y0, y1}, th（長い辺の向き。x = cos・z = sin）, ok } か null
  set(o) { this.cur = o; }
  draw(f) {
    const o = this.cur; if (!o || !o.box) return;
    const r = this.r, gl = this.gl, P = r.P.glass, b = o.box, { H } = buildDim(o.k);
    r._bindLight(P, f);
    gl.uniformMatrix4fv(P.u.uVP, false, r.vp);
    if (P.u.uRoomOverride) gl.uniform1f(P.u.uRoomOverride, 1);
    const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2, sy = (b.y1 - b.y0) / (H + 0.15), M = this.M;
    M.fill(0); M[15] = 1;
    // 長い辺（形の x）を th の向きへ: y 軸まわりに回す（x → (cos, 0, sin)・z → (-sin, 0, cos)）
    const th = o.th ?? (o.alongZ ? Math.PI / 2 : 0), c = Math.cos(th), s = Math.sin(th);
    M[0] = c; M[2] = s; M[8] = -s; M[10] = c;
    M[5] = sy; M[12] = cx; M[13] = b.y0; M[14] = cz;
    gl.uniformMatrix4fv(P.u.uModel, false, M);
    const t = o.ok ? [0.55, 1.0, 0.62] : [1.0, 0.38, 0.3];
    if (P.u.uTint) gl.uniform3f(P.u.uTint, t[0], t[1], t[2]);
    drawMesh(gl, this._mesh(o.k));
    if (P.u.uTint) gl.uniform3f(P.u.uTint, 1, 1, 1);
    M.fill(0); M[0] = M[5] = M[10] = M[15] = 1; gl.uniformMatrix4fv(P.u.uModel, false, M);
  }
  dispose() { for (const f of this._off) f(); this._off = []; for (const k in this.mesh) delMesh(this.gl, this.mesh[k]); this.mesh = {}; }
}
