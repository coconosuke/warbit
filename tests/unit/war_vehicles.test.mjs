// 乗り物（12-04「各種乗り物、ビークルの実装もね」）第 1 段: HUMVEE・ガスタイガー（BattleBit と同じ 6 席・後ろ 2 席は荷台で後ろ向き）
//  置き場・乗る・運転（加速・曲がる・ブレーキ・壁）・席・降りる・弾と爆発・壊れて出直し・はねる・座った体
import { test, ok, eq } from '../lib/t.mjs';
import { createGame, step } from '../../src/engine/engine.js';
import { VEH, VDMG, vehFits, vehById, rayVeh } from '../../src/war/vehicles.js';
import { heightAt } from '../../src/war/world.js';
import { computePose, NBONE } from '../../src/engine/pose.js';
import { poseInput, eyeOf } from '../../src/engine/combat.js';

const DEG = 180 / Math.PI;
const idle = (a, o = {}) => Object.assign({ mx: 0, mz: 0, yaw: a.yaw, pitch: a.pitch || 0, stance: 0, lean: 0, sprint: false, fire: false, ads: false, act: null }, o);
function game(o = {}) {
  const G = createGame({ map: 'riverbend', mode: 'war', size: 'small', seed: 3, bots: true, per: 3, ...o }); step(G, {});
  // ボットも入力で動かす（ai を外し、人として入力を渡す）
  G.S.actors.forEach((b, i) => { b.ai = null; if (b.pid == null) b.pid = 100 + i; });
  return G;
}
const side = (v, d) => [v.x + Math.cos(v.yaw) * d, v.z - Math.sin(v.yaw) * d]; // 車の左（+x）へ d
function putBy(G, a, v, d = 1.9) { const [x, z] = side(v, d); a.x = x; a.z = z; a.y = heightAt(G.w, x, z); a.vx = a.vz = 0; }
const run = (G, n, inp) => { const ev = []; for (let i = 0; i < n; i++) ev.push(...step(G, inp())); return ev; };

test('置き場: コンクエストは本陣の後ろの道の上に、小 1・中 2・大 3 台ずつ。戦場の向き・平ら・何にもめり込まない。ドミネーション・TDM はなし', () => {
  for (const [size, n] of [['small', 1], ['medium', 2], ['large', 3]]) {
    const G = createGame({ map: 'riverbend', mode: 'war', size, seed: 3, bots: false }); const S = G.S;
    for (let t = 0; t < 2; t++) {
      const L = S.veh.filter(v => v.team === t);
      eq(L.length, n, `${size} チーム${t} の台数`);
      const [hx, hz] = S.m.hq[t], ex = S.m.hq[1 - t][0];
      for (const v of L) {
        eq(v.type, t === 0 ? 'humvee' : 'tigr', '車の種類');
        ok(Math.sign(Math.sin(v.yaw)) === Math.sign(ex - hx), `${size}: 戦場の向き yaw=${(v.yaw * DEG).toFixed(0)}`);
        ok(Math.abs(v.x - hx) > 14 && Math.abs(v.x - hx) < 40 && Math.abs(v.z - hz) < 4, `${size}: 本陣の後ろの道 (${v.x.toFixed(0)},${v.z.toFixed(0)})`);
        ok(Math.sign(hx - v.x) === Math.sign(ex - hx), `${size}: 戦場と反対の側`);
        ok(Math.abs(v.pitch) < 8 / DEG && Math.abs(v.roll) < 8 / DEG, `${size}: 平ら p=${(v.pitch * DEG).toFixed(1)} r=${(v.roll * DEG).toFixed(1)}`);
        ok(vehFits({ ...S, veh: S.veh.filter(u => u !== v) }, G.w, v.type, v.x, v.z, v.yaw, { people: false }), `${size}: めり込まない`);
      }
    }
  }
  for (const wmode of ['domination', 'tdm']) { const G = createGame({ map: 'riverbend', mode: 'war', wmode, seed: 3, bots: false }); ok(!(G.S.veh || []).length, wmode + ' は乗り物なし'); }
});

