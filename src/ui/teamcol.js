// 味方と敵の色（設定。BattleBit の Friendly Colour・Enemy Colour に合わせて選べる。11-20）
// 地図・印・HUD の色はここから取る。CSS は --ally・--enemy
// 12-10 20:51「味方、敵の ui は真っ赤と真っ青ではなくオレンジと水色がいい。同一の色が適用されてる ui は全て統一して」:
//  既定を水色（味方）と橙（敵）に。前の既定（青・赤）のままの人も新しい既定に移す（自分で選び直せば戻せる）
export const ALLY_DEF = '#5ec8ff', ENEMY_DEF = '#ff8a24';
const OLD = { ally: ['#4aa8ff', '#4ae8ff'], enemy: ['#ff4b3e'] };
export const TC = { ally: ALLY_DEF, enemy: ENEMY_DEF };
export function setTeamCols(st) {
  let a = (st && st.allyCol) || ALLY_DEF, e = (st && st.enemyCol) || ENEMY_DEF;
  if (st && !st.teamColV2) { if (OLD.ally.includes(a)) a = ALLY_DEF; if (OLD.enemy.includes(e)) e = ENEMY_DEF; st.allyCol = a; st.enemyCol = e; st.teamColV2 = true; }
  TC.ally = a; TC.enemy = e;
  if (typeof document !== 'undefined') { const R = document.documentElement.style; R.setProperty('--ally', TC.ally); R.setProperty('--enemy', TC.enemy); }
}
// 半透明で使う時（rgba）
export function tcA(c, a) { const n = parseInt(c.slice(1), 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`; }
