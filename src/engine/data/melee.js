// 近接武器（大規模戦。12-04 16:38「ナイフをはじめとした近接武器を実装したい…BF からとりたい」。research/WARBIT.md の 100）
//  本家には専用の近接武器がない（大ハンマー・ツルハシだけ）ので BF の形: 近接のボタンを短く押すと持っている近接武器で 1 回振って元の銃へ戻る。
//  長く押すと近接武器を構える（振らない）。構えている間は撃つボタンで振る。後ろからか、伏せた・倒れた敵へは一撃（テイクダウン）。
//  数字はこの作品の物（重さと長さから）。hitAt: 振り始めから当たるまで（秒）・dur: 次を振れるまで・reach: 目から届く距離（m）・dmg: 体力 100 への傷・
//  arc: 振りの幅（左右へ少し外れても当たる。ラジアン）・spr: 構えている間の走る速さ・draw: 構えるまで・wall: 板や石膏の壁を叩いて穴を開ける強さ（大ハンマーを 1 として）・
//  cut: 振り方（stab 突く・slash 横に払う・chop 振り下ろす・heavy 両手で大きく振り下ろす）・kg: 重さ・len: 長さ（見た目）
export const MELEE_W = {
  knife: { name: 'ナイフ', en: 'COMBAT KNIFE', take: -0.1, hitAt: 0.12, dur: 0.45, reach: 1.55, dmg: 55, arc: 0.22, spr: 1.08, draw: 0.22, wall: 0, cut: 'stab', kg: 0.3, len: 0.3, desc: '速く、2 回で倒せる。持っている間は走るのが少し速い' },
  machete: { name: 'マチェーテ', en: 'MACHETE', take: -0.3, hitAt: 0.2, dur: 0.6, reach: 1.75, dmg: 70, arc: 0.3, spr: 1.04, draw: 0.3, wall: 0, cut: 'slash', kg: 0.6, len: 0.6, desc: '横に払う長い刃。少し遠くまで届く' },
  tomahawk: { name: 'トマホーク', en: 'TOMAHAWK', take: -0.3, hitAt: 0.2, dur: 0.62, reach: 1.65, dmg: 75, arc: 0.26, spr: 1.04, draw: 0.3, wall: 0.5, cut: 'chop', kg: 0.7, len: 0.45, desc: '振り下ろす小さな斧。板の壁も叩き破れる' },
  shovel: { name: 'シャベル', en: 'ENTRENCHING TOOL', take: -0.4, hitAt: 0.26, dur: 0.72, reach: 1.8, dmg: 80, arc: 0.3, spr: 1.0, draw: 0.35, wall: 0.5, cut: 'chop', kg: 1.1, len: 0.6, desc: '折りたたみの携帯シャベル。重く、刃の縁で叩く' },
  axe: { name: '戦斧', en: 'BATTLE AXE', take: -0.55, hitAt: 0.38, dur: 1.0, reach: 1.95, dmg: 110, arc: 0.34, spr: 0.96, draw: 0.5, wall: 1, cut: 'heavy', kg: 2.2, len: 0.9, desc: '両手で大きく振り下ろす。遅いが一撃で倒せる。壁も破れる' },
};
export const MELEE_IDS = Object.keys(MELEE_W);
export const MELEE_SLOT = 4; // 手に持つ物の番号（0 主・1 副・2 道具・3 特殊・4 近接）
// 後ろから（テイクダウン）: 相手の向きと、相手から見た自分の向きの内積が take より小さい。武器ごとに広さが違う（BF1 と同じく軽い物ほど広い。
//  12-04 21:11）: ナイフ -0.1（後ろ 170°）・マチェーテとトマホーク -0.3（145°）・シャベル -0.4（130°）・戦斧 -0.55（113°）
export const BACKSTAB = -0.35;
// 受け流し（この作品の物。BF1 以降の BF に返し技はなく、BF4 の返し技は正面からのテイクダウンだけ。research/WARBIT.md の 101）:
//  正面から向かい合って、ほぼ同時（0.18 秒以内）に振り合うと、刃が当たって弾き合う（どちらも傷なし・少しよろめく）
export const PARRY = { dt: 0.18, face: 0.5, stun: 0.35 };
