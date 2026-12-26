/* ==========================================================================
   70 — 界面：季节 / 天气面板、指南针、小地图、弹窗、设置与提示
   ========================================================================== */
const APP_SETTINGS = { quality: 'medium', controls: 'auto', sensitivity: 1.0, audio: true, bob: true, enhance: false, renderDistance: 6, uncapped: false, volleyballDiameter: 0.21, uiPos: {}, uiSize: {} };

const WEATHER_ICON = { sunny: 'i-sun', rain: 'i-rain', snow: 'i-snow', hail: 'i-hail', freezing: 'i-freezing' };
const SEASON_ICON = { spring: 'i-spring', summer: 'i-summer', autumn: 'i-autumn', winter: 'i-winter' };
const SEASON_ORDER = ['spring', 'summer', 'autumn', 'winter'];
const WEATHER_ORDER = ['sunny', 'rain', 'snow', 'hail', 'freezing'];

function loadSettings() {
  try {
    const raw = localStorage.getItem('qiaozhong-settings-v1');
    if (raw) {
      const s = JSON.parse(raw);
      if (['low', 'medium', 'high'].includes(s.quality)) APP_SETTINGS.quality = s.quality;
      if (['auto', 'desktop', 'mobile'].includes(s.controls)) APP_SETTINGS.controls = s.controls;
      if (typeof s.sensitivity === 'number') APP_SETTINGS.sensitivity = clamp(s.sensitivity, 0.4, 1.8);
      if (typeof s.audio === 'boolean') APP_SETTINGS.audio = s.audio;
      if (typeof s.bob === 'boolean') APP_SETTINGS.bob = s.bob;
      if (typeof s.enhance === 'boolean') APP_SETTINGS.enhance = s.enhance;
      if ([2, 4, 6, 8, 12].includes(Number(s.renderDistance))) APP_SETTINGS.renderDistance = Number(s.renderDistance);
      if (typeof s.uncapped === 'boolean') APP_SETTINGS.uncapped = s.uncapped;
      if (s.uiPos && typeof s.uiPos === 'object') APP_SETTINGS.uiPos = s.uiPos;
      if (s.uiSize && typeof s.uiSize === 'object') {
        APP_SETTINGS.uiSize = {};
        for (const k of Object.keys(s.uiSize)) { const v = Number(s.uiSize[k]); if (isFinite(v)) APP_SETTINGS.uiSize[k] = clamp(v, 0.6, 1.6); }
      } else if (typeof s.uiScale === 'number') {
        // 兼容旧版整体缩放：迁移到摇杆/按钮等各自大小
        APP_SETTINGS.uiSize = { joystick: clamp(s.uiScale, 0.6, 1.6), attack: clamp(s.uiScale, 0.6, 1.6), hotbar: clamp(s.uiScale, 0.6, 1.6) };
      }
      if (typeof s.volleyballDiameter === 'number') APP_SETTINGS.volleyballDiameter = clamp(s.volleyballDiameter, 0.02, 1.72);
      if (typeof VOLLEY !== 'undefined') VOLLEY.diameter = clamp(APP_SETTINGS.volleyballDiameter, VOLLEY.min, VOLLEY.max);
    }
  } catch (e) { }
}
function saveSettings() {
  try { localStorage.setItem('qiaozhong-settings-v1', JSON.stringify(APP_SETTINGS)); } catch (e) { }
}

function iconUse(id) { return `<svg><use href="#${id}"/></svg>`; }

function refreshEnvUI() {
  const w = WEATHER_PRESETS[ENV.weather], s = SEASONS[ENV.season];
  const iconUseEl = $('#env-icon use');
  if (iconUseEl) iconUseEl.setAttribute('href', '#' + (WEATHER_ICON[ENV.weather] || 'i-sun'));
  const label = $('#env-label'); if (label) label.textContent = `${w.name} · ${s.name}`;
  const mapW = $('#map-weather'); if (mapW) mapW.textContent = `${w.name} · ${s.name}`;
  const state = $('#env-state-text'); if (state) state.textContent = w.desc;
  $$('#season-options .env-btn').forEach(b => b.classList.toggle('active', b.dataset.season === ENV.season));
  $$('#weather-options .env-btn').forEach(b => b.classList.toggle('active', b.dataset.weather === ENV.weather));
  // 天气按钮图标
  const btn = $('#btn-env'); if (btn) btn.setAttribute('aria-label', `天气与季节：${w.name}，${s.name}`);
  // 刷新指南针/地图颜色以外的动态文字
  updateCompassHeading();
}

