/* ==========================================================================
   37 — 季节 · 天气 · 光照 · 雪地脚印 · 积水飞溅 · 降水与雷电
   ========================================================================== */

const SEASONS = {
  spring: {
    name: '春', label: '春天', top: 0x5b9fe0, horizon: 0xd8ebe8, haze: 0xdbe9e2, ground: 0x586f54,
    sunColor: 0xfff1cf, sunDir: new THREE.Vector3(-0.35, 0.68, 0.52).normalize(), sunIntensity: 2.45,
    hemiSky: 0xb9d9ee, hemiGround: 0x52663f, hemiIntensity: 0.78, fog: 0.0022, exposure: 0.98,
    grass: 0xc3d4b1, leaf: {
      camphor: 0x6d9a4e, ginkgo: 0x83aa56, maple: 0x7fa856, blossom: 0xef9fb7, ficus: 0x5d9148,
      forest: 0x487a42, forestLight: 0x678f4d, hedge: 0x63934a, topiary: 0x6f9b51, palm: 0x4b8447, bamboo: 0x6c9a4e
    }
  },
  summer: {
    name: '夏', label: '夏天', top: 0x3d8bdc, horizon: 0xd2e9f2, haze: 0xd7e8ed, ground: 0x475f42,
    sunColor: 0xfff5dc, sunDir: new THREE.Vector3(-0.18, 0.86, 0.32).normalize(), sunIntensity: 2.7,
    hemiSky: 0xb4d9f3, hemiGround: 0x48603a, hemiIntensity: 0.8, fog: 0.0027, exposure: 0.97,
    grass: 0xb7ccaa, leaf: {
      camphor: 0x47763a, ginkgo: 0x557f3e, maple: 0x527d3e, blossom: 0x4b7440, ficus: 0x3b6837,
      forest: 0x305a36, forestLight: 0x4a7040, hedge: 0x4c7640, topiary: 0x527b42, palm: 0x44753e, bamboo: 0x558146
    }
  },
  autumn: {
    name: '秋', label: '秋天', top: 0x578bc4, horizon: 0xf0dcc2, haze: 0xe3d5c0, ground: 0x6a6247,
    sunColor: 0xffd7a0, sunDir: new THREE.Vector3(0.48, 0.52, 0.44).normalize(), sunIntensity: 2.35,
    hemiSky: 0xc9d6dd, hemiGround: 0x5b5639, hemiIntensity: 0.74, fog: 0.0026, exposure: 0.99,
    grass: 0xc9c1a4, leaf: {
      camphor: 0x57753a, ginkgo: 0xdbaa31, maple: 0xc45529, blossom: 0xc9894f, ficus: 0x476936,
      forest: 0x475c34, forestLight: 0x727f42, hedge: 0x6f8041, topiary: 0x687a40, palm: 0x487442, bamboo: 0x748443
    }
  },
  winter: {
    name: '冬', label: '冬天', top: 0x7c99ba, horizon: 0xe0ebef, haze: 0xe0e9eb, ground: 0x596764,
    sunColor: 0xf2eee0, sunDir: new THREE.Vector3(-0.62, 0.34, 0.48).normalize(), sunIntensity: 1.95,
    hemiSky: 0xc4d7e2, hemiGround: 0x4e5b52, hemiIntensity: 0.76, fog: 0.0031, exposure: 1.0,
    grass: 0xb9c4bc, leaf: {
      camphor: 0x486b4b, ginkgo: 0x8f8143, maple: 0x7d5844, blossom: 0x6c7f73, ficus: 0x3e6449,
      forest: 0x38553f, forestLight: 0x55704e, hedge: 0x52694c, topiary: 0x5b714f, palm: 0x447056, bamboo: 0x58764d
    }
  }
};

const WEATHER_PRESETS = {
  sunny: {
    name: '晴天', label: '晴天', icon: 'i-sun', desc: '阳光正好，适合在校园里走走',
    mix: 0.0, cloud: 0.44, fogMul: 1.0, sunMul: 1.0, hemiMul: 1.0, exposureMul: 1.0,
    wet: 0, rain: 0, snow: 0, hail: 0, freeze: 0, puddle: 0, snowTarget: 0, iceTarget: 0,
    windowLights: 0.0, wind: 0.25
  },
  rain: {
    name: '下雨', label: '下雨', icon: 'i-rain', desc: '雨落在叶面上，路面上的积水映着天光',
    mix: 0.82, cloud: 0.92, fogMul: 3.4, sunMul: 0.18, hemiMul: 0.76, exposureMul: 0.9,
    wet: 1, rain: 1, snow: 0, hail: 0, freeze: 0, puddle: 1, snowTarget: 0, iceTarget: 0,
    windowLights: 0.62, wind: 0.58,
    top: 0x33414e, horizon: 0x77858d, haze: 0x879398, sun: 0xbfcbd2, cloudTint: 0x93a0a9, cloudShade: 0x46525c, hemiSky: 0x8398a7, ground: 0x37423a
  },
  snow: {
    name: '下雪', label: '下雪', icon: 'i-snow', desc: '雪落在燕晗山与屋顶，脚印会在雪地里停留一会儿',
    mix: 0.55, cloud: 0.88, fogMul: 3.8, sunMul: 0.3, hemiMul: 0.95, exposureMul: 1.03,
    wet: 0.15, rain: 0, snow: 1, hail: 0, freeze: 0, puddle: 0, snowTarget: 1, iceTarget: 0,
    windowLights: 0.68, wind: 0.3,
    top: 0x8b9da9, horizon: 0xdbe4e8, haze: 0xe3e9eb, sun: 0xf1f3f1, cloudTint: 0xe4ebef, cloudShade: 0x9baab2, hemiSky: 0xc3d4de, ground: 0x59635d
  },
  hail: {
    name: '冰雹', label: '冰雹', icon: 'i-hail', desc: '冰粒砸在广场上，雷声滚过山麓',
    mix: 0.93, cloud: 0.99, fogMul: 3.8, sunMul: 0.13, hemiMul: 0.62, exposureMul: 0.85,
    wet: 0.65, rain: 0.2, snow: 0, hail: 1, freeze: 0, puddle: 0.8, snowTarget: 0.22, iceTarget: 0,
    windowLights: 0.95, wind: 0.95, lightning: true,
    top: 0x232d39, horizon: 0x4d5a65, haze: 0x606d77, sun: 0xaebac3, cloudTint: 0x7b8791, cloudShade: 0x2d3741, hemiSky: 0x5f7382, ground: 0x28322b
  },
  freezing: {
    name: '冻雨', label: '冻雨', icon: 'i-freezing', desc: '雨在落地前结成了冰，路面像一层薄薄的玻璃',
    mix: 0.72, cloud: 0.91, fogMul: 3.5, sunMul: 0.2, hemiMul: 0.76, exposureMul: 0.94,
    wet: 1, rain: 0.45, snow: 0, hail: 0, freeze: 1, puddle: 0.9, snowTarget: 0.08, iceTarget: 1,
    windowLights: 0.78, wind: 0.48,
    top: 0x657682, horizon: 0xaebbc1, haze: 0xbac5c9, sun: 0xd3dcdf, cloudTint: 0xbac7cc, cloudShade: 0x6c7c86, hemiSky: 0xa5b8c3, ground: 0x46524b
  }
};

