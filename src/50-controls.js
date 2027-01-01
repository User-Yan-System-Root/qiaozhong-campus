/* ==========================================================================
   50 — 输入、第一人称控制、碰撞、攀爬、交互位置与小地图
   ========================================================================== */
const PLAYER = {
  x: 1.8, y: 0, z: 60.2, yaw: 0.06, pitch: -0.02, vy: 0, vx: 0, vz: 0,
  radius: 0.34, height: 1.72, eye: 1.66, step: 0.32,
  onGround: true, state: 'walk', climb: null, climbCooldown: 0, climbCand: null,
  started: false, paused: false, pointerLocked: false, dragLook: false, everLocked: false,
  mode: 'desktop', controlPref: 'auto', joy: { x: 0, y: 0, active: false, pointerId: null }, keys: {},
  sprintToggle: false, lastSprintTap: 0, bobEnabled: true, bobPhase: 0, bobAmt: 0, walkDist: 0, stepSide: 1,
  lookSens: 1.0, camY: 1.68, fov: 70, dragging: false, lookTouchId: null, lastLookX: 0, lastLookY: 0,
  testMode: false, placeKey: '', placeName: '校门 · 迎宾广场', placeSub: '侨城东街 4 号 · 深圳南山',
  fly: false, flyHoldUp: false, lastJumpTap: 0,
  crouchHold: false, crouching: false, crouchToggle: false,
  seated: false, seat: null,
  lastStepTime: 0, introT: 0, speedNow: 0
};
const PLAYER_START = { x: 1.8, y: 0, z: 60.2, yaw: 0.06, pitch: -0.02 };
const playerState = PLAYER;
let camBob = 0;

/* ------------------------------ 工具 ------------------------------ */
function wrapAngle(a) { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; }
function overlapsXZ(c, x, z, r) { return x + r > c.x0 && x - r < c.x1 && z + r > c.z0 && z - r < c.z1; }
function bodyBlockedAt(x, y, z, r = PLAYER.radius, h = PLAYER.height) {
  for (const c of COLLIDERS) {
    if (c.ramp) continue;                       // 坡道/楼梯面永远可走
    if (c.blastGone) continue;
    if (typeof blastOpensCollider === 'function' && blastOpensCollider(c, x, y + 0.9, z)) continue;
    if (!overlapsXZ(c, x, z, r)) continue;
    if (c.y1 > y + 0.08 && c.y0 < y + h) return c;
  }
  return null;
}
function rampHeightAt(c, x) {
  const t = clamp((x - c.ramp.x0) / (c.ramp.x1 - c.ramp.x0), 0, 1);
  return c.ramp.y0 + (c.ramp.y1 - c.ramp.y0) * t;
}
function supportBelow(x, z, y, r = PLAYER.radius, skipTag = null) {
  // 默认地形高度为 0；只有 y 在 0 上方时才把 0 当作候选（地下场馆需要得到真实地板）
  // 地下楼梯间洞口范围内没有地面，避免玩家凭空站在洞口上方
  const inShaftHole = x > -36.5 && x < -28.55 && z > 12.85 && z < 15.45;
  // 站在楼内地板上时地板不下陷；一旦已经掉进楼边的弹坑（脚底低于地面），就继续按碗形坡面走，能从缺口爬出去
  const protectedFloor = (typeof insideBuildingFloor === 'function' && insideBuildingFloor(x, z) && y > -0.045);
  const gh = protectedFloor ? 0 : ((typeof craterHeightAt === 'function') ? craterHeightAt(x, z) : 0);
  // 弹坑是斜的：低帧率疾跑时一帧内地面可能升高 0.3m 以上。放宽 0.62m 的"地形跟随"，
  // 否则 supportBelow 会把脚底上方一点的坑壁判成没有地面，人就会一直掉下去。
  let best = (y + 0.09 + 0.62 >= gh && !inShaftHole) ? gh : -Infinity;
  for (const c of COLLIDERS) {
    if (skipTag && c.tag === skipTag) continue;      // 只算静态地形 / 建筑，不算某一类碰撞盒（PVP 生物踩台阶用）
    if (c.ramp) {
      if (!overlapsXZ(c, x, z, r * 0.86)) continue;
      const h = rampHeightAt(c, x);
      if (h <= y + 0.09 && h > best) best = h;
      continue;
    }
    if (c.blastGone) continue;
    if (c.y1 > y + 0.09) continue;
    if (c.y1 <= best) continue;
    if (!overlapsXZ(c, x, z, r * 0.86)) continue;
    best = c.y1;
  }
  return best === -Infinity ? -100 : best;
}

/* ------------------------------ 模式与启动 ------------------------------ */
function detectMode() {
  if (PLAYER.controlPref === 'desktop') return 'desktop';
  if (PLAYER.controlPref === 'mobile') return 'mobile';
  const q = new URLSearchParams(location.search);
  const forced = q.get('mode');
  if (forced === 'desktop' || forced === 'mobile') return forced;
  const ua = navigator.userAgent || '';
  const mobileUA = /Android|iPhone|iPad|iPod|Mobile|HarmonyOS|MiuiBrowser|MicroMessenger/i.test(ua);
  const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  const touch = (navigator.maxTouchPoints || 0) > 0;
  return (mobileUA || (coarse && touch && Math.min(screen.width, screen.height) < 1100)) ? 'mobile' : 'desktop';
}

function applyMode() {
  const mode = detectMode();
  PLAYER.mode = mode;
  document.body.classList.toggle('mode-mobile', mode === 'mobile');
  document.body.classList.toggle('mode-desktop', mode === 'desktop');
  const chip = $('#hud-mode-chip'); if (chip) chip.textContent = mode === 'mobile' ? '触屏模式' : '键鼠模式';
  const label = $('#start-mode-label'); if (label) label.textContent = mode === 'mobile' ? '已识别 · 触屏模式' : '已识别 · 键鼠模式';
  const cardD = $('#mode-card-desktop'), cardM = $('#mode-card-mobile');
  if (cardD) cardD.classList.toggle('active', mode === 'desktop');
  if (cardM) cardM.classList.toggle('active', mode === 'mobile');
  if (mode === 'mobile' || (navigator.maxTouchPoints || 0) > 0 || 'ontouchstart' in window) document.body.classList.add('touch-ui');
  if (mode === 'mobile' && document.pointerLockElement) document.exitPointerLock();
  // 触屏/键鼠切换后像素比上限不同，重新套用当前画质
  if (typeof applyQuality === 'function' && ENV.quality) applyQuality(ENV.quality);
  if (typeof refreshEnvUI === 'function') refreshEnvUI();
}

function enterCampus(opts = {}) {
  if (PLAYER.started) return;
  PLAYER.started = true;
  PLAYER.paused = false;
  applyDefaultSprint();   // 按设置里的「默认疾跑」决定进入校园时是否疾跑（默认关闭）
  if (opts.pvp) {
    if (PLAYER.fly) setFlight(false, true);
    GAME.pvp = true;
    GAME.pvpDifficulty = opts.difficulty === 'hard' ? 'hard' : 'easy';
    document.body.classList.add('pvp-mode');
    if (typeof pvpInitPlayer === 'function') pvpInitPlayer();
    if (typeof applyPvpHealth === 'function') applyPvpHealth();
    if (typeof grantStarterKit === 'function') grantStarterKit();
  }
  document.body.classList.add('started');
  if (typeof exitUiEdit === 'function') exitUiEdit();
  $('#start').classList.add('done');
  $('#hud').classList.add('visible');
  $('#hud').setAttribute('aria-hidden', 'false');
  if (opts.test || PLAYER.testMode) {
    PLAYER.dragLook = true; PLAYER.paused = false;
  } else if (PLAYER.mode === 'desktop') {
    requestPointerLock();
    setTimeout(() => {
      if (!PLAYER.pointerLocked && PLAYER.started) {
        // 浏览器拒绝或环境不支持指针锁定时，自动退化为按住鼠标拖动视角
        PLAYER.dragLook = true; PLAYER.paused = false; PLAYER.dragLookFallback = true;
        $('#resume-hint').classList.remove('show');
      }
    }, 700);
  }
  if (typeof initAudio === 'function' && SOUND === null) { initAudio(); if (typeof setAudioEnabled === 'function') setAudioEnabled(typeof APP_SETTINGS !== 'undefined' ? APP_SETTINGS.audio : true); if (typeof updateAudioUI === 'function') updateAudioUI(); }
  if (typeof refreshEnvUI === 'function') refreshEnvUI();
  updatePlaceName(true);
  try { canvas.focus({ preventScroll: true }); } catch (e) { }
}

function requestPointerLock() {
  if (PLAYER.mode !== 'desktop' || PLAYER.testMode) return;
  try {
    const p = canvas.requestPointerLock && canvas.requestPointerLock();
    if (p && p.catch) p.catch(() => { });
  } catch (e) { }
}

function resetPlayer() {
  PLAYER.x = PLAYER_START.x; PLAYER.y = PLAYER_START.y; PLAYER.z = PLAYER_START.z;
  PLAYER.yaw = PLAYER_START.yaw; PLAYER.pitch = PLAYER_START.pitch; PLAYER.vy = 0; PLAYER.vx = 0; PLAYER.vz = 0;
  PLAYER.onGround = true; PLAYER.state = 'walk'; PLAYER.climb = null; PLAYER.climbCand = null; PLAYER.climbCooldown = 0;
  PLAYER.camY = PLAYER.y + PLAYER.eye; PLAYER.bobAmt = 0; PLAYER.walkDist = 0;
  PLAYER.fly = false; PLAYER.flyHoldUp = false; PLAYER.lastJumpTap = 0;
  PLAYER.crouching = false; PLAYER.crouchHold = false; PLAYER.crouchToggle = false;
  PLAYER.seated = false; PLAYER.seat = null; PLAYER.lastSprintTap = 0;
  applyDefaultSprint();   // 重开 / 回到校门时按「默认疾跑」设置恢复（默认关闭）
  document.body.classList.remove('climbing', 'flying', 'seated');
  updateHudClimb();
}

