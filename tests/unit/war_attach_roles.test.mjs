// アタッチメントの役目（12-11 03:25「数値も任せる（分かりやすさと整合性、数値としてちゃんと役割を果たしていること）」）:
//  どれも役目が 1 つあり、その数値が実際に効く（反動・構え・音・炎・弾速・揺れ・装弾数）。前の版の名前は近い役目の物へ読み替える
import { test, ok, eq } from '../lib/t.mjs';
import { ATTACH, attachOptions, isSupp, attAlias, capOf } from '../../src/engine/data/weapons.js';
import { makeWeapon } from '../../src/engine/actor.js';
import { attMods, swayK } from '../../src/engine/weapon.js';
import { gunModel } from '../../src/render/guns.js';

const M = (o) => attMods(makeWeapon({ id: 'm4a1', ...o }));

test('名前: どのアタッチメントにも日本語と英語の名前があり、説明がある（標準・なし・色は除く）', () => {
  for (const [slot, g] of Object.entries(ATTACH)) for (const [k, v] of Object.entries(g)) {
    if (slot === 'finish' || k === 'none') continue;
    ok(v.name && v.en, `${slot}.${k} の名前`);
    if (k !== 'std') ok(v.desc, `${slot}.${k} の説明`);
  }
});

test('銃口: それぞれの役目が効く（炎・跳ね上がり・横と初弾・音・弾速）と引きかえ', () => {
  const b = M({});
  ok(M({ muzzle: 'flash' }).flash < 0.2 * b.flash, 'フラッシュハイダーは炎が小さい');
  const c = M({ muzzle: 'comp' }); ok(c.rcv <= 0.85 && c.noise > 1, 'コンペンセイターは縦反動 −15%・音が大きい');
  const k = M({ muzzle: 'brake' }); ok(k.rch < 0.9 && k.rcfirst < 0.9 && k.noise > 1.2 && k.flash > 1, 'マズルブレーキは横・初弾の反動・音と炎が大きい');
  const s1 = M({ muzzle: 'supp' }), s2 = M({ muzzle: 'suppL' });
  ok(s1.noise < 0.6 && s2.noise < s1.noise && s1.flash === 0 && s2.flash === 0, 'サプレッサーは音が小さく炎がない（長いほど静か）');
  ok(s2.adsK > s1.adsK && swayK(makeWeapon({ id: 'm4a1', muzzle: 'suppL' })) > 1, '長いサプレッサーは構えが遅く揺れる');
  const l = M({ muzzle: 'long' }); ok(l.vel > 1.1 && l.dmg > 1 && l.acc < 1 && l.adsK > 1, '長銃身は弾が速く集まるが、構えが遅い');
  ok(isSupp('supp') && isSupp('suppL') && isSupp('psupp') && !isSupp('long'), '消音器の判定');
});

test('グリップ: バーティカル（縦反動）・アングルド（ADS）・スタビー（縦横と持ち替え）・ハンドストップ（初弾と揺れ）', () => {
  const v = M({ grip: 'vert' }), a = M({ grip: 'angled' }), s = M({ grip: 'stubby' }), h = M({ grip: 'handstop' });
  ok(v.rcv <= 0.85 && v.adsK > 1, 'バーティカルは縦反動 −15%・ADS が少し遅い');
  ok(a.adsK < 0.95 && a.rcv === 1, 'アングルドは ADS が速い');
  ok(s.rcv < 1 && s.rch < 1 && s.drawK < 1, 'スタビーは縦横と持ち替え');
  ok(h.rcfirst < 0.9 && h.ctrl > 1 && h.ads < 0, 'ハンドストップは初弾・揺れ・ADS');
  ok(attachOptions('m4a1').grip.join() === 'none,vert,angled,stubby,handstop,bipod', '小銃のグリップ ' + attachOptions('m4a1').grip.join());
  const vg = gunModel('m4a1', { grip: 'vert' }); ok(vg.pts.gripL, 'バーティカルグリップの形と左手');
});

test('弾倉: 拡張は数が増えて替えが遅い・連結は替えが速い', () => {
  ok(capOf('m4a1', 'ext') > capOf('m4a1', 'std'), '拡張は数が増える');
  ok(M({ mag: 'ext' }).reload > 1 && M({ mag: 'fast' }).reload < 1, '替える時間');
});

test('前の版の名前は近い役目の物へ読み替える（保存した装備）', () => {
  eq(attAlias('sight', 'acog'), 'prism4'); eq(attAlias('grip', 'stabil'), 'handstop'); eq(attAlias('muzzle', 'heavy'), 'long'); eq(attAlias('boost', 'g33'), 'b3x');
  const wi = makeWeapon({ id: 'm4a1', sight: 'acog', grip: 'vskel', muzzle: 'tactical', boost: 'g33' });
  eq(wi.att.sight, 'prism4', '照準器'); eq(wi.att.grip, 'vert', 'グリップ'); eq(wi.att.muzzle, 'comp', '銃口');
  const w2 = makeWeapon({ id: 'm4a1', sight: 'holo', boost: 'g33' }); eq(w2.att.boost, 'b3x', 'ブースター');
});