const ENV = {
  season: 'summer', weather: 'sunny', quality: 'medium',
  current: {}, target: {},
  snowAccum: 0, iceAccum: 0, wetness: 0, puddleLevel: 0,
  sunDir: new THREE.Vector3(-0.18, 0.86, 0.32).normalize(),
  targetSunDir: new THREE.Vector3(-0.18, 0.86, 0.32).normalize(),
  time: 0, transition: 0, lightningFlash: 0, nextLightning: 0,
  ready: false, onChange: null, footprints: [], footprintIndex: 0,
  audio: null
};

function envColor(out, a, b, t) { return out.copy(a).lerp(b, t); }
function hexColor(h) { return new THREE.Color(h); }

function initWeather() {
  // 光照
  ENV.sun = new THREE.DirectionalLight(0xfff0d8, 2.8);
  ENV.sun.castShadow = true;
  ENV.sun.shadow.mapSize.set(2048, 2048);
  ENV.sun.shadow.camera.left = -72; ENV.sun.shadow.camera.right = 72;
  ENV.sun.shadow.camera.top = 72; ENV.sun.shadow.camera.bottom = -72;
  ENV.sun.shadow.camera.near = 5; ENV.sun.shadow.camera.far = 260;
  ENV.sun.shadow.bias = -0.00035; ENV.sun.shadow.normalBias = 0.035;
  ENV.sun.target.position.set(-2, 0, 18);
  scene.add(ENV.sun); scene.add(ENV.sun.target);
  ENV.hemi = new THREE.HemisphereLight(0xb4d9f3, 0x48603a, 0.95);
  scene.add(ENV.hemi);
  ENV.ambient = new THREE.AmbientLight(0xdde8e5, 0.16);
  scene.add(ENV.ambient);

  // 目标与当前参数容器
  ENV.current.top = new THREE.Color(); ENV.current.horizon = new THREE.Color(); ENV.current.haze = new THREE.Color();
  ENV.current.ground = new THREE.Color(); ENV.current.sunColor = new THREE.Color(); ENV.current.cloudTint = new THREE.Color();
  ENV.current.cloudShade = new THREE.Color(); ENV.current.hemiSky = new THREE.Color(); ENV.current.groundHemi = new THREE.Color();
  ENV.target.top = new THREE.Color(); ENV.target.horizon = new THREE.Color(); ENV.target.haze = new THREE.Color();
  ENV.target.ground = new THREE.Color(); ENV.target.sunColor = new THREE.Color(); ENV.target.cloudTint = new THREE.Color();
  ENV.target.cloudShade = new THREE.Color(); ENV.target.hemiSky = new THREE.Color(); ENV.target.groundHemi = new THREE.Color();
  for (const k of ['cloud', 'fog', 'sunIntensity', 'hemiIntensity', 'exposure', 'wet', 'rain', 'snow', 'hail', 'freeze', 'puddle', 'snowTarget', 'iceTarget', 'windowLights', 'wind']) {
    ENV.current[k] = 0; ENV.target[k] = 0;
  }
  computeEnvironmentTarget();
  snapEnvironment();
  buildWeatherEffects();
  ENV.ready = true;
  updateEnvironment(0.016, 0);
}

function computeEnvironmentTarget() {
  const s = SEASONS[ENV.season], w = WEATHER_PRESETS[ENV.weather];
  const t = ENV.target;
  if (w.top !== undefined) {
    envColor(t.top, hexColor(s.top), hexColor(w.top), w.mix);
    envColor(t.horizon, hexColor(s.horizon), hexColor(w.horizon), w.mix);
    envColor(t.haze, hexColor(s.haze), hexColor(w.haze), w.mix);
    envColor(t.ground, hexColor(s.ground), hexColor(w.ground), w.mix);
    envColor(t.sunColor, hexColor(s.sunColor), hexColor(w.sun), w.mix * 0.8);
    envColor(t.cloudTint, hexColor(0xffffff), hexColor(w.cloudTint), w.mix);
    envColor(t.cloudShade, hexColor(0x9ba9b8), hexColor(w.cloudShade), w.mix);
    envColor(t.hemiSky, hexColor(s.hemiSky), hexColor(w.hemiSky), w.mix);
    envColor(t.groundHemi, hexColor(s.hemiGround), hexColor(w.ground), w.mix);
  } else {
    t.top.copy(hexColor(s.top)); t.horizon.copy(hexColor(s.horizon)); t.haze.copy(hexColor(s.haze));
    t.ground.copy(hexColor(s.ground)); t.sunColor.copy(hexColor(s.sunColor));
    t.cloudTint.setHex(0xffffff); t.cloudShade.setHex(0x9ba9b8);
    t.hemiSky.copy(hexColor(s.hemiSky)); t.groundHemi.copy(hexColor(s.hemiGround));
  }
  t.cloud = w.cloud;
  t.fog = s.fog * w.fogMul;
  t.sunIntensity = s.sunIntensity * w.sunMul;
  t.hemiIntensity = s.hemiIntensity * w.hemiMul;
  t.exposure = s.exposure * w.exposureMul;
  t.wet = w.wet; t.rain = w.rain; t.snow = w.snow; t.hail = w.hail; t.freeze = w.freeze; t.puddle = w.puddle;
  t.snowTarget = w.snowTarget; t.iceTarget = w.iceTarget;
  t.windowLights = w.windowLights; t.wind = w.wind;
  ENV.targetSunDir.copy(s.sunDir);
  if (w.name === '下雪') ENV.targetSunDir.y = 0.5;
  if (w.name === '冰雹') ENV.targetSunDir.y = 0.45;
}

function snapEnvironment() {
  const c = ENV.current, t = ENV.target;
  for (const k of ['top', 'horizon', 'haze', 'ground', 'sunColor', 'cloudTint', 'cloudShade', 'hemiSky', 'groundHemi']) c[k].copy(t[k]);
  for (const k of ['cloud', 'fog', 'sunIntensity', 'hemiIntensity', 'exposure', 'wet', 'rain', 'snow', 'hail', 'freeze', 'puddle', 'snowTarget', 'iceTarget', 'windowLights', 'wind']) c[k] = t[k];
  ENV.sunDir.copy(ENV.targetSunDir);
  ENV.snowAccum = 0; ENV.iceAccum = 0; ENV.wetness = t.wet; ENV.puddleLevel = t.puddle;
}

function setSeason(key, opts = {}) {
  if (!SEASONS[key]) return;
  ENV.season = key;
  computeEnvironmentTarget();
  applySeasonToVegetation(true);
  if (!opts.silent) {
    if (ENV.onChange) ENV.onChange();
  }
}

function setWeather(key, opts = {}) {
  if (!WEATHER_PRESETS[key]) return;
  ENV.weather = key;
  computeEnvironmentTarget();
  ENV.nextLightning = ENV.time + rand(5, 12);
  if (!opts.silent) {
    if (ENV.onChange) ENV.onChange();
  }
}

