// 11-26 22:40: ジャンプで上に乗りたいのに乗り越えてしまう → 跳んで届く低い物で上に立てる広さがあれば、越えずに上に乗る（本家も同じボタンで、届く高さは跳ぶ）
import { test, ok, near } from '../lib/t.mjs';
import { createGame, step } from '../../src/engine/engine.js';
import { addBox, reindexBox, heightAt } from '../../src/war/world.js';
import { VAULT } from '../../src/engine/move.js';

const inp = (a, o = {}) => ({ [a.id]: Object.assign({ mx: 0, mz: 0, yaw: a.yaw, pitch: 0, stance: 0, lean: 0, sprint: false, fire: false, ads: false, act: null }, o) });
function setup(h, depth) {
  const G = createGame({ map: 'riverbend', mode: 'war', size: 'small', seed: 3, bots: false }), a = G.S.actors[0];
  for (let i = 0; i < 30; i++) step(G, inp(a));
  a.yaw = 0;
  for (let i = 0; i < 5; i++) step(G, inp(a));
  const g = a.y, b = addBox(G.w, { x0: a.x - 0.9, x1: a.x + 0.9, z0: a.z + 0.55, z1: a.z + 0.55 + depth, y0: g - 0.3, y1: g + h, kind: 'crate' });
  reindexBox(G.w, b);
  return { G, a, g, b };
}
// 世界は同じ地図で使い回されるので、足した箱は終わったら消す
const done = (b) => { b.alive = false; };
function press(G, a, mz = 1) {
  const ev = step(G, inp(a, { mz, act: [{ a: 'vault', jump: 1 }] }));
  for (let i = 0; i < 90 && a.vault; i++) step(G, inp(a));
  for (let i = 0; i < 20; i++) step(G, inp(a));
  return ev;
}

test('低い木箱（0.6m・奥 1.2m）: 越えずに上に乗る', () => {
  const { G, a, g, b } = setup(0.6, 1.2);
  ok(VAULT.hop >= 0.6, 'hop ' + VAULT.hop);
  const ev = press(G, a);
  ok(ev.some(e => e.e === 'jump' && e.id === a.id), '跳ぶ合図');
  near(a.y, g + 0.6, 0.05, '上に乗った');
  ok(a.z > b.z0 && a.z < b.z1, '箱の上 z=' + a.z.toFixed(2));
  done(b);
});

test('低い塀（0.6m・厚さ 0.2m）: 上に立てないので向こうへ越える', () => {
  const { G, a, g, b } = setup(0.6, 0.2);
  press(G, a);
  ok(a.z > b.z1, '向こうへ z=' + a.z.toFixed(2) + ' 塀 ' + b.z1.toFixed(2));
  near(a.y, heightAt(G.w, a.x, a.z), 0.1, '地面');
  done(b);
});

test('厚みのある高い物（1.1m・奥 1.2m）: 跳んでは届かないが、向こうへ越えずに上へよじ登る（12-04 12:46「厚みのあるオブジェクトに対しても反対側で超えてしまい上に乗るのが難しい」）', () => {
  const { G, a, b } = setup(1.1, 1.2);
  press(G, a);
  ok(a.y > b.y1 - 0.05 && a.z > b.z0 && a.z < b.z1, '上に乗った z=' + a.z.toFixed(2) + ' y=' + a.y.toFixed(2));
  done(b);
});

// 12-10 19:03「土嚢みたいな薄いのでも乗れるように…乗り越えのみだと乗るけど前方入力しながらだと乗り越え」
test('土のう（1.0m・厚さ 0.7m）: 止まって押すと上へよじ登り、前へ進みながら押すと向こうへ越える', () => {
  let { G, a, b } = setup(1.0, 0.7);
  press(G, a, 0);
  ok(a.y > b.y1 - 0.05 && a.z > b.z0 && a.z < b.z1, '止まって押す: 上に乗った z=' + a.z.toFixed(2) + '（' + b.z0.toFixed(2) + '〜' + b.z1.toFixed(2) + '） y=' + a.y.toFixed(2));
  done(b);
  ({ G, a, b } = setup(1.0, 0.7));
  press(G, a, 1);
  ok(a.z > b.z1, '前へ進みながら: 向こうへ z=' + a.z.toFixed(2));
  done(b);
});

// 12-10 19:02「土嚢じゃなくて hesco のこと」: HESCO（高さ 1.3m・奥 1.08m）は向こうへ越えない（乗り越えのボタン・分けた時のボタンとも）
test('HESCO（1.3m・奥 1.08m）: 向こうへ越えずに上へよじ登る（乗り越えのボタン・分けた時の over とも）', () => {
  for (const o of [{ jump: 1 }, { over: 1 }]) {
    const { G, a, b } = setup(1.3, 1.08);
    step(G, inp(a, { mz: 1, act: [{ a: 'vault', ...o }] })); for (let i = 0; i < 90 && a.vault; i++) step(G, inp(a)); for (let i = 0; i < 20; i++) step(G, inp(a));
    ok(a.z < b.z1 + 0.05, `向こうへ越えない ${JSON.stringify(o)} z=${a.z.toFixed(2)}（${b.z0.toFixed(2)}〜${b.z1.toFixed(2)}）`);
    ok(a.y > b.y1 - 0.05 && a.z > b.z0, `上に乗った ${JSON.stringify(o)} y=${a.y.toFixed(2)}`);
    done(b);
  }
});