/** 左上角「返回」：回到主界面（并恢复普通/PVP 状态） */
function returnToStart() {
  const wasPvp = GAME.pvp;
  try { if (document.pointerLockElement) document.exitPointerLock(); } catch (e) { }
  if (typeof exitUiEdit === 'function') exitUiEdit();
  if (typeof closeAllModals === 'function') closeAllModals(true);
  if (PLAYER.fly) setFlight(false, true);
  if (GAME.pvp && typeof clearPvpState === 'function') clearPvpState();
  if (typeof restartGame === 'function') restartGame({ noLock: true, silent: true });
  GAME.pvp = false; document.body.classList.remove('pvp-mode');
  PLAYER.started = false; PLAYER.paused = true; PLAYER.dragLook = false;
  PLAYER.vy = 0; PLAYER.vx = 0; PLAYER.vz = 0;
  PLAYER.keys = {}; PLAYER.joy.x = 0; PLAYER.joy.y = 0; PLAYER.joy.active = false; PLAYER.joy.pointerId = null;
  PLAYER.lookTouchId = null; PLAYER.dragging = false; PLAYER.crouching = false; PLAYER.crouchHold = false; PLAYER.crouchToggle = false;
  applyDefaultSprint();
  stopHoldAttack(); stopHoldPlace();
  document.body.classList.remove('started', 'game-over', 'photo-mode', 'ui-edit', 'climbing', 'flying', 'modal-open');
  const hud = $('#hud'); if (hud) { hud.classList.remove('visible'); hud.setAttribute('aria-hidden', 'true'); }
  const st = $('#start'); if (st) st.classList.remove('hidden', 'done');
  const go = $('#gameover'); if (go) go.classList.remove('show');
  if (typeof updatePvpHud === 'function') updatePvpHud();
  if (typeof updateGuardHUD === 'function') updateGuardHUD();
  if (typeof updatePlaceName === 'function') updatePlaceName(true);
  if (typeof resetJoystickUI === 'function') resetJoystickUI();
  if (typeof playReturnTransition === 'function') playReturnTransition(wasPvp);
}

/* ------------------------------ 视角 ------------------------------ */
function applyLookDelta(dx, dy) {
  if (document.body.classList.contains('force-landscape')) { const t = dx; dx = dy; dy = -t; }
  const s = PLAYER.lookSens;
  // 攀爬时视角同样可以 360° 自由旋转（上下左右都不锁死）；攀爬的上下移动仍然由 W / S 决定
  PLAYER.yaw = wrapAngle(PLAYER.yaw - dx * 0.0022 * s);
  PLAYER.pitch = clamp(PLAYER.pitch - dy * 0.0022 * s, -1.45, 1.45);
}
function applyTouchLookDelta(dx, dy) {
  if (document.body.classList.contains('force-landscape')) { const t = dx; dx = dy; dy = -t; }
  const s = PLAYER.lookSens;
  const fx = 0.0042 * s, fy = 0.0036 * s;
  PLAYER.yaw = wrapAngle(PLAYER.yaw - dx * fx);
  PLAYER.pitch = clamp(PLAYER.pitch - dy * fy, -1.45, 1.45);
}

/* ------------------------------ 强制横屏 / 画面尺寸 ------------------------------ */
function viewSize() {
  const fl = document.body.classList.contains('force-landscape');
  const w = window.innerWidth, h = window.innerHeight;
  return fl ? { w: h, h: w } : { w, h };
}
/** 强制横屏时把整个游戏舞台旋转 90°，舞台本身按视口宽高交换 */
function applyStageTransform() {
  const st = document.getElementById('stage');
  if (!st) return;
  const fl = document.body.classList.contains('force-landscape');
  if (fl) {
    st.style.width = window.innerHeight + 'px';
    st.style.height = window.innerWidth + 'px';
    st.style.transform = 'translateX(' + window.innerWidth + 'px) rotate(90deg)';
  } else { st.style.width = ''; st.style.height = ''; st.style.transform = ''; }
}
function toggleForceLandscape() {
  if (typeof exitUiEdit === 'function') exitUiEdit();
  const on = !document.body.classList.contains('force-landscape');
  document.body.classList.toggle('force-landscape', on);
  applyStageTransform();
  if (typeof applyRenderScale === 'function') applyRenderScale();
  return on;
}

/* ------------------------------ 手机端：自定义控件位置（先选中，再单独拖动/缩放） ------------------------------ */
const UI_DRAG = { on: false, sel: null, key: null, sx: 0, sy: 0, lx0: 0, ly0: 0, z: 1, fl: false, pid: null, moved: false };
const UI_LABELS = { joystick: '摇杆', jump: '跳跃', crouch: '蹲下 / 向下飞', dodge: '闪身步', attack: '攻击', pickup: '拾取', place: '放置', hotbar: '快捷栏 + 背包', env: '天气按钮', hudtop: '右上角按钮', keyhints: '按键提示', pvp: '生命血条' };
function uiDragTargets() {
  return [
    ['joystick', '#touch-controls .joystick-zone'], ['jump', '#btn-jump'], ['crouch', '#btn-crouch'], ['sprint', '#btn-sprint'], ['dodge', '#btn-dodge'],
    ['attack', '#btn-attack'], ['pickup', '#btn-pickup'], ['place', '#btn-place'],
    ['hotbar', '#hotbar'], ['env', '#btn-env'], ['hudtop', '#hud .hud-top-actions'],
    ['keyhints', '#key-hints'], ['pvp', '#pvp-hud']
  ];
}
function uiTargetEl(key) {
  const it = uiDragTargets().find(([k]) => k === key);
  return it ? document.querySelector(it[1]) : null;
}
function uiGetSize(key) {
  const sz = (typeof APP_SETTINGS !== 'undefined' && APP_SETTINGS.uiSize) || null;
  return (sz && typeof sz[key] === 'number') ? clamp(sz[key], 0.6, 1.6) : 1;
}
/** 用独立的 scale 属性缩放控件（围绕自身中心，而不是 zoom 的左上角），这样放大缩小中心留在原地 */
function uiApplyScale(el, sz) {
  if (!el) return;
  el.style.scale = Math.abs(sz - 1) < 0.001 ? '' : String(sz);
}
function applyUiSizes() {
  for (const [key, sel] of uiDragTargets()) {
    const el = document.querySelector(sel); if (!el) continue;
    uiApplyScale(el, uiGetSize(key));
  }
}
function selectUiTarget(key) {
  UI_DRAG.sel = key || null;
  for (const el of document.querySelectorAll('.ui-edit')) el.classList.toggle('sel', !!key && el.dataset.uiKey === key);
  const lab = document.getElementById('layout-selected'); if (lab) lab.textContent = key ? (UI_LABELS[key] || key) : '未选择';
  const range = document.getElementById('layout-scale'), out = document.getElementById('layout-scale-out');
  const sz = key ? uiGetSize(key) : 1;
  if (range) { range.disabled = !key; range.value = Math.round(sz * 100); }
  if (out) out.textContent = Math.round(sz * 100) + '%';
}
function setSelectedUiSize(v) {
  const key = UI_DRAG.sel; if (!key) return;
  const sz = clamp(Number(v) || 1, 0.6, 1.6);
  if (typeof APP_SETTINGS !== 'undefined') {
    APP_SETTINGS.uiSize = APP_SETTINGS.uiSize || {}; APP_SETTINGS.uiSize[key] = sz;
    if (typeof saveSettings === 'function') saveSettings();
  }
  const el = uiTargetEl(key); if (el) uiApplyScale(el, sz);
  const range = document.getElementById('layout-scale'), out = document.getElementById('layout-scale-out');
  if (range) range.value = Math.round(sz * 100);
  if (out) out.textContent = Math.round(sz * 100) + '%';
}
function setUiTargetState(on) {
  document.body.classList.toggle('ui-edit', on);
  for (const el of document.querySelectorAll('.ui-edit')) { if (el !== document.body) el.classList.remove('ui-edit'); }
  for (const el of document.querySelectorAll('[data-ui-key]')) el.classList.remove('sel');
  if (!on) { selectUiTarget(null); return; }
  for (const [key, sel] of uiDragTargets()) {
    const el = document.querySelector(sel); if (!el) continue;
    // 注意：不能用 offsetParent 判断可见性 —— 之前被拖动过的控件是 position:fixed，offsetParent 恒为 null，
    // 会被误判成“隐藏”而跳过，导致第二次打开「移动控件」时物品栏等已移动过的控件无法再调整
    const rect = el.getBoundingClientRect();
    const hidden = rect.width < 1 || rect.height < 1 || el.getClientRects().length === 0;
    if (hidden && key !== 'dodge' && key !== 'pvp') continue;
    el.classList.add('ui-edit'); el.dataset.uiKey = key;
    if (el.dataset.uiBound === '1') continue;
    el.dataset.uiBound = '1';
    el.addEventListener('pointerdown', e => {
      if (!UI_DRAG.on || !e.isPrimary) return;
      e.preventDefault(); e.stopPropagation();
      // 第一次点：先选中这个控件；已选中后再按住/拖动才移动
      if (UI_DRAG.sel !== key) { selectUiTarget(key); return; }
      const r = el.getBoundingClientRect();
      const z = uiGetSize(key);
      const fl = document.body.classList.contains('force-landscape');
      // scale 围绕布局盒中心缩放：把视觉矩形换算回布局盒的左上角，拖动开始时控件才不会跳一下
      const W = el.offsetWidth, H = el.offsetHeight;
      const vx = fl ? r.top : r.left, vy = fl ? window.innerWidth - r.right : r.top;
      const lx = vx - W * (1 - z) / 2, ly = vy - H * (1 - z) / 2;
      el.style.position = 'fixed'; el.style.right = 'auto'; el.style.bottom = 'auto';
      // 快捷栏默认用 margin:auto 居中，拖动时把左右外边距清零，避免个别浏览器上 auto margin 抢位置
      el.style.marginLeft = '0px'; el.style.marginRight = '0px';
      el.style.left = lx + 'px'; el.style.top = ly + 'px'; el.style.transform = 'none';
      UI_DRAG.key = key; UI_DRAG.sx = e.clientX; UI_DRAG.sy = e.clientY; UI_DRAG.moved = false;
      UI_DRAG.lx0 = lx; UI_DRAG.ly0 = ly; UI_DRAG.z = z; UI_DRAG.fl = fl; UI_DRAG.pid = e.pointerId;
      try { el.setPointerCapture(e.pointerId); } catch (err) { }
    }, true);
    el.addEventListener('pointermove', e => {
      if (!UI_DRAG.on || UI_DRAG.key !== key || e.pointerId !== UI_DRAG.pid) return;
      e.preventDefault(); e.stopPropagation();
      const sdx = e.clientX - UI_DRAG.sx, sdy = e.clientY - UI_DRAG.sy;
      if (Math.abs(sdx) + Math.abs(sdy) < 3) return;
      UI_DRAG.moved = true;
      const dx = UI_DRAG.fl ? sdy : sdx, dy = UI_DRAG.fl ? -sdx : sdy;
      el.style.position = 'fixed';
      el.style.right = 'auto'; el.style.bottom = 'auto';
      el.style.left = (UI_DRAG.lx0 + dx) + 'px'; el.style.top = (UI_DRAG.ly0 + dy) + 'px';
      el.style.transform = 'none';
    }, true);
    const up = e => {
      if (!UI_DRAG.on || UI_DRAG.key !== key) return;
      e.preventDefault(); e.stopPropagation();
      if (UI_DRAG.moved) {
        const pos = (typeof APP_SETTINGS !== 'undefined' ? (APP_SETTINGS.uiPos = APP_SETTINGS.uiPos || {}) : {});
        pos[key] = { x: Math.round(parseFloat(el.style.left) || 0), y: Math.round(parseFloat(el.style.top) || 0) };
        if (typeof saveSettings === 'function') saveSettings();
      }
      UI_DRAG.key = null; UI_DRAG.pid = null;
    };
    el.addEventListener('pointerup', up, true); el.addEventListener('pointercancel', up, true);
  }
}
function applyUiPos() {
  const pos = (typeof APP_SETTINGS !== 'undefined' && APP_SETTINGS.uiPos) || null; if (!pos) return;
  for (const [key, sel] of uiDragTargets()) {
    const p = pos[key]; if (!p) continue;
    const el = document.querySelector(sel); if (!el) continue;
    el.style.position = 'fixed'; el.style.right = 'auto'; el.style.bottom = 'auto';
    el.style.marginLeft = '0px'; el.style.marginRight = '0px';
    el.style.left = p.x + 'px'; el.style.top = p.y + 'px'; el.style.transform = 'none';
  }
}
function resetUiLayout() {
  for (const [key, sel] of uiDragTargets()) {
    const el = document.querySelector(sel); if (!el) continue;
    el.style.position = ''; el.style.right = ''; el.style.bottom = ''; el.style.left = ''; el.style.top = ''; el.style.transform = ''; el.style.zoom = ''; el.style.scale = '';
    el.style.marginLeft = ''; el.style.marginRight = '';
  }
  if (typeof APP_SETTINGS !== 'undefined') {
    APP_SETTINGS.uiPos = {}; APP_SETTINGS.uiSize = {};
    if (typeof saveSettings === 'function') saveSettings();
  }
  applyUiSizes(); selectUiTarget(null);
}
function enterUiEdit() {
  if (UI_DRAG.on) { exitUiEdit(); return; }
  if (!PLAYER.started) {
    if (typeof closeAllModals === 'function') closeAllModals(true);
    if (typeof enterCampus === 'function') enterCampus({});
    if (!PLAYER.started) return;
  }
  if (typeof closeAllModals === 'function') closeAllModals(true);
  UI_DRAG.on = true;
  applyUiPos(); applyUiSizes(); setUiTargetState(true); selectUiTarget(null);
  const b = document.getElementById('btn-uiedit'); if (b) b.classList.add('on');
  const ed = document.getElementById('layout-editor'); if (ed) ed.setAttribute('aria-hidden', 'false');
}
function exitUiEdit() {
  if (!UI_DRAG.on) return;
  UI_DRAG.on = false; setUiTargetState(false);
  const b = document.getElementById('btn-uiedit'); if (b) b.classList.remove('on');
  const ed = document.getElementById('layout-editor'); if (ed) ed.setAttribute('aria-hidden', 'true');
}