function updateQualityUI() {
  $$('#quality-seg button').forEach(b => b.classList.toggle('active', b.dataset.quality === ENV.quality));
  APP_SETTINGS.quality = ENV.quality;
  const seg = $('#quality-seg'); if (seg) { /* nothing */ }
  const note = $('#perf-note');
  if (note) {
    if (ENV.softwareGL) {
      note.textContent = '检测到没有硬件加速（软件 WebGL），已自动启用省电模式：流畅档、0.45× 分辨率、最高 15fps，材质改为无光照，关闭云层计算。换一台带显卡的电脑会自动恢复正常画质。';
    } else {
      const cap = (typeof currentFpsCap === 'function') ? currentFpsCap() : 60;
      const capText = cap > 0 ? `当前档位最高 ${cap}fps` : '已开启「不限帧」';
      note.textContent = `${capText}、渲染分辨率 ${Math.round((window.__RENDER_SCALE__ || 1) * 100)}%、渲染区块 ${ENV.renderChunks || 6} 块（${(ENV.renderChunks || 6) * 16}m）。室外不计算室内点光源；帧率不足会自动降分辨率，再不行自动切「流畅」。`;
    }
  }
  saveSettings();
}
function updateRenderDistanceUI() {
  const rd = (typeof ENV !== 'undefined' && ENV.renderChunks) || 6;
  $$('#rd-seg button').forEach(b => b.classList.toggle('active', Number(b.dataset.rd) === rd));
  const lab = $('#rd-label');
  if (lab) lab.textContent = `${rd} 块 · ${rd * 16}m`;
  // 同步刷新设置里的性能提示
  const note = $('#perf-note');
  if (note && typeof currentFpsCap === 'function') {
    if (ENV.softwareGL) {
      note.textContent = '检测到没有硬件加速（软件 WebGL），已自动启用省电模式：流畅档、0.45× 分辨率、最高 15fps，材质改为无光照，关闭云层计算。换一台带显卡的电脑会自动恢复正常画质。';
    } else {
      const cap = currentFpsCap();
      const capText = cap > 0 ? `当前档位最高 ${cap}fps` : '已开启「不限帧」';
      note.textContent = `${capText}、渲染分辨率 ${Math.round((window.__RENDER_SCALE__ || 1) * 100)}%、渲染区块 ${rd} 块（${rd * 16}m）。室外不计算室内点光源；帧率不足会自动降分辨率，再不行自动切「流畅」。`;
    }
  }
}
function updateControlsUI() {
  $$('#controls-seg button').forEach(b => b.classList.toggle('active', b.dataset.controls === PLAYER.controlPref));
}
function updateAudioUI() {
  const t = $('#audio-toggle'); if (t) t.classList.toggle('on', !!(SOUND && SOUND.enabled));
}
function updateBobUI() {
  const t = $('#bob-toggle'); if (t) t.classList.toggle('on', !!PLAYER.bobEnabled);
}
function updateEnhanceUI() {
  const t = $('#enhance-toggle'); if (t) t.classList.toggle('on', !!APP_SETTINGS.enhance);
  const on = !!APP_SETTINGS.enhance;
  const card = document.getElementById('tut-girl-card'); if (card) card.hidden = !on;
  const pvpGirl = document.getElementById('tut-pvp-girl'); if (pvpGirl) pvpGirl.hidden = !on;
}
function updatePvpHud() {
  const el = $('#pvp-hud'); if (!el) return;
  const show = !!(GAME.pvp && PLAYER.started && !GAME.over);
  el.classList.toggle('show', show);
  if (!show) return;
  const max = 100;
  const hp = Math.max(0, Math.min(max, PLAYER.hearts !== undefined ? PLAYER.hearts : max));
  const fill = $('#pvp-fill'); if (fill) fill.style.width = (hp / max * 100).toFixed(1) + '%';
  const num = $('#pvp-num'); if (num) num.textContent = Math.ceil(hp) + '/' + max;
  const ex = $('#pvp-extra'); if (ex) ex.textContent = (PLAYER.extraHearts || 0) > 0 ? `+${PLAYER.extraHearts}` : '';
  const rg = $('#pvp-regen'); if (rg) rg.style.display = (PLAYER.regenUntil > performance.now() / 1000) ? 'inline' : 'none';
}
function updateFpsUI() {
  const t = $('#fps-toggle'); if (t) t.classList.toggle('on', !!APP_SETTINGS.uncapped);
}
function updateVolleyUI() {
  const panel = $('#volley-panel'); if (!panel) return;
  const s = (typeof INV !== 'undefined') ? INV.hotbar[INV.sel] : null;
  const show = !!(s && s.kind === 'volleyball');
  panel.classList.toggle('show', show);
  panel.setAttribute('aria-hidden', show ? 'false' : 'true');
  if (typeof VOLLEY !== 'undefined') {
    const range = $('#volley-range'), out = $('#volley-output');
    if (range) range.value = Math.round(VOLLEY.diameter * 100);
    if (out) out.textContent = `${Math.round(VOLLEY.diameter * 100)} cm`;
  }
}

function showToast(text, type = 'info') {
  const wrap = $('#toast-wrap'); if (!wrap) return;
  while (wrap.children.length >= 3) wrap.removeChild(wrap.firstChild);
  const el = document.createElement('div'); el.className = 'toast';
  const icon = type === 'weather' ? (WEATHER_ICON[ENV.weather] || 'i-sun') : type === 'season' ? (SEASON_ICON[ENV.season] || 'i-spring') : type === 'climb' ? 'i-climb' : type === 'place' ? 'i-pin' : 'i-spark';
  el.innerHTML = `<svg><use href="#${icon}"/></svg><span>${text}</span>`;
  wrap.appendChild(el);
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 340); }, type === 'place' ? 1500 : 2600);
}

