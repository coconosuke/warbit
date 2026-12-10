// テイクダウン（12-04 21:17「テイクダウンのモーションはゲームの流れや快適性が損なわれない範囲でしっかりと没入感、クオリティの高さが伺える
//  モーションを作り込んで。関節の動きなどリアルな解剖学に沿った動きで、また実際の bf のモーションや現実の格闘技、cqc を参考に。このモーション中の
//  判定等も細かく不整合がないように」。research/WARBIT.md の 102）
//  後ろから（武器ごとの広さ）か、伏せた・倒れた相手へ近接で当てると始まる。型は武器の振り方と相手の姿勢で決まる:
//   stab（ナイフ）: 左手で口を覆って頭を後ろへ引き、相手の重心を自分の側へ崩す（CQC の後ろからの制圧）→ 右手で首の横を突く → 手を放すと
//     力の抜けた体はひざから崩れて前へ倒れる（倒れた体が掛けた側の前に残り、自分の目で確かめられる）
//   chop（マチェーテ・トマホーク・シャベル）: 左手で襟をつかんで引き → 右手で振りかぶり → 首の付け根へ振り下ろす → 膝から崩れて前へ倒れる
//   heavy（戦斧）: 右足で膝の裏を蹴って膝をつかせ → 両手で振りかぶり → 背中へ振り下ろす → 前へ倒れる
//   prone（伏せた相手）: 腰の上へ片膝で乗って押さえ、左手で首の後ろを押さえ → 右手で上から突く
//   down（倒れて動けない相手）: そばに片膝をつき、胸を押さえて突く
//  掛けている間（dur 秒）: 二人とも動けず・撃てず・何もできない（入力は止める）。体の当たりは動きのまま（pose.js が同じ形で当たりも作る）。
//   周りの敵味方は二人とも撃てる。とどめ（kill 秒）より前に掛けた側が倒される・爆風で怯むと、相手は助かる（0.7 秒怯む）。
//   相手がほかの人に倒されたら、掛けた側はとどめの後の戻りへ進む
//  長さは BF よりやや短い（スマホで画面を長く奪わない。1.2〜1.75 秒）
export const TK = {
  stab: { dur: 1.45, kill: 0.78, d: 0.42, fall: 0 },
  chop: { dur: 1.55, kill: 0.9, d: 0.52, fall: 0 },
  heavy: { dur: 1.75, kill: 1.04, d: 0.8, fall: 0 },
  prone: { dur: 1.3, kill: 0.74, d: 0.62, fall: 0 },
  down: { dur: 1.15, kill: 0.62, d: 0.64, fall: 0 },
};
// 外から入れる道具（循環 import を避ける）: kill = combat.js の killActor・wr = wristsLocal（手首）・free = move.js の体が入るか
export const TKH = { kill: null, wr: null, free: null };
const sm = (x) => { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); };