/* ------------------------------ 输入事件 ------------------------------ */
function bindInput() {
  window.addEventListener('keydown', e => {
    if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if (e.code === 'Escape') {
      if (document.querySelector('.modal.open')) { closeAllModals(); return; }
      return;
    }
    if (e.code === 'KeyH' && !e.repeat) { togglePhotoMode(); return; }
    if (e.code === 'KeyP' && !e.repeat) { if (typeof saveScreenshot === 'function') saveScreenshot(); return; }
    if (!PLAYER.started) return;
    if (GAME.over) return;
    // 背包开关（弹窗打开时也能用 E 关闭）
    if (e.code === 'KeyE' && !e.repeat) {
      if ($('#modal-bag') && $('#modal-bag').classList.contains('open')) closeModal('modal-bag');
      else if (!document.querySelector('.modal.open')) openBag();
      return;
    }
    if (e.code === 'KeyQ' && !e.repeat) { if (GAME.pvp) tryDodge(); return; }
    // 电脑：T 键打开 / 关闭「传送锚点」（左上角地点标签的快捷方式）
    if (e.code === 'KeyT' && !e.repeat) {
      if (document.querySelector('.modal.open')) {
        if ($('#modal-tp') && $('#modal-tp').classList.contains('open')) closeModal('modal-tp');
        return;
      }
      if (document.body.classList.contains('ui-edit')) return;
      openTeleportModal($('#location-chip'));
      return;
    }
    if (document.querySelector('.modal.open')) return;
    if (document.body.classList.contains('ui-edit')) return;
    // 选中排球时：← → 调排球直径，↑ ↓ 仍然是前进 / 后退（其他道具时方向键都是走路）
    if ((e.code === 'ArrowLeft' || e.code === 'ArrowRight') && invSelected() && invSelected().kind === 'volleyball') {
      e.preventDefault();
      if (typeof adjustVolleySizeBy === 'function') adjustVolleySizeBy(e.code === 'ArrowLeft' ? -0.02 : 0.02);
      return;
    }
    // 快捷栏 1–9
    if (/^Digit[1-9]$/.test(e.code) && !e.repeat) {
      invSelect(Number(e.code.slice(5)) - 1); return;
    }
    // 季节快捷键
    if (e.code === 'KeyZ' && !e.repeat) {
      const idx = SEASON_ORDER.indexOf(ENV.season);
      setSeason(SEASON_ORDER[(idx + 1) % SEASON_ORDER.length]); return;
    }
    if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    PLAYER.keys[e.code] = true;
    if (e.code === 'Space' && !e.repeat) { handleJumpPress(); }
    // 电脑端：双击 W 切换疾跑开 / 关（和手机「疾跑」按钮一样是开关，不用一直按着）
    if ((e.code === 'KeyW' || e.code === 'ArrowUp') && !e.repeat) {
      const nowT = performance.now() / 1000;
      if (nowT - (PLAYER.lastSprintTap || -9) < 0.3) setSprintToggle(!PLAYER.sprintToggle);
      PLAYER.lastSprintTap = nowT;
    }
  });
  window.addEventListener('keyup', e => { PLAYER.keys[e.code] = false; });
  // 电脑端：鼠标滚轮切换快捷栏（跳过空格；在设置/背包/拍照/摆放控件时不触发）
  window.addEventListener('wheel', e => {
    if (!PLAYER.started || GAME.over || PLAYER.mode !== 'desktop') return;
    if (document.querySelector('.modal.open') || document.body.classList.contains('photo-mode') || document.body.classList.contains('ui-edit')) return;
    if (Math.abs(e.deltaY) < 0.5) return;
    e.preventDefault();
    const dir = e.deltaY > 0 ? 1 : -1;
    let idx = INV.sel;
    for (let i = 0; i < 9; i++) {
      idx = (idx + dir + 9) % 9;
      if (INV.hotbar[idx]) { invSelect(idx); break; }
    }
  }, { passive: false });
  window.addEventListener('blur', () => { PLAYER.keys = {}; PLAYER.joy.x = 0; PLAYER.joy.y = 0; PLAYER.joy.active = false; PLAYER.dragging = false; PLAYER.lookTouchId = null; PLAYER.crouchHold = false; PLAYER.crouching = false; stopHoldAttack(); stopHoldPlace(); resetJoystickUI(); });

  const dodgeBtn = $('#btn-dodge');
  if (dodgeBtn) dodgeBtn.addEventListener('pointerdown', (e) => {
    e.preventDefault(); e.stopPropagation();
    if (!PLAYER.started || GAME.over) return;
    if (typeof tryDodge === 'function') tryDodge();
    dodgeBtn.classList.add('pressed'); setTimeout(() => dodgeBtn.classList.remove('pressed'), 160);
  });

  // 指针锁定
  document.addEventListener('pointerlockchange', () => {
    const locked = document.pointerLockElement === canvas;
    PLAYER.pointerLocked = locked;
    if (locked) {
      PLAYER.everLocked = true; PLAYER.paused = false; PLAYER.dragLook = false;
      $('#resume-hint').classList.remove('show');
    } else if (PLAYER.started && PLAYER.mode === 'desktop' && !PLAYER.testMode && PLAYER.everLocked) {
      PLAYER.paused = true; PLAYER.dragLook = false;
      $('#resume-hint').classList.add('show');
    }
  });
  document.addEventListener('pointerlockerror', () => {
    if (PLAYER.started && PLAYER.mode === 'desktop') {
      PLAYER.dragLook = true; PLAYER.paused = false; PLAYER.dragLookFallback = true;
      $('#resume-hint').classList.remove('show');
    }
  });
  $('#resume-box').addEventListener('click', () => { if (PLAYER.dragLookFallback) { PLAYER.paused = false; $('#resume-hint').classList.remove('show'); } else requestPointerLock(); });

  // 鼠标视角
  canvas.addEventListener('mousedown', e => {
    if (!PLAYER.started || PLAYER.mode !== 'desktop' || PLAYER.paused || GAME.over) return;
    if (e.button === 0) {
      if (PLAYER.pointerLocked || PLAYER.testMode) { doAttack(); startHoldAttack(); }
      if (PLAYER.dragLook) { PLAYER.dragging = true; }
      else if (!PLAYER.pointerLocked && !PLAYER.testMode) requestPointerLock();
    } else if (e.button === 2) {
      // 右键：对准物品先拾取，否则放置；右键按住同样可以连续放置
      // （手里拿方块时，就算第一下没放上 —— 比如准星那一格被自己占着 —— 也照样进入长按连发，之后会继续往上叠）
      if (PLAYER.pointerLocked || PLAYER.testMode) {
        const placed = contextAction();
        const sel = invSelected(); const sdef = sel ? ITEM_DEFS[sel.kind] : null;
        if (placed || (sdef && sdef.block)) startHoldPlace();
      }
    }
  });
  window.addEventListener('mouseup', () => { PLAYER.dragging = false; stopHoldAttack(); stopHoldPlace(); });
  document.addEventListener('mousemove', e => {
    if (!PLAYER.started || PLAYER.mode !== 'desktop') return;
    if (PLAYER.pointerLocked) applyLookDelta(e.movementX || 0, e.movementY || 0);
    else if (PLAYER.dragLook && PLAYER.dragging) applyLookDelta((e.movementX || 0) * 1.35, (e.movementY || 0) * 1.35);
  });
  canvas.addEventListener('contextmenu', e => { e.preventDefault(); if (PLAYER.started && PLAYER.mode === 'desktop' && !PLAYER.testMode && !PLAYER.pointerLocked && !PLAYER.paused) { contextAction(); } });

  // 触屏视角（空白区域滑动）
  canvas.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'touch') return;
    if (!PLAYER.started || PLAYER.mode !== 'mobile' || PLAYER.paused) return;
    if (document.querySelector('.modal.open')) return;
    if (PLAYER.lookTouchId !== null) return;
    PLAYER.lookTouchId = e.pointerId; PLAYER.lastLookX = e.clientX; PLAYER.lastLookY = e.clientY;
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { }
    e.preventDefault();
  });
  canvas.addEventListener('pointermove', e => {
    if (e.pointerType !== 'touch' || e.pointerId !== PLAYER.lookTouchId) return;
    const dx = e.clientX - PLAYER.lastLookX, dy = e.clientY - PLAYER.lastLookY;
    PLAYER.lastLookX = e.clientX; PLAYER.lastLookY = e.clientY;
    applyTouchLookDelta(dx, dy);
    e.preventDefault();
  });
  const endLook = e => { if (e.pointerId === PLAYER.lookTouchId) { PLAYER.lookTouchId = null; } };
  canvas.addEventListener('pointerup', endLook); canvas.addEventListener('pointercancel', endLook);

  // 虚拟摇杆
  const base = $('#joystick-base'), knob = $('#joystick-knob');
  const joyStart = e => {
    if (e.pointerType === 'mouse') return;
    if (!PLAYER.started || PLAYER.mode !== 'mobile') return;
    PLAYER.joy.active = true; PLAYER.joy.pointerId = e.pointerId;
    try { base.setPointerCapture(e.pointerId); } catch (err) { }
    updateJoystick(e); e.preventDefault(); e.stopPropagation();
  };
  const updateJoystick = e => {
    const rect = base.getBoundingClientRect();
    const cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.34;
    let dx = e.clientX - cx, dy = e.clientY - cy;
    // 强制横屏时整个舞台旋转了 90°，屏幕坐标要换算成旋转后的摇杆本地坐标
    if (document.body.classList.contains('force-landscape')) { const t = dx; dx = dy; dy = -t; }
    const len = Math.hypot(dx, dy);
    if (len > maxR) { dx = dx / len * maxR; dy = dy / len * maxR; }
    PLAYER.joy.x = dx / maxR; PLAYER.joy.y = dy / maxR;
    const zs = (typeof APP_SETTINGS !== 'undefined' && APP_SETTINGS.uiSize && APP_SETTINGS.uiSize.joystick) || 1;
    if (knob) knob.style.transform = `translate(${dx / zs}px, ${dy / zs}px)`;
  };
  const joyEnd = e => {
    if (PLAYER.joy.pointerId !== e.pointerId) return;
    PLAYER.joy.active = false; PLAYER.joy.pointerId = null; PLAYER.joy.x = 0; PLAYER.joy.y = 0; resetJoystickUI();
  };
  base.addEventListener('pointerdown', joyStart);
  base.addEventListener('pointermove', e => { if (PLAYER.joy.active && PLAYER.joy.pointerId === e.pointerId) { updateJoystick(e); e.preventDefault(); } });
  base.addEventListener('pointerup', joyEnd); base.addEventListener('pointercancel', joyEnd); base.addEventListener('lostpointercapture', joyEnd);

  // 触屏按钮
  const jumpBtn = $('#btn-jump'), sprintBtn = $('#btn-sprint'), crouchBtn = $('#btn-crouch');
  if (jumpBtn) {
    const endHold = () => { PLAYER.flyHoldUp = false; };
    jumpBtn.addEventListener('pointerdown', e => { if (!PLAYER.started) return; e.preventDefault(); e.stopPropagation(); PLAYER.flyHoldUp = true; handleJumpPress(); jumpBtn.classList.add('pressed'); setTimeout(() => jumpBtn.classList.remove('pressed'), 130); });
    jumpBtn.addEventListener('pointerup', endHold); jumpBtn.addEventListener('pointercancel', endHold); jumpBtn.addEventListener('lostpointercapture', endHold);
  }
  // 蹲下 / 向下飞（手机）：普通状态「点一下」切换蹲下（保持蹲下，直到再点一次或跳跃）；
  // 飞行时按住按钮 = 向下飞（松开就停）
  if (crouchBtn) {
    const endCrouch = () => { PLAYER.crouchHold = false; crouchBtn.classList.remove('pressed'); };
    crouchBtn.addEventListener('pointerdown', e => {
      if (!PLAYER.started || GAME.over) return;
      e.preventDefault(); e.stopPropagation();
      if (PLAYER.fly) { PLAYER.crouchHold = true; crouchBtn.classList.add('pressed'); return; }
      PLAYER.crouchToggle = !PLAYER.crouchToggle;     // 点一下蹲下，再点一下站起
      crouchBtn.classList.toggle('on', PLAYER.crouchToggle);
      crouchBtn.classList.add('pressed'); setTimeout(() => crouchBtn.classList.remove('pressed'), 140);
    });
    crouchBtn.addEventListener('pointerup', endCrouch); crouchBtn.addEventListener('pointercancel', endCrouch); crouchBtn.addEventListener('lostpointercapture', endCrouch);
  }
  // 疾跑：用户要求默认关闭（走路速度），手机点右下「疾跑」按钮 / 电脑双击 W 切换开 / 关；
  // 设置里的「默认疾跑」可以让每次进校园时直接就是疾跑状态
  if (sprintBtn) {
    sprintBtn.addEventListener('pointerdown', e => {
      if (!PLAYER.started || GAME.over) return;
      e.preventDefault(); e.stopPropagation();
      setSprintToggle(!PLAYER.sprintToggle);
      sprintBtn.classList.add('pressed'); setTimeout(() => sprintBtn.classList.remove('pressed'), 130);
    });
  }
  // 互动按钮（电脑 / 手机通用）
  const bindTool = (sel, fn, hold = false) => {
    const b = $(sel); if (!b) return;
    let holdId = null, lookX = 0, lookY = 0;
    b.addEventListener('pointerdown', e => {
      if (!PLAYER.started || GAME.over) return;
      e.preventDefault(); e.stopPropagation();
      fn();
      if (hold) {
        // hold === 'place'：放置键长按连发；否则是攻击键的按住连发
        if (hold === 'place') startHoldPlace(); else startHoldAttack();
        try { b.setPointerCapture(e.pointerId); } catch (err) { }
        holdId = e.pointerId; lookX = e.clientX; lookY = e.clientY;
      }
      b.classList.add('pressed');
      if (!hold) setTimeout(() => b.classList.remove('pressed'), 130);
    });
    if (hold) {
      // 按住攻击键时，手指/鼠标在按钮上滑动也能照常转动视角；按住期间攻击保持有效
      b.addEventListener('pointermove', e => {
        if (holdId === null || e.pointerId !== holdId) return;
        const dx = e.clientX - lookX, dy = e.clientY - lookY;
        lookX = e.clientX; lookY = e.clientY;
        if (dx || dy) {
          if (e.pointerType === 'touch') applyTouchLookDelta(dx, dy);
          else applyLookDelta(dx * 1.35, dy * 1.35);
        }
        e.preventDefault();
      });
      const end = e => {
        if (holdId !== null && e.pointerId !== undefined && e.pointerId !== holdId && e.type !== 'lostpointercapture') return;
        holdId = null; stopHoldAttack(); stopHoldPlace(); b.classList.remove('pressed');
      };
      b.addEventListener('pointerup', end); b.addEventListener('pointercancel', end); b.addEventListener('lostpointercapture', end);
    }
  };
  bindTool('#btn-attack', () => doAttack(), true);
  bindTool('#btn-pickup', () => tryPickup());
  bindTool('#btn-place', () => contextAction(), 'place');
  // 移动控件模式按钮
  const uiedit = $('#btn-uiedit');
  if (uiedit) uiedit.addEventListener('click', (e) => { e.stopPropagation(); enterUiEdit(); });
  applyUiPos();

  // 快捷栏：点击 / 触摸切换
  const hotbar = $('#hotbar-slots');
  if (hotbar) hotbar.addEventListener('pointerdown', e => {
    const b = e.target instanceof Element ? e.target.closest('[data-i]') : null;
    if (!b || !PLAYER.started) return;
    e.preventDefault(); e.stopPropagation();
    invSelect(Number(b.dataset.i));
  });
  // 背包按钮
  const bagBtn = $('#btn-bag');
  if (bagBtn) bagBtn.addEventListener('pointerdown', e => { if (!PLAYER.started) return; e.preventDefault(); e.stopPropagation(); openBag(); });
  // 背包内的格子
  document.addEventListener('pointerdown', e => {
    if (!(e.target instanceof Element)) return;
    const bh = e.target.closest('[data-baghot]'), bg = e.target.closest('[data-bagi]');
    if (bh) { bagClickHotbar(Number(bh.dataset.baghot)); e.preventDefault(); }
    else if (bg) { bagClickBag(Number(bg.dataset.bagi)); e.preventDefault(); }
  });
}

