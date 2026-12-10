// テイクダウン（12-04 21:17「テイクダウンのモーションは…没入感、クオリティの高さが伺えるモーションを作り込んで…このモーション中の判定等も
//  細かく不整合がないように」。engine/takedown.js・engine/tkpose.js）
import { test, ok, eq } from '../lib/t.mjs';
import { createGame, step } from '../../src/engine/engine.js';
import { heightAt } from '../../src/war/world.js';
import { capsOf, eyeOf } from '../../src/engine/combat.js';
import { TK } from '../../src/engine/takedown.js';

const idle = (a, o = {}) => Object.assign({ mx: 0, mz: 0, yaw: a.yaw, pitch: a.pitch || 0, stance: 0, lean: 0, sprint: false, fire: false, ads: false, act: null }, o);
function setup(mel = 'knife') {
  const G = createGame({ map: 'riverbend', mode: 'war', size: 'small', seed: 3, bots: true, per: 3 }); step(G, {});
  G.S.actors.forEach((b, i) => { b.ai = null; if (b.pid == null) b.pid = 100 + i; });
  const S = G.S, me = S.actors[0], foe = S.actors.find(b => b.team !== me.team), mate = S.actors.find(b => b !== me && b.team === me.team), foe2 = S.actors.find(b => b.team !== me.team && b !== foe);
  for (const b of S.actors) if (b !== me && b !== foe && b !== mate && b !== foe2) { b.alive = false; b.dead = true; b.x = -500; }
  for (const q of S.veh || []) q.z += 3000;
  const x = 300, z = 600, y = heightAt(G.w, x, z);
  Object.assign(me, { x, z, y, yaw: Math.PI / 2, pitch: -0.05, vx: 0, vz: 0, spawnProt: 0 });
  me.inv.mel = mel;
  Object.assign(foe, { alive: true, dead: false, down: false, hp: 100, x: x + 1.0, z, y: heightAt(G.w, x + 1.0, z), yaw: Math.PI / 2, st: 0, spawnProt: 0, stun: 0 });
  mate.x = -500; foe2.x = -400;
  return { G, S, w: G.w, me, foe, mate, foe2 };
}
const run = (G, n, inp = () => ({})) => { const ev = []; for (let i = 0; i < n; i++) ev.push(...step(G, inp())); return ev; };

test('テイクダウン（ナイフ・後ろから）: 当てると組みついて、二人とも動けず・撃てない。とどめ（0.78 秒）で倒れ、1.45 秒で終わる', () => {
  const { G, S, me, foe } = setup('knife');
  let ev = step(G, { [me.id]: idle(me, { act: [{ a: 'melee' }] }) });
  ev = ev.concat(run(G, 20, () => ({ [me.id]: idle(me) }))); // 立つ所へは 0.1〜0.3 秒で滑り込む
  ok(me.tk && foe.tk && me.tk.k === 'stab', '組みついた ' + (me.tk && me.tk.k));
  ok(ev.some(e => e.e === 'tk' && e.ph === 'start'), '始まりの出来事');
  ok(foe.alive && !foe.down, 'まだ倒れていない');
  // 後ろ 0.42m・同じ向き
  ok(Math.abs(Math.hypot(me.x - foe.x, me.z - foe.z) - TK.stab.d) < 0.05 && Math.abs(me.yaw - foe.yaw) < 1e-6, '後ろに同じ向きで ' + Math.hypot(me.x - foe.x, me.z - foe.z).toFixed(2));
  // 動けない・撃てない（入力を入れても）
  const p0 = [me.x, me.z], f0 = [foe.x, foe.z], am = me.inv.w[0] && me.inv.w[0].mags ? me.inv.w[0].mags[0] : null;
  ev = run(G, 10, () => ({ [me.id]: idle(me, { mz: 1, mx: 1, fire: true }), [foe.id]: idle(foe, { mz: 1, fire: true }) }));
  ok(Math.hypot(me.x - p0[0], me.z - p0[1]) < 0.02 && Math.hypot(foe.x - f0[0], foe.z - f0[1]) < 0.02, '二人とも動かない');
  ok(!ev.some(e => e.e === 'shot'), '撃てない');
  // とどめまで
  let killT = -1;
  for (let i = 0; i < 120 && killT < 0; i++) for (const e of step(G, {})) if (e.e === 'kill' && e.id === foe.id) killT = me.tk ? me.tk.t : -1;
  ok(killT > 0 && Math.abs(killT - TK.stab.kill) < 0.05, 'とどめの時 ' + killT.toFixed(2));
  ok(!foe.alive, '倒れた');
  run(G, 60, () => ({}));
  ok(!me.tk && !foe.tk, '終わった');
  ok(Math.abs(foe.fallYaw) < 1e-6, 'ひざから崩れて前へ倒れた（掛けた側の前に残る）');
  const dd = Math.hypot(me.x - foe.x, me.z - foe.z);
  ok(dd > 0.6 && dd < 0.8, '掛けた側は手を放して半歩（0.3m）下がる ' + dd.toFixed(2));
});