function updateEnvironment(dt, t) {
  if (!ENV.ready) return;
  ENV.time = t;
  const c = ENV.current, tg = ENV.target;
  const k = 1 - Math.exp(-2.25 * dt);
  // 平滑颜色
  for (const key of ['top', 'horizon', 'haze', 'ground', 'sunColor', 'cloudTint', 'cloudShade', 'hemiSky', 'groundHemi']) c[key].lerp(tg[key], k);
  for (const key of ['cloud', 'fog', 'sunIntensity', 'hemiIntensity', 'exposure', 'wet', 'rain', 'snow', 'hail', 'freeze', 'puddle', 'windowLights', 'wind']) c[key] += (tg[key] - c[key]) * k;
  ENV.sunDir.lerp(ENV.targetSunDir, k).normalize();

  // 积雪 / 结冰 / 湿度累积
  const snowTarget = tg.snowTarget || 0;
  if (snowTarget > ENV.snowAccum) ENV.snowAccum = Math.min(snowTarget, ENV.snowAccum + dt * (snowTarget >= 1 ? 0.17 : 0.12));
  else {
    // 下雨 / 冻雨会加速融雪，避免「雪地上正下大雨」的违和感
    const meltRate = 0.055 + c.rain * 0.16 + c.freeze * 0.05;
    ENV.snowAccum = Math.max(snowTarget, ENV.snowAccum - dt * meltRate);
  }
  const iceTarget = tg.iceTarget || 0;
  ENV.iceAccum = damp(ENV.iceAccum, iceTarget, 0.16, dt);
  ENV.wetness = damp(ENV.wetness, c.wet, 0.9, dt);
  ENV.puddleLevel = damp(ENV.puddleLevel, tg.puddle, 1.1, dt);

  // 天空
  const sunDir = ENV.sunDir;
  applySkyColors(c.top, c.horizon, c.haze, c.ground, sunDir, c.sunColor, c.cloud, c.cloudTint, c.cloudShade, 1.0 - c.cloud * 0.55);
  SKY.uniforms.uTime.value = t;
  SKY.mesh.position.copy(camera.position);
  // 太阳光晕跟着渲染距离收缩，避免被 camera.far 裁掉；视直径保持不变
  const glowD = Math.min(420, Math.max(30, (camera.far || 800) * 0.86));
  SKY.glow.position.copy(camera.position).addScaledVector(sunDir, glowD);
  SKY.glow.scale.setScalar((90 + (1 - c.cloud) * 70) * (glowD / 420));
  SKY.glowMat.opacity = clamp((1 - c.cloud * 1.2) * 0.8, 0, 0.8) * (sunDir.y > 0 ? 1 : 0);
  SKY.glow.visible = sunDir.y > -0.02 && c.cloud < 0.9;
  // 环境反射（节流）
  if (ENV.lastEnvRefresh === undefined) ENV.lastEnvRefresh = 0;
  if (t - ENV.lastEnvRefresh > 2.2 && ENV.quality !== 'low') {
    ENV.lastEnvRefresh = t;
    refreshEnvironment();
  }
  // 太阳
  const sunPos = new THREE.Vector3().copy(sunDir).multiplyScalar(95).add(new THREE.Vector3(-2, 0, 18));
  ENV.sun.position.copy(sunPos);
  ENV.sun.target.position.set(-2, 0, 18);
  const flash = ENV.lightningFlash;
  ENV.sun.intensity = c.sunIntensity + flash * 2.4;
  ENV.sun.color.copy(c.sunColor);
  ENV.hemi.color.copy(c.hemiSky);
  ENV.hemi.groundColor.copy(c.groundHemi);
  ENV.hemi.intensity = c.hemiIntensity + flash * 0.6;
  ENV.ambient.intensity = 0.13 + c.cloud * 0.06;
  ENV.sun.castShadow = ENV.quality !== 'low' ? true : false;
  scene.fog.color.copy(c.haze);
  ENV.fogDensity = c.fog;
  if (typeof updateDistanceFog === 'function') updateDistanceFog(c.fog);
  else if (scene.fog.isFogExp2) scene.fog.density = c.fog;
  renderer.toneMappingExposure = c.exposure;
  SKY.uniforms.uFlash.value = flash * 0.8;
  ENV.lightningFlash = Math.max(0, flash - dt * 3.6);

  // 植被季相
  applySeasonToVegetation(false, dt);
  // 材质天气响应
  applyWeatherMaterials(t, dt);
  // 粒子与脚印
  updatePrecipitation(dt, t);
  updateFootprints(dt);
  updateSplashes(dt);
  // 闪电
  if (WEATHER_PRESETS[ENV.weather].lightning || ENV.weather === 'rain') {
    if (t > ENV.nextLightning && flash < 0.05) {
      ENV.lightningFlash = 1.0; ENV.nextLightning = t + rand(8, 20);
      if (SOUND && SOUND.enabled) triggerThunder(0.9);
    }
  }
}

/* ------------------------------ 材质天气响应 ------------------------------ */
let lastWetApplied = -1;
function applyWeatherMaterials(t, dt) {
  const w = ENV.wetness, snow = ENV.snowAccum, ice = ENV.iceAccum;
  MAT.paver.roughness = lerp(0.82, 0.22, Math.min(1, w * 1.1));
  MAT.paver.envMapIntensity = lerp(0.45, 1.15, w);
  MAT.paver.color.setRGB(1 - w * 0.2, 1 - w * 0.2, 1 - w * 0.18);
  MAT.asphalt.roughness = lerp(0.93, 0.18, w);
  MAT.asphalt.envMapIntensity = lerp(0.35, 1.0, w);
  MAT.asphalt.color.setRGB(1 - w * 0.28, 1 - w * 0.28, 1 - w * 0.26);
  MAT.floorTile.roughness = lerp(0.32, 0.2, w);
  MAT.roof.roughness = lerp(0.9, 0.65, w);
  MAT.plazaWet = MAT.paver;
  MAT.puddle.opacity = clamp(ENV.puddleLevel * 0.72 + ice * 0.15, 0, 0.88);
  MAT.puddle.roughness = lerp(0.025, 0.015, ice);
  MAT.glassUpper.emissiveIntensity = ENV.current.windowLights;
  MAT.glassUpper.color.setRGB(0.13 - w * 0.03, 0.23 - w * 0.03, 0.29 - w * 0.02);
  MAT.glassGround.opacity = lerp(0.22, 0.35, w);
  // 雪覆盖
  MAT.snow.opacity = snow * 0.94;
  MAT.snowSolid.opacity = snow * 0.96;
  if (WORLD.snowCapMat) WORLD.snowCapMat.opacity = snow * 0.9;
  MAT.ice.opacity = ice * 0.28;
  MAT.iceSolid.opacity = ice * 0.85;
  if (snow > 0.01) {
    const light = 0.82 + 0.18 * snow;
    MAT.snow.color.setRGB(light, light, light + 0.025);
  }
  for (const m of WORLD.snowCaps) m.visible = snow > 0.015;
  for (const m of WORLD.iceMeshes) m.visible = ice > 0.02;
  // 雪 / 冰覆盖时草地变浅
  if (ENV.season === 'winter') MAT.grass.color.setHex(0x7a8570).lerp(new THREE.Color(0xffffff), snow * 0.35);
  // 水波
  if (MAT.water.normalMap) {
    MAT.water.normalMap.offset.x = (t * 0.012) % 1;
    MAT.water.normalMap.offset.y = (t * 0.008) % 1;
  }
  // 湿滑：给玩家系统一个标志
  ENV.slippery = ice > 0.35 || w > 0.9;
}