/** 打开背包（E / 手机「⋯」按钮） */
function openBag() {
  if (!PLAYER.started || GAME.over) return;
  invRefreshUI();
  openModal('modal-bag', $('#btn-bag'));
}
function resetJoystickUI() { const knob = $('#joystick-knob'); if (knob) knob.style.transform = 'translate(0px, 0px)'; }

/* ------------------------------ 移动与碰撞 ------------------------------ */
function currentInput() {
  let f = 0, s = 0, sprint = false;
  if (PLAYER.keys.KeyW || PLAYER.keys.ArrowUp) f += 1;
  if (PLAYER.keys.KeyS || PLAYER.keys.ArrowDown) f -= 1;
  if (PLAYER.keys.KeyD || PLAYER.keys.ArrowRight) s += 1;
  if (PLAYER.keys.KeyA || PLAYER.keys.ArrowLeft) s -= 1;
  if (PLAYER.joy.active) {
    const jx = Math.abs(PLAYER.joy.x) > 0.12 ? PLAYER.joy.x : 0;
    const jy = Math.abs(PLAYER.joy.y) > 0.12 ? PLAYER.joy.y : 0;
    f += -jy; s += jx;
  }
  const len = Math.hypot(f, s);
  if (len > 1) { f /= len; s /= len; }
  // 疾跑默认关闭（走路 3.65m/s，和我的世界一样）：开着疾跑开关（手机「疾跑」按钮 / 电脑双击 W）
  // 并且正在往前走时才疾跑；往后走 / 横着走 / 蹲下时都不算疾跑
  sprint = !!PLAYER.sprintToggle && f > 0.1;
  // 蹲下 / 向下飞：电脑按住 Shift（左右都行）；手机「蹲下」按钮是点一下切换（一直蹲着，直到再点一次 / 跳跃），
  // 飞行时则是按住「向下飞」
  const crouch = !!(PLAYER.keys.ShiftLeft || PLAYER.keys.ShiftRight || PLAYER.crouchHold || PLAYER.crouchToggle);
  return { f, s, sprint, crouch, mag: Math.min(1, Math.hypot(f, s)) };
}

