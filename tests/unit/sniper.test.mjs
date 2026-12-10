import { test, ok, eq, near } from '../lib/t.mjs';
import { createGame, step } from '../../src/engine/engine.js';
import { WEAPONS, zoomOf, attachOptions, opticOf, ATTACH } from '../../src/engine/data/weapons.js';
import { makeWeapon } from '../../src/engine/actor.js';
import { gunModel } from '../../src/render/guns.js';
import { renderSfx, gunKeys } from '../../src/audio/synth.js';
import { PVP_ARMOR } from '../../src/engine/move.js';

// 訓練場で、主武器を狙撃銃（AT308・狙撃用スコープ）に持ち替えた人
function mkSniper() {
  const G = createGame({ map: 'training', mode: 'train', seed: 7, team: 1, house: false });
  const p = G.S.actors[0];
  p.inv.w[0] = makeWeapon({ id: 'at308', sight: 'sniper', ammo: 'ap' });
  p.ws.slot = 0; p.ws.st = 'draw'; p.ws.t = 0.1;
  for (let i = 0; i < 30; i++) step(G, { [p.id]: { yaw: p.yaw, pitch: 0 } });
  return { G, p, wi: p.inv.w[0] };
}

test('sniper: ボルトアクションは1発ごとにボルトを操作し（約0.95秒）、その間は撃てない', () => {
  const { G, p, wi } = mkSniper();
  eq(p.ws.st, 'ready', '構えられる');
  const mag0 = wi.mag;
  let ev = step(G, { [p.id]: { yaw: p.yaw, pitch: 0, fire: true } });
  ok(ev.some(e => e.e === 'shot'), '撃てる');
  ok(ev.some(e => e.e === 'bolt' && e.id === p.id), 'ボルトの操作が始まる（音と薬莢の合図）');
  eq(p.ws.st, 'pump', 'ボルトの操作中');
  eq(wi.ch, 0, '薬室は空');
  // 押し直しても、ボルトの操作が終わるまでは撃てない
  let shots = 0;
  for (let i = 0; i < 50; i++) { const fire = i % 2 === 0; ev = step(G, { [p.id]: { yaw: p.yaw, pitch: 0, fire } }); shots += ev.filter(e => e.e === 'shot').length; }
  eq(shots, 0, '0.83秒のあいだは撃てない');
  for (let i = 0; i < 12; i++) step(G, { [p.id]: { yaw: p.yaw, pitch: 0 } });
  eq(p.ws.st, 'ready', 'ボルトを押して次の弾が入った');
  eq(wi.ch, 1, '薬室に弾'); eq(wi.mag, mag0 - 1, '弾倉から1発');
  ev = step(G, { [p.id]: { yaw: p.yaw, pitch: 0, fire: true } });
  ok(ev.some(e => e.e === 'shot'), '次の1発');
});

test('sniper: 倍率のボタン（zoom）でスコープの倍率が4倍と8倍に切り替わる（ほかのスコープは固定）', () => {
  const { G, p, wi } = mkSniper();
  eq(zoomOf(wi), 4, '最初は4倍');
  let ev = step(G, { [p.id]: { yaw: p.yaw, pitch: 0, act: [{ a: 'zoom' }] } });
  ok(ev.some(e => e.e === 'zoom' && e.z === 8), '8倍に');
  eq(zoomOf(wi), 8);
  ev = step(G, { [p.id]: { yaw: p.yaw, pitch: 0, act: [{ a: 'zoom' }] } });
  eq(zoomOf(wi), 4, '4倍に戻る');
  eq(zoomOf(makeWeapon({ id: 'at308', sight: 'prism4' })), 4, '4倍のプリズムサイトは4倍のまま');
  eq(zoomOf(makeWeapon({ id: 'at308', sight: 'lpvo' })), 4, '等倍〜4倍は4倍から');
  ok(attachOptions('at308').sight[0] === 'sniper', '既定は狙撃用スコープ');
});

test('sniper: 構えると照準が揺れる（伏せると小さく、構えていないと揺れない）。弾も揺れた向きへ飛ぶ', () => {
  const { G, p } = mkSniper();
  const swing = (stance) => {
    let m = 0;
    for (let i = 0; i < 150; i++) { step(G, { [p.id]: { yaw: p.yaw, pitch: 0, ads: true, stance } }); if (i > 60) m = Math.max(m, Math.hypot(p.ws.sx, p.ws.sy)); }
    return m;
  };
  const stand = swing(0), prone = swing(2);
  ok(stand > 0.05 && stand < 0.4, `立って構えると揺れる ${stand.toFixed(3)}°`);
  ok(prone < stand * 0.5, `伏せると小さい ${prone.toFixed(3)}° < ${stand.toFixed(3)}°`);
  for (let i = 0; i < 60; i++) step(G, { [p.id]: { yaw: p.yaw, pitch: 0, ads: false, stance: 0 } });
  eq(p.ws.sx, 0, '構えていないと揺れない');
  ok(WEAPONS.mk18.sway == null, '小銃には揺れがない');
});

