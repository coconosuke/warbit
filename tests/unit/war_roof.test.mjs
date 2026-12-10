// 三角屋根の上（12-11 00:07「建物の三角屋根に登って伏せるとややめり込むのとそのまま天辺までいくと引っかかる」）
import { test, ok } from '../lib/t.mjs';
import { createGame, step } from '../../src/engine/engine.js';
import { groundAt } from '../../src/war/world.js';
import { computePose, NBONE } from '../../src/engine/pose.js';
import { poseInput } from '../../src/engine/combat.js';

const inp = (a, o = {}) => ({ [a.id]: Object.assign({ mx: 0, mz: 0, yaw: a.yaw, pitch: 0, stance: 0, lean: 0, sprint: false, fire: false, ads: false, act: null }, o) });
function setup() {
  const G = createGame({ map: 'riverbend', mode: 'war', size: 'medium', seed: 3, bots: false }); step(G, {});
  const S = G.S, w = G.w, me = S.actors[0];
  for (const v of S.veh || []) v.z += 3000;
  const B = new Map(); for (const b of w.blds) B.set(b.id, b);
  const r = w.ramps.find(q => q.kind === 'roof' && q.dir === 'n' && B.get(q.bld) && B.get(q.bld).kind === 'house' && q.y1 - q.y0 > 2);
  return { G, S, w, me, r };
}

test('伏せて屋根を這い上がると棟を越えて向こうへ下りられる（棟の笠で押し戻されない）', () => {
  const { G, w, me, r } = setup();
  const x = (r.x0 + r.x1) / 2, z = r.z1 - 0.8, yaw = Math.PI;
  Object.assign(me, { x, z, y: groundAt(w, x, z, 200), yaw, vx: 0, vz: 0, vy: 0, st: 2 });
  let top = me.y;
  for (let i = 0; i < 900; i++) { step(G, inp(me, { mz: 1, yaw, stance: 2 })); top = Math.max(top, me.y); }
  ok(me.z < r.z0 - 0.5, `棟（z ${r.z0.toFixed(1)}）を越えた: z ${me.z.toFixed(2)}`);
  ok(top > r.y1 - 0.15, `棟の高さまで上がった ${top.toFixed(2)} / ${r.y1.toFixed(2)}`);
});

test('屋根の上で伏せると体が屋根の傾きに沿う（頭も足も屋根の面から下へ入らない・当たりの形も同じ）', () => {
  const { G, w, me, r } = setup();
  const x = (r.x0 + r.x1) / 2, z = (r.z0 + r.z1) / 2 + 0.6, yaw = Math.PI; // 棟の方（上り）を向く
  Object.assign(me, { x, z, y: groundAt(w, x, z, 200), yaw, vx: 0, vz: 0, vy: 0, st: 2 });
  for (let i = 0; i < 90; i++) step(G, inp(me, { yaw, stance: 2 }));
  const slope = Math.atan2(r.y1 - r.y0, r.z1 - r.z0);
  ok(Math.abs(me.gp - slope) < 0.08, `体の前後の傾き ${me.gp.toFixed(2)}・屋根 ${slope.toFixed(2)}`);
  const bones = new Float32Array(NBONE * 12);
  computePose(poseInput(me, {}), bones);
  let worst = 9;
  for (let b = 0; b < NBONE; b++) { const o = b * 12, bx = bones[o], by = bones[o + 1], bz = bones[o + 2]; const g = groundAt(w, bx, bz, by + 0.5); worst = Math.min(worst, by - g); }
  ok(worst > -0.06, `いちばん深く入った骨 ${worst.toFixed(2)}m`);
  // 横向き（棟にそって伏せる）なら前後には傾かず、横に傾く
  const yaw2 = Math.PI / 2;
  for (let i = 0; i < 90; i++) step(G, inp(me, { yaw: yaw2, stance: 2 }));
  ok(Math.abs(me.gp) < 0.08 && Math.abs(me.gr) > 0.2, `横向き: 前後 ${me.gp.toFixed(2)}・横 ${me.gr.toFixed(2)}`);
  // 立つと傾きは戻る
  for (let i = 0; i < 120; i++) step(G, inp(me, { yaw: yaw2, stance: 0 }));
  ok(Math.abs(me.gp) < 0.02 && Math.abs(me.gr) < 0.02, '立つと戻る');
});