/** 沿单轴移动并处理阻挡与自动上台阶；返回阻挡信息 */
function moveAxis(axis, delta) {
  if (Math.abs(delta) < 1e-6) return null;
  const prev = PLAYER[axis];
  // 蹲在方块边缘时不会掉下去（和我的世界一样）：蹲下时如果这一轴再往前就没有支撑了，就停住
  if (PLAYER.crouching && PLAYER.onGround && PLAYER.state === 'walk') {
    const nx = axis === 'x' ? PLAYER.x + delta : PLAYER.x;
    const nz = axis === 'z' ? PLAYER.z + delta : PLAYER.z;
    // yArg 取脚底上方一点点（+step），这样蹲着也能上台阶，但不会走出没有支撑的边缘
    if (supportBelow(nx, nz, PLAYER.y + 0.06 + PLAYER.step) < PLAYER.y - 0.08) return null;
  }
  PLAYER[axis] += delta;
  let blockers = [], maxStepTop = PLAYER.y;
  for (const c of COLLIDERS) {
    if (c.ramp) continue;                           // 坡道用 supportBelow 处理
    if (c.blastGone) continue;
    if (typeof blastOpensCollider === 'function' && blastOpensCollider(c, PLAYER.x, PLAYER.y + 0.9, PLAYER.z)) continue;
    if (!overlapsXZ(c, PLAYER.x, PLAYER.z, PLAYER.radius)) continue;
    if (c.y1 <= PLAYER.y + 0.09) continue;         // 低于脚底，忽略
    if (c.y0 >= PLAYER.y + PLAYER.height) continue; // 高于头顶，忽略
    if (c.y1 <= PLAYER.y + PLAYER.step + 0.02) { maxStepTop = Math.max(maxStepTop, c.y1); }
    else blockers.push(c);
  }
  if (!blockers.length) {
    if (maxStepTop > PLAYER.y + 0.02) {
      const testY = maxStepTop;
      if (!bodyBlockedAt(PLAYER.x, testY, PLAYER.z) && Math.abs(supportBelow(PLAYER.x, PLAYER.z, testY) - testY) < 0.08) {
        PLAYER.y = testY; PLAYER.vy = 0; PLAYER.onGround = true;
      }
    }
    return null;
  }
  // 被高障碍阻挡：贴到最近的面
  for (const c of blockers) {
    if (axis === 'x') PLAYER.x = delta > 0 ? Math.min(PLAYER.x, c.x0 - PLAYER.radius - 0.002) : Math.max(PLAYER.x, c.x1 + PLAYER.radius + 0.002);
    else PLAYER.z = delta > 0 ? Math.min(PLAYER.z, c.z0 - PLAYER.radius - 0.002) : Math.max(PLAYER.z, c.z1 + PLAYER.radius + 0.002);
  }
  // 找到贴住的那块障碍
  let hit = null;
  for (const c of blockers) {
    if (axis === 'x' && Math.abs((PLAYER.x + (delta > 0 ? PLAYER.radius : -PLAYER.radius)) - (delta > 0 ? c.x0 : c.x1)) < 0.08) { hit = c; break; }
    if (axis === 'z' && Math.abs((PLAYER.z + (delta > 0 ? PLAYER.radius : -PLAYER.radius)) - (delta > 0 ? c.z0 : c.z1)) < 0.08) { hit = c; break; }
  }
  if (!hit) hit = blockers[0];
  const nx = axis === 'x' ? (delta > 0 ? -1 : 1) : 0;
  const nz = axis === 'z' ? (delta > 0 ? -1 : 1) : 0;
  return { col: hit, nx, nz, delta, axis, prev };
}

function updatePlayerPhysics(dt, input) {
  // 坐在椅子上：不移动、不下落、不受碰撞影响（按跳跃站起来，见 standUpFromSeat）
  if (PLAYER.seated) { PLAYER.crouching = false; PLAYER.speedNow = 0; PLAYER.vx = 0; PLAYER.vz = 0; PLAYER.vy = 0; PLAYER.onGround = true; return; }
  // PVP 的 TNT 击飞：水平方向直接位移并逐渐衰减
  if (PLAYER.knock && PLAYER.knock.t > 0) {
    PLAYER.knock.t -= dt;
    PLAYER.x += PLAYER.knock.x * dt; PLAYER.z += PLAYER.knock.z * dt;
    PLAYER.knock.x *= (1 - 1.5 * dt); PLAYER.knock.z *= (1 - 1.5 * dt);
    if (PLAYER.knock.t <= 0) PLAYER.knock = null;
  }
  // 垂直运动 / 支撑
  if (PLAYER.state === 'climb') { PLAYER.crouching = false; updateClimb(dt, input); return; }
  if (PLAYER.fly) { PLAYER.crouching = false; updateFlight(dt, input); return; }
  PLAYER.climbCooldown = Math.max(0, PLAYER.climbCooldown - dt);
  const wasGround = PLAYER.onGround;
  if (PLAYER.onGround) {
    const sup = supportBelow(PLAYER.x, PLAYER.z, PLAYER.y);
    if (PLAYER.y - sup > 0.07) { PLAYER.onGround = false; PLAYER.vy = 0; }
    else PLAYER.y = sup;
  }
  if (!PLAYER.onGround) {
    PLAYER.vy -= 18.5 * dt;
    PLAYER.y += PLAYER.vy * dt;
    const sup = supportBelow(PLAYER.x, PLAYER.z, Math.max(PLAYER.y, PLAYER.y - PLAYER.vy * dt) + 0.12);
    if (PLAYER.vy <= 0 && PLAYER.y <= sup) { PLAYER.y = sup; PLAYER.vy = 0; PLAYER.onGround = true; }
    // 简单的头顶碰撞（室内跳跃不穿天花板）
    for (const c of COLLIDERS) {
      if (!overlapsXZ(c, PLAYER.x, PLAYER.z, PLAYER.radius)) continue;
      if (c.y0 >= PLAYER.y + 0.4 && c.y0 < PLAYER.y + PLAYER.height && c.y1 > PLAYER.y + PLAYER.height) {
        if (PLAYER.y + PLAYER.height > c.y0) { PLAYER.y = c.y0 - PLAYER.height - 0.002; if (PLAYER.vy > 0) PLAYER.vy = 0; }
      }
    }
  }

  // 蹲下：按住 Shift / 手机「蹲下」开着就生效（走得慢、镜头压低）。
  // 跳起来不会取消蹲下：空中仍然保持蹲下的镜头高度和速度，落地后继续蹲着（再按一次蹲下键 / 松开 Shift 才站起来）。
  PLAYER.crouching = !!input.crouch && PLAYER.state === 'walk';
  // 和《我的世界》一样：按住跳跃键（电脑空格 / 手机「跳跃」按钮）不松开时，一落地就自动再跳一次，
  // 松开立刻停。方向键 / 摇杆照常控制落点，飞行、攀爬、PVP 击倒 / 结束状态不受影响。
  if (PLAYER.onGround && PLAYER.state === 'walk' && (PLAYER.keys.Space || PLAYER.flyHoldUp) && !GAME.over && !PLAYER.paused) {
    tryJump();
  }
  // 水平速度（保留轻微惯性，结冰时更滑）
  const speed = PLAYER.crouching ? 2.15 : (input.sprint ? 6.1 : 3.65);
  const cy = Math.cos(PLAYER.yaw), sy = Math.sin(PLAYER.yaw);
  // 前向 = (-sin, -cos)，右向 = (cos, -sin)
  const targetVx = (-sy * input.f + cy * input.s) * speed;
  const targetVz = (-cy * input.f - sy * input.s) * speed;
  const accel = (typeof ENV !== 'undefined' && ENV.slippery) ? 5.5 : (PLAYER.onGround ? 15 : 5);
  PLAYER.vx = damp(PLAYER.vx, targetVx, accel, dt);
  PLAYER.vz = damp(PLAYER.vz, targetVz, accel, dt);
  const dx = PLAYER.vx * dt, dz = PLAYER.vz * dt;

  // 移动（先 X 后 Z）
  let blocked = null;
  const bx = moveAxis('x', dx);
  const bz = moveAxis('z', dz);
  blocked = bz || bx;

  // 攀爬候选检测
  if (blocked) {
    const inDir = { x: -sy * input.f + cy * input.s, z: -cy * input.f - sy * input.s };
    const len = Math.hypot(inDir.x, inDir.z);
    let col = blocked.col, nx = blocked.nx, nz = blocked.nz;
    const dotIn = len > 0.01 ? (inDir.x * -nx + inDir.z * -nz) / len : 0;
    const can = col.climbable && col.y1 > PLAYER.y + 0.85 && col.y0 <= PLAYER.y + 0.5 && dotIn > 0.5 && PLAYER.climbCooldown <= 0 && input.f > 0.25;
    if (can) {
      if (!PLAYER.climbCand || PLAYER.climbCand.col !== col) PLAYER.climbCand = { col, nx, nz, t: dt };
      else PLAYER.climbCand.t += dt;
      if (PLAYER.climbCand.t > 0.11) startClimb(col, nx, nz);
    } else PLAYER.climbCand = null;
  } else PLAYER.climbCand = null;

  // 记录脚步
  const hSpeed = Math.hypot(PLAYER.vx, PLAYER.vz);
  PLAYER.speedNow = hSpeed;
  if (PLAYER.onGround && hSpeed > 0.35) {
    PLAYER.walkDist += hSpeed * dt;
    const stepLen = input.sprint ? 0.72 : 0.86;
    if (PLAYER.walkDist > stepLen) {
      PLAYER.walkDist = 0; PLAYER.stepSide *= -1;
      const moveYaw = Math.atan2(-PLAYER.vx, -PLAYER.vz);
      if (typeof weatherFootstep === 'function') weatherFootstep(PLAYER.x, PLAYER.z, PLAYER.y, moveYaw, PLAYER.stepSide, true);
    }
  } else if (PLAYER.onGround) PLAYER.walkDist = Math.min(PLAYER.walkDist, 0.4);

  if (typeof maybeStartPolice === 'function') maybeStartPolice();
  // 掉出世界
  if (PLAYER.y < -12 || Math.abs(PLAYER.x) > 120 || PLAYER.z > 210 || PLAYER.z < -140) resetPlayer();
}

