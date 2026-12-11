// 付属品の数値の短い説明（12-11 03:35「普通にあらゆる fps で使われてる単語でいいよ。縦反動、横反動、マズルフラッシュみたいな」）:
//  項目名は FPS で広く使われる言葉。良くなる方を ▲・悪くなる方を ▼。装備の画面（loadout.js）と出撃の画面の LOADOUT（game.js）で同じ
import { ATTACH, capOf } from '../engine/data/weapons.js';

export function attFx(k, v, wid) {
  const A = ATTACH[k] && ATTACH[k][v]; if (!A) return '';
  const t = [], pc = (x) => `${x > 1 ? '+' : '−'}${Math.round(Math.abs(x - 1) * 100)}%`;
  const add = (label, x, lowGood) => { if (x == null || Math.abs(x - 1) < 0.005) return; const good = lowGood ? x < 1 : x > 1; t.push(`${good ? '▲' : '▼'}${label} ${pc(x)}`); };
  if (k === 'mag' && wid) t.push(`装弾数 ${capOf(wid, v)}`);
  if (A.zooms) t.push(`倍率 ${Math.min(...A.zooms)}〜${Math.max(...A.zooms)}x`);
  else if (A.zoom && A.zoom > 1.5) t.push(`倍率 ${A.zoom.toFixed(1)}x`);
  if (A.roll) t.push('傾けて等倍'); else if (A.ret === 'reddot' && A.roll === 0) t.push('上で等倍');
  add('縦反動', A.rcv, true); add('横反動', A.rch, true); add('初弾反動', A.rcfirst, true);
  if (A.ads) t.push(`${A.ads < 0 ? '▲' : '▼'}ADS 時間 ${A.ads > 0 ? '+' : '−'}${Math.round(Math.abs(A.ads) * 1000)}ms`);
  add('ADS 時間', A.adsK, true); add('持ち替え時間', A.drawK, true); add('リロード時間', A.reload, true);
  add('弾速', A.vel, false); add('威力（遠距離）', A.dmg, false); add('集弾性', A.acc != null ? 1 / A.acc : null, false); add('安定性', A.ctrl, false);
  add('射撃音', A.noise, true);
  if (A.flash != null && Math.abs(A.flash - 1) > 0.005) t.push(A.flash === 0 ? '▲マズルフラッシュ なし' : `${A.flash < 1 ? '▲' : '▼'}マズルフラッシュ ${pc(A.flash)}`);
  add('移動速度', A.move, false); add('腰撃ち精度', A.hip != null ? 1 / A.hip : null, false); add('拡散', A.spread, true);
  if (A.bipod) t.push('展開時 ▲縦反動 −40%・揺れなし／未展開 ▼反動 +40%');
  if (A.light) t.push('ライト');
  return t.join('　');
}