test('乗る: 近くで押すと運転席、次の人は空いた席（乗る口が近い席）。敵の車・遠い車には乗れない', () => {
  const G = game(), S = G.S, me = S.actors[0], mate = S.actors.find(b => b !== me && b.team === me.team), foe = S.actors.find(b => b.team !== me.team);
  const v = S.veh.find(q => q.team === me.team), e = S.veh.find(q => q.team !== me.team);
  putBy(G, me, v); step(G, { [me.id]: idle(me, { act: [{ a: 'vehIn' }] }) });
  ok(me.veh && me.veh.id === v.id && me.veh.seat === 0, '運転席 ' + JSON.stringify(me.veh)); eq(v.seats[0], me.id);
  ok(Math.hypot(me.x - v.x, me.z - v.z) < 1.5 && me.y > v.y + 0.4, '体は席の上');
  putBy(G, mate, v, -1.9); step(G, { [mate.id]: idle(mate, { act: [{ a: 'vehIn' }] }) });
  ok(mate.veh && mate.veh.seat === 1, '右から乗ると助手席 ' + JSON.stringify(mate.veh));
  putBy(G, foe, e, 1.9); step(G, { [foe.id]: idle(foe, { act: [{ a: 'vehIn', id: v.id }] }) });
  ok(!foe.veh || foe.veh.id !== v.id, '敵の車には乗れない');
  const far = S.actors.find(b => b !== me && b !== mate && b.team === me.team);
  putBy(G, far, v, 6); step(G, { [far.id]: idle(far, { act: [{ a: 'vehIn' }] }) });
  ok(!far.veh, '6m 先からは乗れない');
});

test('運転: アクセルで 5 秒に 40〜80km/h。右へ切ると右へ曲がる（速いほど大回り）。ブレーキで止まり、下がる速さは 25km/h まで', () => {
  const G = game(), S = G.S, me = S.actors[0], v = S.veh.find(q => q.team === me.team), D = VEH[v.type];
  putBy(G, me, v); step(G, { [me.id]: idle(me, { act: [{ a: 'vehIn' }] }) });
  run(G, 300, () => ({ [me.id]: idle(me, { mz: 1 }) }));
  ok(v.spd * 3.6 > 40 && v.spd * 3.6 < 80, '5 秒で ' + (v.spd * 3.6).toFixed(0) + 'km/h');
  ok(v.spd <= D.vmax + 0.01, '最高速度まで');
  // 右（mx>0）: 体の右 = (-cos yaw, sin yaw) の方へ曲がる
  const y0 = v.yaw, x0 = v.x, z0 = v.z, rx = -Math.cos(y0), rz = Math.sin(y0);
  run(G, 50, () => ({ [me.id]: idle(me, { mz: 0.3, mx: 1 }) }));
  ok(v.yaw < y0 - 0.15, `右へ向きが変わる ${((v.yaw - y0) * DEG).toFixed(0)}°`);
  ok((v.x - x0) * rx + (v.z - z0) * rz > 0.5, '右へずれた');
  // ブレーキ
  let t = 0; for (; t < 300 && v.spd > 0.05; t++) step(G, { [me.id]: idle(me, { mz: -1 }) });
  ok(t < 240, 'ブレーキで 4 秒以内に止まる ' + (t / 60).toFixed(1) + '秒');
  run(G, 360, () => ({ [me.id]: idle(me, { mz: -1 }) }));
  ok(v.spd < -2 && v.spd >= -D.vrev - 0.01, '下がる ' + (v.spd * 3.6).toFixed(0) + 'km/h');
  // 放すと止まる（坂でも止まったまま）
  run(G, 240, () => ({ [me.id]: idle(me) }));
  ok(Math.abs(v.spd) < 0.05, '放すと止まる ' + v.spd.toFixed(2));
  const px = v.x; run(G, 120, () => ({ [me.id]: idle(me) })); ok(Math.abs(v.x - px) < 0.05, '止まったまま');
  // 運転している人は車と一緒に動く
  ok(Math.hypot(me.x - v.x, me.z - v.z) < 1.5, '運転席の人は車の中');
});

test('壁: ぶつかると止まり、すり抜けない。速くぶつかると車が傷む（音の出来事 vehHit）', () => {
  const G = game(), S = G.S, me = S.actors[0], v = S.veh.find(q => q.team === me.team);
  putBy(G, me, v); step(G, { [me.id]: idle(me, { act: [{ a: 'vehIn' }] }) });
  // 本陣のコンテナ（本陣の +12, +8）へ向ける
  const [hx, hz] = S.m.hq[me.team], tw = Math.sign(S.m.hq[1 - me.team][0] - hx);
  const cx = hx + 12 * tw, cz = hz + 8;
  v.x = cx - 14 * tw; v.z = cz; v.yaw = Math.atan2(tw, 0); v.spd = 0;
  const ev = run(G, 300, () => ({ [me.id]: idle(me, { mz: 1 }) }));
  ok(ev.some(e => e.e === 'vehHit' && e.k > 5), 'ぶつかった ' + JSON.stringify(ev.filter(e => e.e === 'vehHit').slice(0, 1)));
  ok((cx - v.x) * tw > VEH[v.type].L / 2 + 1.5, `コンテナの手前で止まる x=${v.x.toFixed(1)} コンテナ ${cx}`);
  ok(v.hp < v.hp0, '傷んだ ' + v.hp.toFixed(0));
  ok(v.hp > 0, '1 回では壊れない');
});

