// 分隊長の要請（12-04 16:16・16:22。war/callin.js・research/WARBIT.md の 99）
import { test, ok, eq } from '../lib/t.mjs';
import { createGame, step } from '../../src/engine/engine.js';
import { heightAt } from '../../src/war/world.js';
import { CALLIN, callinOK } from '../../src/war/callin.js';
import { restoreWorld } from '../../src/war/destruct.js';

const idle = (a, o = {}) => Object.assign({ mx: 0, mz: 0, yaw: a.yaw, pitch: a.pitch || 0, stance: 0, lean: 0, sprint: false, fire: false, ads: false, act: null }, o);
function setup(mode = 'conquest') {
  const G = createGame({ map: 'riverbend', mode: 'war', wmode: mode, size: 'small', seed: 3, bots: true, per: 2 }); step(G, {});
  const S = G.S, me = S.actors[0];
  S.actors.forEach((b, i) => { if (b !== me) { b.ai = null; b.alive = false; b.dead = true; b.x = -500; if (b.pid == null) b.pid = 100 + i; } });
  me.sqIdx = 0;
  // 戦場の中の開けた平らな所（8m 四方に物がなく、高さの差 0.3m まで）
  const R = S.m.rect, w0 = G.w;
  let x = 0, z = 0;
  for (let k = 0; k < 400; k++) {
    x = R[0] + 40 + (R[2] - R[0] - 80) * ((k * 37) % 100) / 100; z = R[1] + 40 + (R[3] - R[1] - 80) * ((k * 61) % 100) / 100;
    const h = [[-8, -8], [8, -8], [-8, 8], [8, 8], [0, 0], [0, 20]].map(([a, c]) => heightAt(w0, x + a, z + c));
    if (Math.max(...h) - Math.min(...h) < 0.4 && !w0.boxes.some(b => b.alive && b.x1 > x - 9 && b.x0 < x + 9 && b.z1 > z - 9 && b.z0 < z + 25) && !w0.cyls.some(c => c.alive && Math.abs(c.x - x) < 9 && c.z > z - 9 && c.z < z + 25)) break;
  }
  Object.assign(me, { x, z, y: heightAt(G.w, x, z), yaw: 0, pitch: -0.2, vx: 0, vz: 0 });
  for (const v of S.veh || []) v.z += 3000;
  S.m.sqp = { [me.team + ':' + me.squad]: 5000 };
  return { G, S, w: G.w, me };
}
const act = (G, me, a) => step(G, { [me.id]: idle(me, { act: [a] }) });

test('要請: モードごと（コンクエストは全部・ドミネーションは砲撃なし・チームデスマッチはなし）', () => {
  const S0 = { war: true, m: { mode: 'conquest' } }, S1 = { war: true, m: { mode: 'domination' } }, S2 = { war: true, m: { mode: 'tdm' } };
  ok(Object.keys(CALLIN).every(k => callinOK(S0, k)), 'コンクエスト');
  ok(callinOK(S1, 'sandbag') && callinOK(S1, 'supply') && !callinOK(S1, 'arty'), 'ドミネーション');
  ok(Object.keys(CALLIN).every(k => !callinOK(S2, k)), 'チームデスマッチ');
});

test('土のう: 分隊長が目の前に建てる（分隊ポイント 100）。弾を止め、体は通れない。分隊長でなければ・ポイントが足りなければ建たない。次の試合で消える', () => {
  const { G, S, w, me } = setup();
  const n0 = w.boxes.length, key = me.team + ':' + me.squad;
  const ev = act(G, me, { a: 'callin', k: 'sandbag' });
  const b = w.boxes.slice(n0).find(q => q.alive && q.kind === 'sandbag' && q.built === 'sandbag');
  ok(b && ev.some(e => e.e === 'callin' && e.k === 'build'), '建った');
  eq(S.m.sqp[key], 4900, 'ポイント');
  ok(b.z0 > me.z + 1 && b.z0 < me.z + 1.6 && b.y1 - heightAt(w, me.x, me.z) > 0.9, '目の前・腰より高い');
  // 弾を止める（向こうから撃つ）
  const foe = S.actors.find(q => q.team !== me.team);
  S.bullets.push({ x: me.x, y: me.y + 0.6, z: b.z1 + 20, vx: 0, vy: 0, vz: -900, pen: 2600, pen0: 2600, k: 1, owner: foe.id, team: foe.team, wid: 'm4a1', cal: '556', am: 'ap', t: 0, dist: 0, pellet: false, tr: false, lag: 0, skip: foe.id, less: false, shell: null });
  const hp0 = me.hp; for (let i = 0; i < 6; i++) step(G, {});
  ok(me.hp === hp0, '土のうが弾を止める');
  // 歩いても通れない
  for (let i = 0; i < 120; i++) step(G, { [me.id]: idle(me, { mz: 1 }) });
  ok(me.z < b.z0, '通れない z=' + me.z.toFixed(2));
  // 分隊長でない
  me.sqIdx = 1; const e2 = act(G, me, { a: 'callin', k: 'sandbag' }); ok(e2.some(e => e.e === 'callin' && e.k === 'no' && e.why === 'who'), '分隊長だけ'); me.sqIdx = 0;
  S.m.sqp[key] = 50; const e3 = act(G, me, { a: 'callin', k: 'hesco' }); ok(e3.some(e => e.e === 'callin' && e.k === 'no' && e.why === 'pts'), 'ポイントが足りない');
  restoreWorld(w);
  ok(!w.boxes.some(q => q.built), '次の試合で消える');
});

test('砲撃: 照準の先へ 7 秒で 105mm の榴弾 8 発（半径 22m）。チームで 2 分に 1 回。補給の投下は 8 秒で大きい弾薬箱', () => {
  const { G, S, w, me } = setup();
  me.pitch = -0.35; // 前の地面
  let ev = act(G, me, { a: 'callin', k: 'arty' });
  const c = ev.find(e => e.e === 'callin' && e.k === 'call');
  ok(c && Math.hypot(c.x - me.x, c.z - me.z) > 3, '照準の先 ' + (c ? Math.hypot(c.x - me.x, c.z - me.z).toFixed(1) : '-'));
  me.z -= 45; // 後ろへ離れる
  let booms = [], kills = []; for (let i = 0; i < 60 * 17; i++) for (const e of step(G, {})) { if (e.e === 'boom' && e.kind === 'he105') booms.push(e); if (e.e === 'kill' && e.id === me.id) kills.push(e.kind + '@' + i); }
  ok(!kills.length, '離れていれば当たらない ' + kills.join(',') + ' rect ' + S.m.rect.map(v => v.toFixed(0)).join(',') + ' me ' + me.x.toFixed(0) + ',' + me.z.toFixed(0));
  eq(booms.length, 8, '8 発');
  ok(booms.every(b => Math.hypot(b.x - c.x, b.z - c.z) <= 22.5), '半径 22m');
  ev = act(G, me, { a: 'callin', k: 'arty' }); ok(ev.some(e => e.e === 'callin' && e.why === 'cool'), '2 分に 1 回 ' + JSON.stringify(ev.filter(e => e.e === 'callin')) + ' alive ' + me.alive);
  // 補給
  const n0 = (S.ammo || []).length;
  act(G, me, { a: 'callin', k: 'supply' });
  for (let i = 0; i < 60 * 9; i++) step(G, {});
  ok((S.ammo || []).length === n0 + 1 && S.ammo[S.ammo.length - 1].drop && S.ammo[S.ammo.length - 1].big, '補給の箱が降りた');
});
