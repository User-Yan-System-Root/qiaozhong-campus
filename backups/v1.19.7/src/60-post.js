/* ==========================================================================
   60 — 自定义后处理：HDR 场景 → 泛光 → ACES 色调映射 → 暗角与胶片颗粒
   ========================================================================== */
const POST = { ready: false, supported: true, bloom: true, samples: 2, exposure: 1.0, bloomStrength: 0.52 };
/* 回前台软刷新状态：只重置 GPU 资源（纹理/几何缓冲/阴影/后处理 RT），绝不碰任何游戏状态。 */
const SOFT_RELOAD = { count: 0, lastReason: '', lastAt: 0, textures: 0, geometries: 0, shadowPending: false, waitingRestore: false };

function initPost() {
  try {
    if (!renderer.capabilities.isWebGL2) { POST.supported = false; return; }
    POST.quadScene = new THREE.Scene();
    POST.quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    POST.quadGeo = new THREE.PlaneGeometry(2, 2);
    POST.quad = new THREE.Mesh(POST.quadGeo, null);
    POST.quad.frustumCulled = false;
    POST.quadScene.add(POST.quad);

    POST.brightMat = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false, toneMapped: false,
      uniforms: { tScene: { value: null }, uThreshold: { value: 1.05 }, uKnee: { value: 0.45 } },
      vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
      fragmentShader: `varying vec2 vUv; uniform sampler2D tScene; uniform float uThreshold, uKnee;
        void main() {
          vec3 c = texture2D(tScene, vUv).rgb;
          float br = max(c.r, max(c.g, c.b));
          float soft = clamp((br - uThreshold + uKnee) / (2.0 * uKnee), 0.0, 1.0);
          soft = soft * soft * uKnee;
          float contrib = max(soft, br - uThreshold) / max(br, 0.0001);
          gl_FragColor = vec4(c * contrib, 1.0);
        }`
    });
    POST.blurMat = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false, toneMapped: false,
      uniforms: { tInput: { value: null }, uDir: { value: new THREE.Vector2(1, 0) }, uTexel: { value: new THREE.Vector2(1 / 512, 1 / 512) }, uSpread: { value: 1.0 } },
      vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
      fragmentShader: `varying vec2 vUv; uniform sampler2D tInput; uniform vec2 uDir, uTexel; uniform float uSpread;
        void main() {
          vec2 d = uDir * uTexel * uSpread;
          vec3 c = texture2D(tInput, vUv).rgb * 0.227027;
          c += (texture2D(tInput, vUv + d * 1.384615).rgb + texture2D(tInput, vUv - d * 1.384615).rgb) * 0.316216;
          c += (texture2D(tInput, vUv + d * 3.230769).rgb + texture2D(tInput, vUv - d * 3.230769).rgb) * 0.070270;
          gl_FragColor = vec4(c, 1.0);
        }`
    });
    POST.copyMat = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false, toneMapped: false,
      uniforms: { tInput: { value: null } },
      vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
      fragmentShader: `varying vec2 vUv; uniform sampler2D tInput; void main() { gl_FragColor = vec4(texture2D(tInput, vUv).rgb, 1.0); }`
    });
    POST.compositeMat = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false, toneMapped: false,
      uniforms: {
        tScene: { value: null }, tBloomHalf: { value: null }, tBloomQuarter: { value: null },
        uExposure: { value: 1.0 }, uBloomStrength: { value: 0.52 }, uUseBloom: { value: 1.0 },
        uTime: { value: 0 }, uVignette: { value: 0.3 }, uSaturation: { value: 1.06 }, uContrast: { value: 1.035 },
        uResolution: { value: new THREE.Vector2(1, 1) }
      },
      vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
      fragmentShader: `varying vec2 vUv; uniform sampler2D tScene, tBloomHalf, tBloomQuarter;
        uniform float uExposure, uBloomStrength, uUseBloom, uTime, uVignette, uSaturation, uContrast; uniform vec2 uResolution;
        vec3 aces(vec3 x) { const float a = 2.51, b = 0.03, c = 2.43, d = 0.59, e = 0.14; return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0); }
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        void main() {
          vec3 col = texture2D(tScene, vUv).rgb;
          vec3 bloom = texture2D(tBloomHalf, vUv).rgb * 0.62 + texture2D(tBloomQuarter, vUv).rgb * 0.55;
          col += bloom * uBloomStrength * uUseBloom;
          col *= uExposure;
          // ACES 色调映射
          col = aces(col);
          // 轻微对比度与饱和度
          col = (col - 0.5) * uContrast + 0.5;
          float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
          col = mix(vec3(luma), col, uSaturation);
          // 暗角
          vec2 q = vUv - 0.5;
          float vig = smoothstep(0.86, 0.26, length(q * vec2(1.0, 0.86)));
          col *= mix(1.0, vig, uVignette);
          // 极轻微的胶片颗粒
          float grain = (hash(floor(vUv * uResolution) + fract(uTime) * 31.7) - 0.5) * 0.014;
          col += grain;
          // 线性 → sRGB
          col = max(col, vec3(0.0));
          vec3 srgb = mix(col * 12.92, 1.055 * pow(col, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, col));
          gl_FragColor = vec4(clamp(srgb, 0.0, 1.0), 1.0);
        }`
    });

    POST.ready = true;
    createPostTargets();
  } catch (err) {
    console.warn('后处理初始化失败，将使用直接渲染', err);
    POST.supported = false;
  }
}