/* ------------------------------ 弹窗 ------------------------------ */
const UI_ANIM_MS = 460 / 1.25;   // old.html 的 460ms 形变，按要求加速 1.25 倍
function uiReduceMotion() { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }
function uiMorphPalette(origin) {
  const id = origin && origin.id || '';
  if (id === 'btn-pvp') return { bg: '#9e3229', border: 'rgba(255,150,130,0.85)', shadow: '0 10px 26px rgba(140,40,30,0.42)' };
  if (origin && origin.classList && (origin.classList.contains('btn-primary') || id === 'btn-enter')) return { bg: '#d8a95c', border: 'rgba(255,255,255,0.55)', shadow: '0 10px 28px rgba(233,185,114,0.34)' };
  if (origin && origin.classList && origin.classList.contains('btn-small') && origin.classList.contains('gold')) return { bg: '#d8a95c', border: 'rgba(255,255,255,0.45)', shadow: '0 8px 20px rgba(233,185,114,0.3)' };
  return { bg: 'rgba(22,38,32,0.94)', border: 'rgba(255,255,255,0.22)', shadow: '0 6px 18px rgba(0,0,0,0.35)' };
}
function modalCleanup(m) {
  if (!m) return;
  if (m._morphAnim) { try { m._morphAnim.cancel(); } catch (e) { } m._morphAnim = null; }
  if (m._morphEl) { try { m._morphEl.remove(); } catch (e) { } m._morphEl = null; }
  m.classList.remove('open', 'morphing', 'revealed');
}
let LAST_MORPH_ORIGIN = null;
function openModal(id, originEl) {
  const m = $('#' + id); if (!m) return;
  closeAllModals(true);
  // 优先明确入口（背包/按钮）；不要把 body/canvas 当起点
  if (!originEl && id === 'modal-bag') originEl = $('#btn-bag');
  if (!originEl) originEl = document.querySelector('[data-open="' + id + '"]');
  if (!originEl && document.activeElement instanceof HTMLElement && document.activeElement.tagName === 'BUTTON') originEl = document.activeElement;
  m._originEl = originEl || null;
  const card = m.querySelector('.modal-card');
  m.classList.add('open');
  if (PLAYER.pointerLocked) { try { document.exitPointerLock(); } catch (e) { } }
  document.body.classList.add('modal-open');
  const canMorph = !uiReduceMotion() && originEl && card && card.animate && originEl.getBoundingClientRect().width > 0;
  if (canMorph) {
    m.classList.add('morphing');
    const S = originEl.getBoundingClientRect();
    const E = card.getBoundingClientRect();
    if (E.width > 0 && E.height > 0) {
      const pal = uiMorphPalette(originEl);
      const morph = document.createElement('div'); morph.className = 'morph';
      const r0 = Math.min(S.width, S.height) / 2;
      const sx = E.width / S.width, sy = E.height / S.height;
      Object.assign(morph.style, { width: S.width + 'px', height: S.height + 'px', transformOrigin: '0 0', borderRadius: r0 + 'px', background: pal.bg, boxShadow: pal.shadow + ', inset 0 0 0 1px ' + pal.border, transform: `translate(${S.left}px,${S.top}px) scale(1,1)` });
      document.body.appendChild(morph);
      // 只用 transform/背景/阴影，不再逐帧改 width/height，避免卡顿
      const kf = [
        { transform: `translate(${S.left}px,${S.top}px) scale(1,1)`, borderRadius: r0 + 'px', background: pal.bg, boxShadow: pal.shadow + ', inset 0 0 0 1px ' + pal.border, offset: 0 },
        { transform: `translate(${S.left}px,${S.top}px) scale(${sx * 0.96}, 1)`, borderRadius: '18px', offset: 0.38 },
        { transform: `translate(${E.left}px,${E.top + E.height * 0.12}px) scale(${sx * 0.98}, ${sy * 0.88})`, borderRadius: '22px', background: '#243b32', offset: 0.74 },
        { transform: `translate(${E.left}px,${E.top}px) scale(${sx}, ${sy})`, borderRadius: '24px', background: '#13261f', boxShadow: '0 30px 80px rgba(0,0,0,0.5), inset 0 0 0 1px rgba(255,255,255,0.12)', offset: 1 }
      ];
      let done = false;
      const finish = () => { if (done) return; done = true; try { morph.remove(); } catch (e) { } m.classList.remove('morphing'); m.classList.add('revealed'); m._morphEl = null; m._morphAnim = null; };
      try { const a = morph.animate(kf, { duration: UI_ANIM_MS, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'forwards' }); m._morphAnim = a; a.onfinish = finish; } catch (e) { }
      m._morphEl = morph;
      setTimeout(finish, UI_ANIM_MS + 140);
    } else { m.classList.remove('morphing'); m.classList.add('revealed'); }
  } else m.classList.add('revealed');
  m.querySelector('.modal-card')?.focus?.();
}
function closeModal(id, immediate) {
  const m = $('#' + id); if (!m) return;
  if (!m.classList.contains('open')) return;
  const origin = m._originEl, card = m.querySelector('.modal-card');
  const canMorph = !immediate && !m.classList.contains('morphing') && !uiReduceMotion() && origin && card && card.animate && origin.getBoundingClientRect().width > 0;
  let E = null;
  if (canMorph) { E = card.getBoundingClientRect(); }
  modalCleanup(m);
  if (canMorph && E && E.width > 0) {
    const S = origin.getBoundingClientRect();
    const pal = uiMorphPalette(origin);
    const morph = document.createElement('div'); morph.className = 'morph';
    const r0 = Math.min(S.width, S.height) / 2;
    const sx = S.width / E.width, sy = S.height / E.height;
    Object.assign(morph.style, { width: E.width + 'px', height: E.height + 'px', transformOrigin: '0 0', borderRadius: '24px', background: '#13261f', boxShadow: '0 30px 80px rgba(0,0,0,0.5), inset 0 0 0 1px rgba(255,255,255,0.12)', transform: `translate(${E.left}px,${E.top}px) scale(1,1)` });
    document.body.appendChild(morph);
    const kf = [
      { transform: `translate(${E.left}px,${E.top}px) scale(1,1)`, borderRadius: '24px', background: '#13261f', boxShadow: '0 30px 80px rgba(0,0,0,0.5), inset 0 0 0 1px rgba(255,255,255,0.12)', opacity: 1, offset: 0 },
      { transform: `translate(${S.left}px,${S.top}px) scale(${sx * 1.15}, ${sy * 0.95})`, borderRadius: '16px', background: pal.bg, boxShadow: pal.shadow, opacity: 1, offset: 0.72 },
      { transform: `translate(${S.left}px,${S.top}px) scale(${sx}, ${sy})`, borderRadius: r0 + 'px', background: pal.bg, boxShadow: pal.shadow, opacity: 0, offset: 1 }
    ];
    try { const a = morph.animate(kf, { duration: UI_ANIM_MS, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'forwards' }); a.onfinish = () => { try { morph.remove(); } catch (e) { } }; } catch (e) { }
    setTimeout(() => { try { morph.remove(); } catch (e) { } }, UI_ANIM_MS + 140);
  }
  if (!document.querySelector('.modal.open')) {
    document.body.classList.remove('modal-open');
    if (PLAYER.started && PLAYER.mode === 'desktop' && !PLAYER.testMode && !GAME.over) {
      if (PLAYER.dragLook) { PLAYER.paused = false; $('#resume-hint').classList.remove('show'); }
      else if (PLAYER.paused) { requestPointerLock(); }
    }
  }
}
function closeAllModals(immediate) {
  const open = $$('.modal.open');
  if (!immediate && open.length) { open.forEach(m => closeModal(m.id)); return; }
  open.forEach(m => modalCleanup(m));
  document.body.classList.remove('modal-open');
  if (PLAYER.started && PLAYER.mode === 'desktop' && !PLAYER.testMode && !GAME.over) {
    if (PLAYER.dragLook) { PLAYER.paused = false; $('#resume-hint').classList.remove('show'); }
  }
}
function playStartTransition(originEl, pvp) {
  if (uiReduceMotion() || !originEl || !originEl.animate) return;
  const S = originEl.getBoundingClientRect(); if (!S.width) return;
  const pal = uiMorphPalette(originEl);
  const W = window.innerWidth, H = window.innerHeight;
  const morph = document.createElement('div'); morph.className = 'morph';
  const r0 = Math.min(S.width, S.height) / 2;
  Object.assign(morph.style, { width: S.width + 'px', height: S.height + 'px', transformOrigin: '0 0', borderRadius: r0 + 'px', background: pal.bg, boxShadow: pal.shadow + ', inset 0 0 0 1px ' + pal.border, transform: `translate(${S.left}px,${S.top}px) scale(1,1)` });
  document.body.appendChild(morph);
  const endBg = pvp ? 'rgba(62,18,15,0.98)' : 'rgba(12,30,22,0.98)';
  try {
    const a = morph.animate([
      { transform: `translate(${S.left}px,${S.top}px) scale(1,1)`, borderRadius: r0 + 'px', background: pal.bg, opacity: 1, offset: 0 },
      { transform: `translate(0px,0px) scale(${W / S.width},${H / S.height})`, borderRadius: '0px', background: endBg, opacity: 0.98, offset: 0.68 },
      { transform: `translate(0px,0px) scale(${W / S.width},${H / S.height})`, borderRadius: '0px', background: endBg, opacity: 0, offset: 1 }
    ], { duration: UI_ANIM_MS * 1.05, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'forwards' });
    a.onfinish = () => { try { morph.remove(); } catch (e) { } };
  } catch (e) { }
  setTimeout(() => { try { morph.remove(); } catch (e) { } }, 800);
}
/** 返回主界面：从全屏画面缩回开始界面的「进入校园 / PVP 模式」按钮，和进入动画成对 */
function playReturnTransition(pvp) {
  if (uiReduceMotion()) return;
  const btn = document.querySelector(pvp ? '#btn-pvp' : '#btn-enter'); if (!btn || !btn.animate) return;
  const S = btn.getBoundingClientRect(); if (!S.width) return;
  const W = window.innerWidth, H = window.innerHeight;
  const btnPal = uiMorphPalette(btn);
  const morph = document.createElement('div'); morph.className = 'morph';
  Object.assign(morph.style, { width: W + 'px', height: H + 'px', transformOrigin: '0 0', borderRadius: '0px', background: pvp ? 'rgba(62,18,15,0.98)' : 'rgba(12,30,22,0.98)', boxShadow: '0 30px 80px rgba(0,0,0,0.5)', transform: 'translate(0px,0px) scale(1,1)' });
  document.body.appendChild(morph);
  try {
    const a = morph.animate([
      { transform: 'translate(0px,0px) scale(1,1)', borderRadius: '0px', background: pvp ? 'rgba(62,18,15,0.98)' : 'rgba(12,30,22,0.98)', opacity: 1, offset: 0 },
      { transform: `translate(${S.left}px,${S.top}px) scale(${S.width / W},${S.height / H})`, borderRadius: '24px', background: btnPal.bg, opacity: 0.85, offset: 0.72 },
      { transform: `translate(${S.left}px,${S.top}px) scale(${S.width / W},${S.height / H})`, borderRadius: '24px', background: btnPal.bg, opacity: 0, offset: 1 }
    ], { duration: UI_ANIM_MS, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'forwards' });
    a.onfinish = () => { try { morph.remove(); } catch (e) { } };
  } catch (e) { }
  setTimeout(() => { try { morph.remove(); } catch (e) { } }, 800);
}

