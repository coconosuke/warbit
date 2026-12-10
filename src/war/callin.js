// 分隊長の要請（12-04 16:16「支援物資とか爆撃要請とかって本家ある？…建築（土嚢みたいなのとか）…取り入れたい」・16:22「大規模モードに実装しよう。
//  チームデスマッチには確実にいらない。ドミネーションは乗り物ないから爆撃はいらないが他はゲームバランスみて任せる」。research/WARBIT.md の 99）
//  本家: 分隊ポイントで、分隊長が防御物（壁・土のう）を建て、補給の箱を落とす。爆撃・砲撃の要請は本家にない（BF V の増援を参考にした）。
//  ここでは分隊長が分隊ポイントで:
//   ・土のう（100）: 目の前 1.6m に長さ 2.4m・高さ 1.0m・厚さ 0.6m の土のうの壁（土が詰まっていて小銃の弾を止める）。向きは 90° ごとにそろえる
//   ・HESCO（200）: 目の前 1.6m に 1.1m 四方・高さ 1.35m の土の箱（爆発にも強い）
//   ・補給の投下（300。分隊で 60 秒に 1 回）: 照準の先（250m まで）へ、輸送機が味方の本陣の側から来て箱を落とす（war/air.js。来るまで 15 秒・
//     落下傘で 15 秒ほど）。大きい弾薬箱 2 つ分（弾・包帯・投げ物・道具）。2 分半で消える。機体も箱も壊せる（12-10 20:25・20:27）
//   ・煙幕（250）: 照準の先へ 5 秒で煙の弾 5 つ（半径 12m に散る。BF V の煙幕弾の砲撃にならう。本家にはない）
//   ・爆撃（1500。コンクエストだけ・チームで 150 秒に 1 回）: 照準の先へ、攻撃機が来て 250kg 爆弾 4 発を目標を中心に約 90m の列で落とす
//     （来るまで 11 秒。前は 105mm の榴弾 8 発の砲撃で、機体はなかった）。機体は撃ち落とせる
//  建てた物は撃たれても壊れない（爆発で土のうは崩れる＝消える。HESCO は戦車の砲弾・C4 で）。次の試合で消える
import { addBuilt, removeBuilt } from './destruct.js';
import { heightAt, raycast } from './world.js';
import { M } from '../engine/data/materials.js';
import { AMMOBOX, AIDBOX } from '../engine/ammobox.js';
import { hrand } from '../engine/rng.js';
import { spawnAir } from './air.js';

export const CALLIN = {
  sandbag: { name: '土のう', cost: 100, build: true, modes: ['conquest', 'domination'] },
  hesco: { name: 'HESCO', cost: 200, build: true, modes: ['conquest', 'domination'] },
  supply: { name: '補給の投下', cost: 300, air: 'cargo', delay: 30, sqCool: 60, modes: ['conquest', 'domination'] },
  smoke: { name: '煙幕', cost: 250, delay: 5, n: 5, r: 12, modes: ['conquest', 'domination'] },
  bomb: { name: '爆撃', cost: 1500, air: 'attack', delay: 17, cool: 150, modes: ['conquest'] },
};
export const CALLIN_ORDER = ['sandbag', 'hesco', 'supply', 'smoke', 'bomb'];
export const callinOK = (S, k) => !!(S.war && CALLIN[k] && S.m && CALLIN[k].modes.includes(S.m.mode));
const _rc = { out: [], seenProp: new Set(), seenDoor: new Set() };

// 照準の先の地面（250m まで。当たらなければ null）
export function aimPoint(S, w, a, eye, max = 250) {
  const cp = Math.cos(a.pitch), dx = Math.sin(a.yaw) * cp, dy = Math.sin(a.pitch), dz = Math.cos(a.yaw) * cp;
  const hs = raycast(w, eye[0], eye[1], eye[2], dx, dy, dz, max, _rc);
  const h = hs.find(q => q.kind !== 'prop' || (w.cyls[q.cyl] && w.cyls[q.cyl].opaque));
  if (!h) return null;
  const x = eye[0] + dx * h.t0, z = eye[2] + dz * h.t0;
  return [x, heightAt(w, x, z), z];
}