/* ------------------------------ 季节植被 ------------------------------ */
const currentLeafTargets = {};
function applySeasonToVegetation(instant = false, dt = 0.016) {
  const s = SEASONS[ENV.season];
  const lerpRate = instant ? 1 : 1 - Math.exp(-1.2 * dt);
  for (const [name, hex] of Object.entries(s.leaf)) {
    const mat = getLeafMaterial(name);
    if (!mat) continue;
    if (!mat.userData || !mat.userData.baseLeaf) {
      mat.userData = mat.userData || {};
      mat.userData.baseLeaf = mat.color.clone();
    }
    mat.userData.baseLeaf.lerp(hexColor(hex), lerpRate);
    // 雪把叶子压成冷白
    mat.color.copy(mat.userData.baseLeaf).lerp(new THREE.Color(0xdfe9ef), ENV.snowAccum * 0.5 + ENV.iceAccum * 0.15);
  }
  // 各类树冠的实例材质（按树种克隆）同步季相
  if (typeof TREE_POOL !== 'undefined') {
    for (const [name, sp] of Object.entries(TREE_POOL.species)) {
      if (!sp.mesh) continue;
      const mat = sp.mesh.material;
      const baseName = name === 'ficus' ? 'camphor' : name;
      const hex = s.leaf[baseName] || s.leaf.camphor;
      mat.userData = mat.userData || {};
      if (!mat.userData.baseLeaf) mat.userData.baseLeaf = mat.color.clone();
      mat.userData.baseLeaf.lerp(hexColor(hex), lerpRate);
      mat.color.copy(mat.userData.baseLeaf).lerp(new THREE.Color(0xdfe9ef), ENV.snowAccum * 0.5 + ENV.iceAccum * 0.15);
    }
  }
  // 草地
  const grassColor = hexColor(s.grass);
  MAT.grass.color.lerp(grassColor, lerpRate);
  MAT.grassPlain.color.lerp(grassColor, lerpRate);
  if (WORLD.grassTiles && WORLD.grassTiles.mesh) WORLD.grassTiles.mesh.material.color.lerp(grassColor, lerpRate);
}
function getLeafMaterial(name) {
  const map = {
    camphor: MAT.leafCamphor, ginkgo: MAT.leafGinkgo, maple: MAT.leafMaple, blossom: MAT.leafBlossom,
    ficus: MAT.leafForestDepth || MAT.leafCamphor, forest: MAT.leafForest, forestLight: MAT.leafForestLight,
    hedge: MAT.leafHedge, topiary: MAT.leafTopiary, palm: MAT.leafPalm, bamboo: MAT.leafBamboo
  };
  return map[name];
}

/* ------------------------------ 天气特效场景 ------------------------------ */
function buildWeatherEffects() {
  buildSnowCover();
  buildPuddles();
  buildRain();
  buildSnowfall();
  buildHail();
  buildSplashPoints();
  buildSeasonParticles();
  buildIcicles();
  if (!ENV.footprintPool) buildFootprints();
}

function buildSnowCover() {
  // 室外地面雪盖（西端地下楼梯间洞口不覆盖）
  {
    const sx0 = -68, sx1 = 64, sz0 = -44, sz1 = 82;
    const sh = new THREE.Shape(); sh.moveTo(sx0, -sz0); sh.lineTo(sx1, -sz0); sh.lineTo(sx1, -sz1); sh.lineTo(sx0, -sz1); sh.closePath();
    const hole = new THREE.Path(); hole.moveTo(-36.42, -12.9); hole.lineTo(-36.42, -15.42); hole.lineTo(-28.58, -15.42); hole.lineTo(-28.58, -12.9); hole.closePath();
    sh.holes.push(hole);
    const g = new THREE.ShapeGeometry(sh); g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) - sx0) / (sx1 - sx0) * 22, (pos.getZ(i) - sz0) / (sz1 - sz0) * 21);
    const groundSnow = new THREE.Mesh(g, MAT.snow);
    groundSnow.receiveShadow = true; groundSnow.renderOrder = 1;
    scene.add(groundSnow); WORLD.snowCaps.push(groundSnow);
  }

  // 屋顶 / 露台雪盖（利用雪面记录）
  for (const s of WORLD.snowSurfaces) {
    const w = s.x1 - s.x0, d = s.z1 - s.z0;
    const geo = new THREE.PlaneGeometry(w, d); const uv2 = geo.attributes.uv; for (let i = 0; i < uv2.count; i++) uv2.setXY(i, uv2.getX(i) * w * 0.3, uv2.getY(i) * d * 0.3);
    const m = new THREE.Mesh(geo, MAT.snowSolid);
    m.rotation.x = -Math.PI / 2; m.position.set((s.x0 + s.x1) / 2, s.y + 0.035, (s.z0 + s.z1) / 2); m.receiveShadow = true; m.visible = false;
    scene.add(m); WORLD.snowCaps.push(m);
  }
  // 雨棚 / 出入口顶面积雪
  for (const [x0, x1, z0, z1, y] of [
    [-11.4, -2.2, 25.0, 28.35, 3.94], [-15.9, -10.1, -7.05, -4.9, 3.86],
    [-31.4, -29.5, 5.2, 8.2, 3.58]
  ]) {
    const geo = new THREE.PlaneGeometry(x1 - x0, z1 - z0);
    const m = new THREE.Mesh(geo, MAT.snowSolid); m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); m.visible = false; scene.add(m); WORLD.snowCaps.push(m);
  }
  // 花池和长椅上的薄雪（选取若干位置）
  const capMat = new THREE.MeshStandardMaterial({ color: 0xf9fbfc, roughness: 0.95, transparent: true, opacity: 0 });
  WORLD.snowCapMat = capMat;
  for (const [x, z, w, d, y] of [
    [21.4, 29.5, 1.35, 1.35, 0.47], [26.3, 35.0, 1.35, 1.35, 0.47], [31.2, 40.5, 1.35, 1.35, 0.47], [36.1, 46.0, 1.35, 1.35, 0.47],
    [-17.2, 1.0, 7.4, 4.0, 0.25]
  ]) {
    const m = makeBox(w, 0.035, d, x, y, z, capMat); m.visible = false; m.receiveShadow = true; scene.add(m); WORLD.snowCaps.push(m);
  }
}

function buildPuddles() {
  const defs = [
    [-7.5, 26.1, 2.2, 0.7, 0.1], [3.2, 26.2, 1.8, 0.6, -0.2], [-24.0, 26.0, 2.5, 0.8, 0.3],
    [9.0, 30.2, 2.8, 1.0, -0.2], [-7.2, 33.1, 3.4, 1.1, 0.1], [8.2, 36.5, 2.4, 0.9, 0.4],
    [-13.2, 40.5, 2.2, 0.8, 0.2], [21.0, 31.0, 2.6, 0.8, 0.2], [29.0, 44.0, 2.2, 0.7, -0.3],
    [34.0, 51.0, 1.8, 0.6, 0.1], [-29.6, 17.0, 2.0, 0.7, 0.1], [-7.0, 10.8, 1.5, 0.6, 0.4],
    [-21.4, 4.9, 1.7, 0.7, 0.2], [-13.4, -5.2, 1.6, 0.6, -0.3], [3.4, -6.2, 1.9, 0.7, 0.3],
    [-39.5, 10.2, 1.8, 0.6, 0.2], [-30.2, 8.5, 1.5, 0.5, -0.2], [-36.5, 35.3, 2.4, 0.9, 0.2],
    [-4.2, 54.8, 2.3, 0.9, 0.1], [11.2, 57.2, 1.8, 0.6, -0.3]
  ];
  MAT.puddle.transparent = true; MAT.puddle.opacity = 0;
  for (const [x, z, rx, rz, rot] of defs) {
    const geos = makePuddleGeometry(rx, rz, 19);
    const m = new THREE.Mesh(geos, MAT.puddle);
    m.rotation.x = -Math.PI / 2; m.rotation.z = rot; m.position.set(x, 0.047, z);
    m.renderOrder = 1; scene.add(m);
    WORLD.puddles.push({ x, z, rx, rz, rot, mesh: m });
  }
}
function makePuddleGeometry(rx, rz, n) {
  const shape = new THREE.Shape();
  const seed = makeRNG(Math.floor((rx * 13 + rz * 97) * 1000));
  for (let i = 0; i < n; i++) {
    const a = i / n * TAU;
    const wobble = 0.78 + seed() * 0.36;
    const x = Math.cos(a) * rx * wobble, y = Math.sin(a) * rz * wobble;
    if (i === 0) shape.moveTo(x, y); else shape.lineTo(x, y);
  }
  shape.closePath();
  const g = new THREE.ShapeGeometry(shape); g.rotateX(-Math.PI / 2); return g;
}
function puddleAt(x, z) {
  for (const p of WORLD.puddles) {
    const dx = x - p.x, dz = z - p.z;
    const cr = Math.cos(-p.rot), sr = Math.sin(-p.rot);
    const lx = dx * cr - dz * sr, lz = dx * sr + dz * cr;
    if ((lx / p.rx) ** 2 + (lz / p.rz) ** 2 < 0.92) return p;
  }
  return null;
}

