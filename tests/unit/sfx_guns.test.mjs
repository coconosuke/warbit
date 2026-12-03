// 12-03 21:09「音がよくなったけど全ての銃が同じだから実銃に寄せてそれぞれ作って」
//  銃ごとの銃声（synth.js の gunProfile・gn_銃）: 口径・銃身の長さ・銃口の部品・作動の仕組み・ブルパップで変わる
import { test, ok } from '../lib/t.mjs';
import { SFX, renderSfx, GUN_IDS, gunProfile, gunVoice } from '../../src/audio/synth.js';
import { WEAPONS } from '../../src/engine/data/weapons.js';

const sr = 48000;
const one = (x, fc, hi) => { const a = Math.exp(-2 * Math.PI * fc / sr); let y = 0, px = 0; const o = new Float32Array(x.length); for (let i = 0; i < x.length; i++) { if (hi) { y = a * (y + x[i] - px); px = x[i]; } else y = x[i] * (1 - a) + y * a; o[i] = y; } return o; };
const rms = (x, a, b) => { let s = 0; for (let i = a; i < b; i++) s += x[i] * x[i]; return Math.sqrt(s / Math.max(1, b - a)); };
const cache = new Map();
function feat(id) {
  if (cache.has(id)) return cache.get(id);
  const x = renderSfx('gn_' + id, 0, sr), n = Math.min(x.length, Math.floor(sr * 0.3));
  const lo = rms(one(one(one(x, 200), 200), 40, true), 0, n), all = rms(x, 0, n);
  const hiB = rms(one(one(x, 2500, true), 7000), 0, Math.floor(sr * 0.012));         // 銃口の爆風の高い所（最初の 12ms）
  const mech = rms(one(one(x, 1000, true), 6000), Math.floor(sr * 0.012), Math.floor(sr * 0.06)); // 12〜60ms の機関部の帯
  // 最初の 12ms の明るさ（高い帯 ÷ 全体）
  // 尾の長さ（10ms ごとの強さが最初の 10ms の 3% を切るまで）
  const w = Math.floor(sr * 0.01), e0 = rms(x, 0, w); let tl = 1; for (let i = w; i + w < x.length; i += w) { if (rms(x, i, i + w) < e0 * 0.03) break; tl++; }
  const f = { lo: lo / all, bright: hiB / rms(x, 0, Math.floor(sr * 0.012)), mech: mech / all, tail: tl };
  cache.set(id, f); return f;
}

test('銃ごとの音: 大規模戦で使う銃は全部、自分の音がある（口径の共通の音ではない）', () => {
  const miss = [];
  for (const [id, W] of Object.entries(WEAPONS)) {
    if (['bean', 'pepperball', 'taser', 'mp5sd'].includes(id)) continue;
    const v = gunVoice(id, W.snd); if (!v.own || !SFX[v.own]) miss.push(id);
  }
  ok(!miss.length, '自分の音がない銃 ' + miss.join(','));
  ok(GUN_IDS.length >= 50, '銃の数 ' + GUN_IDS.length);
});

test('銃ごとの音: どの 2 丁も同じ音ではない（低い帯・明るさ・機関部の音・尾の長さのどれかが違う）', () => {
  const ids = GUN_IDS, same = [];
  for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
    const a = feat(ids[i]), b = feat(ids[j]);
    const d = Math.abs(Math.log(a.lo / b.lo)) + Math.abs(Math.log(a.bright / b.bright)) + Math.abs(Math.log(a.mech / b.mech)) + Math.abs(Math.log(a.tail / b.tail));
    if (d < 0.03) same.push(`${ids[i]}=${ids[j]}(${d.toFixed(3)})`);
  }
  ok(!same.length, 'ほとんど同じ ' + same.slice(0, 10).join(' '));
});

