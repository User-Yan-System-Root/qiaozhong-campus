/* ==========================================================================
   80 — 启动、加载、动画循环与错误兜底
   ========================================================================== */
let lastFrameTime = 0;
let bootDone = false;
let pageWasHidden = !!document.hidden;

function setLoader(progress, text) {
  const pct = $('#loader-pct'), st = $('#loader-status');
  // 0–10% 留给「从 GitHub 下载 HTML」阶段（见 index.template.html 里的早期脚本），主程序启动阶段占 10%–100%
  if (pct) pct.textContent = Math.round(10 + progress * 0.9) + '%';
  if (st && text) st.textContent = text;
}
async function stage(progress, text) {
  setLoader(progress, text);
  await nextFrame();
}

function updateFansAndFlags(dt, t) {
  if (WORLD.fans) for (const f of WORLD.fans) f.group.rotation.y += f.speed * dt;
  if (WORLD.flags) {
    for (const fl of WORLD.flags) {
      const pos = fl.mesh.geometry.attributes.position, base = fl.base;
      for (let i = 0; i < pos.count; i++) {
        const x = base[i * 3], y = base[i * 3 + 1];
        const u = clamp((x + fl.w / 2) / fl.w, 0, 1);
        const amp = Math.pow(u, 1.25);
        pos.setZ(i, Math.sin(u * 6.4 - t * 4.2 + y * 1.3) * 0.34 * amp + Math.sin(u * 2.2 - t * 1.7) * 0.1 * amp);
        pos.setY(i, y + Math.sin(u * 5.0 - t * 3.4 + 0.8) * 0.07 * amp);
        pos.setX(i, x - u * 0.08 * amp);
      }
      pos.needsUpdate = true;
      if (fl.mesh.geometry.attributes.normal) fl.mesh.geometry.computeVertexNormals();
    }
  }
  if (WORLD.fish && WATER_MESHES) {
    for (const f of WORLD.fish) {
      const a = f.phase + t * f.speed;
      const x = f.cx + Math.cos(a) * f.rx, z = f.cz + Math.sin(a) * f.rz;
      f.group.position.set(x, 0.135, z);
      const vx = -Math.sin(a) * f.rx, vz = Math.cos(a) * f.rz;
      f.group.rotation.y = Math.atan2(-vz, vx);
    }
  }
  if (WORLD.birds) {
    for (const b of WORLD.birds) {
      const a = b.phase + t * b.speed;
      const x = b.cx + Math.cos(a) * b.r, z = b.cz + Math.sin(a) * b.r;
      b.group.position.set(x, b.y + Math.sin(t * 0.6 + b.phase) * 1.2, z);
      b.group.rotation.y = Math.atan2(-Math.sin(a), Math.cos(a)) + Math.PI / 2;
      const flap = Math.sin(t * b.flap + b.phase) * 0.55;
      b.pivotL.rotation.z = flap; b.pivotR.rotation.z = -flap;
    }
  }
  if (WORLD.seated) {
    for (const s of WORLD.seated) {
      s.head.rotation.y = Math.sin(t * 0.55 + s.phase) * 0.14;
      s.head.position.y = s.baseY + Math.sin(t * 0.8 + s.phase) * 0.006;
    }
  }
  if (typeof updateWalkers === 'function') updateWalkers(dt, t);
}

function bindResize() {
  let timer = 0;
  const onResize = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (typeof applyStageTransform === 'function') applyStageTransform();
      const vw = (typeof viewSize === 'function') ? viewSize() : { w: window.innerWidth, h: window.innerHeight };
      const w = vw.w, h = vw.h;
      renderer.setSize(w, h, false);
      camera.aspect = w / h; camera.updateProjectionMatrix();
      if (POST.ready) resizePost();
      if (typeof refreshEnvUI === 'function') refreshEnvUI();
    }, 120);
  };
  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', () => setTimeout(onResize, 220));
  document.addEventListener('fullscreenchange', onResize);
}

