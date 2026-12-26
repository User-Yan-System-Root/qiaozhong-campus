/* ==========================================================================
   20 — 渲染器、材质库、天空与环境反射
   ========================================================================== */
let renderer, scene, camera, canvas;
const COLLIDERS = [];
const WORLD = {
  snowCaps: [], snowSurfaces: [], puddles: [], fans: [], lamps: [], particles: {},
  lampMaterials: [], interiorMats: [], glassUpperMats: [], cloudSprites: [], flags: []
};

const MAT = {};
const SKY = {};

/** 显卡信息：识别没有硬件加速的软件 WebGL（SwiftShader / llvmpipe），自动进入省电模式 */
function detectGLInfo() {
  try {
    const gl = renderer.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const name = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    ENV.glRenderer = String(name || '');
    ENV.softwareGL = /swiftshader|llvmpipe|software|softpipe|basic render|swangle|subzero/i.test(ENV.glRenderer);
  } catch (e) {
    ENV.glRenderer = 'unknown'; ENV.softwareGL = false;
  }
  // 开发/截图用：强制按有显卡的路径运行（即使当前是无 GPU 的自动化环境）
  try { if (new URLSearchParams(location.search).get('hw') === '1') ENV.softwareGL = false; } catch (e) { }
}

/**
 * 性能关键：把 PBR 材质（Standard / Physical）降级为 Lambert 漫反射材质。
 * 这所校园 99% 的表面是不反光的墙面、地面、树冠和玻璃；PBR 的高光/环境反射
 * 在白天占比很小，却要算 GGX、清漆层、环境贴图与多盏点光，是集成显卡被吃满的主因。
 * Lambert 保留贴图、颜色、透明、自发光与阴影，帧率提升非常明显。
 */
function installFastMaterials() {
  const KEEP = new Set(['color', 'map', 'lightMap', 'aoMap', 'emissive', 'emissiveMap', 'emissiveIntensity',
    'bumpMap', 'bumpScale', 'normalMap', 'normalScale', 'displacementMap', 'displacementScale', 'displacementBias',
    'specularMap', 'alphaMap', 'envMap', 'combine', 'reflectivity', 'refractionRatio', 'vertexColors', 'opacity',
    'transparent', 'alphaTest', 'side', 'depthTest', 'depthWrite', 'fog', 'blending', 'blendSrc', 'blendDst',
    'blendEquation', 'wireframe', 'flatShading', 'polygonOffset', 'polygonOffsetFactor', 'polygonOffsetUnits',
    'premultipliedAlpha', 'dithering', 'toneMapped', 'visible', 'name', 'stencilWrite', 'stencilFunc',
    'stencilRef', 'stencilFuncMask', 'stencilWriteMask', 'stencilFail', 'stencilZFail', 'stencilZPass']);
  const KEEP_BASIC = new Set(['color', 'map', 'lightMap', 'aoMap', 'alphaMap', 'combine',
    'reflectivity', 'refractionRatio', 'vertexColors', 'opacity', 'transparent', 'alphaTest', 'side', 'depthTest',
    'depthWrite', 'fog', 'blending', 'blendSrc', 'blendDst', 'blendEquation', 'wireframe', 'polygonOffset',
    'polygonOffsetFactor', 'polygonOffsetUnits', 'premultipliedAlpha', 'dithering', 'toneMapped', 'visible', 'name',
    'stencilWrite', 'stencilFunc', 'stencilRef', 'stencilFuncMask', 'stencilWriteMask', 'stencilFail',
    'stencilZFail', 'stencilZPass']);
  const pick = (opts, keep) => { const o = {}; for (const k in opts) if (keep.has(k)) o[k] = opts[k]; return o; };
  const OrigLambert = THREE.MeshLambertMaterial, OrigStd = THREE.MeshStandardMaterial, OrigPhys = THREE.MeshPhysicalMaterial;
  if (ENV.softwareGL) {
    // 软件 WebGL（SwiftShader / llvmpipe）没有硬件光栅与着色：改用无光照 Basic 材质 + 无云天空，
    // 画面变“平”但能跑；这是自动兜底，有显卡的机器不会走这条分支。
    const basicConv = (opts) => {
      const m = new THREE.MeshBasicMaterial(opts && typeof opts === 'object' ? pick(opts, KEEP_BASIC) : opts);
      m.userData = Object.assign({}, (opts && opts.userData) || {});
      // 一些天气/水景代码会写这些 PBR 属性；保留同名的无害占位，避免访问 normalScale 等时报错
      m.normalScale = new THREE.Vector2(1, 1); m.roughness = 0.8; m.metalness = 0;
      m.envMapIntensity = 0; m.emissiveIntensity = 0; m.clearcoat = 0;
      return m;
    };
    THREE.MeshLambertMaterial = function (opts) { return basicConv(opts); };
    THREE.MeshStandardMaterial = function (opts) { return basicConv(opts); };
    THREE.MeshPhysicalMaterial = THREE.MeshStandardMaterial;
    THREE.MeshPhongMaterial = THREE.MeshStandardMaterial;
  } else {
    const conv = (opts) => {
      if (!opts || typeof opts !== 'object') return new OrigLambert(opts);
      const m = new OrigLambert(pick(opts, KEEP));
      m.userData = Object.assign({}, opts.userData || {});
      return m;
    };
    THREE.MeshStandardMaterial = function (opts) { return conv(opts); };
    THREE.MeshPhysicalMaterial = function (opts) { return conv(opts); };
  }
  ENV.cheapMats = true;
}
function initRenderer() {
  canvas = $('#scene');
  renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false });
  detectGLInfo();
  installFastMaterials();
  if (ENV.softwareGL && typeof ADAPT !== 'undefined') ADAPT.scale = 0.45;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.BasicShadowMap;
  renderer.autoClear = true;
  renderer.useLegacyLights = false;
  renderer.info.autoReset = false;

  scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xcfdfe8, 90, 128);   // 线性雾：远端起雾，配合渲染区块裁剪
  camera = new THREE.PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.08, 800);
  camera.rotation.order = 'YXZ';
  scene.add(camera);
}