/* ------------------------------ 雨 ------------------------------ */
function buildRain() {
  ENV.rainCount = 2200;
  const pos = new Float32Array(ENV.rainCount * 2 * 3);
  ENV.rainPositions = pos;
  ENV.rainDrops = [];
  const r = makeRNG(501);
  for (let i = 0; i < ENV.rainCount; i++) {
    ENV.rainDrops.push({ x: (r() - 0.5) * 28, y: r() * 22, z: (r() - 0.5) * 28, speed: 15 + r() * 8, len: 0.55 + r() * 1.0, drift: (r() - 0.5) * 1.6 });
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.LineBasicMaterial({ color: 0xcbe0ed, transparent: true, opacity: 0.42, depthWrite: false, fog: true });
  ENV.rain = new THREE.LineSegments(geo, mat);
  ENV.rain.frustumCulled = false; ENV.rain.visible = false; scene.add(ENV.rain);
  // 冻雨冰粒
  ENV.icePellets = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.055, 0), new THREE.MeshStandardMaterial({ color: 0xd8eef8, roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.8 }), 90);
  ENV.icePellets.instanceMatrix.setUsage(THREE.DynamicDrawUsage); ENV.icePellets.visible = false; scene.add(ENV.icePellets);
  ENV.icePelletsData = Array.from({ length: 90 }, () => ({ x: rand(-18, 18), y: rand(2, 20), z: rand(-18, 18), v: rand(12, 20), s: rand(0.6, 1.4) }));
}

function updateRain(dt, intensity, freeze) {
  if (intensity < 0.01) { ENV.rain.visible = false; ENV.icePellets.visible = false; return; }
  ENV.rain.visible = true;
  const drops = ENV.rainDrops, arr = ENV.rainPositions;
  const cam = camera.position;
  const active = Math.floor(ENV.rainCount * Math.min(1, intensity) * (ENV.quality === 'high' ? 1 : ENV.quality === 'medium' ? 0.7 : 0.45));
  ENV.rain.geometry.setDrawRange(0, active * 2);
  const windX = 1.0 + ENV.current.wind * 2.0;
  ENV.rain.material.opacity = 0.28 + 0.18 * Math.min(1, intensity);
  ENV.rain.material.color.setHex(freeze > 0.5 ? 0xd9eefa : 0xcbe0ed);
  for (let i = 0; i < active; i++) {
    const d = drops[i];
    d.y -= d.speed * dt * (freeze > 0.5 ? 1.25 : 1);
    d.x += (windX + d.drift) * dt * (freeze > 0.5 ? 0.8 : 1);
    if (d.y < -4 || Math.abs(d.x) > 17 || Math.abs(d.z) > 17) {
      d.x = (Math.random() - 0.5) * 28; d.z = (Math.random() - 0.5) * 28; d.y = 12 + Math.random() * 11;
    }
    const wx = cam.x + d.x, wy = d.y, wz = cam.z + d.z;
    const streak = d.len * (freeze > 0.5 ? 0.55 : 1);
    const idx = i * 6;
    arr[idx] = wx; arr[idx + 1] = wy + streak; arr[idx + 2] = wz;
    arr[idx + 3] = wx - windX * streak * 0.12; arr[idx + 4] = wy; arr[idx + 5] = wz;
  }
  ENV.rain.geometry.attributes.position.needsUpdate = true;
  // 冰粒
  if (freeze > 0.15) {
    ENV.icePellets.visible = true;
    const d = new THREE.Object3D();
    for (let i = 0; i < ENV.icePelletsData.length; i++) {
      const ip = ENV.icePelletsData[i];
      ip.y -= ip.v * dt; ip.x += 0.4 * dt;
      if (ip.y < 0.1) { ip.x = rand(-18, 18); ip.z = rand(-18, 18); ip.y = rand(10, 22); }
      d.position.set(cam.x + ip.x, ip.y, cam.z + ip.z); d.rotation.set(ip.v + ENV.time * 3, ENV.time * 5, 0); d.scale.setScalar(ip.s * 0.8); d.updateMatrix();
      ENV.icePellets.setMatrixAt(i, d.matrix);
    }
    ENV.icePellets.instanceMatrix.needsUpdate = true;
    ENV.icePellets.material.opacity = 0.75 * freeze;
  } else ENV.icePellets.visible = false;
}