function createPostTargets() {
  if (!POST.supported) return;
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  const w = Math.max(2, Math.floor(size.x)), h = Math.max(2, Math.floor(size.y));
  // 清理旧 RT
  for (const k of ['rtScene', 'rtBright', 'rtHalfA', 'rtHalfB', 'rtQuarterA', 'rtQuarterB']) {
    if (POST[k]) { try { POST[k].dispose(); } catch (e) { } POST[k] = null; }
  }
  const halfW = Math.max(2, Math.floor(w / 2)), halfH = Math.max(2, Math.floor(h / 2));
  const quarterW = Math.max(2, Math.floor(w / 4)), quarterH = Math.max(2, Math.floor(h / 4));
  const type = renderer.extensions.has('EXT_color_buffer_half_float') || true ? THREE.HalfFloatType : THREE.UnsignedByteType;
  const samples = ENV.quality === 'high' ? 4 : 0;
  POST.rtScene = new THREE.WebGLRenderTarget(w, h, { type, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true, stencilBuffer: false, samples });
  POST.rtBright = new THREE.WebGLRenderTarget(halfW, halfH, { type, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, stencilBuffer: false });
  POST.rtHalfA = new THREE.WebGLRenderTarget(halfW, halfH, { type, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, stencilBuffer: false });
  POST.rtHalfB = new THREE.WebGLRenderTarget(halfW, halfH, { type, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, stencilBuffer: false });
  POST.rtQuarterA = new THREE.WebGLRenderTarget(quarterW, quarterH, { type, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, stencilBuffer: false });
  POST.rtQuarterB = new THREE.WebGLRenderTarget(quarterW, quarterH, { type, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, stencilBuffer: false });
  POST.texelHalf = new THREE.Vector2(1 / halfW, 1 / halfH);
  POST.texelQuarter = new THREE.Vector2(1 / quarterW, 1 / quarterH);
  POST.size = { w, h, halfW, halfH, quarterW, quarterH };
  if (POST.compositeMat) POST.compositeMat.uniforms.uResolution.value.set(w, h);
}

function resizePost() {
  if (!POST.ready || !POST.supported) return;
  createPostTargets();
}

function getPostBloomStrength() {
  const q = ENV.quality;
  if (q === 'low') return 0;
  if (q === 'medium') return 0.42;
  return 0.56;
}

/* 点光源裁剪：只保留离玩家最近的 6 盏室内灯参与着色。
   场景里的点光全部参与前向着色会让每像素多算十几盏灯，是显卡跑满的主因之一；
   远处房间的灯本来就被墙挡住，裁掉几乎看不出差别，还让着色器分支数保持恒定。 */