export function tkKind(M, b) {
  if (b.down) return 'down';
  if (b.st > 1.5) return 'prone';
  return M.cut === 'stab' ? 'stab' : M.cut === 'heavy' ? 'heavy' : 'chop';
}
// 掛けた側の立つ所（相手の向きの座標: 後ろ d m。伏せは腰の上・倒れた相手は胸の横）
function spotOf(k, b, d) {
  const T = TK[k], fy = b.yaw, fx = Math.sin(fy), fz = Math.cos(fy), lx = fz, lz = -fx;
  if (k === 'down') {
    // 倒れた体: 足（体の位置・倒れる支点）から倒れた向きへ 1.25m が胸（腰 0.92m＋背 0.3m）。その右横 d m に、胸を向いて
    const hy = b.yaw + (b.fallYaw || 0), hx = Math.sin(hy), hz = Math.cos(hy), cx = b.x + hx * 1.25, cz = b.z + hz * 1.25, sx = hz, sz = -hx;
    return { x: cx - sx * d, z: cz - sz * d, yaw: Math.atan2(sx, sz) };
  }
  if (k === 'prone') return { x: b.x - fx * d, z: b.z - fz * d, yaw: fy }; // 伏せた体の腰の上（またがる）
  return { x: b.x - fx * d, z: b.z - fz * d, yaw: fy };
}
// 始める（当たった時。combat.js の meleeHitWar から）。入れなければ false（その場で一撃の扱いに戻す）
export function startTakedown(S, w, a, b, M, ev) {
  if (!S.war || a.tk || b.tk || a.veh || b.veh || !a.alive || a.down || !b.alive) return false;
  const k = tkKind(M, b), T = TK[k];
  let sp = null;
  for (const f of [1, 0.85, 0.7]) {
    const q = spotOf(k, b, T.d * f);
    if (!TKH.free || TKH.free(S, w, q.x, q.z, a.y + 0.35, a.y + 1.7, 0.28)) { sp = q; break; }
  }
  if (!sp) return false;
  const st0 = a.ws ? a.ws.slot : 0;
  const w0 = TKH.wr ? TKH.wr(S, a) : null; // 振っていた手の位置（組みつく手へ 0.2 秒でつなぐ）
  // 立つ所へは滑り込む（瞬間移動しない）: 離れているほど少し長く（0.1〜0.3 秒）。向きも同じ時間で
  const dd = Math.hypot(sp.x - a.x, sp.z - a.z);
  a.tk = { r: 'a', o: b.id, k, t: 0, x0: sp.x, z0: sp.z, x: sp.x, z: sp.z, yaw: sp.yaw, sx: a.x, sz: a.z, syaw: a.yaw, bt: 0.1 + 0.08 * Math.min(dd, 2.5), w0, cut: M.cut, mel: a.inv.mel, oh: b.h || 1.8, done: false, slot: st0 };
  b.tk = { r: 'v', o: a.id, k, t: 0, yaw: b.yaw, oh: a.h || 1.8, done: false, cut: M.cut };
  Object.assign(a, { pitch: k === 'prone' || k === 'down' ? -0.5 : -0.12, vx: 0, vz: 0, melee: null, gest: null, ads: 0, adsOn: false, sprint: false, lean: 0, act: null });
  if (k !== 'prone' && k !== 'down') a.st = 0;
  Object.assign(b, { vx: 0, vz: 0, melee: null, gest: null, ads: 0, adsOn: false, sprint: false, lean: 0, act: null, peek: null });
  if (b.ws && (b.ws.st === 'reload' || b.ws.st === 'shell' || b.ws.st === 'pump')) { b.ws.st = 'ready'; b.ws.t = 0; }
  ev.push({ e: 'tk', ph: 'start', id: a.id, tgt: b.id, k, mel: a.inv.mel, x: b.x, y: b.y + 1.2, z: b.z });
  return true;
}
// 掛けている間の入力: 何もしない（向きはそのまま）
export function tkInput(a) {
  const t = a.tk;
  return { mx: 0, mz: 0, yaw: t && t.r === 'a' ? t.yaw : a.yaw, pitch: a.pitch, fire: false, ads: false, low: false, stance: a.stance, lean: 0, sprint: false, act: null };
}
// 1 ステップ（掛けた側ごと）
export function stepTakedowns(S, w, dt, ev) {
  for (const a of S.actors) {
    const t = a.tk; if (!t) continue;
    if (t.r === 'v') {
      // 相手（掛けられた側）: 掛けた側が居なくなった・やめた
      const o = S.byId[t.o];
      if (!o || !o.tk || o.tk.o !== a.id) { a.tk = null; continue; }
      t.t = o.tk.t;
      a.vx = a.vz = 0;
      // 死んでからの時計（pose.js の dead・崩れた形 a.crumple）を takedown の時計に合わせる（終わった時にそのままつながる）。
      //  倒れていた相手（down）は寝たままの時計を触らない
      if (a.dead && t.k !== 'down') a.stateT = Math.max(0, t.t - TK[t.k].kill);
      continue;
    }
    const b = S.byId[t.o], T = TK[t.k];
    // 掛けた側が倒された・爆風で怯んだ（とどめの前）: 相手は助かる
    if (!t.done && (!a.alive || a.down || a.stun > 0.25)) {
      if (b && b.tk && b.tk.o === a.id) { b.tk = null; if (b.alive && !b.down) b.stun = Math.max(b.stun || 0, 0.7); }
      a.tk = null;
      ev.push({ e: 'tk', ph: 'cancel', id: a.id, tgt: t.o });
      continue;
    }
    if (!a.alive) { a.tk = null; if (b && b.tk && b.tk.o === a.id) b.tk = null; continue; }
    t.t += dt;
    // 相手がほかの人に倒された・消えた: とどめの後の戻りへ
    if (!t.done && (!b || !b.alive || b.down !== (t.k === 'down'))) { t.done = true; t.t = Math.max(t.t, T.kill); }
    // とどめ
    if (!t.done && t.t >= T.kill) {
      t.done = true;
      if (b && b.alive) {
        b.lastMel = t.mel;
        ev.push({ e: 'meleehit', id: a.id, k: 'take', tgt: b.id, x: b.x, y: b.y + (t.k === 'prone' || t.k === 'down' ? 0.3 : 1.35), z: b.z, c: t.cut, w: t.mel, tk: t.k });
        ev.push({ e: 'hit', id: b.id, by: a.id, part: 'chest', d: b.hp + 20, x: b.x, y: b.y + 1.2, z: b.z, hs: false, melee: 1 });
        // とどめは起こしてもらえない（ダウンを挟まず、その場で死ぬ。BF のテイクダウンと同じ）。与えた傷・最後の当たりは撃った時と同じに数える
        const d = Math.max(0, b.hp) + 20;
        if (b.dmgBy) b.dmgBy[a.id] = (b.dmgBy[a.id] || 0) + d;
        if (a.stats) { a.stats.dmg += d; a.stats.hi++; }
        b.lastHit = { by: a.id, t: S.t, part: 'chest', kind: 'melee' };
        b.hp = 0;
        if (TKH.kill) TKH.kill(S, b, a, ev, 'melee', 'chest'); else { b.alive = false; b.dead = true; b.down = false; }
        // 崩れた形のまま寝る（combat.js の poseInput）。伏せはそのまま伏せた形で
        if ((!b.alive || b.dead) && t.k !== 'down') { if (t.k !== 'prone') { b.fallYaw = T.fall; b.stateT = 0; } b.crumple = t.k; }
      }
      ev.push({ e: 'tk', ph: 'hit', id: a.id, tgt: t.o, k: t.k, x: b ? b.x : a.x, y: b ? b.y + 1.2 : a.y + 1.2, z: b ? b.z : a.z });
    }
    // 位置: 掛けた所に止める（始めは滑り込む）。ナイフ・刃物はとどめのあと手を放して半歩下がる（ひざから崩れる体の脚をよける。壁があれば下がらない）
    let nx = t.x0, nz = t.z0, yaw = t.yaw;
    if (t.k === 'stab' || t.k === 'chop') {
      const u = sm((t.t - T.kill - 0.08) / 0.35), fx = Math.sin(t.yaw), fz = Math.cos(t.yaw);
      const bx = t.x0 - fx * 0.3 * u, bz = t.z0 - fz * 0.3 * u;
      if (!TKH.free || TKH.free(S, w, bx, bz, a.y + 0.35, a.y + 1.7, 0.28)) { nx = bx; nz = bz; } else { nx = t.x; nz = t.z; }
    }
    if (t.sx != null && t.t < t.bt) {
      const u = sm(t.t / t.bt), dy = Math.atan2(Math.sin(t.yaw - t.syaw), Math.cos(t.yaw - t.syaw));
      nx = t.sx + (nx - t.sx) * u; nz = t.sz + (nz - t.sz) * u; yaw = t.syaw + dy * u;
    }
    t.x = nx; t.z = nz; a.x = nx; a.z = nz; a.vx = a.vz = 0; a.yaw = yaw;
    if (b && b.tk && b.tk.o === a.id) b.tk.t = t.t;
    // 終わり
    if (t.t >= T.dur) {
      a.tk = null;
      if (b && b.tk && b.tk.o === a.id) {
        b.tk = null;
      }
      ev.push({ e: 'tk', ph: 'end', id: a.id, tgt: t.o });
    }
  }
}