test('テイクダウンの最中の当たり: 掛けられた側の頭は後ろへ引かれて上を向き（見た目の動きのまま）、周りの人の弾は二人に当たる', () => {
  const { G, S, me, foe, foe2 } = setup('knife');
  const head0 = capsOf(S, foe).find(c => c.part === 'head').a.slice();
  step(G, { [me.id]: idle(me, { act: [{ a: 'melee' }] }) });
  run(G, 30, () => ({}));
  ok(foe.tk && me.tk, '組みついている');
  const h1 = capsOf(S, foe).find(c => c.part === 'head');
  const back = (head0[0] - h1.a[0]); // 体の向きは +x（yaw π/2）。後ろ（掛けた側）へ
  ok(back > 0.05, '頭が後ろへ引かれた ' + back.toFixed(2));
  // 掛けた側の左手は掛けられた側の口元にある（手首と頭の芯が近い）
  const lh = capsOf(S, me).find(c => c.part === 'arm' && c.bone === 6); // farmL
  const dHead = Math.hypot(lh.b[0] - h1.b[0], lh.b[1] - h1.b[1], lh.b[2] - h1.b[2]);
  ok(dHead < 0.25, '左手が口元 ' + dHead.toFixed(2));
  // 横の敵（foe2 は掛けた側の敵）から掛けた側を撃つ: 当たる
  Object.assign(foe2, { alive: true, dead: false, down: false, hp: 100, x: me.x, z: me.z + 15, y: me.y, yaw: Math.PI, st: 0, spawnProt: 0 });
  const e2 = eyeOf(S, me);
  S.bullets.push({ x: me.x, y: e2[1] - 0.35, z: me.z + 14, vx: 0, vy: 0, vz: -800, pen: 2600, pen0: 2600, k: 1, owner: foe2.id, team: foe2.team, wid: 'ak74m', cal: '545', am: 'ap', t: 0, dist: 0, pellet: false, tr: false, lag: 0, skip: foe2.id, less: false, shell: null });
  const hp0 = me.hp; run(G, 3, () => ({}));
  ok(me.hp < hp0, '掛けた側は撃たれる ' + hp0 + ' → ' + me.hp);
});

test('とどめの前に掛けた側が倒されると、相手は助かる（少し怯む）', () => {
  const { G, S, me, foe } = setup('knife');
  step(G, { [me.id]: idle(me, { act: [{ a: 'melee' }] }) });
  run(G, 20, () => ({}));
  ok(me.tk && me.tk.t < TK.stab.kill, 'とどめの前');
  me.hp = 1; const ev = [];
  // 掛けた側を倒す（爆発）
  // 掛けた側の後ろ（相手から遠い側）で小さな爆発。相手には届かない
  S.blasts.push({ x: me.x - 0.6, y: me.y + 0.9, z: me.z, r: 1.1, dmg: 400, fall: 1.4, kind: 'frag', by: -1, t: 0 });
  ev.push(...run(G, 6, () => ({})));
  ok(!me.tk && !foe.tk, '組みつきがとける');
  ok(ev.some(e => e.e === 'tk' && e.ph === 'cancel'), 'やめの出来事');
  ok(foe.alive && !foe.down && foe.hp > 0, '相手は助かった');
  ok(foe.stun > 0.3, '少し怯む ' + (foe.stun || 0).toFixed(2));
});

test('型: 戦斧は膝の裏を蹴って膝をつかせてから（後ろ 0.8m）、伏せた相手には腰に乗って決める。壁ぎわで入れなければその場で一撃', () => {
  {
    const { G, S, me, foe } = setup('axe');
    step(G, { [me.id]: idle(me, { act: [{ a: 'melee' }] }) });
    run(G, 30, () => ({}));
    ok(me.tk && me.tk.k === 'heavy', '戦斧の型');
    const pel = capsOf(S, foe).find(c => c.part === 'pelvis');
    run(G, 12, () => ({}));
    const pel2 = capsOf(S, foe).find(c => c.part === 'pelvis');
    ok(pel2.a[1] < pel.a[1] - 0.1 || pel2.a[1] - foe.y < 0.75, '膝をついて腰が下がる ' + (pel2.a[1] - foe.y).toFixed(2));
  }
  {
    const { G, S, me, foe } = setup('knife');
    foe.st = 2; foe.stance = 2;
    me.pitch = -0.6;
    step(G, { [me.id]: idle(me, { act: [{ a: 'melee' }] }) });
    run(G, 12, () => ({}));
    ok(me.tk && me.tk.k === 'prone', '伏せの型');
    let killed = false; for (let i = 0; i < 90 && !killed; i++) for (const e of step(G, {})) if (e.e === 'kill' && e.id === foe.id) killed = true;
    ok(killed, '倒れた');
  }
});