let lampCullT = 0;
function updateLampCulling(dt, force = false) {
  if (!WORLD.lamps || !WORLD.lamps.length) return;
  lampCullT -= dt;
  if (!force && lampCullT > 0) return;
  lampCullT = 0.35;
  const px = camera.position.x, py = camera.position.y, pz = camera.position.z;
  const zoneOK = (l) => !l.zone || (typeof zoneFlagVisible === 'function' ? zoneFlagVisible(l.zone) : true);
  const arr = WORLD.lamps.filter(zoneOK).map(l => ({ l, d: (l.light.position.x - px) ** 2 + (l.light.position.y - py) ** 2 + (l.light.position.z - pz) ** 2 }));
  arr.sort((a, b) => a.d - b.d);
  const MAX = Math.min(ENV.quality === 'high' ? 4 : 2, arr.length);
  // 真的不显示远处灯：只有附近亮着的灯进入着色器。户外没有灯时点光数量直接为 0，
  // 每个片元都省去整段点光循环（之前把强度设 0 仍会逐像素计算 4 盏灯）。
  const near = arr.filter(a => a.d < 22 * 22);
  for (const l of WORLD.lamps) { l.light.visible = false; l.light.intensity = 0; }
  for (let i = 0; i < MAX && i < near.length; i++) { near[i].l.light.visible = true; near[i].l.light.intensity = near[i].l.base; }
}

/* ------------------------------ 渲染区块（视距） ------------------------------ */
const RD_OPTIONS = [2, 4, 6, 8, 12];
let rdCullT = 0;
/** 按渲染区块距离隐藏远处树冠块与静态单体；更大的合并块由 camera.far 裁掉远处片元 */
function updateRenderDistanceVisibility(force = false) {
  if (typeof ENV === 'undefined' || typeof camera === 'undefined') return;
  const now = performance.now();
  if (!force && now - rdCullT < 180) return;
  rdCullT = now;
  const R = ENV.renderMeters || 96;
  const cx = camera.position.x, cz = camera.position.z;
  if (typeof WORLD !== 'undefined') {
    for (const s of (WORLD.rdStatics || [])) {
      const hide = Math.hypot(s.x - cx, s.z - cz) - s.r > R + 4;
      if (s.o.userData.__rdHide !== hide) { s.o.userData.__rdHide = hide; s.o.visible = hide ? false : s.baseVisible; }
    }
    for (const tc of (WORLD.treeChunks || [])) {
      const c = tc.userData.rdCenter; if (!c) continue;
      const hide = Math.hypot(c.x - cx, c.z - cz) > R + 36;
      if (tc.userData.__rdHide !== hide) { tc.userData.__rdHide = hide; tc.visible = !hide; }
    }
  }
}
function applyRenderDistance(chunks, save = true) {
  let rd = Number(chunks); if (!RD_OPTIONS.includes(rd)) rd = 6;
  ENV.renderChunks = rd; ENV.renderMeters = rd * 16;
  if (typeof APP_SETTINGS !== 'undefined') APP_SETTINGS.renderDistance = rd;
  if (typeof camera !== 'undefined' && camera) {
    camera.far = Math.max(44, ENV.renderMeters + 8);
    camera.updateProjectionMatrix();
  }
  if (typeof updateDistanceFog === 'function') updateDistanceFog(ENV.fogDensity || 0.0026);
  updateRenderDistanceVisibility(true);
  if (typeof updateRenderDistanceUI === 'function') updateRenderDistanceUI();
  if (save && typeof saveSettings === 'function') saveSettings();
}

/* 帧率上限 / 省电：渲染循环按目标帧率出帧，跳过不必要的 rAF 重绘。
   均衡档 45fps、流畅档 30fps；软件 WebGL（没有显卡加速）自动 15fps + 半分辨率 + 流畅档。
   这样浏览器不会每一帧都把 GPU 打到 100%。 */
