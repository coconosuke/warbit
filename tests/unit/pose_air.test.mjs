// 11-27: ほかの人から見た体: 跳んでいる間は足を引き上げる・乗り越えは片手を物の上につき、足をそろえて振り上げる
import { test, ok } from '../lib/t.mjs';
import { computePose, NBONE } from '../../src/engine/pose.js';

const base = () => ({ x: 0, y: 0, z: 0, yaw: 0, pitch: 0, h: 1.8, stance: 0, lean: 0, moveX: 0, moveZ: 0, phase: 0, hold: 'rifle', ads: 0, low: 0, reload: -1, fire: 0, state: 'normal', stateT: 0 });
const pose = (p) => { const B = new Float32Array(NBONE * 12); computePose(p, B); return B; };
const Y = (B, i) => B[i * 12 + 1];
// 骨の番号: 7 handL・13 footL・16 footR
test('跳んでいる: 足が上がる', () => {
  const g = pose(base()), a = pose(Object.assign(base(), { air: 1 }));
  ok(Y(a, 13) > Y(g, 13) + 0.12, '左足 ' + Y(g, 13).toFixed(2) + '→' + Y(a, 13).toFixed(2));
  ok(Y(a, 16) > Y(g, 16) + 0.08, '右足 ' + Y(g, 16).toFixed(2) + '→' + Y(a, 16).toFixed(2));
});
test('乗り越え: 越える間は足を振り上げ、左手を物の上（前の 0.9m の高さ）につく', () => {
  const g = pose(base()), v = pose(Object.assign(base(), { vaultU: 0.35, vaultP: [0, 0.9, 0.5], stance: 0.5 }));
  ok(Y(v, 13) > Y(g, 13) + 0.15, '足 ' + Y(g, 13).toFixed(2) + '→' + Y(v, 13).toFixed(2));
  const hx = v[7 * 12], hy = Y(v, 7), hz = v[7 * 12 + 2];
  ok(Math.hypot(hx - 0, hy - 0.9, hz - 0.5) < 0.25, '手が物の上 ' + [hx, hy, hz].map(n => n.toFixed(2)).join(','));
});

// 12-03（本家 3.0 の試遊「立ちから伏せ・しゃがみから伏せの新しい動き」）: 伏せへの途中は胴を前へ落とし、左手を前の地面につく。
//  しゃがみ・伏せ終わりの形は変えない
test('伏せへの途中: 左手を前の地面につく（しゃがみ・伏せの形は前のまま）', () => {
  const mid = pose(Object.assign(base(), { stance: 1.5 })), cr = pose(Object.assign(base(), { stance: 1 })), pr = pose(Object.assign(base(), { stance: 2 }));
  const hy = Y(mid, 7), hz = mid[7 * 12 + 2], py = Y(mid, 0);
  ok(hy < 0.2, '左手が地面の近く ' + hy.toFixed(2));
  ok(hz > mid[0 * 12 + 2] + 0.3, '左手は腰より前 ' + hz.toFixed(2));
  ok(Y(cr, 7) > 0.5, 'しゃがみの左手は銃に ' + Y(cr, 7).toFixed(2));
  ok(pr[7 * 12] < 0 && mid[7 * 12] > 0.05, '伏せ終わりの左手は銃（体の前の真ん中寄り）、途中は体の左の地面 ' + pr[7 * 12].toFixed(2) + ' / ' + mid[7 * 12].toFixed(2));
  ok(py < Y(cr, 0), '途中は腰がしゃがみより低い ' + py.toFixed(2));
});
