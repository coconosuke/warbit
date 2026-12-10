// 大規模戦の銃の扱いと威力（12-11 03:25「数値も任せる（分かりやすさと整合性、数値としてちゃんと役割を果たしていること）」）:
//  威力は口径と銃口の速さ、連射の速さで釣り合わせる。構え・リロードは種類ごとの傾き。走る速さは種類と重さ
import { test, ok, eq } from '../lib/t.mjs';
import { WEAPONS, warW } from '../../src/engine/data/weapons.js';
import { warGun } from '../../src/war/guns.js';
import { createGame, step } from '../../src/engine/engine.js';
import { curW } from '../../src/engine/actor.js';

const ttk = (id) => { const W = warW(id), d = warGun(id).dmg, n = Math.ceil(100 / d); return { n, t: (n - 1) * 60 / W.rpm }; };

test('威力: 口径が大きいほど重く、同じ口径なら銃身の長い方が少し重い。倒すまでの時間は種類の中でそろう', () => {
  ok(warGun('scarh').dmg > warGun('m4a1').dmg && warGun('m4a1').dmg > warGun('p90').dmg, '7.62 > 5.56 > 5.7');
  ok(warGun('m4a1').dmg >= warGun('mk18').dmg, '長い銃身（M4A1）≥ 短い（Mk18）');
  eq(warGun('at308').dmg, 65, '狙撃銃'); eq(warGun('m2hb').dmg, 60, '銃座');
  for (const id of ['m4a1', 'hk416', 'aug', 'g36c', 'scarl']) { const r = ttk(id); ok(r.n === 4 && r.t > 0.18 && r.t < 0.3, `${id}: ${r.n} 発・${r.t.toFixed(2)} 秒`); }
  for (const id of ['mp5', 'mp7', 'vector', 'ump45', 'p90', 'evo3']) { const r = ttk(id); ok(r.t > 0.15 && r.t < 0.3, `${id}: ${r.n} 発・${r.t.toFixed(2)} 秒`); }
});

test('構えは速く・リロードは長い（小銃・短機関銃・拳銃）。散弾銃・狙撃銃・回転式は基のまま', () => {
  for (const id of ['mk18', 'hk416', 'mpx', 'mp9', 'g17', 'm1911']) { const W = WEAPONS[id], X = warW(id); ok(X.ads < W.ads && X.rl.tac > W.rl.tac, `${id}: 構え ${W.ads}→${X.ads}・リロード ${W.rl.tac}→${X.rl.tac}`); }
  for (const id of ['r870', 'at308', 'python']) { const W = WEAPONS[id], X = warW(id); ok(X.ads === W.ads && X.rl.tac === W.rl.tac, id + ' 基のまま'); }
});

test('走る速さ: 短機関銃・拳銃は小銃より速く、7.62×51・機関銃は遅い', () => {
  const G = createGame({ map: 'riverbend', mode: 'war', size: 'small', seed: 3, bots: false }); step(G, {});
  const me = G.S.actors[0];
  const speed = (id) => { me.inv.w[0] = { ...me.inv.w[0], id }; me.ws.slot = 0; return curW(me).runK; };
  const ar = speed('m4a1'), smg = speed('mp7'), lmg = speed('m249'), br = speed('scarh');
  ok(smg > ar && ar > br && br > lmg, `PD-46 ${smg} > M4A1 ${ar} > MR-7 ${br} > M249 ${lmg}`);
});