test('sniper: 形（狙撃用スコープ・動くボルト・箱弾倉）と音（銃声・ボルト）が作れる', () => {
  const g = gunModel('at308', { sight: 'sniper', muzzle: 'brake' });
  ok(g && g.pts.optic && g.pts.optic.kind === 'sniper' && g.pts.optic.scope, 'スコープをのぞく（HUD の狙撃用の十字）');
  ok(g.pump && g.pts.bolt && g.pts.boltPt, 'ボルトは別の部品で、右手で操作する点がある');
  ok(g.mag, '弾倉は別の部品（リロードで動く）');
  ok(g.len > 0.6, `長い銃身 ${g.len.toFixed(2)}m`);
  for (const sight of attachOptions('at308').sight) ok(gunModel('at308', { sight }), `照準器 ${sight}`);
  const k = gunKeys(WEAPONS.at308.snd);
  eq(k.near, 'r308', '近い音は狙撃銃の音'); eq(k.far, 'far_r'); eq(k.supp, 'sup_r');
  const shot = renderSfx('r308', 0, 22050), bolt = renderSfx('bolt', 0, 22050);
  ok(shot.length > 2000 && Math.max(...shot.map(Math.abs)) > 0.5, '銃声');
  near(bolt.length / 22050, WEAPONS.at308.pump + 0.1, 0.01, 'ボルトの音の長さは操作の時間に合わせる');
});

test('sniper: 対戦の1発（胴）は軽装・中装を倒し、重装は耐える。頭は即死（ほかの銃と同じ）', () => {
  const d = WEAPONS.at308.pvp.dmg;
  ok(d >= PVP_ARMOR.medium.hp && d < PVP_ARMOR.heavy.hp, `胴 ${d}（中装 ${PVP_ARMOR.medium.hp}・重装 ${PVP_ARMOR.heavy.hp}）`);
  ok(d * 0.75 < PVP_ARMOR.light.hp, '手足は1発では倒れない');
});

// 照準器（12-11 03:25 の作り直し: 実物の種類の名前・倍率）
test('optics: 照準器の倍率（2 倍・2.5 倍の熱線映像・2.8 倍のサイドマウント・3 倍・4 倍・6 倍・1-4 倍・1-8 倍）と形', () => {
  const z = (sight, id = 'hk417') => { const wi = makeWeapon({ id, sight }); return { zoom: zoomOf(wi), o: opticOf(wi), s: wi.att.sight }; };
  for (const [k, v] of [['prism2', 2], ['thermal', 2.5], ['prism3', 3], ['prism4', 4], ['lpvo', 4], ['lpvo8', 8], ['scope6', 6]]) { const r = z(k); eq(r.s, k, k + ' を付けられる'); eq(r.zoom, v, k + ' の倍率'); }
  eq(z('side3', 'akm').zoom, 2.8, 'サイドマウント（AK）');
  ok(z('thermal').o.thermal && !z('prism4').o.thermal, '熱線映像だけ熱を見る');
  for (const k of Object.keys(ATTACH.sight)) ok(ATTACH.sight[k].en && ATTACH.sight[k].desc, `名前と説明 ${ATTACH.sight[k].name}`);
  for (const k of ['prism2', 'prism4', 'scope6', 'prism3', 'thermal']) { const m = gunModel('hk417', { sight: k }); ok(m.pts.optic && m.pts.optic.scope, `形 ${k}`); }
});