function initMaterials() {
  const envInt = 0.9;

  MAT.whiteWall = new THREE.MeshStandardMaterial({ map: TEX.concrete, color: 0xffffff, roughness: 0.88, metalness: 0.0, envMapIntensity: 0.35 });
  MAT.whiteWall.map = TEX.concrete.clone(); MAT.whiteWall.map.repeat.set(3, 2); MAT.whiteWall.map.needsUpdate = true;
  MAT.wallUpper = new THREE.MeshStandardMaterial({ map: TEX.concrete, color: 0xf8f4e9, roughness: 0.82, metalness: 0.02, envMapIntensity: 0.45 });
  MAT.wallUpper.map = TEX.concrete.clone(); MAT.wallUpper.map.repeat.set(4, 3); MAT.wallUpper.map.needsUpdate = true;
  MAT.wallShade = new THREE.MeshStandardMaterial({ color: 0xe3ded0, roughness: 0.9 });
  MAT.wallInterior = new THREE.MeshStandardMaterial({ map: TEX.concrete, color: 0xfbf8f0, roughness: 0.94, envMapIntensity: 0.25 });
  MAT.wallInterior.map = TEX.concrete.clone(); MAT.wallInterior.map.repeat.set(2, 2); MAT.wallInterior.map.needsUpdate = true;
  MAT.wainscot = new THREE.MeshStandardMaterial({ color: 0x9bb5a2, roughness: 0.82, envMapIntensity: 0.3 });
  MAT.wainscotWarm = new THREE.MeshStandardMaterial({ color: 0xc8b594, roughness: 0.85, envMapIntensity: 0.3 });
  MAT.ceiling = new THREE.MeshStandardMaterial({ color: 0xf4f1e8, roughness: 0.95, envMapIntensity: 0.2 });
  MAT.trim = new THREE.MeshStandardMaterial({ color: 0x6e7a74, roughness: 0.55, metalness: 0.4 });
  MAT.frame = new THREE.MeshStandardMaterial({ color: 0xe9e7df, roughness: 0.45, metalness: 0.25, envMapIntensity: 0.7 });
  MAT.frameDark = new THREE.MeshStandardMaterial({ color: 0x313b3c, roughness: 0.4, metalness: 0.65, envMapIntensity: 0.8 });
  MAT.brownPanel = new THREE.MeshStandardMaterial({ color: 0x8f6b50, roughness: 0.72, metalness: 0.1, envMapIntensity: 0.4 });
  MAT.wood = new THREE.MeshStandardMaterial({ map: TEX.wood, color: 0xffffff, roughness: 0.62, envMapIntensity: 0.35 });
  MAT.wood.map = TEX.wood.clone(); MAT.wood.map.repeat.set(2, 2); MAT.wood.map.needsUpdate = true;
  MAT.woodLight = new THREE.MeshStandardMaterial({ map: TEX.wood, color: 0xf1d6a8, roughness: 0.6, envMapIntensity: 0.35 });
  MAT.woodLight.map = TEX.wood.clone(); MAT.woodLight.map.repeat.set(1.5, 1.5); MAT.woodLight.map.needsUpdate = true;
  MAT.woodDark = new THREE.MeshStandardMaterial({ color: 0x5e4530, roughness: 0.7 });
  MAT.metal = new THREE.MeshStandardMaterial({ color: 0x485355, roughness: 0.32, metalness: 0.85, envMapIntensity: envInt });
  MAT.metalLight = new THREE.MeshStandardMaterial({ color: 0xb9c1c3, roughness: 0.3, metalness: 0.8, envMapIntensity: envInt });
  MAT.whiteMetal = new THREE.MeshStandardMaterial({ color: 0xedf0ef, roughness: 0.45, metalness: 0.25, envMapIntensity: 0.7 });
  MAT.black = new THREE.MeshStandardMaterial({ color: 0x1d2223, roughness: 0.55, metalness: 0.2 });
  MAT.rubber = new THREE.MeshStandardMaterial({ color: 0x262a2b, roughness: 0.95 });
  MAT.red = new THREE.MeshStandardMaterial({ color: 0xb8292b, roughness: 0.55 });
  MAT.yellow = new THREE.MeshStandardMaterial({ color: 0xe0b53e, roughness: 0.6 });
  MAT.pink = new THREE.MeshStandardMaterial({ color: 0xe58ea6, roughness: 0.7, side: THREE.DoubleSide });

  // 玻璃
  MAT.glassUpper = new THREE.MeshPhysicalMaterial({
    color: 0x213a46, roughness: 0.06, metalness: 0.55, clearcoat: 1, clearcoatRoughness: 0.04,
    transparent: true, opacity: 0.93, envMapIntensity: 1.5, emissive: 0xffdfa8, emissiveIntensity: 0.0
  });
  MAT.glassUpper.mats = [MAT.glassUpper];
  WORLD.glassUpperMats.push(MAT.glassUpper);
  MAT.glassGround = new THREE.MeshPhysicalMaterial({
    color: 0xb9d9e2, roughness: 0.04, metalness: 0.05, transparent: true, opacity: 0.24,
    envMapIntensity: 1.25, side: THREE.DoubleSide, depthWrite: false
  });
  MAT.glassDark = new THREE.MeshPhysicalMaterial({
    color: 0x263c45, roughness: 0.1, metalness: 0.5, clearcoat: 0.8, envMapIntensity: 1.1, transparent: true, opacity: 0.86
  });
  MAT.glassClear = new THREE.MeshPhysicalMaterial({
    color: 0xd6eef4, roughness: 0.03, metalness: 0.0, transparent: true, opacity: 0.18, envMapIntensity: 1.0,
    side: THREE.DoubleSide, depthWrite: false
  });

  // 地面
  MAT.grass = new THREE.MeshStandardMaterial({ map: TEX.grass, color: 0xffffff, roughness: 0.96, metalness: 0.0, envMapIntensity: 0.2 });
  MAT.grass.map = TEX.grass.clone(); MAT.grass.map.repeat.set(38, 32); MAT.grass.map.needsUpdate = true;
  MAT.grassPlain = new THREE.MeshStandardMaterial({ color: 0x5b8a44, roughness: 0.96 });
  MAT.paver = new THREE.MeshStandardMaterial({ map: TEX.paver, color: 0xffffff, roughness: 0.82, metalness: 0.02, envMapIntensity: 0.45 });
  MAT.paver.map = TEX.paver.clone(); MAT.paver.map.repeat.set(1, 1); MAT.paver.map.needsUpdate = true;
  MAT.paverWet = MAT.paver;
  MAT.asphalt = new THREE.MeshStandardMaterial({ map: TEX.asphalt, color: 0xffffff, roughness: 0.93, metalness: 0.02, envMapIntensity: 0.35 });
  MAT.asphalt.map = TEX.asphalt.clone(); MAT.asphalt.map.repeat.set(1, 1); MAT.asphalt.map.needsUpdate = true;
  MAT.floorTile = new THREE.MeshStandardMaterial({ map: TEX.floorTile, color: 0xffffff, roughness: 0.32, metalness: 0.05, envMapIntensity: 0.7 });
  MAT.floorTile.map = TEX.floorTile.clone(); MAT.floorTile.map.repeat.set(3, 3); MAT.floorTile.map.needsUpdate = true;
  MAT.gymFloor = new THREE.MeshStandardMaterial({ map: TEX.gymFloor, color: 0xffffff, roughness: 0.38, metalness: 0.02, envMapIntensity: 0.55 });
  MAT.roof = new THREE.MeshStandardMaterial({ map: TEX.concrete, color: 0xdad5c8, roughness: 0.9, envMapIntensity: 0.35 });
  MAT.roof.map = TEX.concrete.clone(); MAT.roof.map.repeat.set(6, 3); MAT.roof.map.needsUpdate = true;

  // 树 / 植被（按树种分材质，换季时统一改色）
  // 树冠占屏幕面积很大：改用更便宜的 Lambert 材质（无环境反射 / PBR），明显减轻片元着色负担
  const leafMat = (color, rough = 0.86) => new THREE.MeshLambertMaterial({ color });
  MAT.leafCamphor = leafMat(0x3f8a3e);
  MAT.leafGinkgo = leafMat(0x4f9a44);
  MAT.leafMaple = leafMat(0x4e9346);
  MAT.leafBlossom = leafMat(0xf29bb5);
  MAT.leafPalm = leafMat(0x3d8748);
  MAT.leafForest = leafMat(0x2f6e3d);
  MAT.leafForestLight = leafMat(0x4c8b48);
  MAT.leafBamboo = leafMat(0x5b9b4f);
  MAT.leafHedge = leafMat(0x4e8a45);
  MAT.leafTopiary = leafMat(0x568f45);
  MAT.bark = new THREE.MeshStandardMaterial({ map: TEX.bark, color: 0xffffff, roughness: 0.95, envMapIntensity: 0.15 });
  MAT.bark.map = TEX.bark.clone(); MAT.bark.map.repeat.set(1.5, 2.5); MAT.bark.map.needsUpdate = true;
  MAT.trunkPalm = new THREE.MeshStandardMaterial({ map: TEX.bark, color: 0xa99579, roughness: 0.9 });
  MAT.trunkPalm.map = TEX.bark.clone(); MAT.trunkPalm.map.repeat.set(2, 4); MAT.trunkPalm.map.needsUpdate = true;

  // 雪 / 冰 / 水
  MAT.snow = new THREE.MeshStandardMaterial({ map: TEX.snow, color: 0xffffff, roughness: 0.88, metalness: 0.0, transparent: true, opacity: 0, depthWrite: false, envMapIntensity: 0.5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  MAT.snowSolid = new THREE.MeshStandardMaterial({ map: TEX.snow, color: 0xffffff, roughness: 0.9, transparent: true, opacity: 0, envMapIntensity: 0.4, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  MAT.ice = new THREE.MeshPhysicalMaterial({ color: 0xd3e9f6, roughness: 0.03, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.02, transparent: true, opacity: 0, envMapIntensity: 1.6, depthWrite: false });
  MAT.iceSolid = new THREE.MeshPhysicalMaterial({ color: 0xd8edf8, roughness: 0.06, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.05, transparent: true, opacity: 0, envMapIntensity: 1.3 });
  MAT.puddle = new THREE.MeshPhysicalMaterial({ color: 0x283b40, roughness: 0.025, metalness: 0.0, clearcoat: 1, clearcoatRoughness: 0.015, transparent: true, opacity: 0, envMapIntensity: 1.4, depthWrite: false, side: THREE.DoubleSide });
  MAT.water = new THREE.MeshPhysicalMaterial({ color: 0x2e5c62, roughness: 0.06, metalness: 0.1, clearcoat: 1, transparent: true, opacity: 0.82, envMapIntensity: 1.2 });
  MAT.waterNormal = TEX.waterNormal;

  // 发光体
  MAT.lightPanel = new THREE.MeshStandardMaterial({ color: 0xfff6e2, emissive: 0xfff1d2, emissiveIntensity: 1.6, roughness: 0.5 });
  MAT.lightWarm = new THREE.MeshStandardMaterial({ color: 0xffe9c4, emissive: 0xffc97d, emissiveIntensity: 2.0, roughness: 0.6 });
  MAT.screen = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  MAT.flagRed = new THREE.MeshStandardMaterial({ color: 0xd7272b, roughness: 0.8, side: THREE.DoubleSide });
  MAT.flagYellow = new THREE.MeshStandardMaterial({ color: 0xf5d13d, roughness: 0.8, side: THREE.DoubleSide });
  MAT.pinkUmbrella = new THREE.MeshStandardMaterial({ color: 0xe97f9d, roughness: 0.72, side: THREE.DoubleSide });
  MAT.umbrellaWhite = new THREE.MeshStandardMaterial({ color: 0xf1ede4, roughness: 0.7, side: THREE.DoubleSide });

  // 人物 / 学生
  MAT.skin = new THREE.MeshStandardMaterial({ color: 0xf0c9a8, roughness: 0.7 });
  MAT.uniformWhite = new THREE.MeshStandardMaterial({ color: 0xf3f5f2, roughness: 0.8 });
  MAT.uniformBlue = new THREE.MeshStandardMaterial({ color: 0x2d5a9e, roughness: 0.8 });
  MAT.hair = new THREE.MeshStandardMaterial({ color: 0x1e1b19, roughness: 0.85 });
  MAT.trousers = new THREE.MeshStandardMaterial({ color: 0x273245, roughness: 0.9 });

  // 天空 / 环境
  initSky();
  initEnvironment();
}

/* ------------------------------ 天空 ------------------------------ */
function initSky() {
  SKY.uniforms = {
    uTop: { value: C(0x4c95e6) }, uHorizon: { value: C(0xcfe5f7) }, uHaze: { value: C(0xdce9ef) },
    uGround: { value: C(0x6f856b) }, uSunDir: { value: new THREE.Vector3(-0.35, 0.8, 0.48).normalize() },
    uSunColor: { value: C(0xfff2cf) }, uCloudCover: { value: 0.28 }, uCloudTint: { value: C(0xffffff) },
    uCloudShade: { value: C(0x9ba9b8) }, uTime: { value: 0 }, uFlash: { value: 0 }, uSunStrength: { value: 1.0 }
  };
  // 软件渲染省电天空：去掉 4 次 5 层噪声云，只保留渐变、太阳光晕、雾霭；颜色仍随天气更新
  const fastSkyFrag = /* glsl */`
    varying vec3 vDir;
    uniform vec3 uTop, uHorizon, uHaze, uGround, uSunDir, uSunColor;
    uniform float uSunStrength, uFlash;
    void main() {
      vec3 dir = normalize(vDir);
      float y = dir.y;
      vec3 col = mix(uHorizon, uTop, pow(clamp(y, 0.0, 1.0), 0.52));
      if (y < 0.0) col = mix(uHaze, uGround, smoothstep(0.0, -0.22, y));
      float hz = pow(1.0 - clamp(y, 0.0, 1.0), 4.0);
      col = mix(col, uHaze, hz * 0.72);
      float sd = max(dot(dir, normalize(uSunDir)), 0.0);
      col += uSunColor * (pow(sd, 64.0) * 2.0 + pow(sd, 4.0) * 0.2) * uSunStrength;
      col += vec3(0.55, 0.65, 0.8) * uFlash * (0.25 + 0.35 * y);
      gl_FragColor = vec4(col, 1.0);
    }`;
  SKY.material = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: true, fog: false,
    uniforms: SKY.uniforms,
    vertexShader: /* glsl */`
      varying vec3 vDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vDir = wp.xyz - cameraPosition;
        gl_Position = projectionMatrix * viewMatrix * wp;
        gl_Position.z = gl_Position.w; // 永远位于最远处
      }`,
    fragmentShader: ENV.softwareGL ? fastSkyFrag : /* glsl */`
      varying vec3 vDir;
      uniform vec3 uTop, uHorizon, uHaze, uGround, uSunDir, uSunColor, uCloudTint, uCloudShade;
      uniform float uCloudCover, uTime, uFlash, uSunStrength;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      // 3 层噪声已经足够表现薄云；每像素少算 40% 的噪声采样，天空占满屏时能省下大量片元时间
      float fbm(vec2 p) {
        float v = 0.0, a = 0.5; mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
        for (int i = 0; i < 3; i++) { v += a * noise(p); p = m * p; a *= 0.5; }
        return v;
      }
      void main() {
        vec3 dir = normalize(vDir);
        float y = dir.y;
        float t = pow(clamp(y, 0.0, 1.0), 0.52);
        vec3 col = mix(uHorizon, uTop, t);
        // 太阳光晕与日轮
        float sd = max(dot(dir, normalize(uSunDir)), 0.0);
        float sun = pow(sd, 1400.0) * 16.0 + pow(sd, 180.0) * 1.4 + pow(sd, 18.0) * 0.34;
        col += uSunColor * sun * uSunStrength * (1.0 - uCloudCover * 0.72);
        // 高空薄云（无云 / 阴天画面外直接跳过整段噪声计算）
        if (y > 0.01 && uCloudCover > 0.01) {
          vec2 p = dir.xz / (y + 0.14) * 1.15 + vec2(uTime * 0.006, uTime * 0.0025);
          float n = fbm(p + 3.1) * 0.72 + fbm(p * 2.4 + 9.0) * 0.28;
          float cover = uCloudCover;
          float c = smoothstep(1.0 - cover * 0.96, 1.0 - cover * 0.96 + 0.34, n);
          float c2 = smoothstep(0.55, 1.0, fbm(p * 1.6 + 4.0)) * 0.35;
          c = clamp(c + c2 * cover, 0.0, 1.0);
          float shade = smoothstep(0.25, 0.9, fbm(p * 1.7 + 12.0));
          vec3 cloudCol = mix(uCloudTint, uCloudShade, shade * 0.55);
          // 云边被太阳照亮
          cloudCol += uSunColor * pow(sd, 6.0) * 0.35 * (1.0 - shade);
          float horizonFade = smoothstep(0.0, 0.18, y);
          col = mix(col, cloudCol, c * horizonFade * 0.94);
        }
        // 地平线雾霭
        float hz = pow(1.0 - clamp(y, 0.0, 1.0), 4.0);
        col = mix(col, uHaze, hz * 0.72);
        // 下半球
        if (y < 0.0) col = mix(uHaze, uGround, smoothstep(0.0, -0.22, y));
        col += vec3(0.55, 0.65, 0.8) * uFlash * (0.25 + 0.35 * y);
        gl_FragColor = vec4(col, 1.0);
      }`
  });
  SKY.mesh = new THREE.Mesh(new THREE.SphereGeometry(520, 48, 32), SKY.material);
  SKY.mesh.frustumCulled = false;
  SKY.mesh.renderOrder = -10;
  scene.add(SKY.mesh);

  // 太阳光晕精灵
  SKY.glowMat = new THREE.SpriteMaterial({ map: TEX.sunGlow, color: 0xfff0d2, transparent: true, opacity: 0.85, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending, fog: false });
  SKY.glow = new THREE.Sprite(SKY.glowMat);
  SKY.glow.scale.set(90, 90, 1);
  SKY.glow.frustumCulled = false;
  scene.add(SKY.glow);
}

/* ------------------------------ 环境反射 ------------------------------ */
function initEnvironment() {
  SKY.envScene = new THREE.Scene();
  SKY.envUniforms = {
    uTop: { value: C(0x4c95e6) }, uHorizon: { value: C(0xcfe5f7) }, uGround: { value: C(0x566b55) },
    uSunDir: { value: new THREE.Vector3(-0.35, 0.8, 0.48).normalize() }, uSunColor: { value: C(0xfff2cf) }
  };
  const envMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: SKY.envUniforms,
    vertexShader: `varying vec3 vDir; void main(){ vec4 wp = modelMatrix * vec4(position,1.0); vDir = wp.xyz - cameraPosition; gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragmentShader: `varying vec3 vDir; uniform vec3 uTop, uHorizon, uGround, uSunDir, uSunColor;
      void main(){ vec3 d = normalize(vDir); float y = d.y;
        vec3 col = y > 0.0 ? mix(uHorizon, uTop, pow(y, 0.5)) : mix(uHorizon, uGround, pow(-y, 0.35));
        float sd = max(dot(d, normalize(uSunDir)), 0.0);
        col += uSunColor * (pow(sd, 900.0) * 22.0 + pow(sd, 26.0) * 0.5 + pow(sd, 5.0) * 0.16);
        gl_FragColor = vec4(col, 1.0);
      }`
  });
  SKY.envMesh = new THREE.Mesh(new THREE.SphereGeometry(40, 32, 20), envMat);
  SKY.envScene.add(SKY.envMesh);
  SKY.pmrem = new THREE.PMREMGenerator(renderer);
  SKY.pmrem.compileEquirectangularShader();
  SKY.envRT = null;
  refreshEnvironment();
}

function refreshEnvironment() {
  if (ENV.cheapMats) return;   // 全场景已是 Lambert，不再需要 PMREM 环境贴图（也省掉启动时的一次重渲染）
  // 由天气系统在环境参数变化时调用（保持节流）
  const u = SKY.envUniforms, s = SKY.uniforms;
  u.uTop.value.copy(s.uTop.value); u.uHorizon.value.copy(s.uHorizon.value); u.uGround.value.copy(s.uGround.value);
  u.uSunDir.value.copy(s.uSunDir.value); u.uSunColor.value.copy(s.uSunColor.value);
  try {
    const next = SKY.pmrem.fromScene(SKY.envScene, 0.035, 0.1, 100);
    if (SKY.envRT) SKY.envRT.dispose();
    SKY.envRT = next;
    scene.environment = next.texture;
  } catch (err) { console.warn('环境反射生成失败', err); }
}

/** 按渲染距离设置雾的远端（保证区块边缘被雾遮住；下雨/下雪时雾更近） */
function updateDistanceFog(weatherDensity) {
  if (typeof scene === 'undefined' || !scene || !scene.fog) return;
  const R = (typeof ENV !== 'undefined' && ENV.renderMeters) ? ENV.renderMeters : 128;
  const fog = scene.fog;
  const d = Math.max(0.0001, weatherDensity || 0.0026);
  if (fog.isFog) {
    const wet = clamp(d / 0.0027, 1, 4.2);
    fog.near = R * Math.max(0.42, 0.82 - 0.06 * (wet - 1));
    fog.far = R * Math.max(0.66, 1.0 - 0.085 * (wet - 1));
  } else if (fog.isFogExp2) {
    fog.density = d;
  }
}

/** 由天气系统调用的天空外观更新（不直接生成 PMREM，由 main 节流） */
function applySkyColors(top, horizon, haze, ground, sunDir, sunColor, cloudCover, cloudTint, cloudShade, sunStrength) {
  const u = SKY.uniforms;
  u.uTop.value.copy(top); u.uHorizon.value.copy(horizon); u.uHaze.value.copy(haze); u.uGround.value.copy(ground);
  u.uSunDir.value.copy(sunDir); u.uSunColor.value.copy(sunColor);
  u.uCloudCover.value = cloudCover; u.uCloudTint.value.copy(cloudTint); u.uCloudShade.value.copy(cloudShade);
  u.uSunStrength.value = sunStrength;
}
