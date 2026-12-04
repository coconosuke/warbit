// 歩兵と乗り物の HUD の同期（12-04 03:09「歩兵でも乗り物でも共通の項目の配置や大きさ、濃度は同期できるようにして」）
import { test, ok, eq } from '../lib/t.mjs';
import { isCommon, isSynced, vehOv, SYNC_KEYS } from '../../src/ui/hudlayout.js';

test('HUD の同期: 共通の項目（撃つ・構える・ミニマップ・移動スティックなど）は既定で歩兵の場所・大きさ・濃さを使う。乗り物だけの項目（降りる・視点・乗り物の様子・席）は別', () => {
  for (const id of ['fire', 'ads', 'reload', 'spot', 'pause', 'i_minimap', 'i_feed', 'stick']) ok(isCommon(id), id + ' は共通');
  for (const id of ['veh', 'view', 'i_vehp', 'i_seats', 'vault', 'crouch']) ok(!isCommon(id), id + ' は共通でない');
  const S = { hud: { fire: { x: 120, y: 80, s: 1.3, o: 0.6 }, gear: { x: 50, y: 60 }, i_minimap: { s: 0.8 } }, hudVeh: { 'g.d': {} } };
  eq(JSON.stringify(vehOv(S, 'g.d', 'fire')), JSON.stringify({ x: 120, y: 80, s: 1.3, o: 0.6 }), '撃つボタンは歩兵と同じ');
  eq(vehOv(S, 'g.d', 'i_minimap').s, 0.8, 'ミニマップの大きさも同じ');
  eq(vehOv(S, 'g.d', 'nade').x, 50, '投げ物は前の「投げ物・装備」の場所');
  // 隠すのは HUD ごと
  S.hudVeh['g.d'].fire = { hide: true };
  ok(isSynced('fire', S.hudVeh['g.d'].fire) && vehOv(S, 'g.d', 'fire').hide && vehOv(S, 'g.d', 'fire').x === 120, '隠しても同期のまま');
  // 同期を切ると、その HUD の値
  S.hudVeh['g.d'].ads = { x: 300, y: 40, sync: false };
  ok(!isSynced('ads', S.hudVeh['g.d'].ads), '切った項目は別');
  eq(vehOv(S, 'g.d', 'ads').x, 300, '乗り物の値');
  // 0.1.85 で乗り物の HUD で動かした項目（sync の印なし）は、動かした値を残す
  S.hudVeh['g.p'] = { reload: { x: 222 } };
  eq(vehOv(S, 'g.p', 'reload').x, 222, '前に動かした値は残る');
  // 同期を入れた項目は、自分の値があっても歩兵の値
  S.hudVeh['g.p'].fire = { x: 1, sync: true };
  eq(vehOv(S, 'g.p', 'fire').x, 120, '同期を入れると歩兵の値');
  // 歩兵を動かすと乗り物も変わる
  S.hud.fire.x = 140; eq(vehOv(S, 'g.d', 'fire').x, 140, '歩兵で動かすと乗り物も動く');
  // 共通でない項目は同期しない
  S.hud.veh = { x: 10 }; eq(vehOv(S, 'g.d', 'veh').x, undefined, '降りるボタンは乗り物の値（既定）');
  ok(SYNC_KEYS.includes('s') && SYNC_KEYS.includes('o') && SYNC_KEYS.includes('x'), '場所・大きさ・濃さ');
});