/** 疾跑开关（手机右下「疾跑」按钮 / 电脑双击 W / 设置里的「默认疾跑」都会调用） */
function setSprintToggle(on) {
  PLAYER.sprintToggle = !!on;
  const b = $('#btn-sprint');
  if (b) { b.classList.toggle('on', PLAYER.sprintToggle); b.setAttribute('aria-pressed', PLAYER.sprintToggle ? 'true' : 'false'); }
  if (typeof updateSprintUI === 'function') updateSprintUI();
}
/** 进入校园 / 重新开始时：按设置里的「默认疾跑」决定初始疾跑状态（默认关闭） */
function applyDefaultSprint() {
  setSprintToggle(typeof APP_SETTINGS !== 'undefined' && !!APP_SETTINGS.defaultSprint);
}

function tryJump() {
  if (!PLAYER.started || PLAYER.paused) return;
  if (PLAYER.seated) { standUpFromSeat(); return; }      // 坐着时按跳跃 = 站起来
  if (PLAYER.state === 'climb') { exitClimbJump(); return; }
  if (PLAYER.onGround) {
    // 跳跃高度约 1.25 格（和我的世界一样）：跳到最高点时碰撞箱能离开 1m 方块，可以在脚下放方块
    // 起跳不取消蹲下：蹲下状态（手机「蹲下」按钮的高亮 / Shift）保留到落地以后
    PLAYER.vy = 7.0; PLAYER.onGround = false;
    if (typeof spawnSplash === 'function' && ENV.current.wetness > 0.5 && PLAYER.y < 0.2 && puddleAt(PLAYER.x, PLAYER.z)) spawnSplash(PLAYER.x, PLAYER.y + 0.05, PLAYER.z, 0.6, 4);
  }
}
/* ------------------------------ 普通模式飞行（双击空格 / 连按两次跳跃） ------------------------------ */
function setFlight(on, silent = false) {
  on = !!on;
  if (on && (GAME.pvp || PLAYER.state === 'climb' || GAME.over || !PLAYER.started)) return;
  if (!!PLAYER.fly === on) return;
  PLAYER.fly = on;
  if (on) {
    PLAYER.onGround = false; PLAYER.vy = 2.1; PLAYER.climbCand = null; PLAYER.climbCooldown = 0.2;
    document.body.classList.add('flying');
    PLAYER.crouching = false; PLAYER.crouchToggle = false;
    const cb = $('#btn-crouch'); if (cb) cb.classList.remove('on');
    // 起飞 / 自由落体不再弹顶部提示：准星变色、按钮文案变成「向下飞」已经足够明显
  } else {
    PLAYER.vy = Math.min(0, PLAYER.vy || 0);
    PLAYER.flyHoldUp = false;
    document.body.classList.remove('flying');
  }
}
function handleJumpPress() {
  if (!PLAYER.started || PLAYER.paused || GAME.over) return;
  // 跳跃不再取消蹲下（用户要求）：蹲着跳起来后仍然是蹲下的状态，落地继续蹲着
  const now = performance.now() / 1000;
  const dbl = now - (PLAYER.lastJumpTap || -9) < 0.32;
  if (GAME.pvp) { PLAYER.lastJumpTap = now; tryJump(); return; }      // PVP 不能飞
  if (PLAYER.state === 'climb') { PLAYER.lastJumpTap = 0; tryJump(); return; }
  if (PLAYER.fly) {
    if (dbl) { setFlight(false); PLAYER.lastJumpTap = 0; return; }     // 再双击 → 自由落体
    PLAYER.lastJumpTap = now; return;                                  // 单按/按住 → 上升
  }
  if (dbl) { setFlight(true); PLAYER.lastJumpTap = 0; return; }        // 双击 → 飞起来
  PLAYER.lastJumpTap = now;
  tryJump();
}
function updateFlight(dt, input) {
  const speed = 5.6;
  const cy = Math.cos(PLAYER.yaw), sy = Math.sin(PLAYER.yaw);
  const targetVx = (-sy * input.f + cy * input.s) * speed;
  const targetVz = (-cy * input.f - sy * input.s) * speed;
  PLAYER.vx = damp(PLAYER.vx, targetVx, 8, dt);
  PLAYER.vz = damp(PLAYER.vz, targetVz, 8, dt);
  moveAxis('x', PLAYER.vx * dt);
  moveAxis('z', PLAYER.vz * dt);
  const up = !!(PLAYER.keys.Space || PLAYER.flyHoldUp);
  const down = !!(input && input.crouch);
  // 飞行时按住蹲下键 = 向下飞（上升键同时按住时仍以上升为准）
  PLAYER.vy = damp(PLAYER.vy, up ? 3.4 : (down ? -3.6 : 0), 5, dt);
  PLAYER.y += PLAYER.vy * dt;
  for (const c of COLLIDERS) {
    if (!overlapsXZ(c, PLAYER.x, PLAYER.z, PLAYER.radius)) continue;
    if (c.y0 >= PLAYER.y + 0.4 && c.y0 < PLAYER.y + PLAYER.height && c.y1 > PLAYER.y + PLAYER.height) {
      if (PLAYER.y + PLAYER.height > c.y0) { PLAYER.y = c.y0 - PLAYER.height - 0.002; if (PLAYER.vy > 0) PLAYER.vy = 0; }
    }
  }
  const sup = supportBelow(PLAYER.x, PLAYER.z, PLAYER.y + 0.3);
  if (sup > -50 && PLAYER.y < sup) { PLAYER.y = sup + 0.02; if (PLAYER.vy < 0) PLAYER.vy = 0; }
  // 飞行高度上限（以前是 90m，飞高一点就再也上不去了）
  if (PLAYER.y > 320) { PLAYER.y = 320; if (PLAYER.vy > 0) PLAYER.vy = 0; }
  PLAYER.onGround = false; PLAYER.state = 'walk'; PLAYER.climb = null; PLAYER.climbCand = null;
  PLAYER.speedNow = Math.hypot(PLAYER.vx, PLAYER.vz);
  if (typeof maybeStartPolice === 'function') maybeStartPolice();
  if (PLAYER.y < -12 || Math.abs(PLAYER.x) > 120 || PLAYER.z > 210 || PLAYER.z < -140) resetPlayer();
}

/* ------------------------------ 攀爬 ------------------------------ */
function startClimb(col, nx, nz) {
  if (PLAYER.state === 'climb') return;
  PLAYER.state = 'climb';
  PLAYER.vy = 0; PLAYER.vx = 0; PLAYER.vz = 0; PLAYER.onGround = false; PLAYER.climbCand = null;
  const baseYaw = Math.atan2(nx, nz);
  // 记录贴墙时的朝向仅作参考；攀爬时视角不再锁定，玩家可以自由 360° 转动视角
  PLAYER.climb = { col, nx, nz, baseYaw, lookOffset: 0 };
  // 贴墙
  if (Math.abs(nx) > 0.5) PLAYER.x = nx > 0 ? col.x1 + PLAYER.radius : col.x0 - PLAYER.radius;
  else PLAYER.z = nz > 0 ? col.z1 + PLAYER.radius : col.z0 - PLAYER.radius;
  document.body.classList.add('climbing');
  updateHudClimb();
}

/** 同一面墙上、位于当前碰撞盒上方的下一段可攀爬碰撞盒（玩家放的方块常常是一块一块叠起来的） */
function findClimbAbove(cl, col) {
  let best = null;
  for (const c of COLLIDERS) {
    if (c === col || c.ramp || c.blastGone || !c.climbable) continue;
    if (c.y0 > col.y1 + 1.2 || c.y1 <= col.y1 + 0.05) continue;
    if (Math.abs(cl.nx) > 0.5) {
      const plane = cl.nx > 0 ? c.x1 : c.x0, cur = cl.nx > 0 ? col.x1 : col.x0;
      if (Math.abs(plane - cur) > 0.06) continue;
      if (c.z1 < PLAYER.z - 0.4 || c.z0 > PLAYER.z + 0.4) continue;
    } else {
      const plane = cl.nz > 0 ? c.z1 : c.z0, cur = cl.nz > 0 ? col.z1 : col.z0;
      if (Math.abs(plane - cur) > 0.06) continue;
      if (c.x1 < PLAYER.x - 0.4 || c.x0 > PLAYER.x + 0.4) continue;
    }
    if (!best || c.y1 > best.y1) best = c;
  }
  return best;
}

function updateClimb(dt, input) {
  const cl = PLAYER.climb; if (!cl) { PLAYER.state = 'walk'; return; }
  let col = cl.col;
  let topY = col.y1;
  // 上下与横移
  PLAYER.y += input.f * 2.65 * dt;
  const side = input.s * 1.85 * dt;
  const tx = cl.nz, tz = -cl.nx; // 墙面切线
  PLAYER.x += tx * side; PLAYER.z += tz * side;
  // 限制在墙面范围内
  if (Math.abs(cl.nx) > 0.5) {
    PLAYER.z = clamp(PLAYER.z, col.z0 + PLAYER.radius, col.z1 - PLAYER.radius);
    PLAYER.x = cl.nx > 0 ? col.x1 + PLAYER.radius : col.x0 - PLAYER.radius;
  } else {
    PLAYER.x = clamp(PLAYER.x, col.x0 + PLAYER.radius, col.x1 - PLAYER.radius);
    PLAYER.z = cl.nz > 0 ? col.z1 + PLAYER.radius : col.z0 - PLAYER.radius;
  }
  // 视线：不锁定朝向，玩家可以自由 360° 旋转视角（上下移动仍由 W / S 控制）
  // 顶部翻越
  if (PLAYER.y >= topY - 0.015 && input.f >= 0) {
    // 叠起来的方块 / 分段的墙：当前这一块到顶了，但同一面墙上紧挨着上面还有可攀爬的一段 →
    // 切换到上面那段继续爬（以前会卡在下面这一块的顶部，永远爬不到顶）
    const above = findClimbAbove(cl, col);
    if (above) { cl.col = above; col = above; topY = above.y1; }
    else {
      // 尝试站上檐口：从墙面向内挪；若转角处有更宽的露台，则沿墙横向寻找落脚点
      for (const sideOff of [0, 0.5, -0.5, 1.0, -1.0, 1.5, -1.5, 2.0, -2.0, 2.6, -2.6]) {
        for (const inset of [PLAYER.radius + 0.12, PLAYER.radius + 0.3, PLAYER.radius + 0.55]) {
          const ix = PLAYER.x + tx * sideOff - cl.nx * inset;
          const iz = PLAYER.z + tz * sideOff - cl.nz * inset;
          if (!bodyBlockedAt(ix, topY, iz) && Math.abs(supportBelow(ix, iz, topY) - topY) < 0.1) {
            PLAYER.x = ix; PLAYER.z = iz; PLAYER.y = topY; PLAYER.vy = 0; PLAYER.vx = 0; PLAYER.vz = 0;
            PLAYER.state = 'walk'; PLAYER.onGround = true; PLAYER.climb = null; PLAYER.climbCand = null; PLAYER.climbCooldown = 0.25;
            document.body.classList.remove('climbing'); updateHudClimb();
            return;
          }
        }
      }
      PLAYER.y = topY - 0.02;
    }
  }
  // 下到地面
  const sup = supportBelow(PLAYER.x, PLAYER.z, PLAYER.y);
  if (PLAYER.y <= sup + 0.02) {
    PLAYER.y = sup; PLAYER.state = 'walk'; PLAYER.onGround = true; PLAYER.climb = null; PLAYER.climbCooldown = 0.15;
    document.body.classList.remove('climbing'); updateHudClimb();
    return;
  }
  // 横向走到墙的尽头时停住
  if (PLAYER.y < 0) { PLAYER.y = 0; }
}

