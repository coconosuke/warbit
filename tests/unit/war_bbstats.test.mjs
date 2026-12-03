// 12-03「動きと銃を本家に寄せる」: 大規模戦の銃は BattleBit Wiki の数字（連射・構える時間・走る速さ・リロード・ダメージ）
import { test, ok, eq } from '../lib/t.mjs';
import { WEAPONS, warW, WAR_BB } from '../../src/engine/data/weapons.js';
import { warGun } from '../../src/war/guns.js';
import { createGame, step } from '../../src/engine/engine.js';
import { curW } from '../../src/engine/actor.js';

test('本家にある銃は Wiki の数字: M4A1 700 発/分・構え 0.24 秒・リロード 3.79 秒・ダメージ 30。Vector 22・P90 28・Glock 18 19', () => {
  const m = warW('m4a1');
  eq(m.rpm, 700); eq(m.ads, 0.24); ok(Math.abs(m.rl.tac - 3.79) < 0.01, 'リロード ' + m.rl.tac); ok(m.rl.fast < m.rl.tac, '落とす方が速い');
  eq(warGun('m4a1').dmg, 30); eq(warGun('vector').dmg, 22); eq(warGun('p90').dmg, 28); eq(warGun('g18').dmg, 19); eq(warGun('aug').dmg, 31);
  for (const id of Object.keys(WAR_BB)) ok(WEAPONS[id], '銃がある ' + id);
});

test('本家にない銃も同じ種類の傾き: 構えは速く・リロードは遅い（前の数字より）。散弾銃・狙撃銃・回転式は前のまま', () => {
  for (const id of ['mk18', 'hk416', 'mpx', 'mp9', 'g17', 'm1911']) {
    const W = WEAPONS[id], X = warW(id);
    ok(X.ads < W.ads && X.rl.tac > W.rl.tac, `${id}: 構え ${W.ads}→${X.ads}・リロード ${W.rl.tac}→${X.rl.tac}`);
  }
  for (const id of ['r870', 'at308', 'python']) { const W = WEAPONS[id], X = warW(id); ok(X.ads === W.ads && X.rl.tac === W.rl.tac, id + ' 前のまま'); }
});

test('走る速さは本家の倍率: 短機関銃・拳銃は小銃より速く、7.62×51・機関銃は遅い。大規模戦の人だけ（ほかのモードは前のまま）', () => {
  const G = createGame({ map: 'riverbend', mode: 'war', size: 'small', seed: 3, bots: false });
  step(G, {});
  const me = G.S.actors[0];
  const speed = (id) => { me.inv.w[0] = { ...me.inv.w[0], id }; me.ws.slot = 0; const W = curW(me); return W.runBB; };
  ok(me.warCls, '大規模戦の兵科');
  const ar = speed('m4a1'), smg = speed('mp7'), lmg = speed('m249'), br = speed('scarh');
  ok(smg > ar && ar > br && br > lmg, `MP7 ${smg} > M4A1 ${ar} > SCAR-H ${br} > M249 ${lmg}`);
});