function gameLoop(now) {
  requestAnimationFrame(gameLoop);
  if (!bootDone) return;
  // 按档位限制渲染帧率（见 60-post.js currentFpsCap）：没到时间就只让 rAF 空转，不更新/不重绘
  const cap = currentFpsCap();
  if (cap > 0) {
    if (PERF.nextRenderAt && now < PERF.nextRenderAt) return;
    const interval = 1000 / cap;
    PERF.nextRenderAt = Math.max(now, PERF.nextRenderAt || 0) + interval;
    if (PERF.nextRenderAt < now - 120) PERF.nextRenderAt = now + interval;
  } else {
    PERF.nextRenderAt = 0;                    // 不限帧：每一帧 rAF 都渲染
  }
  let dt = (now - lastFrameTime) / 1000; lastFrameTime = now;
  dt = Math.min(Math.max(dt, 0.001), 0.075);
  const t = now / 1000;
  renderer.info.reset();
  // 暂停 / 弹窗 / 标签页隐藏时不推进物理
  const modalOpen = !!document.querySelector('.modal.open');
  if (modalOpen && PLAYER.started) {
    // 弹窗打开时保持画面，只更新相机与 UI，不移动
    camera.position.set(PLAYER.x, PLAYER.camY, PLAYER.z);
    camera.rotation.set(PLAYER.pitch, PLAYER.yaw, 0);
    updateEnvironment(dt, t);
    if (typeof updateZoneVisibility === 'function') updateZoneVisibility();
    if (typeof updateItems === 'function') updateItems(dt, t);
    updateFansAndFlags(0, t);
    updateHUD(dt, t);
    renderFrame(dt, t);
    return;
  }
  updatePlayer(dt, t);
  updateEnvironment(dt, t);
  // 爆炸洞的着色器 uniform：只把离镜头最近的 64 个送进去（洞本身全部保留，不会「恢复」）
  if (typeof updateBlastUniforms === 'function') updateBlastUniforms(camera.position);
  if (typeof updateItems === 'function') updateItems(dt, t);
  updateFansAndFlags(dt, t);
  updateAudio(dt);
  updateHUD(dt, t);
  renderFrame(dt, t);
}

function showFatal(err) {
  console.error(err);
  const fatal = $('#fatal'); if (fatal) fatal.classList.add('show');
  const det = $('#fatal-detail'); if (det) det.textContent = String(err && (err.stack || err.message) || err).slice(0, 800);
  const loader = $('#loader'); if (loader) loader.classList.add('done');
}