function exitClimbJump() {
  const cl = PLAYER.climb; if (!cl) return;
  PLAYER.state = 'walk'; PLAYER.onGround = false; PLAYER.vy = 5.0; PLAYER.vx = 0; PLAYER.vz = 0;
  PLAYER.x += cl.nx * 0.28; PLAYER.z += cl.nz * 0.28; PLAYER.y += 0.15;
  PLAYER.climb = null; PLAYER.climbCand = null; PLAYER.climbCooldown = 0.5;
  document.body.classList.remove('climbing'); updateHudClimb();
}
function updateHudClimb() {
  const cross = $('#crosshair'), hints = $('#key-hints');
  if (cross) cross.classList.toggle('climb', PLAYER.state === 'climb');
  if (hints) hints.classList.toggle('climbing', PLAYER.state === 'climb');
}

/* ------------------------------ 位置命名与提示 ------------------------------ */
const PLACE_NAMES = {
  gate: ['校门 · 迎宾广场', '侨城东街 4 号 · 深圳南山'],
  plaza: ['校门 · 迎宾广场', '校名石与门卫室'],
  ring: ['环岛 · 花坛', '中央花坛与环形车道'],
  front: ['启明楼 · 教学楼', '五层教学综合楼'],
  hall: ['启明楼 · 一层大厅', '大厅主题展板与荣誉柜'],
  corridor: ['启明楼 · 一层走廊', '教室与庭院之间'],
  frontRoof: ['启明楼 · 屋顶天文台', '天文台穹顶与屋顶花园'],
  frontTerrace: ['启明楼 · 二层露台', '沿白墙向上，可继续攀爬'],
  library: ['行知楼 · 阅读中心', '图书馆与自习空间'],
  rearRoof: ['行知楼 · 屋顶花园', '屋顶种植区与廊架'],
  rearTerrace: ['行知楼 · 二层露台', '庭院上方的连廊'],
  gym: ['艺术馆 · 多功能会议厅', '教职工大会 · 舞台与艺术展陈'],
  gymRoof: ['艺术馆 · 屋顶露台', '粉色遮阳伞与校园全景'],
  gymU: ['体育馆 · 地下球场', '篮球场 / 足球场 / 羽毛球场'],
  stairU: ['启明楼 · 地下楼梯', '通往地下体育馆 · 沿楼梯向下'],
  courtyard: ['中央庭院', '榕树、水池与花境'],
  pond: ['中央庭院 · 水池', '睡莲与锦鲤'],
  trees: ['林荫广场', '树阵、长椅与阳光'],
  baseball: ['棒球角', '侨中棒球 · 深圳市高水平运动项目'],
  west: ['西侧林荫道', '通往艺术馆、地下体育馆与棒球场'],
  east: ['东侧林荫道', '通往林荫广场'],
  gateOutside: ['校门内侧', '欢迎来到华侨城中学'],
  road: ['校外道路', '沿护栏走 · 翻出护栏王警卫就会追'],
  playground: ['操场', '标准 400 米跑道']
};
function updatePlaceName(force = false) {
  const p = PLAYER, x = p.x, z = p.z, y = p.y;
  let key = 'gate', name = PLACE_NAMES.gate[0], sub = PLACE_NAMES.gate[1];
  const inRect = (x0, x1, z0, z1) => x > x0 && x < x1 && z > z0 && z < z1;
  if (y < -0.5 && inRect(UG.x0, UG.x1, UG.z0, UG.z1)) { key = 'gymU'; }
  else if (y < -0.35 && inRect(-36.8, -27.4, 12.4, 15.7)) { key = 'stairU'; }
  else if (y > 18.2 && inRect(FRONT.x0, FRONT.x1, FRONT.z0, FRONT.z1)) { key = 'frontRoof'; }
  else if (y > 3.7 && y < 6 && inRect(FRONT.x0, FRONT.x1, FRONT.z0, FRONT.z1)) { key = 'frontTerrace'; }
  else if (y > 15.7 && y < 17.5 && inRect(REAR.x0, REAR.x1, REAR.z0, REAR.z1)) { key = 'rearRoof'; }
  else if (y > 3.7 && y < 5.5 && inRect(REAR.x0, REAR.x1, REAR.z0, REAR.z1)) { key = 'rearTerrace'; }
  else if (y > 7.6 && inRect(GYM.x0, GYM.x1, GYM.z0, GYM.z1)) { key = 'gymRoof'; }
  else if (inRect(FRONT.x0, FRONT.x1, FRONT.z0, FRONT.z1)) {
    if (inRect(FRONT.hall.x0, FRONT.hall.x1, 12.5, 25)) key = 'hall';
    else if (z < 15.6) key = 'corridor';
    else {
      const room = FRONT.rooms.find(r => x > r.x0 && x < r.x1 && z > 15.6 && z < 24.7);
      if (room) { key = 'room-' + room.id; name = room.name + ' · 教室'; sub = '推门即可进入 · 正在上课'; }
      else { key = 'front'; }
    }
  }
  else if (inRect(REAR.x0, REAR.x1, REAR.z0, REAR.z1)) { key = 'library'; }
  else if (inRect(GYM.x0, GYM.x1, GYM.z0, GYM.z1)) { key = 'gym'; }
  else if (typeof inPlaygroundArea === 'function' && inPlaygroundArea(x, z)) { key = 'playground'; }
  else if (z > 66.35 && Math.abs(x) < 7.4 && z < 89.5) { key = 'road'; }
  else if (z > 55.5) {
    key = (z > 58.5) ? 'gate' : 'plaza';
    if (x < -7 && z > 58) { name = '校门 · 门卫室'; sub = '侨城东街 4 号 · 深圳南山'; key = 'gate'; }
    if (x > 7 && z > 55) { name = '校门 · 校名石'; sub = '深圳市南山外国语学校（集团）华侨城中学'; key = 'gate'; }
  }
  else if (Math.hypot(x, z - 41) < 8.5) { key = 'ring'; }
  else if (x > 18 && x < 39 && z > 26 && z < 55) { key = 'trees'; }
  else if (x < -32.5 && z > 29 && z < 39.5) { key = 'baseball'; }
  else if (x < -28 && z > 9) { key = 'west'; }
  else if (x > 13 && z > 9) { key = 'east'; }
  else if (x > FRONT.x0 && x < FRONT.x1 && z > 24.9 && z < 28.5) { key = 'front'; name = '启明楼 · 入口'; sub = '启明楼 · 教学楼'; }
  else if (x > REAR.x0 && x < REAR.x1 && z > -7.2 && z < -4.2) { key = 'library'; name = '行知楼 · 入口'; sub = '图书馆 / 阅读中心'; }
  else if (x > GYM.x0 && x < GYM.x1 && z > 10.8 && z < 14) { key = 'gym'; name = '艺术馆 · 入口'; }
  else if (z < 12.5 && z > -7.5) {
    key = 'courtyard';
    if (Math.hypot((x + 17.2) / 1.0, (z - 1.0) / 0.6) < 5.6) { key = 'pond'; }
  }
  else if (z >= 28 && z < 55.5) key = 'ring';
  if (key.startsWith('room-')) {
    // name 已在上面写入
  } else {
    const n = PLACE_NAMES[key] || PLACE_NAMES.gate; name = n[0]; sub = n[1];
  }
  if (PLAYER.state === 'climb') { key = 'climbing'; name = '攀爬中 · 向上'; sub = '继续前进，到达檐口会自动翻上去'; }
  if (force || key !== PLAYER.placeKey) {
    PLAYER.placeKey = key; PLAYER.placeName = name; PLAYER.placeSub = sub;
    const nEl = $('#loc-name'), sEl = $('#loc-sub');
    if (nEl) animateLocChip(nEl, name); if (sEl) sEl.textContent = sub;
    if (!force && PLAYER.started) {
      const now = performance.now();
      if (now - (PLAYER.lastPlaceToast || 0) > 1800) {
        PLAYER.lastPlaceToast = now;
      }
    }
  }
}

/** 左上角地点标签：文字变长/变短时（如进入攀爬显示「攀爬中 · 向上」）平滑过渡胶囊宽度，不突兀 */
function animateLocChip(nEl, text) {
  if (!nEl || nEl.textContent === text) return;
  const pill = nEl.closest ? nEl.closest('.loc-main') : null;
  const fromW = pill ? pill.getBoundingClientRect().width : 0;
  // 上一次宽度动画还没结束时先取消，避免新动画按“动画中途的宽度”算目标值
  if (pill && pill.getAnimations) { try { pill.getAnimations().forEach(a => { if (a.effect && a.effect.target === pill) a.cancel(); }); } catch (e) { } }
  nEl.textContent = text;
  if (!pill || !pill.animate) return;
  const toW = pill.getBoundingClientRect().width;
  if (!(fromW > 0) || Math.abs(toW - fromW) < 0.5) return;
  if (typeof uiReduceMotion === 'function' && uiReduceMotion()) return;
  pill.animate(
    [{ width: fromW + 'px' }, { width: toW + 'px' }],
    { duration: 300, easing: 'cubic-bezier(.2,.8,.3,1)' }
  );
}

/* ------------------------------ 相机与每帧更新 ------------------------------ */
function updateIntroCamera(dt, t) {
  // 开场：在校门前缓缓移动的镜头
  const sway = Math.sin(t * 0.06) * 0.22;
  const dolly = (Math.sin(t * 0.045) * 0.5 + 0.5) * 3.2;
  camera.position.set(2.2 + Math.sin(t * 0.07) * 0.6, 1.72 + Math.sin(t * 0.11) * 0.03, 63.4 - dolly);
  camera.rotation.set(-0.025, 0.055 + sway * 0.4, 0);
  camera.fov = PLAYER.mode === 'mobile' ? 78 : 66; camera.updateProjectionMatrix();
}

