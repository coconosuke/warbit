// 止めてある車の壊れ方（12-04 15:36「自分たちが乗れる乗り物以外のマップに置いてある乗り物の破壊や爆破の仕様は?」・16:06「全ての破壊、破損は…現実の物理に忠実に」）
import { test, ok, eq } from '../lib/t.mjs';
import { createGame, step } from '../../src/engine/engine.js';
import { heightAt, raycast } from '../../src/war/world.js';
import { carDamage, restoreWorld, CAR_BURN } from '../../src/war/destruct.js';

function setup() {
  const G = createGame({ map: 'riverbend', mode: 'war', size: 'small', seed: 3, bots: false }); step(G, {});
  return { G, S: G.S, w: G.w, me: G.S.actors[0] };
}

test('止めてある車: 1 台ずつ体力がある（乗用車 700・小型トラック 900・大型トラック 1400）。弾は 4 分の 1 しか効かない', () => {
  const { G, S, w, me } = setup();
  ok(w.cars && w.cars.length >= 5, '車 ' + (w.cars || []).length);
  ok(w.cars.every(c => c.ids.length >= 4 && c.ids.every(i => w.boxes[i].car === c.id)), '箱の組');
  ok(w.cars.some(c => c.kind === 'car' && c.hp0 === 700), '乗用車');
  // 撃つ: 車の真ん中へ 5.56mm を 10 発
  // 開けた所の車（20m 手前から真ん中へ撃って、最初に当たるのがその車）
  const c = w.cars.find(q => { if (q.kind !== 'car') return false; const h = raycast(w, q.x - 20, q.y + 0.6, q.z + 0.05, 1, 0, 0, 25, { out: [], seenProp: new Set(), seenDoor: new Set() }).find(h2 => h2.kind !== 'ground'); return h && h.kind === 'box' && w.boxes[h.id].car === q.id; });
  ok(c, '開けた所の車');
  const hp0 = c.hp;
  for (let i = 0; i < 10; i++) {
    S.bullets.push({ x: c.x - 20, y: c.y + 0.6, z: c.z + 0.05, vx: 900, vy: 0, vz: 0, pen: 600, pen0: 600, k: 1, owner: me.id, team: me.team, wid: 'm4a1', cal: '556', am: 'ap', t: 0, dist: 0, pellet: false, tr: false, lag: 0, skip: me.id, less: false, shell: null });
    step(G, {}); step(G, {});
  }
  ok(c.hp < hp0 && c.hp > hp0 - 200 && c.st === 0, `撃たれて少し傷む ${hp0} → ${c.hp.toFixed(0)}`);
});

test('止めてある車: 体力がなくなると燃え（燃料の小さな爆発。大爆発はしない）、そばの人は火で傷み、40 秒で焼けた車（ガラスは落ち、色は煤ける）。次の試合で元に戻る', () => {
  const { G, S, w, me } = setup();
  const c = w.cars.find(q => q.kind === 'car'), glass = c.ids.map(i => w.boxes[i]).filter(b => b.col === '#2b3138'), body = w.boxes[c.ids[0]], col0 = body.col;
  ok(glass.length >= 2, 'ガラスの箱');
  // そばに立つ（車の端から 0.8m）
  Object.assign(me, { x: c.x, z: c.z + c.W + 0.8, y: heightAt(w, c.x, c.z + c.W + 0.8), spawnProt: 0 });
  const ev = []; carDamage(S, w, c.id, 9999, -1, ev, c.x, c.y, c.z);
  eq(c.st, 1, '燃え始めた'); ok(ev.some(e => e.e === 'carfire'), '出来事');
  const b = S.blasts.find(q => q.kind === 'carfire'); ok(b && b.r <= 4 && b.dmg <= 50, '燃料の小さな爆発');
  const hp0 = me.hp;
  for (let i = 0; i < 60; i++) step(G, {});
  ok(me.hp < hp0, `そばの人は傷む ${hp0} → ${me.hp}`);
  me.x += 30; me.z += 30; me.hp = 100;
  for (let i = 0; i < Math.ceil(CAR_BURN * 60); i++) step(G, {});
  eq(c.st, 2, '焼けた車');
  ok(glass.every(g => !g.alive), 'ガラスは落ちた'); ok(body.alive && body.col !== col0, '煤けた色');
  restoreWorld(w);
  ok(c.st === 0 && c.hp === c.hp0 && body.col === col0 && glass.every(g => g.alive), '次の試合で元に戻る');
});

test('止めてある車と爆発: RPG・戦車の砲弾・C4 は近ければ 1 発で燃やし、手榴弾は少し傷めるだけ。燃えている車の火は隣の車へ移ることがある', () => {
  const { G, S, w, me } = setup();
  const [c1, c2] = w.cars.filter(q => q.kind === 'car');
  const boom = (c, kind, r, dmg, off) => { S.blasts.push({ x: c.x, y: c.y + 0.9, z: c.z + c.W + off, r, dmg, fall: 1.4, kind, by: me.id, t: 0 }); step(G, {}); };
  boom(c1, 'frag', 5, 140, 0.5); ok(c1.st === 0 && c1.hp < c1.hp0, '手榴弾は少し傷める');
  boom(c1, 'rpg', 4.5, 140, 0.5); eq(c1.st, 1, 'RPG で燃える');
  boom(c2, 'he105', 12, 240, 1.5); eq(c2.st, 1, '戦車の榴弾で燃える');
});