async function boot() {
  // 文档已经下完（后面的脚本开始执行了）：停掉下载进度跟踪，交给下面的启动进度（10% → 100%）
  if (window.__LOADER_DL__) { try { window.__LOADER_DL__.stop(); } catch (e) { } }
  const q = new URLSearchParams(location.search);
  PLAYER.testMode = q.get('test') === '1' || q.get('nolock') === '1';
  if (q.get('pvp') === '1') GAME.pvp = true;
  GAME.pvpDifficulty = q.get('pvpMode') === 'hard' ? 'hard' : 'easy';
  loadSettings();
  const qQuality = q.get('quality');
  let initialQuality = ['low', 'medium', 'high'].includes(qQuality) ? qQuality : APP_SETTINGS.quality;
  const qSeason = q.get('season'), qWeather = q.get('weather');
  if (SEASONS[qSeason]) ENV.season = qSeason;
  if (WEATHER_PRESETS[qWeather]) ENV.weather = qWeather;
  const qRd = Number(q.get('rd'));
  if ([2, 4, 6, 8, 12].includes(qRd)) APP_SETTINGS.renderDistance = qRd;

  await stage(6, '正在初始化渲染器…');
  initRenderer();
  await nextFrame();
  if (typeof applyRenderDistance === 'function') applyRenderDistance(APP_SETTINGS.renderDistance, false);
  // 没有硬件加速（软件 WebGL）时不再用均衡/电影档：直接流畅 + 低分辨率 + 帧率上限
  if (ENV.softwareGL && !qQuality) { initialQuality = 'low'; ENV.quality = 'low'; }
  await stage(12, '正在生成校园材质与贴图…');
  initTextures();
  await nextFrame();
  initMaterials();
  await stage(22, '正在铺设道路、广场与花坛…');
  buildGround();
  buildEntrance();
  buildEntranceCanopy();
  await stage(30, '正在建造启明楼与天文台…');
  buildFrontShell();
  await nextFrame();
  buildFrontGround();
  await nextFrame();
  buildDestructibleBlocks();
  await stage(44, '正在布置教室、走廊与大厅…');
  buildRearShell();
  buildRearGroundFacade();
  buildLibraryInterior();
  await stage(56, '正在建造行知楼、图书馆、艺术馆与地下体育馆…');
  buildGymShell();
  await nextFrame();
  buildGymInterior();
  await nextFrame();
  buildSkybridge();
  await stage(68, '正在种植燕晗山的树与庭院里的花…');
  buildLandscape();
  await nextFrame();
  buildPeople();
  if (typeof buildPlayground === 'function') { buildPlayground(); await nextFrame(); }
  await stage(80, '正在准备天气、雪地与积水…');
  initWeather();
  await stage(84, '正在合并静态几何体，减少绘制开销…');
  batchStaticScene();
  await stage(85, '正在布置棒球棍、球与王警卫…');
  buildItems();
  await nextFrame();
  buildGuards();
  if (typeof buildGirl === 'function') buildGirl();
  await stage(86, '正在编译着色器…');
  initBlastSystem();
  initPost();
  initUI();
  buildHandModel();
  grantStarterKit();
  setupDebugAPI();
  bindInput();
  bindResize();
  await stage(92, '正在调整光线与镜头…');
  if (typeof applyRenderDistance === 'function') applyRenderDistance(APP_SETTINGS.renderDistance, false);
  applyQuality(initialQuality);
  ENV.quality = initialQuality;
  APP_SETTINGS.quality = initialQuality;
  // URL 指定的初始天气/季节（不弹提示）
  if (qSeason || qWeather) { computeEnvironmentTarget(); }
  applyMode();
  refreshEnvUI();
  // 把初始天气叠加到场景
  snapEnvironment();
  updateEnvironment(0.016, 0);
  if (typeof updateLampCulling === 'function') updateLampCulling(0, true);
  await stage(100, '校园准备好了');
  // 预编译着色器，减少进入时的卡顿
  try {
    renderer.compile(scene, camera);
  } catch (e) { }
  // 给场景一帧
  camera.position.set(2.2, 1.72, 61.0); camera.rotation.set(-0.02, 0.05, 0);
  renderFrame(0.016, 0);
  renderer.info.reset();
  await nextFrame();
  // 显示开场画面
  const loader = $('#loader'); if (loader) loader.classList.add('done');
  const start = $('#start'); if (start) start.classList.remove('hidden');
  applyMode(); refreshEnvUI();
  bootDone = true;
  lastFrameTime = performance.now();
  requestAnimationFrame(gameLoop);
  if (q.get('autostart') === '1' || PLAYER.testMode) {
    setTimeout(() => { if (!PLAYER.started) enterCampus({ test: PLAYER.testMode, pvp: GAME.pvp, difficulty: GAME.pvpDifficulty }); }, 220);
  }
  // 让开发者工具和自动化可读取加载完成状态
  window.__CAMPUS_READY__ = true;
}

window.addEventListener('DOMContentLoaded', () => {
  boot().catch(err => showFatal(err));
});

// 页面切到后台：释放音频；从后台回到前台：软刷新渲染资源（保留全部游戏状态，见 60-post.js softReloadRendering）
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    pageWasHidden = true;
    if (SOUND && SOUND.ctx && SOUND.ctx.state === 'running') { try { SOUND.ctx.suspend(); } catch (e) { } }
    return;
  }
  const returning = pageWasHidden;
  pageWasHidden = false;
  if (SOUND && SOUND.enabled && SOUND.ctx && SOUND.ctx.state === 'suspended') { try { SOUND.ctx.resume(); } catch (e) { } }
  if (returning && bootDone) softReloadRendering('visibility-visible');
});
// 部分手机浏览器从 bfcache 直接恢复页面时不发 visibilitychange，用 pageshow 兜底
window.addEventListener('pageshow', (event) => {
  if (event.persisted && bootDone) softReloadRendering('pageshow');
});