const PERF = { nextRenderAt: 0, oilFrames: 0, lastFpsAt: 0, lastQuality: 'medium' };
function currentFpsCap() {
  // 用户开关：打开「不限帧」后完全交给 requestAnimationFrame（返回 0 表示不限）
  if (typeof APP_SETTINGS !== 'undefined' && APP_SETTINGS.uncapped) return 0;
  if (typeof ENV !== 'undefined' && ENV.softwareGL) return PLAYER && PLAYER.started ? 15 : 8;
  if (typeof PLAYER === 'undefined' || !PLAYER.started) return 24;
  if (document.querySelector('.modal.open')) return 12;   // 看设置/背包时背景不需要 24fps，进一步省显卡
  return ENV.quality === 'high' ? 60 : ENV.quality === 'medium' ? 45 : 30;
}
function noteRenderedFrame() {
  PERF.oilFrames++;
  const now = performance.now();
  if (!PERF.lastFpsAt) PERF.lastFpsAt = now;
  if (now - PERF.lastFpsAt >= 1000) {
    window.__FPS__ = Math.round(PERF.oilFrames * 1000 / (now - PERF.lastFpsAt));
    PERF.oilFrames = 0; PERF.lastFpsAt = now;
  }
}
let frameNo = 0;
function renderFrame(dt, t) {
  const quality = ENV.quality;
  // 阴影贴图降频：均衡/流畅档每 4 帧更新一次，电影档每 2 帧一次（阴影通道很吃显卡，静态校园几乎看不出差别）
  if (renderer.shadowMap.enabled) {
    renderer.shadowMap.autoUpdate = false;
    if (SOFT_RELOAD.shadowPending) { renderer.shadowMap.needsUpdate = true; SOFT_RELOAD.shadowPending = false; }
    else renderer.shadowMap.needsUpdate = (quality === 'high') ? (frameNo % 2 === 0) : (frameNo % 4 === 0);
    frameNo++;
  }
  // 「均衡」也直接走硬件色调映射：省掉整条 HDR 泛光后处理链（场景 RT + 亮度 + 4 次模糊 + 合成），
  // 这是显卡占用最高的一部分；只有「电影」档保留泛光。
  const usePost = POST.ready && POST.supported && quality === 'high';
  if (!usePost) {
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = ENV.current.exposure || 1.0;
    renderer.setRenderTarget(null);
    renderer.render(scene, camera);
    noteRenderedFrame();
    return;
  }
  // 场景渲染到线性 HDR RT（不做色调映射）
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.setRenderTarget(POST.rtScene);
  renderer.clear();
  renderer.render(scene, camera);
  // 亮度提取
  POST.quad.material = POST.brightMat;
  POST.brightMat.uniforms.tScene.value = POST.rtScene.texture;
  renderer.setRenderTarget(POST.rtBright);
  renderer.render(POST.quadScene, POST.quadCam);
  // 半分辨率模糊 H / V
  POST.quad.material = POST.blurMat;
  POST.blurMat.uniforms.tInput.value = POST.rtBright.texture;
  POST.blurMat.uniforms.uTexel.value.copy(POST.texelHalf); POST.blurMat.uniforms.uDir.value.set(1, 0); POST.blurMat.uniforms.uSpread.value = 1.0;
  renderer.setRenderTarget(POST.rtHalfA); renderer.render(POST.quadScene, POST.quadCam);
  POST.blurMat.uniforms.tInput.value = POST.rtHalfA.texture; POST.blurMat.uniforms.uDir.value.set(0, 1);
  renderer.setRenderTarget(POST.rtHalfB); renderer.render(POST.quadScene, POST.quadCam);
  // 半分辨率再做一次宽模糊
  POST.blurMat.uniforms.tInput.value = POST.rtHalfB.texture; POST.blurMat.uniforms.uDir.value.set(1, 0); POST.blurMat.uniforms.uSpread.value = 2.0;
  renderer.setRenderTarget(POST.rtHalfA); renderer.render(POST.quadScene, POST.quadCam);
  POST.blurMat.uniforms.tInput.value = POST.rtHalfA.texture; POST.blurMat.uniforms.uDir.value.set(0, 1); POST.blurMat.uniforms.uSpread.value = 1.6;
  renderer.setRenderTarget(POST.rtHalfB); renderer.render(POST.quadScene, POST.quadCam);
  // 低分辨率宽泛光（仅电影画质；均衡档直接复用半分辨率泛光，省 3 个全屏通道）
  if (quality === 'high') {
    POST.quad.material = POST.copyMat; POST.copyMat.uniforms.tInput.value = POST.rtHalfB.texture;
    renderer.setRenderTarget(POST.rtQuarterA); renderer.render(POST.quadScene, POST.quadCam);
    POST.quad.material = POST.blurMat;
    POST.blurMat.uniforms.tInput.value = POST.rtQuarterA.texture; POST.blurMat.uniforms.uDir.value.set(1, 0); POST.blurMat.uniforms.uTexel.value.copy(POST.texelQuarter); POST.blurMat.uniforms.uSpread.value = 1.2;
    renderer.setRenderTarget(POST.rtQuarterB); renderer.render(POST.quadScene, POST.quadCam);
    POST.blurMat.uniforms.tInput.value = POST.rtQuarterB.texture; POST.blurMat.uniforms.uDir.value.set(0, 1);
    renderer.setRenderTarget(POST.rtQuarterA); renderer.render(POST.quadScene, POST.quadCam);
  }
  // 合成 → 屏幕
  POST.quad.material = POST.compositeMat;
  const u = POST.compositeMat.uniforms;
  u.tScene.value = POST.rtScene.texture; u.tBloomHalf.value = POST.rtHalfB.texture; u.tBloomQuarter.value = (quality === 'high' ? POST.rtQuarterA.texture : POST.rtHalfB.texture);
  u.uExposure.value = ENV.current.exposure || 1.0; u.uBloomStrength.value = POST.bloomStrength !== undefined ? POST.bloomStrength : getPostBloomStrength();
  u.uUseBloom.value = 1.0; u.uTime.value = t || 0; u.uVignette.value = 0.3; u.uSaturation.value = 1.03; u.uContrast.value = 1.03;
  renderer.setRenderTarget(null);
  renderer.clear();
  renderer.render(POST.quadScene, POST.quadCam);
  noteRenderedFrame();
}