// 要請する（分隊長だけ）。tgt: 照準の先 [x,y,z]（建てる物は使わない）。pl: 建てる物の置き場所と向き（下の buildSpec）。戻り値: 理由（できなかった時）か null
export function callIn(S, w, a, k, tgt, ev, pl) {
  const m = S.m, C = CALLIN[k], key = a.team + ':' + a.squad, P = m.sqp || (m.sqp = {});
  const no = (why) => { ev.push({ e: 'callin', k: 'no', what: k, why, by: a.id, team: a.team }); return why; };
  if (!C || !callinOK(S, k)) return no('mode');
  if (!a.alive || a.down || a.sqIdx !== 0 || a.veh) return no('who');
  if ((P[key] || 0) < C.cost) return no('pts');
  if (k === 'bomb') { const cd = m.bombCd || (m.bombCd = [0, 0]); if (cd[a.team] > S.t) return no('cool'); }
  if (C.sqCool) { const sc = m.sqCd || (m.sqCd = {}); if ((sc[key + k] || 0) > S.t) return no('cool'); }
  if (C.build) {
    const spec = buildSpec(S, w, a, k, pl);
    if (!spec) return no('place');
    const ks = addBuilt(w, spec);
    (S.built || (S.built = [])).push({ id: spec.id, team: a.team, k, hp: k === 'hesco' ? 3 : 1 });
    ev.push({ e: 'callin', k: 'build', what: k, by: a.id, team: a.team, spec, ks });
  } else {
    if (!tgt) return no('aim');
    if (C.air) {
      // 航空機（war/air.js）: 目標の印は味方にだけ見える（機体が消える・箱が着く・爆弾が落ちきるまで）
      const p = spawnAir(S, w, C.air, a.team, a.id, tgt, ev);
      (S.marks || (S.marks = [])).push({ id: p.id, k, team: a.team, x: tgt[0], y: tgt[1], z: tgt[2], t: S.t, until: S.t + Math.round(C.delay / S.dt) });
      if (k === 'bomb') m.bombCd[a.team] = S.t + Math.round(C.cool / S.dt);
      if (C.sqCool) m.sqCd[key + k] = S.t + Math.round(C.sqCool / S.dt);
    } else {
      const L = S.callins || (S.callins = []);
      L.push({ k, team: a.team, by: a.id, x: tgt[0], y: tgt[1], z: tgt[2], at: S.t + Math.round(C.delay / S.dt), n: 0 });
    }
    ev.push({ e: 'callin', k: 'call', what: k, by: a.id, team: a.team, x: tgt[0], y: tgt[1], z: tgt[2], delay: C.delay });
  }
  P[key] -= C.cost;
  ev.push({ e: 'sqp', team: a.team, sq: a.squad, pts: -C.cost, why: k, n: P[key] });
  return null;
}