function togglePhotoMode(force) {
  if (!PLAYER.started) return;
  const on = force !== undefined ? force : !document.body.classList.contains('photo-mode');
  document.body.classList.toggle('photo-mode', on);
  if (on) {
    closeAllModals();
    if (typeof showToast === 'function') showToast('拍照模式：按 H 恢复界面', 'info');
  } else if (typeof showToast === 'function') showToast('已恢复界面', 'info');
}

/* ------------------------------ 指南针 ------------------------------ */
let compassMarksBuilt = false, compassPPD = 2.05;
function buildCompass() {
  const track = $('#compass-track'); if (!track) return;
  const dirs = { 0: ['北', 'N'], 90: ['东', 'E'], 180: ['南', 'S'], 270: ['西', 'W'], 45: ['东北', ''], 135: ['东南', ''], 225: ['西南', ''], 315: ['西北', ''] };
  const frag = document.createDocumentFragment();
  for (let a = -360; a <= 720; a += 15) {
    const norm = ((a % 360) + 360) % 360;
    const major = norm % 90 === 0;
    const mid = norm % 45 === 0 && !major;
    if (!major && !mid) {
      const tick = document.createElement('i'); tick.className = 'compass-mark tick'; tick.style.left = `${a * compassPPD}px`; frag.appendChild(tick);
      continue;
    }
    const d = dirs[norm];
    const el = document.createElement('div'); el.className = 'compass-mark' + (major ? ' major' : ' mid');
    el.style.left = `${a * compassPPD}px`;
    if (d) el.innerHTML = `<b>${d[0]}</b>${d[1] ? `<span>${d[1]}</span>` : ''}`;
    else el.innerHTML = `<b style="font-size:11px;color:#a9bdb2">${norm}°</b>`;
    frag.appendChild(el);
  }
  track.appendChild(frag);
  compassMarksBuilt = true;
}
const DIR_NAMES = ['北', '东北', '东', '东南', '南', '西南', '西', '西北'];
const DIR_LETTERS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
function getHeading() { let h = (-PLAYER.yaw * 180 / Math.PI) % 360; if (h < 0) h += 360; return h; }
function updateCompass() {
  if (!compassMarksBuilt) return;
  const track = $('#compass-track'); if (!track) return;
  const heading = getHeading();
  // 让 0° 在中心附近的连续滚动：使用 heading 的近似来回绕
  let display = heading;
  const prev = PLAYER._displayHeading;
  if (prev !== undefined) {
    while (display - prev > 180) display -= 360;
    while (display - prev < -180) display += 360;
  }
  PLAYER._displayHeading = display;
  track.style.transform = `translateX(${-display * compassPPD}px)`;
  updateCompassHeading();
}
function updateCompassHeading() {
  const el = $('#compass-heading'); if (!el) return;
  const h = getHeading();
  const idx = Math.round(h / 45) % 8;
  el.textContent = `${DIR_NAMES[idx]} · ${DIR_LETTERS[idx]}  ${String(Math.round(h)).padStart(3, '0')}°`;
}