/* ------------------------------ 画质设置 ------------------------------ */
/** 动态分辨率：帧率不足时自动降低渲染像素比，稳定后再慢慢恢复 */
const ADAPT = { scale: (typeof ENV !== 'undefined' && ENV.softwareGL) ? 0.45 : 1, lastCheck: 0, lowCount: 0, highCount: 0 };

function basePixelRatio(level) {
  const dpr = window.devicePixelRatio || 1;
  // 触屏设备屏幕小、GPU 受限：同档画质下把像素比压一档，观感几乎不变但帧率明显更稳
  const touch = typeof PLAYER !== 'undefined' && PLAYER.mode === 'mobile';
  const cap = level === 'high' ? (touch ? 1.5 : 2) : level === 'medium' ? 1 : 1;
  return Math.min(dpr, cap);
}
function applyRenderScale() {
  const level = ENV.quality;
  const vw = (typeof viewSize === 'function') ? viewSize() : { w: window.innerWidth, h: window.innerHeight };
  renderer.setPixelRatio(Math.max(0.5, basePixelRatio(level) * ADAPT.scale));
  renderer.setSize(vw.w, vw.h, false);
  camera.aspect = vw.w / vw.h; camera.updateProjectionMatrix();
  if (POST.ready) createPostTargets();
}
function updateAdaptiveQuality(now) {
  if (!PLAYER.started || PLAYER.testMode || PLAYER.paused || GAME.over) { ADAPT.lastCheck = now; ADAPT.lowCount = 0; ADAPT.highCount = 0; return; }
  if (document.querySelector('.modal.open') || document.body.classList.contains('photo-mode')) return;
  if (now - ADAPT.lastCheck < 1200) return;
  ADAPT.lastCheck = now;
  const fps = window.__FPS__ || 0; if (!fps) return;
  if (ENV.softwareGL) return;                    // 软件渲染已经锁 15fps + 0.5 倍分辨率，不再继续降
  const cap = currentFpsCap();
  if (!cap) return;                             // 不限帧时不做自适应降分辨率
  const lowT = Math.min(46, cap * 0.8), highT = cap * 0.95;
  if (fps < lowT) {
    ADAPT.highCount = 0; ADAPT.lowCount++;
    if (ADAPT.lowCount >= 2 && ADAPT.scale > 0.55) {
      ADAPT.scale = Math.max(0.55, ADAPT.scale - 0.12); ADAPT.lowCount = 0;
      applyRenderScale();
    } else if (ADAPT.lowCount >= 4 && ADAPT.scale <= 0.56 && ENV.quality !== 'low') {
      // 分辨率已经降到最低仍不流畅：自动切到「流畅」（关泛光与阴影），避免显卡一直跑满
      ADAPT.scale = 1; ADAPT.lowCount = 0;
      applyQuality('low'); APP_SETTINGS.quality = 'low'; saveSettings();
    }
  } else if (fps > highT) {
    ADAPT.lowCount = 0; ADAPT.highCount++;
    if (ADAPT.highCount >= 6 && ADAPT.scale < 1) {
      ADAPT.scale = Math.min(1, ADAPT.scale + 0.05); ADAPT.highCount = 0;
      applyRenderScale();
    }
  } else { ADAPT.lowCount = 0; ADAPT.highCount = 0; }
}

