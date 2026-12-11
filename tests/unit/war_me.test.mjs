// 自分の見た目（メニューの LOADOUT → profile.me → 名簿 → 兵士）
import { test, ok } from '../lib/t.mjs';
import { createGame } from '../../src/engine/engine.js';
import { lookFor, personMeshData } from '../../src/render/people.js';

test('見た目: 名簿の me が自分の兵士に付き、顔の形と色が描く形に入る', () => {
  const me = { sex: 'f', fi: 1, face: { jaw: -0.5, chin: 0.25, nose: 1, brow: -1, cheek: 0.5, lip: 0.75, eye: 0.5 }, skin: 5, hair: 3, eye: 4 };
  const G = createGame({ map: 'riverbend', mode: 'war', size: 'small', seed: 3, bots: true, per: 2, roster: [{ pid: 0, name: 'P', team: 0, cls: 'assault', me }] });
  const p = G.S.actors.find(a => a.pid === 0);
  ok(p && p.me === me, '自分の兵士に付く');
  ok(G.S.actors.filter(a => a !== p).every(a => !a.me), 'ボットには付かない');
  const o = { seed: 5, kind: 'swat', war: true, cls: 'assault', armor: 'heavy', helmet: 'helmet' };
  const A = personMeshData(lookFor({ ...o, me })), B = personMeshData(lookFor(o));
  ok(A.key !== B.key, '形が変わる');
  ok(![...A.d.v].some(Number.isNaN), '形に NaN がない');
});