test('optics: 射撃モードのボタンはいつも連射・単発、倍率は倍率のボタン（11-19 14:03 から別。古い手元の zoom: true も受ける）', () => {
  const G = createGame({ map: 'training', mode: 'train', seed: 7, team: 1, house: false });
  const p = G.S.actors[0];
  // 倍率を切り替えられる照準器
  p.inv.w[0] = makeWeapon({ id: 'hk416', ammo: 'ap' }); p.inv.w[0].att.sight = 'lpvo8';
  p.ws.slot = 0; p.ws.st = 'draw'; p.ws.t = 0.1;
  for (let i = 0; i < 30; i++) step(G, { [p.id]: { yaw: p.yaw, pitch: 0 } });
  const wi = p.inv.w[0], m0 = wi.mode;
  let ev = step(G, { [p.id]: { yaw: p.yaw, pitch: 0, act: [{ a: 'mode' }] } });
  ok(ev.some(e => e.e === 'fmode') && wi.mode !== m0, '構えていない: 射撃モード');
  eq(zoomOf(wi), 8, '倍率はそのまま');
  for (let i = 0; i < 40; i++) step(G, { [p.id]: { yaw: p.yaw, pitch: 0, ads: true } });
  const m1 = wi.mode;
  ev = step(G, { [p.id]: { yaw: p.yaw, pitch: 0, ads: true, act: [{ a: 'zoom' }] } });
  ok(ev.some(e => e.e === 'zoom' && e.z === 1), '倍率のボタン: 等倍へ');
  eq(wi.mode, m1, '射撃モードはそのまま');
  ev = step(G, { [p.id]: { yaw: p.yaw, pitch: 0, ads: true, act: [{ a: 'mode' }] } });
  ok(ev.some(e => e.e === 'fmode') && wi.mode !== m1 && zoomOf(wi) === 1, '構えていても射撃モードのボタンは射撃モード');
  const m2 = wi.mode;
  ev = step(G, { [p.id]: { yaw: p.yaw, pitch: 0, ads: true, act: [{ a: 'mode', zoom: true }] } });
  ok(ev.some(e => e.e === 'zoom') && wi.mode === m2, '古い手元（zoom: true）は倍率');
});

test('optics: 付けられる銃は実銃の取り付け方に合わせる', () => {
  const S = (id) => attachOptions(id).sight;
  ok(!S('mk18').includes('scope6'), '短い銃身に 6 倍はない');
  ok(S('hk417').includes('scope6'), '7.62mm の選抜射手の小銃は 6 倍');
  ok(S('g3').includes('scope6') && !S('g3').includes('prism3'), '爪の台の小銃は 6 倍まで');
  ok(S('m4a1').includes('prism4') && S('m4a1').includes('thermal') && !S('m4a1').includes('scope6'), 'M4A1 は 4 倍まで（6 倍は 7.62mm 用）');
  eq(S('akm').join(), 'iron,side3', 'AKM は横の台の 2.8 倍だけ');
  ok(S('mp7').includes('prism2') && !S('mp7').includes('prism3'), '上のレールが短い短機関銃は 2 倍まで');
  ok(S('mpx').includes('prism3'), '上のレールが長い短機関銃は 3 倍も');
  ok(!S('m4super').some(k => ATTACH.sight[k].scope), '散弾銃に倍率の照準器はない');
  ok(S('m4a1').includes('lpvo8') && S('m4a1').includes('lpvo') && !S('mk18').includes('lpvo8'), '1-8 倍は銃身が長めの物だけ');
  eq(S('at308')[0], 'sniper', '狙撃銃の既定は 4-8 倍');
});

test('sniper: TDM では両方のチームが狙撃銃を使える。爆弾・殲滅戦は SWAT 側だけ（犯人側の装備に入れていても既定の主武器）', () => {
  const lo = { swat: { primary: { id: 'at308', sight: 'sniper' }, secondary: { id: 'g17' } }, sus: { primary: { id: 'at308', sight: 'sniper' }, secondary: { id: 'm1911' } } };
  const mk = (mode, team, seed) => createGame({ map: 'gasstation', mode, teams: [1, 1], roster: [{ pid: 0, name: 'P', team, lo }], rules: { botLevel: 1, wins: 3, time: 480 }, seed });
  for (const team of [0, 1]) { const p = mk('tdm', team, 3).S.actors.find(a => a.pid === 0); eq(p.inv.w[0] && p.inv.w[0].id, 'at308', `TDM のチーム${team}`); }
  let swat = false, sus = false;
  for (const seed of [3, 4, 5, 6, 7, 8]) for (const team of [0, 1]) {
    const G = mk('bomb', team, seed), p = G.S.actors.find(a => a.pid === 0), isSwat = p.team === G.S.m.att;
    if (isSwat) { eq(p.inv.w[0].id, 'at308', '爆弾の SWAT 側は狙撃銃'); swat = true; }
    else { ok(p.inv.w[0].id !== 'at308', `爆弾の犯人側は使えない（${p.inv.w[0].id}）`); sus = true; }
  }
  ok(swat && sus, '両方の側で確かめた');
  ok(WEAPONS.at308.tdmBoth, 'TDM では両方の印');
});
