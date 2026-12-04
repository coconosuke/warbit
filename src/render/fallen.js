// 倒れる電柱と垂れる電線（12-04 16:06「電柱が壊れた時電線が宙に浮いて残り続けるのと電柱は一瞬で消失する…電柱なら折れて倒れる。電線は垂れ下がる」）
//  世界の側（war/destruct.js の fellPole）は ww.fallen に倒れた柱を記録し、柱と腕木を消して、寝た柱の当たりを置く。ここはその見た目:
//   ・折れた柱: 根もと 0.3m で折れ、根もとを軸に倒れる（棒が根もとを中心に倒れる動き: 角加速度 = 3g/(2L)・sinθ）。先が地面に着いて止まる
//   ・残った根もと（折れ口がささくれた短い柱）
//   ・電線: 倒れていく柱のつなぎ点についていき、たるみが増えて垂れ下がる。地面より下には行かない（地面に沿って這う）
//  倒れる動きは、その場で折れた柱だけ（animate で頼まれた柱）。途中から入った時などは倒れた後の形
import { MeshBuilder, hex } from './build.js';
import { LAYER } from './textures.js';
import { makeWorldMesh, drawMesh, delMesh } from './renderer.js';
import { heightAt } from '../war/world.js';

const G = 9.8, WOOD = '#5f4b34', CER = '#c9cfc9', WIRE = [0.09, 0.09, 0.1];

// 柱の形（軸の根もと＝折れた所が原点。上が +y。腕木は世界の向きのまま）
function poleMesh(f) {
  const B = new MeshBuilder(), L = f.h - 0.3, r0 = f.r - (f.r - f.r1) * 0.3 / (f.h + 0.3), C = hex(f.col || WOOD), K = hex(CER);
  B.cyl(0, 0, 0, L, r0, f.r1, 6, LAYER.wood, C);
  // 折れ口（ささくれ）
  for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2, rr = r0 * 0.7; B.tube([Math.cos(a) * rr * 0.6, 0.02, Math.sin(a) * rr * 0.6], [Math.cos(a) * rr * 0.3, -0.12 - (k % 2) * 0.08, Math.sin(a) * rr * 0.3], 0.03, 0.005, 3, LAYER.wood, hex('#8a6d48')); }
  const ya = f.h - 1.0; // 腕木（地面から h-0.7。折れた所から h-1.0）
  if (f.ax) B.box(-1.0, ya, -0.06, 1.0, ya + 0.15, 0.06, LAYER.wood, C); else B.box(-0.06, ya, -1.0, 0.06, ya + 0.15, 1.0, LAYER.wood, C);
  for (const d of [-0.85, 0, 0.85]) {
    const py = d === 0 ? f.h + 0.05 - 0.3 : ya + 0.15, px = f.ax ? d : 0, pz = f.ax ? 0 : d;
    B.box(px - 0.04, py, pz - 0.04, px + 0.04, py + 0.16, pz + 0.04, LAYER.concrete, K);
  }
  return B;
}
// 回転（軸 k = (dz, 0, -dx)、角 th）: 上 (0,1,0) は (dx, 0, dz) の向きへ倒れる
function rot(dx, dz, th) {
  const kx = dz, kz = -dx, c = Math.cos(th), s = Math.sin(th), t = 1 - c;
  // 列ごと（x・y・z の軸の行き先）
  return [
    [c + kx * kx * t, kz * s, kx * kz * t],
    [-kz * s, c, kx * s],
    [kx * kz * t, -kx * s, c + kz * kz * t],
  ];
}
const apply = (R, x, y, z) => [R[0][0] * x + R[1][0] * y + R[2][0] * z, R[0][1] * x + R[1][1] * y + R[2][1] * z, R[0][2] * x + R[1][2] * y + R[2][2] * z];