/* ------------------------------ 雪 ------------------------------ */
function buildSnowfall() {
  ENV.snowCount = 2600;
  const positions = new Float32Array(ENV.snowCount * 3);
  ENV.snowData = [];
  const r = makeRNG(611);
  for (let i = 0; i < ENV.snowCount; i++) {
    ENV.snowData.push({ x: (r() - 0.5) * 36, y: r() * 22, z: (r() - 0.5) * 36, v: 1.4 + r() * 1.8, phase: r() * TAU, s: 0.16 + r() * 0.16 });
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({ map: TEX.dot, color: 0xf8fbff, size: 0.16, transparent: true, opacity: 0.92, depthWrite: false, sizeAttenuation: true, alphaTest: 0.05, fog: true });
  ENV.snow = new THREE.Points(geo, mat); ENV.snow.frustumCulled = false; ENV.snow.visible = false; scene.add(ENV.snow);
  ENV.snowPositions = positions;
}
function updateSnowfall(dt, intensity) {
  if (intensity < 0.01) { ENV.snow.visible = false; return; }
  ENV.snow.visible = true;
  const cam = camera.position;
  const active = Math.floor(ENV.snowCount * Math.min(1, intensity) * (ENV.quality === 'high' ? 1 : ENV.quality === 'medium' ? 0.7 : 0.42));
  ENV.snow.geometry.setDrawRange(0, active);
  ENV.snow.material.opacity = 0.72 + 0.2 * Math.min(1, intensity);
  const pos = ENV.snowPositions;
  for (let i = 0; i < active; i++) {
    const d = ENV.snowData[i];
    d.y -= d.v * dt; d.x += Math.sin(ENV.time * 0.7 + d.phase) * 0.32 * dt + ENV.current.wind * dt * 0.55;
    if (d.y < -2 || Math.abs(d.x) > 21) { d.x = (Math.random() - 0.5) * 36; d.y = 14 + Math.random() * 10; d.z = (Math.random() - 0.5) * 36; }
    pos[i * 3] = cam.x + d.x; pos[i * 3 + 1] = d.y; pos[i * 3 + 2] = cam.z + d.z;
  }
  ENV.snow.geometry.attributes.position.needsUpdate = true;
}

/* ------------------------------ 冰雹 ------------------------------ */
function buildHail() {
  ENV.hailCount = 320;
  ENV.hailData = [];
  const geo = new THREE.IcosahedronGeometry(0.055, 0);
  const mat = new THREE.MeshStandardMaterial({ color: 0xdcebf4, roughness: 0.18, metalness: 0.2, transparent: true, opacity: 0.9, envMapIntensity: 1.2 });
  ENV.hail = new THREE.InstancedMesh(geo, mat, ENV.hailCount);
  ENV.hail.instanceMatrix.setUsage(THREE.DynamicDrawUsage); ENV.hail.visible = false; ENV.hail.frustumCulled = false; scene.add(ENV.hail);
  for (let i = 0; i < ENV.hailCount; i++) { const a = rand(0, TAU), rr = rand(2.2, 20); ENV.hailData.push({ x: Math.cos(a) * rr, y: rand(0, 22), z: Math.sin(a) * rr, vy: -rand(9, 18), vx: rand(-1, 1), vz: rand(-1, 1), bounce: 0, scale: rand(0.65, 1.35) }); }
  ENV.hailDummy = new THREE.Object3D();
}
function updateHail(dt, intensity) {
  if (intensity < 0.01) { ENV.hail.visible = false; return; }
  ENV.hail.visible = true;
  const cam = camera.position, d = ENV.hailDummy;
  const active = Math.floor(ENV.hailCount * Math.min(1, intensity) * (ENV.quality === 'low' ? 0.5 : 1));
  ENV.hail.count = active;
  for (let i = 0; i < active; i++) {
    const h = ENV.hailData[i];
    h.vy -= 12 * dt;
    h.x += h.vx * dt; h.y += h.vy * dt; h.z += h.vz * dt;
    if (h.y < 0.06) {
      if (h.bounce < 2 && Math.abs(h.vy) > 2.4) { h.y = 0.08; h.vy *= -0.34; h.bounce++; h.vx += rand(-0.6, 0.6); h.vz += rand(-0.6, 0.6); spawnSplash(cam.x + h.x, 0.09, cam.z + h.z, 0.35); }
      else { const a = rand(0, TAU), rr = rand(2.2, 20); h.x = Math.cos(a) * rr; h.z = Math.sin(a) * rr; h.y = rand(16, 25); h.vy = -rand(9, 18); h.vx = rand(-1, 1); h.vz = rand(-1, 1); h.bounce = 0; }
    }
    d.position.set(cam.x + h.x, h.y, cam.z + h.z);
    d.rotation.set(ENV.time * 3 + i, ENV.time * 2 + i * 0.7, 0);
    d.scale.setScalar(h.scale); d.updateMatrix();
    ENV.hail.setMatrixAt(i, d.matrix);
  }
  ENV.hail.instanceMatrix.needsUpdate = true;
  ENV.hail.material.opacity = 0.85;
}

/* ------------------------------ 水花 / 涟漪 ------------------------------ */
function buildSplashPoints() {
  ENV.splashCount = 180;
  const positions = new Float32Array(ENV.splashCount * 3);
  const life = new Float32Array(ENV.splashCount);
  const size = new Float32Array(ENV.splashCount);
  ENV.splashParticles = [];
  for (let i = 0; i < ENV.splashCount; i++) {
    ENV.splashParticles.push({ active: false, life: 1, x: 0, y: -100, z: 0, vx: 0, vy: 0, vz: 0, size: 2 });
    life[i] = 1;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aLife', new THREE.BufferAttribute(life, 1));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, vertexColors: false,
    uniforms: { uColor: { value: C(0xcfe8f5) } },
    vertexShader: `attribute float aLife; attribute float aSize; varying float vLife;
      void main() { vLife = aLife; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = aSize * (34.0 / max(0.8, -mv.z)); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 uColor; varying float vLife;
      void main() { vec2 p = gl_PointCoord - 0.5; float d = length(p); if (d > 0.5) discard; float a = smoothstep(0.5, 0.1, d) * (1.0 - vLife) * 0.85; gl_FragColor = vec4(uColor, a); }`
  });
  ENV.splash = new THREE.Points(geo, mat); ENV.splash.frustumCulled = false; ENV.splash.visible = false; scene.add(ENV.splash);
  ENV.splashPositions = positions; ENV.splashLifeAttr = life; ENV.splashSizeAttr = size;
  ENV.splashCursor = 0;
  ENV.ripples = [];
  for (let i = 0; i < 10; i++) {
    const mat2 = new THREE.MeshBasicMaterial({ color: 0xd6edf7, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
    const m = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 24), mat2);
    m.rotation.x = -Math.PI / 2; m.visible = false; scene.add(m);
    ENV.ripples.push({ mesh: m, age: 1, life: 1 });
  }
  ENV.rippleCursor = 0;
  ENV.ambientRippleTimer = 0;
}

function spawnSplash(x, y, z, strength = 1, count = 8) {
  if (!ENV.splash) return;
  for (let i = 0; i < count; i++) {
    const p = ENV.splashParticles[ENV.splashCursor];
    const idx = ENV.splashCursor;
    ENV.splashCursor = (ENV.splashCursor + 1) % ENV.splashCount;
    p.active = true; p.life = 0; p.x = x + rand(-0.12, 0.12); p.y = y; p.z = z + rand(-0.12, 0.12);
    p.vx = rand(-0.75, 0.75) * strength; p.vz = rand(-0.75, 0.75) * strength; p.vy = rand(0.7, 2.1) * strength;
    p.size = rand(0.9, 1.7) * strength;
    ENV.splashPositions[idx * 3] = p.x; ENV.splashPositions[idx * 3 + 1] = p.y; ENV.splashPositions[idx * 3 + 2] = p.z;
    ENV.splashLifeAttr[idx] = 0; ENV.splashSizeAttr[idx] = p.size;
  }
  ENV.splash.visible = true;
  ENV.splash.geometry.attributes.position.needsUpdate = true; ENV.splash.geometry.attributes.aLife.needsUpdate = true; ENV.splash.geometry.attributes.aSize.needsUpdate = true;
}
function spawnRipple(x, z, y = 0.06, scale = 1) {
  const r = ENV.ripples[ENV.rippleCursor];
  ENV.rippleCursor = (ENV.rippleCursor + 1) % ENV.ripples.length;
  r.mesh.position.set(x, y, z); r.mesh.scale.setScalar(0.02 * scale); r.mesh.visible = true; r.age = 0; r.life = rand(0.55, 0.9); r.scale = scale; r.mesh.material.opacity = 0.55;
}
function updateSplashes(dt) {
  if (!ENV.splash) return;
  let any = false;
  for (let i = 0; i < ENV.splashParticles.length; i++) {
    const p = ENV.splashParticles[i];
    if (!p.active) continue;
    p.life += dt * 2.2;
    if (p.life >= 1) { p.active = false; ENV.splashLifeAttr[i] = 1; ENV.splashPositions[i * 3 + 1] = -100; continue; }
    any = true;
    p.vy -= 6.5 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    if (p.y < 0.04) p.y = 0.04;
    ENV.splashPositions[i * 3] = p.x; ENV.splashPositions[i * 3 + 1] = p.y; ENV.splashPositions[i * 3 + 2] = p.z;
    ENV.splashLifeAttr[i] = p.life;
  }
  ENV.splash.visible = any;
  ENV.splash.geometry.attributes.position.needsUpdate = true; ENV.splash.geometry.attributes.aLife.needsUpdate = true;
  for (const r of ENV.ripples) {
    if (!r.mesh.visible) continue;
    r.age += dt;
    const t = r.age / r.life;
    if (t >= 1) { r.mesh.visible = false; continue; }
    r.mesh.scale.setScalar((0.06 + t * 0.9) * r.scale);
    r.mesh.material.opacity = (1 - t) * 0.45;
  }
  // 雨中随机涟漪
  if (ENV.current.rain > 0.2 && ENV.playerOnGround) {
    ENV.ambientRippleTimer -= dt;
    if (ENV.ambientRippleTimer <= 0) {
      ENV.ambientRippleTimer = rand(0.12, 0.4);
      const p = puddleAt(playerState.x + rand(-8, 8), playerState.z + rand(-8, 8));
      if (p) spawnRipple(p.x + rand(-p.rx * 0.7, p.rx * 0.7), p.z + rand(-p.rz * 0.7, p.rz * 0.7));
    }
  }
}

