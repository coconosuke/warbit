// 大規模戦の出撃の画面（BattleBit の出撃の画面に合わせる。research/WARBIT.md の 10）
// 上の帯（マップ・モード・人数・点）、地図（範囲・拠点・本陣・分隊の仲間。出撃の場所を押して選ぶ）、左に分隊の欄、
// 下に兵科6つ、左下に LOADOUT（銃を選ぶ）、右下に DEPLOY（数秒待つ。先に押すと時間が来たら出る）。
// ボタンは HUD と同じ data-btn（押した瞬間に game.js へ届く）: dsel（場所）・dcls（兵科）・dlo（装備の板）・dgun・dsec・dgo・pause
import { drawWarMarks, WAR_PX } from './warplan.js';
import { esc } from './widgets.js';

const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
// 兵科の印（小さな絵。独自の形）
const CLS_ICON = {
  leader: '<path d="M4 18h16M6 18l-1-9 4 3 3-6 3 6 4-3-1 9" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
  assault: '<path d="M3 13h13l2-2h3v3h-3l-1 1H9l-2 4H5l1-4H3z" fill="currentColor"/>',
  medic: '<path d="M10 4h4v6h6v4h-6v6h-4v-6H4v-4h6z" fill="currentColor"/>',
  engineer: '<path d="M14 3l-2 4 2 2 4-2 1 1-3 5-3-1-6 7-3-3 7-6-1-3 5-3z" fill="currentColor"/>',
  support: '<path d="M2 11h14l3-2h3v4h-3l-2 1H8l1 5H6l-1-5H2z M16 9V6h2v3" fill="currentColor"/>',
  recon: '<circle cx="12" cy="12" r="7" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 2v6M12 16v6M2 12h6M16 12h6" stroke="currentColor" stroke-width="2"/>',
};
export const clsIcon = (id) => `<svg viewBox="0 0 24 24" aria-hidden="true">${CLS_ICON[id] || ''}</svg>`;

// 「RIFLE · 700 RPM · 30」→ 1 行目に種類、2 行目に連射の速さと弾数（「…」で切らない。12-03）
function infoHTML(t) { const q = String(t || '').split(' · '); return `<i>${esc(q[0] || '')}</i><i>${esc(q.slice(1).join(' · '))}</i>`; }

// 兵科の名前の字幅（字の大きさを 1 とした幅）を測って --w に入れる。CSS がボタンの幅（cqi）に合わせて、入らない時だけ字を小さくする（「…」で切らない。12-03）
let _fitCtx = null;
function fitLabels(list) {
  try {
    _fitCtx = _fitCtx || document.createElement('canvas').getContext('2d');
    for (const sp of list) { const cs = getComputedStyle(sp); _fitCtx.font = `${cs.fontWeight} 100px ${cs.fontFamily}`; const w = _fitCtx.measureText(sp.textContent).width / 100; if (w > 0) sp.style.setProperty('--w', (w * 1.015 + 0.01).toFixed(3)); }
  } catch (e) { /* 測れなければ CSS の見積もり（文字数）のまま */ }
}

