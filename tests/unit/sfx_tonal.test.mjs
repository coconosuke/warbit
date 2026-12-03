// 12-03 16:48「音がぽこぽこして安っぽくなってる」: 足音・装備・当たる音・銃声の低い所に、正弦の鳴り（音の高さ）が残っていないか
//  鳴り続ける正弦（thump・dsin）は「ぽこ・ぼん」と聞こえる。雑音の塊と 1 回きりの圧の山にした
//  量り方: いちばん大きい所からの 8192 点の窓の、60〜1500Hz の細い山 ÷ そのまわり（±8〜40 本）の平均（dB）
//   雑音なら 5〜12dB、正弦が鳴っていれば 25dB 以上（前は銃声 30〜43dB・足音 23〜25dB・扉 46dB）
import { test, ok } from '../lib/t.mjs';
import { SFX, renderSfx } from '../../src/audio/synth.js';

const sr = 48000, N = 8192;
function fft(re, im) { const n = re.length; for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } } for (let len = 2; len <= n; len <<= 1) { const a = -2 * Math.PI / len, wr = Math.cos(a), wi = Math.sin(a); for (let i = 0; i < n; i += len) { let cr = 1, ci = 0; for (let j = 0; j < len / 2; j++) { const ur = re[i + j], ui = im[i + j], vr = re[i + j + len / 2] * cr - im[i + j + len / 2] * ci, vi = re[i + j + len / 2] * ci + im[i + j + len / 2] * cr; re[i + j] = ur + vr; im[i + j] = ui + vi; re[i + j + len / 2] = ur - vr; im[i + j + len / 2] = ui - vi; const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t; } } } }
function tonal(x) {
  let pk = 0, pi = 0; for (let i = 0; i < x.length; i++) if (Math.abs(x[i]) > pk) { pk = Math.abs(x[i]); pi = i; }
  const s0 = Math.max(0, pi - 512), Re = new Float64Array(N), Im = new Float64Array(N);
  for (let i = 0; i < N && s0 + i < x.length; i++) Re[i] = x[s0 + i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / N));
  fft(Re, Im);
  const b0 = Math.floor(60 * N / sr), b1 = Math.floor(1500 * N / sr), M = new Float64Array(N / 2);
  for (let b = 0; b < N / 2; b++) M[b] = Math.hypot(Re[b], Im[b]);
  let tot = 0; for (let b = b0; b <= b1; b++) tot += M[b];
  let db = 0, f = 0;
  for (let b = b0; b <= b1; b++) {
    if (M[b] < tot / (b1 - b0) * 0.5) continue;
    let s2 = 0, c = 0; for (let k = 8; k <= 40; k++) { if (b - k > 0) { s2 += M[b - k]; c++; } s2 += M[b + k]; c++; }
    const v = 20 * Math.log10(M[b] / (s2 / c)); if (v > db) { db = v; f = Math.round(b * sr / N); }
  }
  return { db, f };
}
function worst(names, lim) {
  const bad = [];
  for (const nm of names) {
    ok(SFX[nm], '音がある ' + nm);
    for (let v = 0; v < Math.min(2, SFX[nm][1]); v++) { const t = tonal(renderSfx(nm, v, sr)); if (t.db > lim) bad.push(`${nm}#${v} ${t.db.toFixed(1)}dB@${t.f}Hz`); }
  }
  return bad;
}

test('ぽこぽこしない: 足音・着地・姿勢・装備・リロードの音に正弦の鳴りがない（18dB 以下）', () => {
  const names = Object.keys(SFX).filter(k => /^step_/.test(k)).concat(['land', 'stProne', 'stCrouch', 'stRise', 'stStand', 'gearRun', 'bipOn', 'bipOff', 'rlOut', 'rlIn', 'rlBolt', 'jumpUp', 'jumpLand', 'fallLand', 'boxDown', 'magIn', 'nadeBounce'].filter(k => SFX[k]));
  const bad = worst(names, 18); ok(!bad.length, bad.join(' / '));
});

test('ぽこぽこしない: 当たる音（体・板・木）と扉の音（18dB 以下）', () => {
  const bad = worst(['fleshHit', 'plateHit', 'impWood', 'impHard', 'woodHit', 'doorClose', 'doorKick', 'doorKickFail', 'doorRam', 'wallBreak'], 18); ok(!bad.length, bad.join(' / '));
});

test('ぽこぽこしない: 銃声（近い・遠い・消音器）の低い所は「ドン」で、音の高さがない（18dB 以下）', () => {
  const names = ['r556', 'r545', 'r762', 'p9', 'p45', 'h9', 'h45', 'h357', 'sg', 'r308', 'far_r', 'far_p', 'far_s', 'sup_r', 'sup_p'].filter(k => SFX[k]);
  const bad = worst(names, 18); ok(!bad.length, bad.join(' / '));
});

test('重さは残す: 小銃・散弾銃の銃声は、低い帯（40〜200Hz）が中の帯（300〜2000Hz）より強い', () => {
  const f1 = (x, fc) => { const a = Math.exp(-2 * Math.PI * fc / sr); let y = 0; const o = new Float32Array(x.length); for (let i = 0; i < x.length; i++) { y = x[i] * (1 - a) + y * a; o[i] = y; } return o; };
  const h1 = (x, fc) => { const a = Math.exp(-2 * Math.PI * fc / sr); let y = 0, px = 0; const o = new Float32Array(x.length); for (let i = 0; i < x.length; i++) { y = a * (y + x[i] - px); px = x[i]; o[i] = y; } return o; };
  const rms = x => { const n = Math.min(x.length, Math.floor(sr * 0.3)); let s = 0; for (let i = 0; i < n; i++) s += x[i] * x[i]; return Math.sqrt(s / n); };
  for (const nm of ['r556', 'r762', 'sg', 'r308', 'far_r']) {
    const x = renderSfx(nm, 0, sr), lo = rms(h1(f1(f1(x, 200), 200), 40)), mid = rms(h1(f1(x, 2000), 300));
    const d = 20 * Math.log10(lo / mid);
    ok(d > 1, `${nm}: 低い帯 − 中の帯 ${d.toFixed(1)}dB`);
  }
});