/* ------------------------------ 小地图 ------------------------------ */
const MAP = { base: null, ctx: null, canvas: null, last: 0, logicalW: 352, logicalH: 300 };
const MAP_BOUNDS = { x0: -53, x1: 47, z0: -23, z1: 69 };
function mapXY(x, z) {
  const pad = 10;
  const w = MAP.logicalW - pad * 2, h = MAP.logicalH - pad * 2;
  const mx = pad + (x - MAP_BOUNDS.x0) / (MAP_BOUNDS.x1 - MAP_BOUNDS.x0) * w;
  const my = pad + (z - MAP_BOUNDS.z0) / (MAP_BOUNDS.z1 - MAP_BOUNDS.z0) * h;
  return [mx, my];
}
function rectOnMap(ctx, x0, z0, x1, z1, fill, stroke, lineWidth = 1, radius = 3) {
  const [ax, ay] = mapXY(x0, z0), [bx, by] = mapXY(x1, z1);
  const x = Math.min(ax, bx), y = Math.min(ay, by), w = Math.abs(bx - ax), h = Math.abs(by - ay);
  ctx.beginPath(); roundRect(ctx, x, y, w, h, radius); if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lineWidth; ctx.stroke(); }
}
function buildMinimapBase() {
  const c = document.createElement('canvas'); c.width = MAP.logicalW; c.height = MAP.logicalH; const x = c.getContext('2d');
  // 背景
  const g = x.createLinearGradient(0, 0, 0, c.height); g.addColorStop(0, '#11261e'); g.addColorStop(1, '#0a1914'); x.fillStyle = g; x.fillRect(0, 0, c.width, c.height);
  // 边界
  rectOnMap(x, -50, -18.5, 43, 65.5, 'rgba(117,160,122,0.12)', 'rgba(200,220,198,0.18)', 1, 12);
  // 草坪区块
  rectOnMap(x, 18, 26.6, 38, 54.6, 'rgba(185,177,157,0.2)', 'rgba(255,255,255,0.05)', 1, 4);
  rectOnMap(x, -47, 29, -32.5, 39, 'rgba(99,140,95,0.22)', 'rgba(160,200,150,0.1)', 1, 4);
  // 道路：入口与环岛
  rectOnMap(x, -5.5, 54.8, 5.5, 66.2, 'rgba(150,162,165,0.38)', null, 0, 2);
  x.beginPath(); const [ccx, ccy] = mapXY(0, 41); const sx = (MAP.logicalW - 20) / (MAP_BOUNDS.x1 - MAP_BOUNDS.x0); const sy = (MAP.logicalH - 20) / (MAP_BOUNDS.z1 - MAP_BOUNDS.z0);
  x.ellipse(ccx, ccy, 14.5 * sx, 14.5 * sy, 0, 0, TAU); x.fillStyle = 'rgba(150,162,165,0.36)'; x.fill();
  x.beginPath(); x.ellipse(ccx, ccy, 8.5 * sx, 8.5 * sy, 0, 0, TAU); x.fillStyle = 'rgba(94,136,84,0.5)'; x.fill();
  x.beginPath(); x.ellipse(ccx, ccy, 5.6 * sx, 5.6 * sy, 0, 0, TAU); x.fillStyle = 'rgba(209,200,176,0.45)'; x.fill();
  x.beginPath(); x.ellipse(ccx, ccy, 3.3 * sx, 3.3 * sy, 0, 0, TAU); x.fillStyle = 'rgba(203,74,84,0.85)'; x.fill();
  // 主要铺装与庭院路径
  rectOnMap(x, -33, 24.8, 20, 26.6, 'rgba(213,204,182,0.38)', null, 0, 2);
  x.strokeStyle = 'rgba(218,208,187,0.32)'; x.lineWidth = 2.1;
  const line = (x1, z1, x2, z2) => { const [ax, ay] = mapXY(x1, z1), [bx, by] = mapXY(x2, z2); x.beginPath(); x.moveTo(ax, ay); x.lineTo(bx, by); x.stroke(); };
  line(-6.8, 12.4, -6.8, 5.0); line(-6.8, 5.0, -2.0, 1.5); line(-7.8, 5.0, -11.5, 0.5); line(-11.5, 0.5, -13, -6.6);
  line(-31, 9.5, -31, 40.5); line(14.6, 9.2, 14.6, 40.5); line(14.2, -5.0, 14.2, 9.2);
  // 建筑
  rectOnMap(x, FRONT.x0, FRONT.z0, FRONT.x1, FRONT.z1, 'rgba(239,232,214,0.9)', 'rgba(255,255,255,0.35)', 1, 4);
  rectOnMap(x, FRONT.x0 + 1, 14.2, FRONT.x1 - 1, 23.4, 'rgba(255,255,255,0.14)', null, 0, 2);
  rectOnMap(x, REAR.x0, REAR.z0, REAR.x1, REAR.z1, 'rgba(226,215,190,0.86)', 'rgba(255,255,255,0.3)', 1, 4);
  rectOnMap(x, GYM.x0, GYM.z0, GYM.x1, GYM.z1, 'rgba(224,218,204,0.86)', 'rgba(255,255,255,0.3)', 1, 4);
  // 庭院水池
  const [px, py] = mapXY(-17.2, 1.0);
  x.beginPath(); x.ellipse(px, py, 4.2 * sx, 2.5 * sy, 0, 0, TAU); x.fillStyle = 'rgba(87,150,160,0.6)'; x.fill(); x.strokeStyle = 'rgba(255,255,255,0.22)'; x.lineWidth = 1; x.stroke();
  // 榕树
  const [bx, by] = mapXY(1.6, 2.0); x.beginPath(); x.arc(bx, by, 3.6 * sx, 0, TAU); x.fillStyle = 'rgba(88,145,80,0.55)'; x.fill();
  x.beginPath(); x.arc(bx, by, 1.4 * sx, 0, TAU); x.fillStyle = 'rgba(56,110,55,0.95)'; x.fill();
  // 树阵点
  for (const tx of [21.4, 26.3, 31.2, 36.1]) for (const tz of [29.5, 35, 40.5, 46, 51.5]) { const [mx, my] = mapXY(tx, tz); x.beginPath(); x.arc(mx, my, 2.0, 0, TAU); x.fillStyle = 'rgba(95,152,86,0.8)'; x.fill(); }
  // 入口校名石
  rectOnMap(x, 8.8, 57.8, 19.6, 61.0, 'rgba(221,212,190,0.75)', null, 0, 2);
  // 标签
  x.font = `600 11px ${CJK_SERIF}`; x.fillStyle = 'rgba(248,238,212,0.86)'; x.textAlign = 'center'; x.textBaseline = 'middle';
  const label = (text, wx, wz, color = 'rgba(248,238,212,0.86)', size = 11) => { const [mx, my] = mapXY(wx, wz); x.font = `600 ${size}px ${CJK_SERIF}`; x.fillStyle = color; x.fillText(text, mx, my); };
  label('启明楼', -7.5, 18.6);
  label('行知楼', -6, -12.0, 'rgba(248,238,212,0.8)', 10);
  label('艺术馆', -37, 4.5, 'rgba(248,238,212,0.8)', 10);
  label('体育馆 B1', -38, -8.5, 'rgba(213,231,214,0.7)', 9);
  label('中央庭院', -6.8, 8.3, 'rgba(213,231,214,0.78)', 10);
  label('林荫广场', 28.4, 46.7, 'rgba(213,231,214,0.72)', 10);
  label('校门', 0, 61.5, 'rgba(249,220,157,0.9)', 10);
  label('棒球角', -39.5, 34.8, 'rgba(213,231,214,0.7)', 9);
  // 指北
  x.save(); x.translate(26, 24); x.fillStyle = 'rgba(243,209,138,0.9)'; x.beginPath(); x.moveTo(0, -10); x.lineTo(6, 6); x.lineTo(0, 3); x.lineTo(-6, 6); x.closePath(); x.fill(); x.restore();
  MAP.base = c;
}
function drawMinimap(t) {
  const canvas = MAP.canvas; if (!canvas) return;
  if (t - MAP.last < 0.08) return; MAP.last = t;
  const ctx = MAP.ctx; if (!ctx || !MAP.base) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(MAP.base, 0, 0);
  const [px, py] = mapXY(PLAYER.x, PLAYER.z);
  const sx = (MAP.logicalW - 20) / (MAP_BOUNDS.x1 - MAP_BOUNDS.x0), sy = (MAP.logicalH - 20) / (MAP_BOUNDS.z1 - MAP_BOUNDS.z0);
  // 视野扇形
  ctx.save(); ctx.translate(px, py); ctx.rotate(-PLAYER.yaw);
  const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, 38);
  grad.addColorStop(0, 'rgba(255,225,160,0.4)'); grad.addColorStop(1, 'rgba(255,225,160,0)');
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 38, -Math.PI / 2 - 0.52, -Math.PI / 2 + 0.52); ctx.closePath(); ctx.fillStyle = grad; ctx.fill();
  // 玩家箭头
  ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(6, 6); ctx.lineTo(0, 2.5); ctx.lineTo(-6, 6); ctx.closePath(); ctx.fillStyle = '#ffe4a8'; ctx.fill(); ctx.strokeStyle = 'rgba(30,35,22,0.8)'; ctx.lineWidth = 1.2; ctx.stroke();
  ctx.restore();
  // 角色圆点
  ctx.beginPath(); ctx.arc(px, py, 2.2, 0, TAU); ctx.fillStyle = '#fff7e1'; ctx.fill();
}