test('席を替える・降りる: 席のボタンで空いた次の席。降りると車の横の地面に立つ（車にめり込まない）', () => {
  const G = game(), S = G.S, me = S.actors[0], v = S.veh.find(q => q.team === me.team), D = VEH[v.type];
  putBy(G, me, v); step(G, { [me.id]: idle(me, { act: [{ a: 'vehIn' }] }) });
  step(G, { [me.id]: idle(me, { act: [{ a: 'vehSeat' }] }) }); eq(me.veh.seat, 1, '助手席へ'); eq(v.seats[0], null, '運転席は空く');
  for (let k = 0; k < 3; k++) step(G, { [me.id]: idle(me, { act: [{ a: 'vehSeat' }] }) });
  eq(me.veh.seat, 4, '荷台の左'); eq(me.seatK, 3, '撃てる席');
  step(G, { [me.id]: idle(me, { act: [{ a: 'vehOut' }] }) });
  ok(!me.veh, '降りた');
  const dx = me.x - v.x, dz = me.z - v.z, lz = dx * Math.sin(v.yaw) + dz * Math.cos(v.yaw), lx = dx * Math.cos(v.yaw) - dz * Math.sin(v.yaw);
  ok(Math.abs(lx) > D.W / 2 + 0.2 || Math.abs(lz) > D.L / 2 + 0.2, `車の外 (${lx.toFixed(2)}, ${lz.toFixed(2)})`);
  ok(Math.abs(me.y - heightAt(G.w, me.x, me.z)) < 0.3, '地面に立つ');
  // 降りたあと歩ける
  const x0 = me.x, z0 = me.z; run(G, 60, () => ({ [me.id]: idle(me, { mz: 1 }) })); ok(Math.hypot(me.x - x0, me.z - z0) > 2, '歩ける');
});

test('車の中でできないこと: 運転席で撃つ・乗り越え・近接は効かない（降りる・席・印はできる）。荷台では撃てる', () => {
  const G = game(), S = G.S, me = S.actors[0], v = S.veh.find(q => q.team === me.team);
  putBy(G, me, v); step(G, { [me.id]: idle(me, { act: [{ a: 'vehIn' }] }) });
  for (let i = 0; i < 60; i++) step(G, { [me.id]: idle(me) });
  const n0 = me.ws.shots || 0, b0 = S.bullets.length;
  const ev = run(G, 30, () => ({ [me.id]: idle(me, { fire: true, act: [{ a: 'vault' }, { a: 'melee' }] }) }));
  ok(!ev.some(e => e.e === 'shot' && e.id === me.id), '運転席では撃てない');
  ok(!me.vault, '乗り越えない');
  ok(me.veh, 'まだ乗っている');
  for (let k = 0; k < 4; k++) step(G, { [me.id]: idle(me, { act: [{ a: 'vehSeat' }] }) });
  eq(me.seatK, 3, '荷台');
  for (let i = 0; i < 40; i++) step(G, { [me.id]: idle(me) });
  const ev2 = run(G, 20, () => ({ [me.id]: idle(me, { fire: true, yaw: v.yaw + Math.PI, pitch: 0 }) }));
  ok(ev2.some(e => e.e === 'shot' && e.id === me.id), '荷台では撃てる');
  // 荷台の向き: 後ろ向きの左右 110° まで（前へは向けない）
  step(G, { [me.id]: idle(me, { yaw: v.yaw, pitch: 0 }) });
  const d = Math.abs(Math.atan2(Math.sin(me.yaw - (v.yaw + Math.PI)), Math.cos(me.yaw - (v.yaw + Math.PI))));
  ok(d <= 110 / DEG + 1e-6, '前へは向けない ' + (d * DEG).toFixed(0));
  void n0; void b0;
});