/* ------------------------------ 脚印 ------------------------------ */
function buildFootprints() {
  ENV.footprintPool = [];
  const geo = new THREE.PlaneGeometry(0.29, 0.5); geo.rotateX(-Math.PI / 2);
  for (let i = 0; i < 80; i++) {
    const mat = new THREE.MeshBasicMaterial({ color: 0x4e6270, alphaMap: TEX.footprint, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    const m = new THREE.Mesh(geo, mat); m.visible = false; m.renderOrder = 2; scene.add(m);
    ENV.footprintPool.push({ mesh: m, age: 0, active: false });
  }
  ENV.footprintCursor = 0;
}
function addFootprint(x, y, z, yaw, side = 1) {
  if (!ENV.footprintPool) return;
  const fp = ENV.footprintPool[ENV.footprintCursor];
  ENV.footprintCursor = (ENV.footprintCursor + 1) % ENV.footprintPool.length;
  const rx = Math.cos(yaw), rz = -Math.sin(yaw);
  // 垂直于前进方向的轻微偏移
  fp.mesh.position.set(x + rx * 0.12 * side, y + 0.05, z + rz * 0.12 * side);
  fp.mesh.rotation.set(0, yaw, 0);
  fp.mesh.material.opacity = 0.62;
  fp.mesh.visible = true; fp.age = 0; fp.active = true;
}
function updateFootprints(dt) {
  if (!ENV.footprintPool) return;
  for (const fp of ENV.footprintPool) {
    if (!fp.active) continue;
    fp.age += dt;
    if (fp.age > 42) { fp.active = false; fp.mesh.visible = false; continue; }
    fp.mesh.material.opacity = fp.age < 28 ? 0.62 : Math.max(0, 0.62 * (1 - (fp.age - 28) / 14));
  }
}

/* ------------------------------ 季节粒子 ------------------------------ */
function buildSeasonParticles() {
  const petalTex = (() => {
    const { c, x } = makeCanvas(64, 64);
    x.clearRect(0, 0, 64, 64);
    const g = x.createLinearGradient(0, 0, 64, 64); g.addColorStop(0, 'rgba(255,255,255,0.95)'); g.addColorStop(1, 'rgba(255,255,255,0.55)');
    x.fillStyle = g; x.beginPath(); x.ellipse(32, 32, 13, 26, 0.6, 0, TAU); x.fill();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const leafTex = (() => {
    const { c, x } = makeCanvas(64, 64);
    x.clearRect(0, 0, 64, 64);
    x.fillStyle = 'rgba(255,255,255,0.92)'; x.beginPath(); x.moveTo(32, 4); x.bezierCurveTo(56, 20, 54, 52, 32, 60); x.bezierCurveTo(10, 52, 8, 20, 32, 4); x.fill();
    x.strokeStyle = 'rgba(0,0,0,0.18)'; x.lineWidth = 2; x.beginPath(); x.moveTo(32, 8); x.lineTo(32, 56); x.stroke();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const makeSystem = (count, tex, color) => {
    const pos = new Float32Array(count * 3); const data = [];
    for (let i = 0; i < count; i++) { pos[i * 3] = rand(-20, 20); pos[i * 3 + 1] = rand(2, 18); pos[i * 3 + 2] = rand(-20, 20); data.push({ x: pos[i * 3], y: pos[i * 3 + 1], z: pos[i * 3 + 2], vy: -rand(0.25, 0.7), phase: rand(0, TAU), spin: rand(0.4, 1.2), s: rand(0.7, 1.3) }); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({ map: tex, color, size: 0.22, transparent: true, opacity: 0, depthWrite: false, alphaTest: 0.03, sizeAttenuation: true, fog: true });
    const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.visible = false; scene.add(pts);
    return { pts, data, pos, count, mat };
  };
  ENV.petals = makeSystem(200, petalTex, 0xffd6e1);
  ENV.leaves = makeSystem(180, leafTex, 0xe6a24c);
  ENV.petals.pts.material.color.setHex(0xf7c8d4);
  ENV.leaves.pts.material.color.setHex(0xd68a45);
}
function updateSeasonParticles(dt) {
  const isPetals = ENV.season === 'spring';
  const isLeaves = ENV.season === 'autumn';
  const petalTarget = isPetals ? 0.8 : 0;
  const leafTarget = isLeaves ? 0.75 : 0;
  ENV.petals.mat.opacity = damp(ENV.petals.mat.opacity, petalTarget, 1.2, dt);
  ENV.leaves.mat.opacity = damp(ENV.leaves.mat.opacity, leafTarget, 1.2, dt);
  ENV.petals.pts.visible = ENV.petals.mat.opacity > 0.02;
  ENV.leaves.pts.visible = ENV.leaves.mat.opacity > 0.02;
  const update = (sys, active, baseSpeed) => {
    if (!sys.pts.visible) return;
    const cam = camera.position;
    for (let i = 0; i < sys.count; i++) {
      const d = sys.data[i];
      d.y -= d.vy * dt * (0.7 + ENV.current.wind * 2.2);
      d.x += Math.sin(ENV.time * d.spin + d.phase) * 0.35 * dt + ENV.current.wind * dt * 1.2;
      d.z += Math.cos(ENV.time * d.spin * 0.7 + d.phase) * 0.22 * dt;
      if (d.y < 0) { d.y = rand(12, 20); d.x = rand(-20, 20); d.z = rand(-20, 20); }
      if (Math.abs(d.x) > 24) d.x = rand(-18, 18);
      sys.pos[i * 3] = cam.x + d.x; sys.pos[i * 3 + 1] = d.y; sys.pos[i * 3 + 2] = cam.z + d.z;
    }
    sys.pts.geometry.attributes.position.needsUpdate = true;
  };
  update(ENV.petals, isPetals, 0.4); update(ENV.leaves, isLeaves, 0.6);
}

/* ------------------------------ 冰凌 ------------------------------ */
function buildIcicles() {
  WORLD.iceMeshes = [];
  const mat = MAT.iceSolid;
  const spots = [];
  // 主楼雨棚边缘
  for (let i = 0; i < 11; i++) spots.push([-11.0 + i * 0.85, 3.8, 28.28, 0.05, rand(0.22, 0.55)]);
  // 图书馆入口雨棚
  for (let i = 0; i < 8; i++) spots.push([-15.2 + i * 0.6, 3.7, -4.86, 0.05, rand(0.18, 0.46)]);
  // 艺术馆东侧雨棚
  for (let i = 0; i < 6; i++) spots.push([-29.46, 3.36, 5.35 + i * 0.5, 0.04, rand(0.15, 0.4)]);
  for (const [x, y, z, r, len] of spots) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(r, len, 6), mat);
    cone.position.set(x, y - len / 2, z); cone.rotation.x = Math.PI; cone.visible = false; scene.add(cone); WORLD.iceMeshes.push(cone);
  }
  // 屋檐下冰凌
  for (let i = 0; i < 20; i++) {
    const x = rand(-25, 10), z = 24.7, len = rand(0.2, 0.7);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(rand(0.03, 0.07), len, 5), mat);
    cone.position.set(x, 4.28 - len / 2, z); cone.rotation.x = Math.PI; cone.visible = false; scene.add(cone); WORLD.iceMeshes.push(cone);
  }
}

/** 调试 / 截图用：立即把环境过渡到目标状态（不影响正常游戏） */
function settleWeatherNow() {
  if (!ENV.ready) return;
  const c = ENV.current, t = ENV.target;
  for (const key of ['top', 'horizon', 'haze', 'ground', 'sunColor', 'cloudTint', 'cloudShade', 'hemiSky', 'groundHemi']) c[key].copy(t[key]);
  for (const key of ['cloud', 'fog', 'sunIntensity', 'hemiIntensity', 'exposure', 'wet', 'rain', 'snow', 'hail', 'freeze', 'puddle', 'windowLights', 'wind']) c[key] = t[key];
  ENV.sunDir.copy(ENV.targetSunDir).normalize();
  ENV.snowAccum = Math.max(ENV.snowAccum, t.snowTarget || 0);
  ENV.iceAccum = Math.max(ENV.iceAccum, t.iceTarget || 0);
  ENV.wetness = t.wet; ENV.puddleLevel = t.puddle;
  applyWeatherMaterials(ENV.time, 0.016);
}

/* ------------------------------ 每帧更新天气特效 ------------------------------ */
function updatePrecipitation(dt, t) {
  const c = ENV.current;
  updateRain(dt, c.rain + c.freeze * 0.5, c.freeze);
  updateSnowfall(dt, c.snow);
  updateHail(dt, c.hail);
  updateSeasonParticles(dt);
}

/* ------------------------------ 脚步回调 ------------------------------ */
function weatherFootstep(x, z, y, yaw, side, moving) {
  if (!moving) return;
  // 积水溅开
  const p = puddleAt(x, z);
  if (p && y < 0.4 && (ENV.wetness > 0.35 || ENV.puddleLevel > 0.15)) {
    spawnSplash(x, y + 0.06, z, 0.8, 7);
    spawnRipple(x, z, y + 0.055, 0.65);
  } else if (y < 0.4 && (ENV.current.rain > 0.4) && Math.random() > 0.72) {
    spawnSplash(x, y + 0.05, z, 0.35, 3);
  }
  // 雪地脚印
  if (ENV.snowAccum > 0.24 && y > -0.1 && y < 21) {
    if (!insideGroundBuilding(x, z) || y > 1) addFootprint(x, y, z, yaw, side);
  }
}
function insideGroundBuilding(x, z) {
  return (x > FRONT.x0 - 0.4 && x < FRONT.x1 + 0.4 && z > FRONT.z0 - 0.4 && z < FRONT.z1 + 0.4)
    || (x > REAR.x0 - 0.4 && x < REAR.x1 + 0.4 && z > REAR.z0 - 0.4 && z < REAR.z1 + 0.4)
    || (x > GYM.x0 - 0.4 && x < GYM.x1 + 0.4 && z > GYM.z0 - 0.4 && z < GYM.z1 + 0.4);
}

/* ------------------------------ 音频 ------------------------------ */
let SOUND = null;
function initAudio() {
  if (SOUND) return SOUND;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    const ctx = new Ctx();
    const master = ctx.createGain(); master.gain.value = 0.0; master.connect(ctx.destination);
    // 噪声缓冲
    const buf = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) { const white = Math.random() * 2 - 1; last = (last + 0.02 * white) / 1.02; data[i] = last * 3.5; }
    const noise = ctx.createBufferSource(); noise.buffer = buf; noise.loop = true;
    const rainFilter = ctx.createBiquadFilter(); rainFilter.type = 'lowpass'; rainFilter.frequency.value = 1500;
    const rainGain = ctx.createGain(); rainGain.gain.value = 0;
    noise.connect(rainFilter).connect(rainGain).connect(master);
    const windFilter = ctx.createBiquadFilter(); windFilter.type = 'bandpass'; windFilter.frequency.value = 350; windFilter.Q.value = 0.6;
    const windGain = ctx.createGain(); windGain.gain.value = 0;
    const noise2 = ctx.createBufferSource(); noise2.buffer = buf; noise2.loop = true;
    noise2.connect(windFilter).connect(windGain).connect(master);
    noise.start(); noise2.start();
    SOUND = { ctx, master, rainGain, windGain, rainFilter, enabled: false, birdTimer: 0, started: true };
    // 鸟鸣
    const bird = () => {
      if (!SOUND || !SOUND.enabled) return;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator(), g = ctx.createGain();
      osc.type = 'sine'; osc.frequency.setValueAtTime(rand(1800, 2600), t);
      osc.frequency.exponentialRampToValueAtTime(rand(2600, 3800), t + 0.08);
      osc.frequency.exponentialRampToValueAtTime(rand(1600, 2400), t + 0.18);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.035, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
      osc.connect(g).connect(master); osc.start(t); osc.stop(t + 0.28);
      SOUND.birdTimer = setTimeout(bird, rand(1800, 6500));
    };
    SOUND.birdTimer = setTimeout(bird, 1500);
    return SOUND;
  } catch (e) { console.warn('音频初始化失败', e); return null; }
}
function setAudioEnabled(on) {
  const s = initAudio();
  if (!s) return false;
  s.enabled = on;
  if (s.ctx.state === 'suspended') s.ctx.resume();
  s.master.gain.cancelScheduledValues(s.ctx.currentTime);
  s.master.gain.linearRampToValueAtTime(on ? 0.5 : 0.0, s.ctx.currentTime + 0.8);
  return on;
}
function updateAudio(dt) {
  if (!SOUND || !SOUND.enabled) return;
  const t = SOUND.ctx.currentTime;
  const rain = ENV.current.rain + ENV.current.freeze * 0.6;
  const isSnow = ENV.weather === 'snow';
  const targetRain = Math.min(0.9, rain * 0.24 + ENV.current.hail * 0.25);
  SOUND.rainGain.gain.setTargetAtTime(targetRain, t, 0.8);
  SOUND.rainFilter.frequency.setTargetAtTime(isSnow ? 500 : (ENV.weather === 'hail' ? 2400 : 1300), t, 1.2);
  const wind = 0.012 + ENV.current.wind * 0.03 + (isSnow ? 0.03 : 0.0);
  SOUND.windGain.gain.setTargetAtTime(wind, t, 1.5);
}
function triggerThunder(intensity = 0.8) {
  if (!SOUND || !SOUND.enabled) return;
  const ctx = SOUND.ctx, t = ctx.currentTime;
  const len = ctx.sampleRate * 2.2;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate); const data = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) { const white = Math.random() * 2 - 1; last = (last + 0.008 * white) / 1.008; data[i] = last * 4.0 * Math.exp(-i / len * 3.0); }
  const src = ctx.createBufferSource(); src.buffer = buf;
  const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(380, t); f.frequency.exponentialRampToValueAtTime(90, t + 1.8);
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.55 * intensity, t + 0.04); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.1);
  src.connect(f).connect(g).connect(SOUND.master); src.start(t);
}