test('銃ごとの音は実物の傾き: 短い銃身・ブースターは大きく明るい、7.62mm NATO は低い、短機関銃は拳銃より静か、ローラー遅延は機関部が高い', () => {
  const P = id => gunProfile(id);
  ok(P('aks74u').vol > P('akm').vol, `AKS-74U（8 インチ・ブースター）> AKM の大きさ ${P('aks74u').vol.toFixed(2)} / ${P('akm').vol.toFixed(2)}`);
  ok(P('mk18').vol > P('m4a1').vol, `Mk18（10.3 インチ）> M4A1（14.5）${P('mk18').vol.toFixed(2)} / ${P('m4a1').vol.toFixed(2)}`);
  ok(feat('mk18').bright > feat('m4a1').bright, `Mk18 の爆風は M4A1 より明るい ${feat('mk18').bright.toFixed(3)} / ${feat('m4a1').bright.toFixed(3)}`);
  for (const h of ['scarh', 'hk417', 'g3']) ok(feat(h).lo > feat('m4a1').lo, `${h}（7.62×51）は M4A1 より低い帯が強い ${feat(h).lo.toFixed(3)} / ${feat('m4a1').lo.toFixed(3)}`);
  ok(P('mp5').vol < P('g17').vol, `MP5（8.9 インチ）は拳銃（Glock 17）より静か ${P('mp5').vol.toFixed(2)} / ${P('g17').vol.toFixed(2)}`);
  ok(P('sa58').vol > P('hk417').vol, `SA58 OSW（11 インチ・ブレーキ）> HK417（16）${P('sa58').vol.toFixed(2)} / ${P('hk417').vol.toFixed(2)}`);
  ok(feat('m870' in WEAPONS ? 'm870' : 'r870').lo > feat('m4a1').lo, '散弾銃は小銃より低い帯が強い');
  ok(feat('ump45').mech > 0 && feat('mp5').mech > 0, '短機関銃の機関部の音がある');
  ok(P('at308').act === 'bolt' && P('r870').act === 'pump', 'ボルト・ポンプは撃った瞬間に機関部の音がない');
});

test('銃ごとの音も「ぽこ」にならない（正弦の鳴り 18dB 以下）・割れない', () => {
  const N = 8192, bad = [];
  const fft = (re, im) => { const n = re.length; for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } } for (let len = 2; len <= n; len <<= 1) { const a = -2 * Math.PI / len, wr = Math.cos(a), wi = Math.sin(a); for (let i = 0; i < n; i += len) { let cr = 1, ci = 0; for (let j = 0; j < len / 2; j++) { const ur = re[i + j], ui = im[i + j], vr = re[i + j + len / 2] * cr - im[i + j + len / 2] * ci, vi = re[i + j + len / 2] * ci + im[i + j + len / 2] * cr; re[i + j] = ur + vr; im[i + j] = ui + vi; re[i + j + len / 2] = ur - vr; im[i + j + len / 2] = ui - vi; const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t; } } } };
  for (const id of GUN_IDS) {
    const x = renderSfx('gn_' + id, 1, sr);
    let pk = 0, pi = 0, nan = 0; for (let i = 0; i < x.length; i++) { if (!isFinite(x[i])) nan++; if (Math.abs(x[i]) > pk) { pk = Math.abs(x[i]); pi = i; } }
    if (nan || pk > 1) { bad.push(id + ' 割れ'); continue; }
    const s0 = Math.max(0, pi - 512), Re = new Float64Array(N), Im = new Float64Array(N);
    for (let i = 0; i < N && s0 + i < x.length; i++) Re[i] = x[s0 + i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / N));
    fft(Re, Im);
    const b0 = Math.floor(60 * N / sr), b1 = Math.floor(1500 * N / sr), M = new Float64Array(N / 2); for (let b = 0; b < N / 2; b++) M[b] = Math.hypot(Re[b], Im[b]);
    let tot = 0; for (let b = b0; b <= b1; b++) tot += M[b];
    let db = 0; for (let b = b0; b <= b1; b++) { if (M[b] < tot / (b1 - b0) * 0.5) continue; let s2 = 0, c = 0; for (let k = 8; k <= 40; k++) { if (b - k > 0) { s2 += M[b - k]; c++; } s2 += M[b + k]; c++; } db = Math.max(db, 20 * Math.log10(M[b] / (s2 / c))); }
    if (db > 18) bad.push(`${id} ${db.toFixed(1)}dB`);
  }
  ok(!bad.length, bad.join(' / '));
});