test('弾: 車の中の人は車体と防弾ガラスで守られる（車が少し傷む）。荷台の人には当たる', () => {
  const G = game(), S = G.S, me = S.actors[0], mate = S.actors.find(b => b !== me && b.team === me.team), foe = S.actors.find(b => b.team !== me.team);
  const v = S.veh.find(q => q.team === me.team);
  putBy(G, me, v); step(G, { [me.id]: idle(me, { act: [{ a: 'vehIn' }] }) });
  putBy(G, mate, v, -1.9); step(G, { [mate.id]: idle(mate, { act: [{ a: 'vehIn', seat: 5 }] }) });
  eq(mate.veh && mate.veh.seat, 5, '荷台の右');
  for (const b of S.actors) if (b !== me && b !== mate && b !== foe) { b.alive = false; b.dead = true; }
  // 車の左 15m から運転席の頭（窓）を狙う
  const [fx, fz] = side(v, 15); foe.x = fx; foe.z = fz; foe.y = heightAt(G.w, fx, fz);
  for (let i = 0; i < 60; i++) step(G, { [foe.id]: idle(foe) });
  const aim = (a, h = 1.25) => { const [ex, ey, ez] = eyeOf(S, foe), tx = a.x, ty = a.y + h, tz = a.z; return { yaw: Math.atan2(tx - ex, tz - ez), pitch: Math.atan2(ty - ey, Math.hypot(tx - ex, tz - ez)) }; };
  const hp0 = me.hp, vh0 = v.hp;
  let ev = []; for (let i = 0; i < 40; i++) { const q = aim(me); foe.yaw = q.yaw; foe.pitch = q.pitch; ev.push(...step(G, { [foe.id]: idle(foe, { ...q, fire: i % 6 < 3, ads: true }) })); }
  ok(ev.some(e => e.e === 'shot' && e.id === foe.id), '撃った');
  ok(ev.some(e => e.e === 'imp' && e.k === 'veh'), '車体に当たった');
  eq(me.hp, hp0, '運転している人は無傷');
  ok(v.hp < vh0 && v.hp > vh0 - 30, `車は少し傷む ${(vh0 - v.hp).toFixed(1)}`);
  // 荷台の人を狙う（車の右から）
  const [gx, gz] = side(v, -15); foe.x = gx; foe.z = gz; foe.y = heightAt(G.w, gx, gz);
  const wi = foe.inv.w[foe.ws.slot]; wi.mag = wi.cap; foe.ws.st = 'ready'; foe.ws.t = 0;
  // 反動が戻るまで待つ
  for (let i = 0; i < 90; i++) { const q = aim(mate, 0.95); foe.yaw = q.yaw; foe.pitch = q.pitch; step(G, { [foe.id]: idle(foe, { ...q, ads: true }) }); }
  const mh = mate.hp; ev = [];
  for (let i = 0; i < 60 && mate.alive && !mate.down && mate.hp === mh; i++) { const q = aim(mate, 0.95); foe.yaw = q.yaw; foe.pitch = q.pitch; ev.push(...step(G, { [foe.id]: idle(foe, { ...q, fire: i % 6 < 3, ads: true }) })); }
  ok(mate.hp < mh || mate.down || !mate.alive, '荷台の人には当たる hp=' + mate.hp);
  ok(rayVeh(S, foe.x, foe.y + 1.55, foe.z, 0, -1, 0, 3) == null, '（下向きの線は当たらない）');
});

test('爆発: RPG（車体の真上で 620）2 発で壊れる。中の人も助からない（車ごと撃破）。残骸は燃えて 25 秒で消え、3 分後に本陣で出直す', () => {
  const G = game(), S = G.S, me = S.actors[0], foe = S.actors.find(b => b.team !== me.team), v = S.veh.find(q => q.team === me.team);
  putBy(G, me, v); step(G, { [me.id]: idle(me, { act: [{ a: 'vehIn' }] }) });
  const home = { ...v.home }, id = v.id;
  const boom = () => { S.blasts.push({ x: v.x, y: v.y + 1.3, z: v.z, r: 4.5, dmg: 140, fall: 1.2, kind: 'rpg', by: foe.id, t: 0 }); return run(G, 2, () => ({ [me.id]: idle(me) })); };
  let ev = boom();
  ok(ev.some(e => e.e === 'vehDmg' && e.by === foe.id && e.d > 500), '1 発で 5 割以上 ' + JSON.stringify(ev.filter(e => e.e === 'vehDmg')));
  ok(me.alive && me.hp === me.maxHp, '中の人は無事（車が守る）');
  ok(!v.dead, '1 発では壊れない');
  ev = boom();
  ok(v.dead, '2 発で壊れる');
  ok(ev.some(e => e.e === 'vehBoom' && e.by === foe.id), '壊した人');
  ok(!me.alive && ev.some(e => e.e === 'kill' && e.id === me.id && e.kind === 'vehboom' && e.by === foe.id), '中の人も倒れる（車ごと）');
  ok(!me.veh, '席から外れる');
  run(G, Math.round(26 / S.dt), () => ({}));
  ok(!vehById(S, id), '残骸は消えた');
  ok(!S.veh.some(q => q.team === me.team), 'まだ出直していない');
  run(G, Math.round((VEH[v.type].respawn - 26 + 1) / S.dt), () => ({}));
  const nv = S.veh.find(q => q.team === me.team);
  ok(nv && Math.hypot(nv.x - home.x, nv.z - home.z) < 0.5 && nv.hp === nv.hp0, '3 分後に本陣で新しい車');
  ok(VDMG.rpg * 2 >= VEH.humvee.hp && VDMG.rpg < VEH.humvee.hp, 'RPG 2 発（1 発では壊れない）');
});