export class DeployScreen {
  constructor(root) {
    this.root = root; this.cache = {};
    root.innerHTML = '';
    this.top = el('div', 'dps-top'); root.appendChild(this.top);
    this.mapw = el('div', 'dps-mapw'); root.appendChild(this.mapw);
    this.cv = document.createElement('canvas'); this.cv.className = 'dps-cv'; this.mapw.appendChild(this.cv);
    this.pts = el('div', 'dps-pts'); this.mapw.appendChild(this.pts);
    this.sq = el('div', 'dps-sq'); root.appendChild(this.sq);
    this.card = el('div', 'dps-card'); root.appendChild(this.card);
    this.bot = el('div', 'dps-bot'); root.appendChild(this.bot);
    // LOADOUT を開いている間の見本（兵士・銃）の下に出す名前（3D は game.js が後ろの画面に描く）
    // 見本を指で回す所（data-btn: 押している指の動きを game.js が読む）
    this.pvt = el('div', 'dps-pvt'); this.pvt.dataset.btn = 'pvdrag'; root.appendChild(this.pvt);
    this.pvcap = el('div', 'dps-pvcap'); root.appendChild(this.pvcap);
    // 付属品の欄の銃の数字（本家のロードアウトの能力の棒）。見本の上の方に重ねる
    this.stats = el('div', 'dps-stats'); root.appendChild(this.stats);
  }
  // 見本を描く所（画面の座標）: 上の帯の下〜下の帯の上、左の端〜LOADOUT の板の左
  previewRect() {
    if (!this.root.classList.contains('lo')) return null;
    const R = this.root.getBoundingClientRect(), t = this.top.getBoundingClientRect(), b = this.bot.getBoundingClientRect(), c = this.card.getBoundingClientRect();
    const left = R.left + 8, right = c.width ? c.left - 6 : R.right - 8, top = t.bottom + 4, bottom = b.top - 4;
    return { left, top, right, bottom, width: right - left, height: bottom - top };
  }
  // d: game.js の _warDeployData()
  update(d) {
    const C = this.cache;
    const k1 = d.title + '|' + d.mode + '|' + d.scoreKey + '|' + (d.board ? 1 : 0);
    if (C.top !== k1) {
      C.top = k1;
      this.top.innerHTML = `<div class="dps-t"><b>${esc(d.title)}</b><span>${esc(d.mode)}</span></div><div class="dps-score">${d.scoreHtml}</div>${d.board ? '<div class="dps-sb" data-btn="board" role="button" aria-label="スコア表">スコア</div>' : ''}<div class="dps-menu" data-btn="pause" role="button" aria-label="メニュー"><i></i><i></i><i></i></div>`;
    }
    const k2 = d.squad.name + '|' + d.squad.list.map(m => m.name + m.cls + m.st).join(',') + '|' + !!d.noSquad;
    if (C.sq !== k2) {
      C.sq = k2;
      this.sq.style.display = d.noSquad ? 'none' : '';
      this.sq.innerHTML = `<div class="dps-h"><span>SQUAD</span><b>${esc(d.squad.name)}</b><em>${d.squad.list.filter(m => m.st !== 'dead').length}/${d.squad.list.length}</em></div>` +
        d.squad.list.map(m => `<div class="dps-m ${m.st}${m.me ? ' me' : ''}"><i>${clsIcon(m.cls)}</i><span>${esc(m.name)}</span><small>${m.st === 'dead' ? 'KIA' : m.st === 'down' ? 'DOWN' : m.st === 'wait' ? 'READY' : ''}</small></div>`).join('');
    }
    const k3 = d.cls + '|' + d.lo + '|' + d.gun + '|' + d.sec + '|' + d.classes.map(c => c.ok ? 1 : 0).join('') + '|' + (d.att || []).map(r => r.sel).join(',') + '|' + (d.att2 || []).map(r => r.sel).join(',') + '|' + d.loTab + '|' + (d.gad ? d.gad.sel : '') + '|' + d.classes.map(c => c.long).join(',') + '|' + (d.attF || '');
    if (C.card !== k3) {
      C.card = k3;
      const al0 = this.card.querySelector('.dps-al'), alTop = al0 ? al0.scrollTop : 0;
      const c = d.classes.find(q => q.id === d.cls) || d.classes[0];
      if (d.lo) {
        this.card.className = 'dps-card dps-lop';
        const tabs = `<div class="dps-tabs"><div class="dps-tab${d.loTab !== 'att' && d.loTab !== 'att2' && d.loTab !== 'gad' ? ' on' : ''}" data-btn="dlotab" data-sub="gun" role="button">銃</div><div class="dps-tab${d.loTab === 'att' ? ' on' : ''}" data-btn="dlotab" data-sub="att" role="button">付属品</div>${(d.att2 || []).length ? `<div class="dps-tab${d.loTab === 'att2' ? ' on' : ''}" data-btn="dlotab" data-sub="att2" role="button">拳銃</div>` : ''}${d.gad ? `<div class="dps-tab${d.loTab === 'gad' ? ' on' : ''}" data-btn="dlotab" data-sub="gad" role="button">道具</div>` : ''}</div>`;
        // 付属品（主の銃 datt・拳銃 datt2）（12-03「説明文が見切れる。全文表示に。選んだ物で枠の大きさが変わって見にくいので統一」）:
        //  左に行（枠の名前・◀ 名前 ▶。どの行も同じ高さ）、右に選んでいる行の効き目と説明を全部（欄の大きさは決まっている。
        //  入りきらない小さい画面では欄の中を指で送れる）。行を切り替える・名前をタップするとその行の説明
        const attRows = (rows, btn) => {
          rows = rows || []; if (!rows.length) return '';
          const fr = rows.find(r => r.k === d.attF) || rows[0];
          const L = rows.map(r => { const i = Math.max(0, r.list.findIndex(o => o.v === r.sel)), n = r.list.length, cur = r.list[i], pv = r.list[(i + n - 1) % n].v, nx = r.list[(i + 1) % n].v;
            return `<div class="dps-ar${r === fr ? ' on' : ''}"><span>${esc(r.lb)}</span><div class="dps-ab" data-btn="${btn}" data-sub="${r.k}:${pv}" role="button" aria-label="前">◀</div><div class="dps-an" data-btn="dattf" data-sub="${r.k}" role="button"><b>${esc(cur.name)}</b></div><div class="dps-ab" data-btn="${btn}" data-sub="${r.k}:${nx}" role="button" aria-label="次">▶</div></div>`; }).join('');
          const ci = Math.max(0, fr.list.findIndex(o => o.v === fr.sel)), c0 = fr.list[ci];
          const det = `<div class="dps-ad scroller"><div class="dps-adi"><span>${esc(fr.lb)}</span><b>${esc(c0.name)}</b>${c0.en ? `<em>${esc(c0.en)}</em>` : ''}${c0.fx ? `<small>${esc(c0.fx)}</small>` : ''}${c0.desc ? `<p>${esc(c0.desc)}</p>` : (c0.v === 'none' ? '<p>付けない。</p>' : '')}</div></div>`;
          return `<div class="dps-aw"><div class="dps-al scroller" data-btn="dscroll">${L}</div>${det}</div>`;
        };
        if (d.loTab === 'gad' && d.gad) {
          // 副の道具（C4 など）。兵科の道具（弾薬箱・医療キット・双眼鏡・大ハンマー・RPG）は兵科で決まり
          const r = d.gad, i = Math.max(0, r.list.findIndex(o => o.v === r.sel)), n = r.list.length, cur = r.list[i], pv = r.list[(i + n - 1) % n].v, nx = r.list[(i + 1) % n].v;
          const fixed = (c.long || '').split('・').filter(x => x && !r.list.some(o => o.v !== 'none' && x.startsWith(o.name.split(' ')[0]))).join('・');
          this.card.innerHTML = `<div class="dps-h"><span>LOADOUT</span><b>${esc(c.en)}</b><div class="dps-x" data-btn="dlo" role="button" aria-label="閉じる">×</div></div>${tabs}` +
            `<div class="dps-ar"><span>${esc(r.lb)}</span><div class="dps-ab" data-btn="dgad" data-sub="${pv}" role="button" aria-label="前">◀</div><div class="dps-an"><b>${esc(cur.name)}</b><small>${esc(cur.fx || '')}</small></div><div class="dps-ab" data-btn="dgad" data-sub="${nx}" role="button" aria-label="次">▶</div></div>` +
            (fixed ? `<div class="dps-kv"><span>兵科の道具</span><b>${esc(fixed)}</b></div>` : '');
        } else if (d.loTab === 'att2' && (d.att2 || []).length) {
          this.card.innerHTML = `<div class="dps-h"><span>LOADOUT</span><b>${esc(d.secName)}</b><div class="dps-x" data-btn="dlo" role="button" aria-label="閉じる">×</div></div>${tabs}` + attRows(d.att2, 'datt2');
        } else if (d.loTab === 'att') {
          this.card.innerHTML = `<div class="dps-h"><span>LOADOUT</span><b>${esc(d.gunName)}</b><div class="dps-x" data-btn="dlo" role="button" aria-label="閉じる">×</div></div>${tabs}` +
            attRows(d.att, 'datt');
        } else {
        this.card.innerHTML = `<div class="dps-h"><span>LOADOUT</span><b>${esc(c.en)}</b><div class="dps-x" data-btn="dlo" role="button" aria-label="閉じる">×</div></div>${tabs}
          <div class="dps-sub">PRIMARY　主の銃</div><div class="dps-g">${d.guns.map(g => `<div class="dps-o${g.id === d.gun ? ' on' : ''}" data-btn="dgun" data-sub="${g.id}" role="button"><b>${esc(g.name)}</b><small>${infoHTML(g.info)}</small></div>`).join('')}</div>
          <div class="dps-sub">SECONDARY　拳銃</div><div class="dps-g">${d.secs.map(g => `<div class="dps-o${g.id === d.sec ? ' on' : ''}" data-btn="dsec" data-sub="${g.id}" role="button"><b>${esc(g.name)}</b><small>${infoHTML(g.info)}</small></div>`).join('')}</div>`;
        }
      } else {
        this.card.className = 'dps-card';
        this.card.innerHTML = `<div class="dps-h"><span>CLASS</span><b>${esc(c.en)}</b><em>${esc(c.name)} · HP ${c.hp}</em></div>
          <p>${esc(c.desc)}</p>
          <div class="dps-kv"><span>主</span><b>${esc(d.gunName)}</b></div><div class="dps-kv"><span>副</span><b>${esc(d.secName)}</b></div>
          <div class="dps-kv"><span>投げ物</span><b>${esc(d.gear)}</b></div>${c.long ? `<div class="dps-kv"><span>道具</span><b>${esc(c.long)}</b></div>` : ''}${c.tools ? `<div class="dps-kv soon"><span>${c.long ? '' : '道具'}</span><b>${esc(c.tools)}（準備中）</b></div>` : ''}`;
      }
      // 付属品: 行の並びの送った位置を残し、選んでいる行が見えるように送る。説明が欄より長い（小さい画面）時は、
      //  欄の中をゆっくり上下に流す（欄の大きさは変えない。指で触れている間は止まる）
      const al = this.card.querySelector('.dps-al');
      if (al) {
        al.scrollTop = alTop;
        const on = al.querySelector('.dps-ar.on');
        if (on) { const t = on.offsetTop - al.offsetTop; if (t < al.scrollTop) al.scrollTop = t; else if (t + on.offsetHeight > al.scrollTop + al.clientHeight) al.scrollTop = t + on.offsetHeight - al.clientHeight; }
      }
    }
    // 説明の欄に入りきるかは、見えてから測る（隠れている間は高さが 0）
    const adi = d.lo ? this.card.querySelector('.dps-adi') : null;
    if (adi && !adi.dataset.m && adi.parentNode.clientHeight > 0) {
      adi.dataset.m = '1';
      const over = adi.scrollHeight - (adi.parentNode.clientHeight - 12);
      if (over > 2) { adi.style.setProperty('--ov', -Math.ceil(over) + 'px'); adi.style.animationDuration = (4 + over / 12).toFixed(1) + 's'; adi.classList.add('roll'); }
    }
    const k4 = d.cls + '|' + d.classes.map(c => c.ok ? 1 : 0).join('') + '|' + d.lo + '|' + Math.ceil(d.left) + '|' + d.queued + '|' + d.canGo + '|' + (d.msg || '');
    if (C.bot !== k4) {
      C.bot = k4;
      const go = d.left > 0 ? (d.queued ? `READY ${Math.ceil(d.left)}` : `DEPLOY ${Math.ceil(d.left)}`) : 'DEPLOY';
      this.bot.innerHTML = `<div class="dps-lo${d.lo ? ' on' : ''}" data-btn="dlo" role="button">LOADOUT</div>
        <div class="dps-cls">${d.classes.map(c => `<div class="dps-c${c.id === d.cls ? ' on' : ''}${c.ok ? '' : ' dis'}" data-btn="dcls" data-sub="${c.id}" role="button" aria-label="${esc(c.name)}">${clsIcon(c.id)}<span>${esc(c.short)}</span></div>`).join('')}</div>
        <div class="dps-go${d.canGo ? '' : ' dis'}${d.queued ? ' queued' : ''}" data-btn="dgo" role="button"><b>${go}</b>${d.msg ? `<small>${esc(d.msg)}</small>` : ''}</div>`;
      fitLabels(this.bot.querySelectorAll('.dps-c span'));
    }
    // LOADOUT: 地図と分隊の欄を隠し、後ろに描く見本（兵士・銃）を見せる（11-27 15:08「本家みたいにプレビュー」）
    if (C.lo !== !!d.lo) { C.lo = !!d.lo; this.root.classList.toggle('lo', !!d.lo); if (this.root.parentElement) this.root.parentElement.classList.toggle('dps-lo-on', !!d.lo); }
    { const cap = d.lo ? `<b>${esc(d.loTab === 'att2' ? d.secName : d.gunName)}</b><span>${esc(d.loTab === 'att' ? '付属品' : d.loTab === 'att2' ? '拳銃' : (d.classes.find(q => q.id === d.cls) || {}).en || '')}</span>` : '';
      if (C.cap !== cap) { C.cap = cap; this.pvcap.innerHTML = cap; }
      if (d.lo) { const r = this.previewRect(); if (r) { const R0 = this.root.getBoundingClientRect(), l = Math.round(r.left - R0.left) + 'px', w = Math.round(r.width) + 'px', tp = Math.round(r.bottom - R0.top - 34) + 'px'; if (this.pvcap.style.left !== l) this.pvcap.style.left = l; if (this.pvcap.style.width !== w) this.pvcap.style.width = w; if (this.pvcap.style.top !== tp) this.pvcap.style.top = tp;
        const T = this.pvt.style, t2 = Math.round(r.top - R0.top) + 'px', h2 = Math.round(r.height) + 'px'; if (T.left !== l) T.left = l; if (T.width !== w) T.width = w; if (T.top !== t2) T.top = t2; if (T.height !== h2) T.height = h2; } } }
    { const st = d.lo && d.stats ? d.stats : null, k5 = st ? st.map(r => r.t + (r.base !== r.v ? '*' : '')).join('|') : '';
      if (C.st !== k5) {
        C.st = k5; this.stats.classList.toggle('on', !!st);
        this.stats.innerHTML = st ? st.map(r => { const k = Math.max(0, Math.min(1, r.v / r.max)), kb = Math.max(0, Math.min(1, r.base / r.max)), d2 = r.v - r.base, good = Math.abs(d2) < 1e-6 ? '' : (d2 < 0) === r.lo ? ' up' : ' dn';
          return `<div class="sr${good}"><span>${esc(r.lb)}</span><i><b style="width:${(Math.min(k, kb) * 100).toFixed(1)}%"></b><em style="left:${(Math.min(k, kb) * 100).toFixed(1)}%;width:${(Math.abs(k - kb) * 100).toFixed(1)}%"></em></i><small>${esc(r.t)}</small></div>`; }).join('') : '';
      }
      if (st) { const r = this.previewRect(), R0 = this.root.getBoundingClientRect(); if (r) { const l = Math.round(r.left - R0.left + 4) + 'px', tp = Math.round(r.top - R0.top + 2) + 'px', w = Math.round(Math.min(240, r.width - 8)) + 'px'; if (this.stats.style.left !== l) this.stats.style.left = l; if (this.stats.style.top !== tp) this.stats.style.top = tp; if (this.stats.style.width !== w) this.stats.style.width = w; } } }
    // 予約をやめられた（選んだ場所が使えなくなった）: 地図の上に「場所を選び直す」・印を点滅
    if (C.pick !== d.pick) { C.pick = d.pick; this.mapw.classList.toggle('pick', !!d.pick); }
    this._map(d);
  }
  // 地図: 範囲に合わせて大きさを決め、拠点・本陣・仲間を描く。出撃の場所は押せる印（DOM）
  _map(d) {
    // 大きさは配置の大きさ（画面を回していても同じ）
    const W = Math.max(40, this.mapw.clientWidth), H = Math.max(40, this.mapw.clientHeight);
    const dpr = Math.min(2, devicePixelRatio || 1);
    // 左右の欄にかからない所に範囲を収める（狭すぎるときは全体）
    const sqW = this.sq.offsetWidth ? this.sq.offsetLeft + this.sq.offsetWidth + 6 : 0;
    const cdX = this.card.offsetWidth ? this.card.offsetLeft - 6 : W;
    const [L, Rx] = cdX - sqW > W * 0.4 ? [sqW, cdX] : [0, W];
    const R = d.rect, pad = 18;
    const rw = R[2] - R[0] + pad * 2, rh = R[3] - R[1] + pad * 2;
    const ppm = Math.min((Rx - L) / rw, H / rh);
    const ox = (L + Rx) / 2 - ((R[0] + R[2]) / 2) * ppm, oz = H / 2 - ((R[1] + R[3]) / 2) * ppm;
    const toXY = (x, z) => [ox + x * ppm, oz + z * ppm];
    const key = W + 'x' + H + '|' + L + '|' + Rx + '|' + d.mapKey;
    if (this.cache.map !== key) {
      this.cache.map = key;
      const cv = this.cv;
      if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
      cv.style.width = W + 'px'; cv.style.height = H + 'px';
      const c = cv.getContext('2d');
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.fillStyle = '#0d1012'; c.fillRect(0, 0, W, H);
      c.imageSmoothingEnabled = true;
      c.drawImage(d.img, ox, oz, d.img.width * WAR_PX * ppm, d.img.height * WAR_PX * ppm);
      // 格子（100m）
      c.strokeStyle = 'rgba(255,255,255,0.07)'; c.lineWidth = 1;
      for (let x = Math.ceil(R[0] / 100) * 100; x <= R[2]; x += 100) { const [px] = toXY(x, 0); c.beginPath(); c.moveTo(px, 0); c.lineTo(px, H); c.stroke(); }
      for (let z = Math.ceil(R[1] / 100) * 100; z <= R[3]; z += 100) { const [, pz] = toXY(0, z); c.beginPath(); c.moveTo(0, pz); c.lineTo(W, pz); c.stroke(); }
      drawWarMarks(c, d.m, d.myTeam, toXY, 1.15);
      // 分隊の仲間（緑）・味方（青）・自分の倒れた所（×）
      for (const q of d.dots) {
        const [x, y] = toXY(q.x, q.z);
        if (q.me) { c.strokeStyle = '#ffd34a'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(x - 5, y - 5); c.lineTo(x + 5, y + 5); c.moveTo(x + 5, y - 5); c.lineTo(x - 5, y + 5); c.stroke(); continue; }
        c.fillStyle = q.sq ? '#6ee07a' : 'rgba(74,168,255,0.85)';
        c.beginPath(); if (q.sq) c.rect(x - 3.5, y - 3.5, 7, 7); else c.arc(x, y, 2.6, 0, Math.PI * 2); c.fill();
      }
    }
    // 出撃の場所の印（押せる）は、場所と選び方が変わったときだけ作り直す（押している間に消えないように）
    //  仲間の印は動くので、作り直さずに位置だけ動かす（11-27: 仲間が動くたびに作り直して、本陣を押した指が消えた印に当たり、
    //  重なった仲間の印が選ばれて本陣から離れた所に出ていた）。仲間の印は下に（本陣・拠点・ビーコンの印が上で、押せる）
    const k2 = W + 'x' + H + '|' + L + '|' + Rx + '|' + d.rect.join(',') + '|' + d.opts.map(o => o.id + (o.id === d.sel ? '*' : '')).join(',');
    const ord = d.opts.filter(o => o.mate).concat(d.opts.filter(o => !o.mate));
    if (this.cache.pts !== k2) {
      this.cache.pts = k2;
      this.pts.innerHTML = ord.map(o => { const [x, y] = toXY(o.x, o.z); return `<div class="dps-p${o.id === d.sel ? ' on' : ''}${o.hq ? ' hq' : ''}${o.mate ? ' mate' : ''}${o.id === 'rally' ? ' bcn' : ''}" data-btn="dsel" data-sub="${o.id}" role="button" style="left:${x}px;top:${y}px"><b>${esc(o.label)}</b></div>`; }).join('');
    } else {
      for (const o of ord) {
        if (!o.mate) continue;
        const e = this.pts.querySelector(`[data-sub="${o.id}"]`); if (!e) continue;
        const [x, y] = toXY(o.x, o.z), l = Math.round(x) + 'px', t = Math.round(y) + 'px';
        if (e.style.left !== l) e.style.left = l;
        if (e.style.top !== t) e.style.top = t;
      }
    }
  }
}