/* ------------------------------ 初始化 UI ------------------------------ */
function initUI() {
  loadSettings();
  PLAYER.lookSens = APP_SETTINGS.sensitivity;
  PLAYER.bobEnabled = APP_SETTINGS.bob;
  PLAYER.controlPref = APP_SETTINGS.controls;
  ENV.onChange = refreshEnvUI;
  buildCompass();
  MAP.canvas = $('#minimap-canvas'); if (MAP.canvas) { MAP.ctx = MAP.canvas.getContext('2d'); buildMinimapBase(); }
  applyMode();
  refreshEnvUI();
  updateQualityUI();
  if (typeof updateRenderDistanceUI === 'function') updateRenderDistanceUI();
  updateControlsUI();
  updateAudioUI();
  updateBobUI();
  updateEnhanceUI();
  updateFpsUI();
  updateVolleyUI();
  updatePvpHud();
  if (typeof applyUiPos === 'function') applyUiPos();
  if (typeof applyUiSizes === 'function') applyUiSizes();
  if (typeof invRefreshUI === 'function') invRefreshUI();
  // 开始界面按钮
  $('#btn-enter').addEventListener('click', (e) => { if (typeof playStartTransition === 'function') playStartTransition(e.currentTarget, false); enterCampus(); });
  $('#btn-start-help').addEventListener('click', (e) => openModal('modal-help', e.currentTarget));
  // HUD 按钮
  $('#btn-help').addEventListener('click', (e) => openModal('modal-help', e.currentTarget));
  $('#btn-settings').addEventListener('click', (e) => openModal('modal-settings', e.currentTarget));
  $('#btn-fullscreen').addEventListener('click', toggleFullscreen);
  $('#btn-env').addEventListener('click', () => {
    const dock = $('#env-dock');
    if (window.innerWidth <= 900) {
      dock.classList.toggle('open');
    } else {
      dock.classList.toggle('collapsed');
    }
  });
  document.addEventListener('pointerdown', e => {
    if (!(e.target instanceof Element)) return;
    if (!e.target.closest('#env-dock') && !e.target.closest('#btn-env')) $('#env-dock').classList.remove('open');
  });
  // 季节 / 天气按钮
  $$('#season-options .env-btn').forEach(btn => btn.addEventListener('click', () => {
    const k = btn.dataset.season;
    if (k === ENV.season) return;
    setSeason(k);
    if (typeof SOUND !== 'undefined' && SOUND && SOUND.enabled) clickSound();
    $('#env-dock').classList.remove('open');
  }));
  $$('#weather-options .env-btn').forEach(btn => btn.addEventListener('click', () => {
    const k = btn.dataset.weather;
    if (k === ENV.weather) return;
    setWeather(k);
    if (typeof SOUND !== 'undefined' && SOUND && SOUND.enabled) clickSound();
    $('#env-dock').classList.remove('open');
  }));
  // 弹窗关闭
  $$('[data-close]').forEach(b => b.addEventListener('click', e => {
    const id = b.dataset.close;
    const modal = $('#' + id);
    // “开始探索”按钮：关闭后直接进入
    if (id === 'modal-help' && !PLAYER.started && b.textContent.includes('开始探索')) { closeModal('modal-help'); enterCampus(); return; }
    closeModal(id);
  }));
  $$('[data-open]').forEach(b => b.addEventListener('click', () => openModal(b.dataset.open, b)));
  $$('.modal').forEach(m => m.addEventListener('pointerdown', e => { if (e.target === m) closeModal(m.id); }));
  // 设置交互
  $$('#quality-seg button').forEach(b => b.addEventListener('click', () => {
    if (typeof ADAPT !== 'undefined') ADAPT.scale = 1;
    applyQuality(b.dataset.quality); APP_SETTINGS.quality = ENV.quality; saveSettings(); updateQualityUI();
    showToast(`画质已切换为 · ${b.textContent}`, 'info');
  }));
  $$('#rd-seg button').forEach(b => b.addEventListener('click', () => {
    if (typeof applyRenderDistance === 'function') applyRenderDistance(Number(b.dataset.rd), true);
    showToast(`渲染区块已设为 · ${b.dataset.rd} 块`, 'info');
  }));
  $$('#controls-seg button').forEach(b => b.addEventListener('click', () => {
    PLAYER.controlPref = b.dataset.controls; APP_SETTINGS.controls = b.dataset.controls; saveSettings(); applyMode(); updateControlsUI();
    showToast('操作方式 · ' + b.textContent, 'info');
  }));
  const sensRange = $('#sens-range'), sensOut = $('#sens-output');
  if (sensRange) {
    sensRange.value = Math.round(APP_SETTINGS.sensitivity * 100);
    sensOut.textContent = APP_SETTINGS.sensitivity.toFixed(1) + '×';
    sensRange.addEventListener('input', () => {
      APP_SETTINGS.sensitivity = Number(sensRange.value) / 100; PLAYER.lookSens = APP_SETTINGS.sensitivity;
      sensOut.textContent = APP_SETTINGS.sensitivity.toFixed(1) + '×'; saveSettings();
    });
  }
  $('#audio-toggle').addEventListener('click', () => {
    APP_SETTINGS.audio = !APP_SETTINGS.audio; saveSettings();
    if (SOUND === null) initAudio();
    setAudioEnabled(APP_SETTINGS.audio); updateAudioUI();
    showToast(APP_SETTINGS.audio ? '环境音已开启' : '环境音已关闭', 'info');
  });
  $('#bob-toggle').addEventListener('click', () => {
    PLAYER.bobEnabled = !PLAYER.bobEnabled; APP_SETTINGS.bob = PLAYER.bobEnabled; saveSettings(); updateBobUI();
  });
  // 增强开关：关闭时立即恢复；打开时先经过三张劝阻卡片，确认后才真正开启
  let enhanceStep = 1;
  const showEnhanceStep = (n) => {
    enhanceStep = Math.max(1, Math.min(3, n));
    $$('#modal-enhance .enhance-step').forEach(el => { el.hidden = Number(el.dataset.enhanceStep) !== enhanceStep; });
  };
  const enhanceToggle = $('#enhance-toggle');
  if (enhanceToggle) enhanceToggle.addEventListener('click', () => {
    if (APP_SETTINGS.enhance) {
      APP_SETTINGS.enhance = false; saveSettings(); updateEnhanceUI();
      if (typeof resetGirl === 'function') resetGirl();
      return;
    }
    showEnhanceStep(1);
    openModal('modal-enhance', enhanceToggle);
  });
  $$('#modal-enhance [data-enhance-next]').forEach(b => b.addEventListener('click', () => showEnhanceStep(enhanceStep + 1)));
  $$('#modal-enhance [data-enhance-cancel]').forEach(b => b.addEventListener('click', () => closeModal('modal-enhance')));
  const enhanceConfirm = $('#modal-enhance [data-enhance-confirm]');
  if (enhanceConfirm) enhanceConfirm.addEventListener('click', () => {
    APP_SETTINGS.enhance = true; saveSettings(); updateEnhanceUI();
    closeAllModals(true);
    if (typeof resetGirl === 'function') resetGirl();
    if (typeof showToast === 'function') showToast('增强已开启', 'info');
  });
  const fpsToggle = $('#fps-toggle');
  if (fpsToggle) fpsToggle.addEventListener('click', () => {
    APP_SETTINGS.uncapped = !APP_SETTINGS.uncapped; saveSettings(); updateFpsUI(); updateQualityUI();
    if (typeof PERF !== 'undefined') PERF.nextRenderAt = 0;
    showToast(APP_SETTINGS.uncapped ? '已开启不限帧' : '已恢复按画质限帧', 'info');
  });
  const volleyRange = $('#volley-range');
  if (volleyRange) volleyRange.addEventListener('input', () => {
    const d = clamp(Number(volleyRange.value) / 100, VOLLEY.min, VOLLEY.max);
    VOLLEY.diameter = d; APP_SETTINGS.volleyballDiameter = d; saveSettings();
    // 只影响手持和之后扔出的排球；已经落地的排球不改变大小
    if (typeof updateHandModel === 'function') updateHandModel(true);
    updateVolleyUI();
  });
  const uiEditM = $('#btn-ui-edit-m');
  if (uiEditM) uiEditM.addEventListener('click', () => { closeModal('modal-settings'); if (typeof enterUiEdit === 'function') enterUiEdit(); });
  const uiDone = $('#btn-ui-done');
  if (uiDone) uiDone.addEventListener('click', () => { if (typeof exitUiEdit === 'function') exitUiEdit(); });
  const uiReset = $('#btn-ui-reset');
  if (uiReset) uiReset.addEventListener('click', () => {
    if (typeof resetUiLayout === 'function') resetUiLayout();
    if (typeof showToast === 'function') showToast('控件位置和大小已重置', 'info');
  });
  const layoutDone = $('#layout-done');
  if (layoutDone) layoutDone.addEventListener('click', () => { if (typeof exitUiEdit === 'function') exitUiEdit(); });
  const layoutReset = $('#layout-reset');
  if (layoutReset) layoutReset.addEventListener('click', () => {
    if (typeof resetUiLayout === 'function') resetUiLayout();
    if (typeof showToast === 'function') showToast('控件位置和大小已重置', 'info');
  });
  const layoutScale = $('#layout-scale');
  if (layoutScale) layoutScale.addEventListener('input', () => {
    if (typeof setSelectedUiSize === 'function') setSelectedUiSize(Number(layoutScale.value) / 100);
  });
  const mobileUiReset = $('#btn-ui-reset-m');
  if (mobileUiReset) mobileUiReset.addEventListener('click', () => {
    const ev = new Event('click'); uiReset && uiReset.dispatchEvent(ev);
  });
  const pvpBtn = $('#btn-pvp');
  if (pvpBtn) pvpBtn.addEventListener('click', (e) => { openModal('modal-pvp', e.currentTarget); });
  const startPvpMode = (diff) => {
    if (typeof closeAllModals === 'function') closeAllModals(true);
    if (typeof playStartTransition === 'function') playStartTransition(document.querySelector('#btn-pvp'), true);
    if (typeof enterCampus === 'function') enterCampus({ pvp: true, difficulty: diff });
  };
  const pvpEasy = $('#btn-pvp-easy'); if (pvpEasy) pvpEasy.addEventListener('click', () => startPvpMode('easy'));
  const pvpHard = $('#btn-pvp-hard'); if (pvpHard) pvpHard.addEventListener('click', () => startPvpMode('hard'));
  const startSettings = $('#btn-start-settings');
  if (startSettings) startSettings.addEventListener('click', (e) => openModal('modal-settings', e.currentTarget));
  const startView = $('#btn-start-view');
  if (startView) startView.addEventListener('click', (e) => openModal('modal-view', e.currentTarget));
  const backBtn = $('#btn-back-start');
  if (backBtn) backBtn.addEventListener('click', () => { if (typeof returnToStart === 'function') returnToStart(); });
  const landscapeToggle = $('#landscape-toggle');
  if (landscapeToggle) landscapeToggle.addEventListener('click', () => {
    const on = (typeof toggleForceLandscape === 'function') ? toggleForceLandscape() : false;
    landscapeToggle.classList.toggle('on', on);
  });
  const fsView = $('#btn-fullscreen-view');
  if (fsView) fsView.addEventListener('click', () => { if (typeof toggleFullscreen === 'function') toggleFullscreen(); });
  $('#btn-screenshot').addEventListener('click', saveScreenshot);
  $('#btn-photo-mode').addEventListener('click', () => { closeModal('modal-settings'); togglePhotoMode(true); });
  $('#btn-restart').addEventListener('click', () => restartGame());
  $('#btn-reset').addEventListener('click', () => { resetPlayer(); closeModal('modal-settings'); showToast('已回到校门', 'info'); });
  $('#photo-exit').addEventListener('click', () => togglePhotoMode(false));
  // 画布/界面点击音效
  window.addEventListener('pointerdown', e => { if (PLAYER.started && SOUND && SOUND.enabled && e.target instanceof Element && (e.target.closest('button') || e.target.closest('[data-close]'))) clickSound(); }, true);
  window.__FPS__ = window.__FPS__ || 0;   // 由渲染循环里的实际出帧数统计（见 60-post.js noteRenderedFrame）
}

function toggleFullscreen() {
  try {
    if (!document.fullscreenElement) {
      (document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen)?.call(document.documentElement).catch?.(() => { });
      if (typeof showToast === 'function') showToast('已进入全屏 · 再按一次退出', 'info');
    } else document.exitFullscreen();
  } catch (e) { if (typeof showToast === 'function') showToast('当前浏览器不允许全屏', 'info'); }
}

function clickSound() {
  if (!SOUND || !SOUND.enabled) return;
  try {
    const ctx = SOUND.ctx, t = ctx.currentTime;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(620, t); o.frequency.exponentialRampToValueAtTime(880, t + 0.06);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.035, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    o.connect(g).connect(SOUND.master); o.start(t); o.stop(t + 0.14);
  } catch (e) { }
}

function updateHUD(dt, t) {
  updateCompass();
  drawMinimap(t);
  if (typeof PLAYER !== 'undefined' && PLAYER.started) {
    // 按钮状态
    const sprintBtn = $('#btn-sprint'); if (sprintBtn) sprintBtn.classList.toggle('on', PLAYER.mobileSprint);
  }
}