export class WarFallen {
  constructor(r) {
    this.r = r; this.gl = r.gl; this.st = new Map(); this.req = new Map(); this.M = new Float32Array(16);
    this.stat = null; this.statKey = ''; this.lite = false;
    this._off = [r.hook('opaque', (rr, f) => this.draw(f)), r.hook('shadow', () => this.drawShadow())];
  }
  dispose() {
    for (const f of this._off || []) f(); this._off = [];
    for (const s of this.st.values()) delMesh(this.gl, s.mesh);
    if (this.stat) delMesh(this.gl, this.stat);
    this.st.clear(); this.stat = null;
  }
  // その場で折れた柱: 倒れる動きを見せる（w0: 倒れ始めの角速度。ぶつかった強さ）
  animate(id, w0 = 0.6) { this.req.set(id, w0); }
  // 倒れたあとの角度（先が地面に着く。腕木が倒れる向きに沿っていれば、その分だけ浮く）
  _end(f) {
    const L = f.h - 0.3, py = f.y + 0.3, armAlong = f.ax ? f.dx !== 0 : f.dz !== 0, lift = armAlong ? 1.0 : f.r1;
    const e = Math.asin(Math.max(-0.9, Math.min(0.9, (f.top + lift - py) / L)));
    return Math.PI / 2 - e;
  }
  update(ww, dt) {
    const list = (ww && ww.fallen) || [];
    // 世界が戻った（次の試合）: 全部捨てる
    if (list.length < this.st.size || list.some(f => this.st.has(f.id) && this.st.get(f.id).f !== f)) { for (const s of this.st.values()) delMesh(this.gl, s.mesh); this.st.clear(); this.statKey = ''; }
    let moving = false;
    for (const f of list) {
      let s = this.st.get(f.id);
      if (!s) {
        const end = this._end(f), w0 = this.req.get(f.id);
        s = { f, mesh: makeWorldMesh(this.gl, poleMesh(f)), end, th: w0 != null ? 0.03 : end, w: w0 || 0 };
        this.req.delete(f.id); this.st.set(f.id, s);
      }
      if (s.th < s.end) {
        // 根もとを軸に倒れる棒（L: 長さ）。小さく刻んで進める
        const L = Math.max(1, f.h - 0.3), n = 4, h = Math.min(0.05, dt) / n;
        for (let i = 0; i < n; i++) { s.w += (1.5 * G / L) * Math.sin(s.th) * h; s.th += s.w * h; }
        if (s.th >= s.end) { s.th = s.end; s.w = 0; this.thud = f; }
        moving = true;
      }
    }
    // 根もとと電線（世界の座標の形。倒れている途中は毎こま作る）
    const key = list.length + ':' + (this.lite ? 1 : 0);
    if (moving || key !== this.statKey) { this.statKey = moving ? '' : key; this._buildStatic(ww, list); }
  }
  // 柱のつなぎ点の今の位置（倒れている途中なら回した位置）
  _endPt(ww, id, p0) {
    const s = this.st.get(id); if (!s) return null;
    const f = s.f, py = f.y + 0.3, R = rot(f.dx, f.dz, s.th), q = apply(R, p0[0] - f.x, p0[1] - py, p0[2] - f.z);
    const x = f.x + q[0], z = f.z + q[2];
    return [x, Math.max(heightAt(ww, x, z) + 0.05, py + q[1]), z];
  }
  _buildStatic(ww, list) {
    const B = new MeshBuilder(), C = hex(WOOD);
    for (const f of list) {
      // 残った根もと（0.3m。折れ口はささくれ）
      B.cyl(f.x, f.z, f.y - 0.3, f.y + 0.3, f.r, f.r - 0.002, 6, LAYER.wood, C);
      for (let k = 0; k < 4; k++) { const a = k / 4 * Math.PI * 2 + 0.4; B.tube([f.x + Math.cos(a) * f.r * 0.5, f.y + 0.28, f.z + Math.sin(a) * f.r * 0.5], [f.x + Math.cos(a) * f.r * 0.25, f.y + 0.42 + (k % 2) * 0.08, f.z + Math.sin(a) * f.r * 0.25], 0.035, 0.004, 3, LAYER.wood, hex('#8a6d48')); }
    }
    if (!this.lite) for (const wi of ww.wires || []) {
      if (!wi.down) continue;
      const a = (this.st.has(wi.pa) && this._endPt(ww, wi.pa, wi.a0)) || wi.a, b = (this.st.has(wi.pb) && this._endPt(ww, wi.pb, wi.b0)) || wi.b;
      // たるみ: 倒れていくほど増える（張りが抜ける）
      const sa = this.st.get(wi.pa), sb = this.st.get(wi.pb), k = Math.max(sa ? sa.th / sa.end : 0, sb ? sb.th / sb.end : 0);
      const sag = (wi.sag0 ?? wi.sag) + (wi.sag - (wi.sag0 ?? wi.sag)) * k;
      const N = 14, P = (t) => { const x = a[0] + (b[0] - a[0]) * t, z = a[2] + (b[2] - a[2]) * t; return [x, Math.max(heightAt(ww, x, z) + 0.03, a[1] + (b[1] - a[1]) * t - 4 * sag * t * (1 - t)), z]; };
      let p = P(0);
      for (let q = 1; q <= N; q++) { const p2 = P(q / N); B.tube(p, p2, 0.018, 0.018, 3, LAYER.rubber, WIRE); p = p2; }
    }
    if (this.stat) delMesh(this.gl, this.stat);
    this.stat = B.n ? makeWorldMesh(this.gl, B) : null;
  }
  _mat(s) {
    const f = s.f, R = rot(f.dx, f.dz, s.th), M = this.M;
    M[0] = R[0][0]; M[1] = R[0][1]; M[2] = R[0][2]; M[3] = 0;
    M[4] = R[1][0]; M[5] = R[1][1]; M[6] = R[1][2]; M[7] = 0;
    M[8] = R[2][0]; M[9] = R[2][1]; M[10] = R[2][2]; M[11] = 0;
    M[12] = f.x; M[13] = f.y + 0.3; M[14] = f.z; M[15] = 1;
    return M;
  }
  _id() { const M = this.M; M.fill(0); M[0] = M[5] = M[10] = M[15] = 1; return M; }
  _drawAll(P, gl, far) {
    const cp = this.r.camPos || [0, 0, 0];
    for (const s of this.st.values()) {
      if (Math.hypot(s.f.x - cp[0], s.f.z - cp[2]) > far) continue;
      gl.uniformMatrix4fv(P.u.uModel, false, this._mat(s));
      drawMesh(gl, s.mesh);
    }
    gl.uniformMatrix4fv(P.u.uModel, false, this._id());
    if (this.stat) drawMesh(gl, this.stat);
  }
  draw(f) {
    if (!this.st.size) return;
    const r = this.r, gl = this.gl, P = r.P.world;
    r._bindLight(P, f);
    gl.uniformMatrix4fv(P.u.uVP, false, r.vp);
    if (P.u.uRoomOverride) gl.uniform1f(P.u.uRoomOverride, 1);
    if (P.u.uTint) gl.uniform3f(P.u.uTint, 1, 1, 1);
    this._drawAll(P, gl, 600);
  }
  drawShadow() {
    if (!this.st.size) return;
    const r = this.r, gl = this.gl, P = r.P.shadow;
    gl.useProgram(P.p);
    gl.uniformMatrix4fv(P.u.uVP, false, r.shVP);
    this._drawAll(P, gl, 90);
  }
}