function applyQuality(level) {
  if (!['low', 'medium', 'high'].includes(level)) level = 'medium';
  if (ENV.softwareGL) level = 'low';          // 软件 WebGL：始终用流畅档（省电模式）
  ENV.quality = level;
  renderer.setPixelRatio(Math.max(0.5, basePixelRatio(level) * ADAPT.scale));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix();
  if (ENV.sun) {
    ENV.sun.castShadow = level !== 'low';
    const size = level === 'high' ? 2048 : level === 'medium' ? 1024 : 512;
    if (ENV.sun.shadow.mapSize.x !== size) {
      ENV.sun.shadow.mapSize.set(size, size);
      if (ENV.sun.shadow.map) { ENV.sun.shadow.map.dispose(); ENV.sun.shadow.map = null; }
    }
  }
  POST.bloomStrength = getPostBloomStrength();
  if (POST.ready) createPostTargets();
  if (typeof updateQualityUI === 'function') updateQualityUI();
  window.__RENDER_SCALE__ = +(basePixelRatio(level) * ADAPT.scale).toFixed(2);
}

/* ------------------------------ 回前台软刷新（v1.19.7） ------------------------------ */
/**
 * 手机切到别的应用一段时间后，浏览器可能回收/损坏 WebGL 的 GPU 纹理或缓冲区（页面没崩、上下文也可能没报 lost）。
 * 现象：墙面、地面这些贴了图的材质变黑，纯色材质（树、花、人物）还正常。
 * 这里把场景里仍在使用的 CanvasTexture 全部标记重新上传、几何属性重新上传、阴影贴图重建、后处理 RT 重建，并立刻重绘一帧。
 * 只动渲染资源；玩家坐标/视角、背包、已放方块、物品实体、天气和所有游戏进度完全保留。
 */
