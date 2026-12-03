// 12-03 16:48「敵のスコープの反射の光が大き過ぎる。光で体全体隠れてる。ちゃんとスコープの反射にとどめて」
//  きらめきの大きさ（glint.js）と、置き場所（銃の形のスコープの対物レンズ optic.zf）
import { test, ok } from '../lib/t.mjs';
import { glintPx, glintSize, GLINT } from '../../src/app/glint.js';
import { ATTACH, zoomsOf } from '../../src/engine/data/weapons.js';
import { gunModel } from '../../src/render/guns.js';

const DEG = Math.PI / 180, H = 390, BODY = 1.8;
const eye = 52 * DEG, zoom8 = 7 * DEG;

test('きらめき: 近く〜中くらい（60m まで）は頭ほどの芯と、体の半分より小さいにじみ（前は 60m で 5m の光の玉）', () => {
  for (const d of [8, 15, 25, 40, 60]) {
    const px = glintPx(d, eye, H), { core, halo } = glintSize(d, px, 1);
    ok(core * 2 <= 0.45, `${d}m: 芯の直径 ${(core * 2).toFixed(2)}m`);
    ok(halo * 2 <= BODY * 0.5, `${d}m: にじみの直径 ${(halo * 2).toFixed(2)}m（体 ${BODY}m）`);
    ok(halo >= core, `${d}m: にじみ ≥ 芯`);
  }
  // 前の作り（芯の半径 = 距離×0.016、にじみ ×2.6）より、ずっと小さい
  const d = 60, old = Math.max(0.12, d * 0.016) * 2.6, { halo } = glintSize(d, glintPx(d, eye, H), 1);
  ok(halo < old * 0.25, `60m のにじみ ${halo.toFixed(2)}m（前 ${old.toFixed(2)}m）`);
});

test('きらめき: スコープで拡大して見ると、光はレンズの所だけ（体の 1/4 より小さい）', () => {
  for (const d of [30, 60, 120, 200, 300]) {
    const px = glintPx(d, zoom8, H), { core, halo } = glintSize(d, px, 1, 0.029);
    ok(core * 2 <= BODY * 0.25, `${d}m・8 倍: 芯 ${(core * 2).toFixed(2)}m`);
    ok(halo * 2 <= BODY * 0.4, `${d}m・8 倍: にじみ ${(halo * 2).toFixed(2)}m`);
    ok(core >= 0.029 * 0.7, `${d}m・8 倍: レンズより小さくはしすぎない ${core.toFixed(3)}`);
  }
});

test('きらめき: 遠くても点は残る（画面で半径 1 画素以上。狙撃手の居場所の手がかり）', () => {
  for (const d of [100, 200, 400, 600]) {
    const px = glintPx(d, eye, H), { core } = glintSize(d, px, 1);
    ok(core / px >= 1.0, `${d}m: 芯の半径 ${(core / px).toFixed(2)} 画素`);
  }
  // 描く画像の解像度を下げているとき（1 画素が大きい）も、その 1 画素は切らない
  const d = 150, px = glintPx(d, eye, H), pxB = glintPx(d, eye, H * 0.6), { core } = glintSize(d, px, 1, GLINT.lens, pxB);
  ok(core / pxB >= 1.05, `解像度を下げた画像で ${(core / pxB).toFixed(2)} 画素`);
});

test('きらめき: 光るスコープ（6 倍以上）は、銃の形に対物レンズの前の位置と半径がある（そこに光を置く）', () => {
  let n = 0;
  for (const k of Object.keys(ATTACH.sight)) {
    const s = ATTACH.sight[k], mx = Math.max(...(zoomsOf({ sight: k }) || [s.zoom || 1]));
    if (mx < 6) continue;
    for (const wid of ['hk416', 'at308']) {
      const g = gunModel(wid, { sight: k }), o = g && g.pts && g.pts.optic;
      ok(o && o.scope, `${wid}+${k}: スコープ`);
      ok(o.zf != null && o.zf > o.z && o.rf > 0.012 && o.rf < 0.05, `${wid}+${k}: 対物レンズ zf=${o.zf} rf=${o.rf}`);
      n++;
    }
  }
  ok(n >= 8, '6 倍以上のスコープ ' + n);
});
