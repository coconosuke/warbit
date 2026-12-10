// 歩きの足と腰（12-10 15:23「移動している姿は上下左右の揺れなどがなく、足も後ろ歩きのような動きで地面をスライドするように動いている」）:
//  地面についている足は世界の中でほとんど動かない（体の進みの 1 割未満）・足は前へ振り出す時に上がる・腰は上下と左右に揺れる
import { test, ok } from '../lib/t.mjs';
import { createGame, step } from '../../src/engine/engine.js';
import { capsOf } from '../../src/engine/combat.js';
import { heightAt } from '../../src/war/world.js';

const idle = (a, o = {}) => Object.assign({ mx: 0, mz: 0, yaw: a.yaw, pitch: 0, stance: 0, lean: 0, sprint: false, fire: false, ads: false, act: null }, o);
function walk(o) {
  const G = createGame({ map: 'riverbend', mode: 'war', size: 'small', seed: 3, bots: false }); step(G, {});
  const S = G.S, a = S.actors[0];
  // 開けた平らな所（東へ 18m・左右 3m に物がなく、高さの差 0.4m まで）。12-10: マップの置き方が変わると決めた場所に物が来るので探す
  const w = G.w; let sx = 300, sz = 600;
  search: for (let zz = 600; zz < 900; zz += 7) for (let xx = 300; xx < 560; xx += 7) {
    const hs = [0, 6, 12, 18].map(d => heightAt(w, xx + d, zz));
    if (Math.max(...hs) - Math.min(...hs) > 0.4) continue;
    if (w.boxes.some(b => b.alive && b.x1 > xx - 3 && b.x0 < xx + 21 && b.z1 > zz - 3 && b.z0 < zz + 3) || w.cyls.some(c => c.alive && c.x > xx - 3 && c.x < xx + 21 && Math.abs(c.z - zz) < 3)) continue;
    if (w.waterAt && w.waterAt(xx + 9, zz) != null) continue;
    sx = xx; sz = zz; break search;
  }
  a.x = sx; a.z = sz; a.y = heightAt(G.w, a.x, a.z); a.yaw = Math.PI / 2;
  for (let i = 0; i < 40; i++) step(G, { [a.id]: idle(a, o) });
  const rec = [];
  for (let i = 0; i < 120; i++) {
    step(G, { [a.id]: idle(a, o) });
    const c = capsOf(S, a), fx = Math.sin(a.yaw), fz = Math.cos(a.yaw);
    // 腰の左右は体の向きの横（左 = (fz, -fx)）
    rec.push({ L: c[10].b.slice(), R: c[12].b.slice(), y: a.y, pel: c[4].a[1] - a.y, side: (c[4].a[0] - a.x) * fz - (c[4].a[2] - a.z) * fx, mv: Math.hypot(a.vx || 0, a.vz || 0) / 60 });
  }
  let slide = 0, n = 0, swingFwd = 0, swingN = 0;
  for (const k of ['L', 'R']) {
    const ys = rec.map(r => r[k][1] - r.y), ymin = Math.min(...ys);
    for (let i = 1; i < rec.length; i++) {
      const dx = rec[i][k][0] - rec[i - 1][k][0], dz = rec[i][k][2] - rec[i - 1][k][2];
      if (ys[i] - ymin < 0.015 && ys[i - 1] - ymin < 0.015) { slide += Math.hypot(dx, dz); n++; }
      // 足が上がっている間は、体の進む向きへ動く（後ろ歩きでない）
      if (ys[i] - ymin > 0.04) { swingN++; const vx = a2v(o, rec); if (dx * vx[0] + dz * vx[1] > 0) swingFwd++; }
    }
  }
  const pel = rec.map(r => r.pel), side = rec.map(r => r.side);
  return { slide: slide / Math.max(1, n), mv: rec[60].mv, swing: swingFwd / Math.max(1, swingN), bob: Math.max(...pel) - Math.min(...pel), sway: Math.max(...side) - Math.min(...side) };
}
// 体の進む向き（世界）: 記録の最初と最後の足の真ん中から
function a2v(o, rec) { const a = rec[0], b = rec[rec.length - 1]; const dx = (b.L[0] + b.R[0] - a.L[0] - a.R[0]) / 2, dz = (b.L[2] + b.R[2] - a.L[2] - a.R[2]) / 2, l = Math.hypot(dx, dz) || 1; return [dx / l, dz / l]; }

for (const [nm, o] of [['歩き', { mz: 0.5 }], ['速歩き', { mz: 1 }], ['全力', { mz: 1, sprint: true }], ['しゃがみ', { mz: 1, stance: 1 }], ['後ろへ', { mz: -1 }], ['横へ', { mx: 1 }]]) {
  test('歩きの足と腰: ' + nm + '（地面の足は滑らない・前へ振り出す時に上がる・腰が揺れる）', () => {
    const r = walk(o);
    ok(r.slide < r.mv * 0.12, `地面の足の滑り ${(r.slide * 1000).toFixed(1)}mm/こま（体の進み ${(r.mv * 1000).toFixed(1)}）`);
    ok(r.swing > 0.85, `上がった足は進む向きへ ${(r.swing * 100).toFixed(0)}%`);
    ok(r.bob > 0.012, `腰の上下 ${(r.bob * 100).toFixed(1)}cm`);
    if (o.mz) ok(r.sway > 0.015, `腰の左右 ${(r.sway * 100).toFixed(1)}cm`);
  });
}