test('厚さ 0.45m の物（1.0m）: 止まって押すと上へよじ登り、前へ進みながらだと越える', () => {
  let { G, a, b } = setup(1.0, 0.45);
  press(G, a, 0);
  ok(a.y > b.y1 - 0.05 && a.z > b.z0 && a.z < b.z1, '上 z=' + a.z.toFixed(2) + ' y=' + a.y.toFixed(2));
  done(b);
  ({ G, a, b } = setup(1.0, 0.45));
  press(G, a, 1);
  ok(a.z > b.z1, '越える z=' + a.z.toFixed(2));
  done(b);
});

test('防護柵の上くらい（0.9m・厚さ 0.35m）: 上に立てないので向こうへ越える', () => {
  const { G, a, b } = setup(0.9, 0.35);
  press(G, a);
  ok(a.z > b.z1, '向こうへ z=' + a.z.toFixed(2));
  done(b);
});

test('高い塀（1.1m・厚さ 0.25m）: 上に立てないので今までどおり向こうへ越える', () => {
  const { G, a, b } = setup(1.1, 0.25);
  press(G, a);
  ok(a.z > b.z1, '向こうへ z=' + a.z.toFixed(2));
  done(b);
});

test('低い木箱（0.6m）は歩いても通り抜けない（11-26: 段差が二重に効いて 0.4〜0.7m の物を通り抜けていた）', () => {
  const { G, a, b } = setup(0.6, 1.2);
  for (let i = 0; i < 60; i++) step(G, inp(a, { mz: 1 }));
  ok(a.z < b.z0, '手前で止まる z=' + a.z.toFixed(2) + ' 箱 ' + b.z0.toFixed(2));
  done(b);
});

// 12-10 19:00「ほんとに薄いやつのみ乗り越えになるようにして」: 乗り越えのボタン（over）でも、厚い物は向こうへ越えずに上へ
test('乗り越えとジャンプを分けた時: 乗り越えのボタン（over）は厚い物（低い木箱）なら上へよじ登り、土のうは止まって押すと上・進みながらだと越え、薄い物は越える・ジャンプのボタンは乗る／何もなければ跳ぶ', () => {
  const over = (G, a, mz = 1) => { step(G, inp(a, { mz, act: [{ a: 'vault', over: 1 }] })); for (let i = 0; i < 90 && a.vault; i++) step(G, inp(a)); for (let i = 0; i < 20; i++) step(G, inp(a)); };
  let { G, a, b } = setup(0.6, 1.2);
  over(G, a);
  ok(a.z > b.z0 && a.z < b.z1 && a.y > b.y1 - 0.05, '低い木箱の上 z=' + a.z.toFixed(2));
  done(b);
  ({ G, a, b } = setup(1.0, 0.6));
  over(G, a, 0);
  ok(a.z > b.z0 && a.z < b.z1 && a.y > b.y1 - 0.05, '止まって押す: 土のう（厚さ 0.6m）の上 z=' + a.z.toFixed(2) + ' y=' + a.y.toFixed(2));
  done(b);
  ({ G, a, b } = setup(1.0, 0.6));
  over(G, a, 1);
  ok(a.z > b.z1, '進みながら: 土のうを越える z=' + a.z.toFixed(2));
  done(b);
  ({ G, a, b } = setup(1.0, 0.3));
  over(G, a);
  ok(a.z > b.z1, '薄い塀（0.3m）は越える z=' + a.z.toFixed(2));
  done(b);
  ({ G, a, b } = setup(0.6, 1.2));
  const ev = step(G, inp(a, { mz: 1, act: [{ a: 'jump' }] }));
  ok(ev.some(e => e.e === 'jump') && a.vault && a.vault.hop, '跳んで乗る');
  for (let i = 0; i < 90 && a.vault; i++) step(G, inp(a));
  ok(a.z > b.z0 && a.z < b.z1, '上 z=' + a.z.toFixed(2));
  done(b);
  ({ G, a, b } = setup(0.6, 0.2));
  step(G, inp(a, { act: [{ a: 'jump' }] }));
  ok(!a.vault && a.air, '薄い塀の前では乗り越えずに跳ぶ');
  done(b);
});

// 12-04 12:46「伏せたときに埋もれてしまう時がある」: 伏せた体の頭と足も壁から押し出す
test('伏せる: 壁ぎわで伏せても、頭（前 0.72m）は壁に入らない（体ごと下がる）', () => {
  const { G, a, g, b } = setup(2.5, 0.3); // 目の前 0.55m に高い壁
  const z0 = a.z;
  for (let i = 0; i < 90; i++) step(G, inp(a, { stance: 2 }));
  ok(a.st > 1.5, '伏せた');
  ok(a.z + Math.cos(a.yaw) * 0.72 + 0.2 <= b.z0 + 0.03, `頭は壁の手前 頭 ${(a.z + 0.72).toFixed(2)} 壁 ${b.z0.toFixed(2)}（体 ${z0.toFixed(2)} → ${a.z.toFixed(2)}）`);
  done(b);
});