test('はねる: 速い車の前の敵は倒れる（運転した人の手柄）。味方は押しのけるだけ', () => {
  const G = game(), S = G.S, me = S.actors[0], mate = S.actors.find(b => b !== me && b.team === me.team), foe = S.actors.find(b => b.team !== me.team);
  const v = S.veh.find(q => q.team === me.team);
  putBy(G, me, v); step(G, { [me.id]: idle(me, { act: [{ a: 'vehIn' }] }) });
  for (const b of S.actors) if (b !== me && b !== mate && b !== foe) { b.alive = false; b.dead = true; }
  run(G, 200, () => ({ [me.id]: idle(me, { mz: 1 }) }));
  ok(v.spd > 10, '速い ' + v.spd.toFixed(1));
  const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw);
  foe.x = v.x + fx * 9; foe.z = v.z + fz * 9; foe.y = heightAt(G.w, foe.x, foe.z);
  const ev = run(G, 60, () => ({ [me.id]: idle(me, { mz: 1 }), [foe.id]: idle(foe) }));
  ok(!foe.alive && ev.some(e => e.e === 'kill' && e.id === foe.id && e.by === me.id && e.kind === 'veh'), 'はねた ' + JSON.stringify(ev.filter(e => e.e === 'runOver')));
  mate.x = v.x + Math.sin(v.yaw) * 9; mate.z = v.z + Math.cos(v.yaw) * 9; mate.y = heightAt(G.w, mate.x, mate.z);
  const mh = mate.hp;
  run(G, 60, () => ({ [me.id]: idle(me, { mz: 1 }), [mate.id]: idle(mate) }));
  ok(mate.alive && mate.hp === mh, '味方は無傷');
  const D = VEH[v.type], dx = mate.x - v.x, dz = mate.z - v.z;
  ok(Math.abs(dx * Math.cos(v.yaw) - dz * Math.sin(v.yaw)) > D.W / 2 || Math.abs(dx * Math.sin(v.yaw) + dz * Math.cos(v.yaw)) > D.L / 2, '車の中に入っていない');
});

test('座った体: 腰は床から 0.47m、足は前へ曲がる。運転は両手が前（ハンドル）。荷台は銃を持つ', () => {
  const G = game(), S = G.S, me = S.actors[0], v = S.veh.find(q => q.team === me.team);
  putBy(G, me, v); step(G, { [me.id]: idle(me, { act: [{ a: 'vehIn' }] }) });
  step(G, { [me.id]: idle(me) });
  const p = poseInput(me), P = new Float32Array(NBONE * 12); computePose({ ...p, x: 0, y: 0, z: 0, yaw: 0 }, P);
  eq(p.seat, 1, '運転'); eq(p.hold, 'none', '銃はしまう');
  // 骨: 0 腰・7 左手・10 右手・13 左足・16 右足（12 ずつ。0〜2 が位置）
  const s = (p.h || 1.8) / 1.8, Y = (i) => P[i * 12 + 1], Z = (i) => P[i * 12 + 2];
  ok(Math.abs(Y(0) - 0.47 * s) < 0.12, '腰の高さ ' + Y(0).toFixed(2));
  ok(Z(13) > 0.3 && Z(16) > 0.3 && Y(13) < 0.2, '足は前の床 ' + [Z(13), Y(13)].map(n => n.toFixed(2)).join(','));
  ok(Z(7) > 0.25 && Z(10) > 0.25 && Y(7) > 0.7 && Y(10) > 0.7, '両手は前（ハンドル） ' + [Z(7), Y(7), Z(10), Y(10)].map(n => n.toFixed(2)).join(','));
  for (let k = 0; k < 4; k++) step(G, { [me.id]: idle(me, { act: [{ a: 'vehSeat' }] }) });
  const p2 = poseInput(me); eq(p2.seat, 3, '荷台'); ok(p2.hold !== 'none', '銃を持つ ' + p2.hold);
});