function updatePlayer(dt, t) {
  if (!PLAYER.started) { updateIntroCamera(dt, t); return; }
  if (PLAYER.paused) {
    // 暂停时只更新相机（不推进物理）
    camera.position.set(PLAYER.x, PLAYER.camY, PLAYER.z);
    camera.rotation.set(PLAYER.pitch, PLAYER.yaw, 0);
    return;
  }
  const input = currentInput();
  updatePlayerPhysics(dt, input);
  // 兜底：万一眼睛卡进了玩家自己放的方块（被击飞 / 传送 / 极端操作），把玩家顶到那块方块上面；
  // 否则镜头在方块内部、背面被剔除，会看到「透过方块看到后面」的破碎画面。
  if (!PLAYER.seated && WORLD.placedBlocks && WORLD.placedBlocks.length) {
    const ey = PLAYER.y + PLAYER.eye;
    for (const b of WORLD.placedBlocks) {
      if (Math.abs(PLAYER.x - b.x) < 0.5 && Math.abs(PLAYER.z - b.z) < 0.5 && ey > b.y - 0.5 && ey < b.y + 0.5) {
        PLAYER.y = b.y + 0.5; PLAYER.vy = 0; PLAYER.vx = 0; PLAYER.vz = 0; PLAYER.onGround = true;
        break;
      }
    }
  }

  // 相机高度与走路晃动
  const bobTarget = (PLAYER.bobEnabled && PLAYER.onGround && PLAYER.state === 'walk') ? clamp(PLAYER.speedNow / 3.65, 0, 1.6) : 0;
  PLAYER.bobAmt = damp(PLAYER.bobAmt, bobTarget, 6, dt);
  if (PLAYER.bobAmt > 0.01) PLAYER.bobPhase += dt * (4.6 + PLAYER.speedNow * 0.8);
  camBob = Math.sin(PLAYER.bobPhase * 2) * 0.022 * PLAYER.bobAmt;
  // 蹲下时镜头压低（平滑过渡），站起来恢复；坐在椅子上时镜头固定在座面上方
  const eyeH = PLAYER.eye - (PLAYER.crouching ? 0.62 : 0);
  const targetY = PLAYER.seated ? (PLAYER.y + SEAT_EYE) : (PLAYER.y + eyeH + camBob);
  PLAYER.camY = damp(PLAYER.camY, targetY, 18, dt);
  camera.position.set(PLAYER.x, PLAYER.camY, PLAYER.z);
  camera.rotation.set(PLAYER.pitch, PLAYER.yaw, 0);
  // 攀爬时略微贴墙的镜头感
  if (PLAYER.state === 'climb') {
    camera.position.addScaledVector(new THREE.Vector3(-PLAYER.climb.nx, 0, -PLAYER.climb.nz), 0.06);
  }
  // 动态 FOV
  const mobile = PLAYER.mode === 'mobile';
  const targetFov = PLAYER.state === 'climb' ? (mobile ? 82 : 73) : (input.sprint && PLAYER.speedNow > 4.5 ? (mobile ? 84.5 : 75.5) : (mobile ? 80 : 69.5));
  PLAYER.fov = damp(PLAYER.fov, targetFov, 4, dt);
  if (Math.abs(camera.fov - PLAYER.fov) > 0.01) { camera.fov = PLAYER.fov; camera.updateProjectionMatrix(); }
  // 位置更新（节流）
  PLAYER._placeTimer = (PLAYER._placeTimer || 0) - dt;
  if (PLAYER._placeTimer <= 0) { PLAYER._placeTimer = 0.18; updatePlaceName(); }
  ENV.playerOnGround = PLAYER.onGround && PLAYER.state !== 'climb';
}

/* ------------------------------ 调试与测试接口 ------------------------------ */
function setupDebugAPI() {
  window.__CAMPUS__ = {
    player: PLAYER,
    env: ENV,
    start: (test = true) => { PLAYER.testMode = !!test; enterCampus({ test }); },
    teleport: (x, y, z, yaw = PLAYER.yaw, pitch = PLAYER.pitch) => {
      PLAYER.x = x; PLAYER.y = y; PLAYER.z = z; PLAYER.yaw = yaw; PLAYER.pitch = pitch; PLAYER.vy = 0; PLAYER.vx = 0; PLAYER.vz = 0;
      PLAYER.state = 'walk'; PLAYER.climb = null; PLAYER.onGround = true; PLAYER.camY = y + PLAYER.eye; PLAYER.crouching = false;
      PLAYER.seated = false; PLAYER.seat = null; document.body.classList.remove('seated');
      document.body.classList.remove('climbing'); updateHudClimb(); updatePlaceName(true);
      if (typeof updateZoneVisibility === 'function') updateZoneVisibility();
    },
    setWeather: (k) => setWeather(k),
    setSeason: (k) => setSeason(k),
    settleWeather: () => settleWeatherNow(),
    setMode: (pref) => { PLAYER.controlPref = pref; applyMode(); },
    press: (code) => { PLAYER.keys[code] = true; },
    release: (code) => { PLAYER.keys[code] = false; },
    jump: () => tryJump(),
    simulate: (seconds, codes = []) => {
      codes.forEach(c => { PLAYER.keys[c] = true; });
      const steps = Math.max(1, Math.ceil(seconds * 60));
      for (let i = 0; i < steps; i++) updatePlayerPhysics(1 / 60, currentInput());
      codes.forEach(c => { PLAYER.keys[c] = false; });
      PLAYER.camY = PLAYER.y + PLAYER.eye; updatePlaceName(true);
      if (typeof updateZoneVisibility === 'function') updateZoneVisibility();
      return window.__CAMPUS__.getState();
    },
    getState: () => ({ x: PLAYER.x, y: PLAYER.y, z: PLAYER.z, yaw: PLAYER.yaw, pitch: PLAYER.pitch, state: PLAYER.state, onGround: PLAYER.onGround, fly: PLAYER.fly, crouching: PLAYER.crouching, mode: PLAYER.mode, started: PLAYER.started, paused: PLAYER.paused, place: PLAYER.placeName, snow: ENV.snowAccum, weather: ENV.weather, season: ENV.season, footprintActive: ENV.footprintPool ? ENV.footprintPool.filter(f => f.active).length : 0, splashActive: ENV.splashParticles ? ENV.splashParticles.filter(p => p.active).length : 0, puddles: WORLD.puddles.length }),
    debugInfo: () => ({ colliders: COLLIDERS.length, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, quality: ENV.quality, fps: window.__FPS__ || 0, renderScale: window.__RENDER_SCALE__ || null, gl: ENV.glRenderer || '', softwareGL: !!ENV.softwareGL, blast: (typeof blastInfo === 'function' ? blastInfo() : null), batch: BATCH_INFO }),
    // 物品 / 战斗 / 追捕调试接口
    attack: () => doAttack(),
    pickup: () => tryPickup(),
    place: () => tryPlace(),
    selectSlot: (i) => invSelect(i),
    openBag: () => openBag(),
    getInventory: () => ({ hotbar: INV.hotbar.map(s => s ? { kind: s.kind, count: s.count } : null), bag: INV.bag.map(s => s ? { kind: s.kind, count: s.count } : null), sel: INV.sel }),
    getItems: () => ITEM_WORLD.entities.map(e => ({ kind: e.kind, state: e.state, x: +e.x.toFixed(2), y: +e.y.toFixed(2), z: +e.z.toFixed(2) })),
    getCreatures: () => CREATURES.map(c => ({ id: c.id, kind: c.kind, hp: c.hp, maxHp: c.maxHp, alive: c.alive, x: +c.group.position.x.toFixed(2), y: +c.group.position.y.toFixed(2), z: +c.group.position.z.toFixed(2), height: c.height })),
    getGame: () => ({ over: GAME.over, overReason: GAME.overReason, policeActive: GAME.policeActive, policeDist: GAME.policeDist, playerHits: GAME.playerHits || 0, alertedAll: !!GAME.guardsAlertedAll, guards: (GAME.guards || []).map(g => ({ name: g.name, state: g.state, alive: g.creature.alive, hp: g.creature.hp, x: +g.group.position.x.toFixed(2), y: +g.group.position.y.toFixed(2), z: +g.group.position.z.toFixed(2), visible: g.group.visible })) }),
    triggerPolice: () => startPoliceChase(),
    getZones: () => (ZONES ? { ug: ZONES.ug.visible, stair: ZONES.stair.visible } : null),
    alertGuards: () => alertAllGuards(),
    restart: () => restartGame(),
    give: (kind, n = 1) => invAdd(kind, n),
    teleportTo: (id) => teleportToWaypoint(id),
    getWaypoints: () => WAYPOINTS.map(w => ({ id: w.id, name: w.name, x: w.x, y: w.y, z: w.z })),
    explodeAt: (x, y, z) => { explodeTNT(x, y, z); return blocksInfo(); },
    getBlocks: () => blocksInfo(),
    hurtPlayer: (n = 1) => { for (let i = 0; i < n; i++) guardHitPlayer({ name: 'debug' }); },
    /* @GIRLONLY */
    spawnGirl: (force = true) => { const ok = spawnGirl(force); return { ok, girl: girlInfo() }; },
    getGirl: () => girlInfo(),
    /* @/GIRLONLY */
    grantKit: () => grantStarterKit(),
    simulateItems: (seconds, resetCd = false) => { if (resetCd) ITEM_WORLD.cd = 0; const steps = Math.max(1, Math.ceil(seconds * 60)); for (let i = 0; i < steps; i++) { updateItems(1 / 60, 0); if (GAME.over) break; } return window.__CAMPUS__.getGame(); },
    aimAt: (tx, ty, tz) => { const dx = tx - PLAYER.x, dz = tz - PLAYER.z; PLAYER.yaw = Math.atan2(-dx, -dz); PLAYER.pitch = Math.atan2(ty - PLAYER.camY, Math.hypot(dx, dz)); return { yaw: PLAYER.yaw, pitch: PLAYER.pitch }; },
    sit: () => { const h = typeof findAimSeat === 'function' ? findAimSeat() : null; return !!(h && sitOnSeat(h.seat)); },
    stand: () => standUpFromSeat(),
    getSeats: () => SEATS.map(s => ({ x: +s.x.toFixed(2), y: +s.y.toFixed(2), z: +s.z.toFixed(2), yaw: +s.yaw.toFixed(2), tag: s.tag, canStand: !!seatStandSpot(s), stand: seatStandSpot(s) ? { x: +seatStandSpot(s).x.toFixed(2), y: +seatStandSpot(s).y.toFixed(2), z: +seatStandSpot(s).z.toFixed(2) } : null }))
  };
}