function softReloadRendering(reason = 'resume') {
  if (typeof bootDone === 'undefined' || !bootDone || !renderer || !scene || !camera) return null;
  const gl = renderer.getContext();
  if (gl.isContextLost()) {
    // 等浏览器把 WebGL 上下文恢复（Three.js 自己的 restored 监听先跑），再重传所有资源
    if (!SOFT_RELOAD.waitingRestore) {
      SOFT_RELOAD.waitingRestore = true;
      canvas.addEventListener('webglcontextrestored', () => {
        SOFT_RELOAD.waitingRestore = false;
        if (!document.hidden) softReloadRendering('context-restored');
      }, { once: true });
    }
    return { deferred: true, reason };
  }
  const textures = new Set(), materials = new Set(), geometries = new Set();
  const markTexture = (t) => {
    if (!t || !t.isTexture || t.isRenderTargetTexture || textures.has(t)) return;
    textures.add(t); t.needsUpdate = true;
  };
  const markMaterial = (m) => {
    if (!m || materials.has(m)) return;
    materials.add(m);
    for (const key of Object.keys(m)) {
      if (key === 'uniforms' || key === 'userData' || key === 'defines') continue;
      let v; try { v = m[key]; } catch (e) { continue; }
      if (v && v.isTexture) markTexture(v);
    }
    if (m.uniforms) for (const u of Object.values(m.uniforms)) {
      const v = u && u.value;
      if (v && v.isTexture) markTexture(v);
      else if (Array.isArray(v)) for (const item of v) if (item && item.isTexture) markTexture(item);
    }
  };
  const markAttribute = (a) => {
    if (!a) return;
    if (a.isBufferAttribute) a.needsUpdate = true;
    else if (a.isInterleavedBufferAttribute && a.data) a.data.needsUpdate = true;
  };
  const markGeometry = (g) => {
    if (!g || geometries.has(g)) return;
    geometries.add(g);
    for (const a of Object.values(g.attributes || {})) markAttribute(a);
    markAttribute(g.index);
    for (const list of Object.values(g.morphAttributes || {})) for (const a of list) markAttribute(a);
  };
  scene.traverse(o => {
    if (o.geometry) markGeometry(o.geometry);
    if (o.isInstancedMesh) { markAttribute(o.instanceMatrix); if (o.instanceColor) markAttribute(o.instanceColor); }
    if (o.material) { if (Array.isArray(o.material)) o.material.forEach(markMaterial); else markMaterial(o.material); }
  });
  if (scene.background && scene.background.isTexture) markTexture(scene.background);
  for (const t of [TEX, ITEM_TEX, GUARD_LABEL_TEX]) {   // 物品/警卫标签等按需创建的缓存纹理也一起标记（存在的才传）
    if (!t) continue;
    for (const v of Object.values(t)) if (v && v.isTexture) markTexture(v);
  }

  // 阴影贴图：丢弃旧的 GPU 目标，下一帧必定重新渲染一次（否则均衡/流畅档还要等最多 4 帧）
  let shadows = 0;
  scene.traverse(o => {
    if (!o.isLight || !o.shadow) return;
    const s = o.shadow;
    for (const key of ['map', 'mapPass']) if (s[key]) { try { s[key].dispose(); } catch (e) { } s[key] = null; shadows++; }
  });
  SOFT_RELOAD.shadowPending = true;
  frameNo = 0;

  // 后处理 RT（电影档）同样重建；均衡/流畅档不走后处理，但重建也不影响画面
  if (POST.ready && POST.supported) createPostTargets();
  try { if (renderer.renderLists && renderer.renderLists.dispose) renderer.renderLists.dispose(); } catch (e) { }
  try { renderer.resetState(); } catch (e) { }
  if (!ENV.cheapMats && SKY.envRT && typeof refreshEnvironment === 'function') { try { refreshEnvironment(); } catch (e) { } }

  // 重传 + 立即重绘一帧，让回到前台的画面马上恢复；之后游戏循环照常继续，不重置任何状态
  renderFrame(0, performance.now() / 1000);
  SOFT_RELOAD.count++; SOFT_RELOAD.lastReason = reason; SOFT_RELOAD.lastAt = Date.now();
  SOFT_RELOAD.textures = textures.size; SOFT_RELOAD.geometries = geometries.size;
  return { textures: textures.size, geometries: geometries.size, materials: materials.size, shadows, reason };
}

/* ------------------------------ 截图 ------------------------------ */
function saveScreenshot() {
  try {
    renderFrame(0, performance.now() / 1000);
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    const now = new Date();
    const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}-${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}${String(now.getSeconds()).padStart(2, '0')}`;
    a.href = url; a.download = `侨中校园-${PLAYER.placeName.replace(/[\\/:*?"<>| ]/g, '')}-${stamp}.png`;
    document.body.appendChild(a); a.click(); a.remove();
  } catch (err) {
  }
}