// 建てる物の形（向きは 90° ごと。足もとがほぼ平らで、人・物・車と重ならない所だけ）。
//  pl なし（ボット）: 目の前 1.6m に、見ている向きと直角に。pl = { x, z, o }（12-10 19:02「選択した後半透明の表示が出て置き方（向きなど）
//  置き場所を確認して調整してから決定したら置く」）: 置く人が半透明の形で確かめて決めた所。足もとから 0.9〜5m・o は長い辺の向き（0: 東西・1: 南北）。
//  out: 置けない理由（'far' 遠い・近い / 'slope' 傾き・段 / 'block' 物・人・車と重なる）
export const BUILD_R = [0.9, 5];
export const buildDim = (k) => k === 'hesco' ? { L: 1.1, T: 1.1, H: 1.35 } : { L: 2.4, T: 0.6, H: 1.0 };
export function buildSpec(S, w, a, k, pl, out) {
  const { L, T, H } = buildDim(k), why = (r) => { if (out) out.why = r; return null; };
  let cx, cz, alongZ;
  if (pl && Number.isFinite(pl.x) && Number.isFinite(pl.z)) {
    cx = pl.x; cz = pl.z; alongZ = pl.o === 1;
    const d = Math.hypot(cx - a.x, cz - a.z); if (d < BUILD_R[0] || d > BUILD_R[1]) return why('far');
  } else {
    const q = Math.round(a.yaw / (Math.PI / 2)) & 3, fx = [0, 1, 0, -1][q], fz = [1, 0, -1, 0][q];
    cx = a.x + fx * 1.6; cz = a.z + fz * 1.6; alongZ = !!fx;
  }
  const hx = alongZ ? T / 2 : L / 2, hz = alongZ ? L / 2 : T / 2;
  let lo = 1e9, hi = -1e9;
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]]) { const g = heightAt(w, cx + sx * hx, cz + sz * hz); lo = Math.min(lo, g); hi = Math.max(hi, g); }
  if (hi - lo > 0.45 || Math.abs(lo - a.y) > 1.2) return why('slope');
  const box = { x0: cx - hx, x1: cx + hx, z0: cz - hz, z1: cz + hz, y0: lo - 0.15, y1: hi + H };
  // 物・人・車と重ならない
  for (const b of w.boxes) if (b.alive && b.x0 < box.x1 && b.x1 > box.x0 && b.z0 < box.z1 && b.z1 > box.z0 && b.y0 < box.y1 - 0.1 && b.y1 > box.y0 + 0.3) return why('block');
  for (const b of S.actors) if (b.alive && b.x > box.x0 - 0.35 && b.x < box.x1 + 0.35 && b.z > box.z0 - 0.35 && b.z < box.z1 + 0.35 && Math.abs(b.y - lo) < 2) return why('block');
  for (const v of S.veh || []) if (Math.hypot(v.x - cx, v.z - cz) < 4) return why('block');
  return { ...box, mat: M.EARTH, kind: k === 'hesco' ? 'hesco' : 'sandbag', col: k === 'hesco' ? '#b4a37a' : '#a28f68', layer: 12, built: k, opaque: true };
}

// 要請の進み（毎こま）: 補給の箱が降りる・煙の弾・砲弾
export function stepCallins(S, w, dt, ev) {
  const L = S.callins; if (!L || !L.length) return;
  for (let i = L.length - 1; i >= 0; i--) {
    const c = L[i], C = CALLIN[c.k];
    if (S.t < c.at) continue;
    // 煙: 1 つずつ（every 秒ごと）。散らばりは決まった乱数（同じ要請なら同じ所）
    const n = c.n++, a = hrand(c.at, n, 51) * Math.PI * 2, r = Math.sqrt(hrand(c.at, n, 52)) * C.r;
    const x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r, y = heightAt(w, x, z);
    if (c.k === 'smoke') {
      (S.nades || (S.nades = [])).push({ id: S.nextItem++, type: 'smoke', x, y: y + 0.15, z, vx: 0, vy: 0, vz: 0, t: 0, fuse: 0, impact: false, by: c.by, team: c.team, rest: true });
      ev.push({ e: 'callin', k: 'land', what: 'smoke', x, y, z });
    }
    c.at = S.t + Math.round((C.every || 0.8) / S.dt);
    if (c.n >= C.n) L.splice(i, 1);
  }
}

// 建てた物と爆発: 土のうは近い爆発（RPG・C4・砲弾 2.5m まで）で崩れる。HESCO は戦車の砲弾・C4・砲撃を 3 回
const BREAK = { rpg: 2.2, c4: 2.8, he105: 3, he125: 3.2, veh: 2, bomb: 9, crash: 7 };
export function blastBuilt(S, w, x, y, z, kind, ev) {
  const R = BREAK[kind]; if (!R || !S.built || !S.built.length) return;
  for (const q of S.built.slice()) {
    const b = w.boxes[q.id]; if (!b || !b.alive) continue;
    const dx = Math.max(b.x0 - x, 0, x - b.x1), dz = Math.max(b.z0 - z, 0, z - b.z1), dy = Math.max(b.y0 - y, 0, y - b.y1);
    if (Math.hypot(dx, dy, dz) > R) continue;
    if (q.k === 'hesco' && kind === 'rpg') continue;
    if (--q.hp > 0) continue;
    const ks = removeBuilt(w, q.id);
    S.built.splice(S.built.indexOf(q), 1);
    ev.push({ e: 'callin', k: 'gone', id: q.id, what: q.k, ks, x: (b.x0 + b.x1) / 2, y: b.y1, z: (b.z0 + b.z1) / 2 });
  }
}