// 体どうしのめり込み（腕は相手に触れるので除く）。当たりのカプセルの表面どうしが 0.13m 以上食い込まない。倒れていた相手は寝たまま
function segd(a0, a1, b0, b1) {
  let m = 1e9; for (let i = 0; i <= 6; i++) for (let j = 0; j <= 6; j++) { const p = [0, 1, 2].map(k => a0[k] + (a1[k] - a0[k]) * i / 6), q = [0, 1, 2].map(k => b0[k] + (b1[k] - b0[k]) * j / 6); m = Math.min(m, Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])); } return m;
}
test('型ごとに体がめり込まない（胴・頭・脚。頭どうしは並ぶ）。倒れていた相手はとどめで起き上がらない', () => {
  for (const [mel, st, dn] of [['knife', 0, 0], ['machete', 0, 0], ['axe', 0, 0], ['knife', 2, 0], ['knife', 0, 1]]) {
    const { G, S, me, foe } = setup(mel);
    if (st) { foe.st = st; foe.stance = st; me.pitch = -0.6; }
    if (dn) { Object.assign(foe, { down: true, hp: 0, dbno: 20, downT: 3, stateT: 3, fallYaw: 0, bleedOut: 0 }); me.pitch = -0.6; }
    step(G, { [me.id]: idle(me, { act: [{ a: 'melee' }] }) });
    let started = false, worst = 0, at = '', headUp = 0;
    for (let i = 0; i < 140; i++) {
      step(G, {}); if (!me.tk) { if (started) break; continue; } started = true;
      if (i % 2) continue;
      const A = capsOf(S, me), B = capsOf(S, foe);
      for (const ca of A) for (const cb of B) {
        if (ca.part === 'arm' || cb.part === 'arm') continue;
        const d = segd(ca.a, ca.b, cb.a, cb.b) - ca.r - cb.r;
        if (d < worst) { worst = d; at = me.tk.t.toFixed(2) + ' ' + ca.part + ca.bone + '/' + cb.part + cb.bone; }
      }
      if (dn) headUp = Math.max(headUp, B.find(c => c.part === 'head').b[1] - foe.y);
    }
    ok(started, mel + ' 始まった');
    ok(worst > -0.13, mel + (st ? '・伏せ' : dn ? '・倒れた相手' : '') + ' めり込み ' + worst.toFixed(2) + ' ' + at);
    if (dn) ok(headUp < 0.6, '倒れた相手の頭は低いまま ' + headUp.toFixed(2));
  }
});

test('型ごとに体の形が飛ばない（始まり・とどめ・終わり・終わった後の死体も、1 ステップで 0.35m 以上動く所がない）', () => {
  for (const [mel, st, dn] of [['knife', 0, 0], ['machete', 0, 0], ['axe', 0, 0], ['knife', 2, 0], ['knife', 0, 1]]) {
    const { G, S, me, foe } = setup(mel);
    if (st) { foe.st = st; foe.stance = st; me.pitch = -0.6; }
    if (dn) { Object.assign(foe, { down: true, hp: 0, dbno: 20, downT: 3, stateT: 3, fallYaw: 0, bleedOut: 0 }); me.pitch = -0.6; }
    step(G, { [me.id]: idle(me, { act: [{ a: 'melee' }] }) });
    let prev = null, started = false, worst = 0, at = '', after = 0;
    for (let i = 0; i < 220 && after < 40; i++) {
      step(G, {}); if (me.tk) started = true; else if (started) after++;
      const cur = [capsOf(S, foe).map(c => c.b.slice()), capsOf(S, me).map(c => c.b.slice())];
      if (prev && started) for (let k = 0; k < 2; k++) for (let j = 0; j < cur[k].length; j++) {
        const d = Math.hypot(cur[k][j][0] - prev[k][j][0], cur[k][j][1] - prev[k][j][1], cur[k][j][2] - prev[k][j][2]);
        if (d > worst) { worst = d; at = (k ? '掛けた側' : '相手') + ' ' + (me.tk ? me.tk.t.toFixed(2) : '後') + ' #' + j; }
      }
      prev = cur;
    }
    ok(started && worst < 0.35, mel + (st ? '・伏せ' : dn ? '・倒れた相手' : '') + ' 一番大きな 1 ステップ ' + worst.toFixed(2) + ' ' + at);
  }
});
