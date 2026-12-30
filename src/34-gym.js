/* ==========================================================================
   34 — 艺术馆（地上 · 大型会议室）与 体育馆（地下 · 篮/足/羽球场）
   艺术馆沿用原 34-gym 的建筑外壳 GYM；原室内球场整体移到地下 UG，
   并通过启明楼西端的楼梯间（走廊尽头）上下。
   ========================================================================== */
const GYM = { x0: -43.0, x1: -31.0, z0: -2.0, z1: 11.0, h: 8.4, ceil: 7.9 };
/** 地下体育馆（内部可用范围） */
const UG = { x0: -53.0, x1: -29.8, z0: -12.0, z1: 13.0, floor: -5.2, ceil: -0.62 };
/** 启明楼西端楼梯间（从一层走廊下到体育馆） */
const UGS = { x0: -36.65, x1: -27.5, z0: 12.7, z1: 15.6, yTop: 0, yBot: -5.2, roof: 3.8, stairXTop: -28.6, stairXBot: -35.2 };

const NET_TEX = (() => {
  const { c, x } = makeCanvas(128, 128);
  x.clearRect(0, 0, 128, 128);
  x.strokeStyle = 'rgba(245,245,240,0.85)'; x.lineWidth = 2;
  for (let i = 0; i <= 128; i += 16) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 128); x.stroke(); x.beginPath(); x.moveTo(0, i); x.lineTo(128, i); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(5, 2); t.colorSpace = THREE.SRGBColorSpace;
  return t;
})();

/* ------------------------------ 通用：用顶点色把人物合并成一个网格 ------------------------------ */
// 人物只是远景小模型：用低面数几何即可。之前 41 位参会者就占了 15 万三角形，
// 是场景顶点开销的大头；降低分段后外形几乎不变，三角形少 2/3。
const FIG_GEO = {
  box: new THREE.BoxGeometry(1, 1, 1),
  sph: new THREE.SphereGeometry(1, 8, 6),
  cap: new THREE.CapsuleGeometry(1, 1, 3, 6),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 8)
};
// 会场里 40 多位参会者离镜头较远：再用更省的一段低模（三角面约少一半）
const FIG_GEO_LO = {
  box: FIG_GEO.box,
  sph: new THREE.SphereGeometry(1, 6, 4),
  cap: new THREE.CapsuleGeometry(1, 1, 2, 4),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 6),
  // 只盖头顶的"发帽"（和原模型的 SphereGeometry 半球参数一致），否则整颗头会被头发包住看不到脸
  hair: new THREE.SphereGeometry(1, 6, 4, 0, Math.PI * 2, 0, Math.PI * 0.62)
};
function figPart(parts, geo, color, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) {
  const g = geo.clone();
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
    new THREE.Vector3(sx, sy, sz)
  );
  g.applyMatrix4(m);
  const n = g.attributes.position.count, arr = new Float32Array(n * 3);
  const c = new THREE.Color(color);
  for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  parts.push(g);
}
let MAT_FIGURE = null;
function figureMesh(parts, name = 'figure') {
  if (!MAT_FIGURE) {
    MAT_FIGURE = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0.0, envMapIntensity: 0.35 });
    MAT_FIGURE.name = 'figure';
  }
  const merged = mergeGeometries(parts);
  parts.forEach(g => g.dispose());
  const m = new THREE.Mesh(merged, MAT_FIGURE);
  m.castShadow = true; m.receiveShadow = false; m.name = name;
  return m;
}

/** 坐着的会议参与者 / 学生（低面数、单网格、可被击倒后隐藏） */
function makeSeatedFigureMesh(accent = 0x2d5a9e, seed = 1) {
  const r = makeRNG((hashString ? hashString(String(seed)) : Math.floor(seed * 997)) || 1);
  const skin = 0xf0c9a8, hair = 0x1e1b19, shirt = 0xf3f5f2, pants = 0x273245, accentCol = new THREE.Color(accent).lerp(new THREE.Color(0x20375e), 0.5).getHex();
  const p = [];
  for (const s of [-1, 1]) {
    figPart(p, FIG_GEO_LO.cap, pants, -0.18, 0.5, s * 0.11, 0.065, 0.115, 0.065, 0, 0, Math.PI / 2);
    figPart(p, FIG_GEO_LO.cap, pants, -0.37, 0.27, s * 0.11, 0.055, 0.115, 0.055);
    figPart(p, FIG_GEO_LO.box, 0xe9e9e4, -0.43, 0.045, s * 0.11, 0.22, 0.07, 0.13);
    // 手臂
    figPart(p, FIG_GEO_LO.cap, shirt, 0.04, 1.0, s * 0.2, 0.05, 0.13, 0.05, 0, 0, 0.12);
    figPart(p, FIG_GEO_LO.cap, shirt, -0.16, 0.82, s * 0.19, 0.042, 0.115, 0.042, 0, 0, Math.PI / 2);
    figPart(p, FIG_GEO_LO.sph, skin, -0.36, 0.82, s * 0.19, 0.052, 0.04, 0.05);
  }
  figPart(p, FIG_GEO_LO.cyl, shirt, 0.01, 0.84, 0, 0.185, 0.52, 0.14);
  figPart(p, FIG_GEO_LO.cyl, accentCol, 0.01, 0.61, 0, 0.19, 0.09, 0.145);
  figPart(p, FIG_GEO_LO.box, accentCol, -0.155, 0.9, 0, 0.02, 0.34, 0.04);
  figPart(p, FIG_GEO_LO.cyl, skin, 0.03, 1.14, 0, 0.05, 0.09, 0.05);
  // 头与头发：后脑勺整片都是头发（从背后看明显是后脑勺，不会露出皮肤被误认为朝后坐）
  figPart(p, FIG_GEO_LO.sph, skin, 0.06, 1.27, 0, 0.142, 0.15, 0.135);
  figPart(p, FIG_GEO_LO.sph, hair, 0.065, 1.33, 0.01, 0.155, 0.115, 0.145);
  figPart(p, FIG_GEO_LO.sph, hair, 0.125, 1.27, 0, 0.1, 0.145, 0.142);
  figPart(p, FIG_GEO_LO.sph, hair, 0.18, 1.23, 0, 0.085, 0.125, 0.13);
  if (r() > 0.5) figPart(p, FIG_GEO_LO.cap, hair, 0.22, 1.17, 0.05, 0.042, 0.14, 0.042, -0.3, 0, 0.45);
  return figureMesh(p, 'seated-figure');
}

/** 站立人物（单网格）；用于警卫、讲者等。opts.cap/uniform 支持。 */
function makeStandingFigureMesh(opts = {}) {
  const skin = opts.skin || 0xf0c9a8, shirt = opts.shirt || 0xf3f5f2, pants = opts.pants || 0x273245;
  const accent = opts.accent || 0x2d5a9e, hair = opts.hair || 0x1e1b19;
  const p = [];
  for (const s of [-1, 1]) {
    figPart(p, FIG_GEO.cap, pants, s * 0.105, 0.57, 0, 0.065, 0.2, 0.065);
    figPart(p, FIG_GEO.box, opts.shoes || 0x242a2c, s * 0.105, 0.05, -0.04, 0.13, 0.08, 0.24);
    figPart(p, FIG_GEO.cap, shirt, s * 0.21, 0.75, 0, 0.047, 0.18, 0.047);
    figPart(p, FIG_GEO.sph, skin, s * 0.21, 0.42, 0, 0.048, 0.055, 0.048);
  }
  figPart(p, FIG_GEO.cyl, shirt, 0, 1.09, 0, 0.16, 0.52, 0.115);
  figPart(p, FIG_GEO.cyl, accent, 0, 0.86, 0, 0.185, 0.09, 0.13);
  figPart(p, FIG_GEO.box, accent, 0, 1.08, -0.115, 0.025, 0.36, 0.02);
  // 腰带 / 警用腰带
  if (opts.belt) {
    figPart(p, FIG_GEO.cyl, 0x151a1d, 0, 0.83, 0, 0.19, 0.09, 0.135);
    figPart(p, FIG_GEO.box, 0xd9b451, 0, 0.83, -0.135, 0.07, 0.07, 0.02);
  }
  figPart(p, FIG_GEO.cyl, skin, 0, 1.36, 0, 0.05, 0.09, 0.05);
  figPart(p, FIG_GEO.sph, skin, 0, 1.52, 0, 0.145, 0.153, 0.138);
  figPart(p, FIG_GEO.sph, hair, 0, 1.565, 0.01, 0.152, 0.118, 0.142);
  if (opts.ponytail) figPart(p, FIG_GEO.cap, hair, 0, 1.42, 0.17, 0.045, 0.11, 0.045, 0.4, 0, 0);
  if (opts.cap) {
    // 警帽 / 便帽
    const capCol = opts.capColor || 0x1d2a3a;
    figPart(p, FIG_GEO.cyl, capCol, 0, 1.66, 0.0, 0.16, 0.09, 0.16);
    figPart(p, FIG_GEO.box, capCol, 0, 1.615, -0.15, 0.25, 0.035, 0.16);
    figPart(p, FIG_GEO.box, opts.badge || 0xd9b451, 0, 1.67, -0.162, 0.055, 0.05, 0.012);
  }
  if (opts.badge) figPart(p, FIG_GEO.box, opts.badge, 0.09, 1.2, -0.13, 0.055, 0.06, 0.012);
  return figureMesh(p, opts.name || 'standing-figure');
}

/* ------------------------------ 地上：艺术馆外壳 ------------------------------ */
function buildGymShell() {
  const G = GYM;
  // 碰撞：南、北、西、东墙（可攀爬；东侧留门，南立面因会议室改为实体墙）
  addWallCollider(G.x0, G.x1, 0, G.h, G.z1 - 0.3, G.z1, { tag: 'art-south' });
  addWallCollider(G.x0, G.x1, 0, G.h, G.z0, G.z0 + 0.3, { tag: 'art-north' });
  addWallCollider(G.x0, G.x0 + 0.3, 0, G.h, G.z0, G.z1, { tag: 'art-west' });
  for (const [a, b] of [[G.z0, 5.2], [8.2, G.z1]]) addWallCollider(G.x1 - 0.3, G.x1, 0, G.h, a, b, { tag: 'art-east' });
  // 顶板
  addCollider(G.x0, G.x1, G.ceil, G.h, G.z0, G.z1, { tag: 'art-roof' });
  WORLD.snowSurfaces.push({ x0: G.x0, x1: G.x1, z0: G.z0, z1: G.z1, y: G.h, kind: 'roof' });

  // 屋顶铺装
  MAT.roofDeck = MAT.roofDeck || new THREE.MeshStandardMaterial({ color: 0xbdb7a9, roughness: 0.93 });
  addPavedRect(G.x0 + 0.15, G.x1 - 0.15, G.z0 + 0.15, G.z1 - 0.15, MAT.roofDeck, G.h + 0.012, 0.18);
  // 室内天花
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(G.x1 - G.x0 - 0.6, G.z1 - G.z0 - 0.6), MAT.ceiling);
  ceiling.rotation.x = Math.PI / 2; ceiling.position.set((G.x0 + G.x1) / 2, G.ceil - 0.02, (G.z0 + G.z1) / 2); ceiling.receiveShadow = true; scene.add(ceiling);

  // 南立面（实墙 + 高窗带）
  {
    const z = G.z1 - 0.15, w = G.x1 - G.x0;
    const lower = makeBox(w, 0.95, 0.22, -37, 0.5, z, MAT.whiteWall); lower.receiveShadow = true; scene.add(lower);
    const upper = makeBox(w, G.h - 6.95, 0.22, -37, (G.h + 6.95) / 2, z, MAT.whiteWall); upper.receiveShadow = true; scene.add(upper);
    const glass = makeBox(w, 6.0, 0.035, -37, 3.95, z + 0.03, MAT.glassGround); scene.add(glass);
    for (const yy of [0.95, 3.95, 6.95]) { const bar = makeBox(w, 0.11, 0.16, -37, yy, z + 0.04, MAT.frame); scene.add(bar); }
    const n = 6;
    for (let i = 0; i <= n; i++) { const bar = makeBox(0.09, 6.05, 0.16, G.x0 + w * i / n, 3.95, z + 0.04, MAT.frame); scene.add(bar); }
    // 南立面馆名
    addSignPlane(makeTextTexture3D('艺 术 馆', { w: 768, h: 200, font: `700 124px ${CJK_SERIF}`, color: '#255a44', bg: 'rgba(0,0,0,0)' }), 2.2, 0.57, -37.0, G.h - 0.62, z + 0.15, 0, { transparent: true, alphaTest: 0.02 });
  }
  // 北立面（少量高窗）
  {
    const z = G.z0 + 0.15;
    const base = makeBox(G.x1 - G.x0, 2.4, 0.22, -37, 1.2, z, MAT.whiteWall); base.receiveShadow = true; scene.add(base);
    const top = makeBox(G.x1 - G.x0, G.h - 6.7, 0.22, -37, (G.h + 6.7) / 2, z, MAT.whiteWall); top.receiveShadow = true; scene.add(top);
    for (let k = 0; k < 3; k++) {
      const x = -41.4 + k * 4.4;
      const glass = makeBox(2.8, 4.3, 0.035, x, 4.55, z - 0.02, MAT.glassDark); scene.add(glass);
      for (const yy of [2.4, 6.7]) { const bar = makeBox(3.0, 0.1, 0.15, x, yy, z - 0.02, MAT.frame); scene.add(bar); }
      for (const xx of [x - 1.4, x, x + 1.4]) { const bar = makeBox(0.08, 4.4, 0.15, xx, 4.55, z - 0.02, MAT.frame); scene.add(bar); }
    }
    for (const yy of [2.4, 6.7]) { const band = makeBox(G.x1 - G.x0, 0.13, 0.2, -37, yy, z, MAT.whiteMetal); scene.add(band); }
  }
  // 西立面
  {
    const x = G.x0 + 0.15;
    const wall = makeBox(0.24, G.h, G.z1 - G.z0, x, G.h / 2, 4.5, MAT.whiteWall); wall.castShadow = true; wall.receiveShadow = true; scene.add(wall);
    for (let k = 0; k < 2; k++) {
      const z = 1.0 + k * 5.2;
      const glass = makeBox(0.035, 3.4, 2.4, x - 0.02, 4.7, z, MAT.glassDark); scene.add(glass);
      for (const yy of [3.0, 6.4]) { const bar = makeBox(0.15, 0.1, 2.6, x - 0.02, yy, z, MAT.frame); scene.add(bar); }
      for (const zz of [z - 1.2, z, z + 1.2]) { const bar = makeBox(0.15, 3.5, 0.08, x - 0.02, 4.7, zz, MAT.frame); scene.add(bar); }
    }
    for (const yy of [3.0, 6.4]) { const band = makeBox(0.2, 0.14, G.z1 - G.z0, x, yy, 4.5, MAT.whiteMetal); scene.add(band); }
  }
  // 东立面（入口保留）
  {
    const x = G.x1 - 0.15;
    for (const [a, b] of [[G.z0, 5.2], [8.2, G.z1]]) {
      const w = b - a, zc = (a + b) / 2;
      const lower = makeBox(0.22, 0.95, w, x, 0.5, zc, MAT.whiteWall); lower.receiveShadow = true; scene.add(lower);
      const upper = makeBox(0.22, G.h - 6.95, w, x, (G.h + 6.95) / 2, zc, MAT.whiteWall); upper.receiveShadow = true; scene.add(upper);
      const glass = makeBox(0.035, 6.0, w, x - 0.03, 3.95, zc, MAT.glassGround); scene.add(glass);
      for (const yy of [0.95, 3.95, 6.95]) { const bar = makeBox(0.16, 0.11, w, x - 0.04, yy, zc, MAT.frame); scene.add(bar); }
      const n = Math.max(1, Math.round(w / 2.0));
      for (let i = 0; i <= n; i++) { const bar = makeBox(0.16, 6.05, 0.09, x - 0.04, 3.95, a + w * i / n, MAT.frame); scene.add(bar); }
    }
    const lintel = makeBox(0.24, G.h - 3.2, 3.0, x, (G.h + 3.2) / 2, 6.7, MAT.whiteWall); lintel.castShadow = true; scene.add(lintel);
    for (const z of [5.2, 8.2]) { const p = makeBox(0.2, 3.18, 0.12, x - 0.05, 1.59, z, MAT.frameDark); scene.add(p); }
    const top = makeBox(0.2, 0.12, 3.0, x - 0.05, 3.18, 6.7, MAT.frameDark); scene.add(top);
  }
  // 东侧入口雨棚与铺装
  {
    const eastCanopy = makeBox(1.5, 0.2, 3.8, -30.2, 3.45, 6.7, MAT.whiteMetal); eastCanopy.castShadow = true; scene.add(eastCanopy);
    addPavedRect(-31.2, -26.0, 4.2, 9.6, MAT.paver, 0.034, 0.3);
    addStrip(-29.5, 9.4, -29.5, 12.4, 2.5, MAT.paver, 0.033, 0.28);
  }
  // 馆名（东立面）
  addSignPlane(makeTextTexture3D('艺 术 馆', { w: 768, h: 200, font: `700 120px ${CJK_SERIF}`, color: '#255a44', bg: 'rgba(0,0,0,0)' }), 1.7, 0.44, -30.42, 3.48, 6.7, Math.PI / 2, { transparent: true, alphaTest: 0.02 });
  // 东门：真正的门洞玻璃门（在 z 5.2–8.2 之间，门扇沿 x 方向展开）
  buildArtEastDoors();
}

/** 东立面玻璃门（门洞在 z 5.2..8.2，x = G.x1 - 0.24 附近） */
function buildArtEastDoors() {
  const z0 = 5.2, z1 = 8.2, x = GYM.x1 - 0.26, yTop = 3.12;
  for (const z of [z0, z1]) { const p = makeBox(0.12, yTop, 0.12, x, yTop / 2, z, MAT.frameDark); p.castShadow = true; scene.add(p); }
  const leafW = 1.18;
  for (const s of [-1, 1]) {
    const g = new THREE.Group();
    const hingeZ = s < 0 ? z0 + 0.16 : z1 - 0.16;
    const off = -s * leafW / 2;
    const leaf = makeBox(0.045, yTop - 0.24, leafW, 0, (yTop - 0.14) / 2 + 0.04, off, MAT.glassClear); g.add(leaf);
    const stile = makeBox(0.06, yTop - 0.14, 0.07, 0, (yTop - 0.14) / 2 + 0.04, off + s * leafW / 2, MAT.frameDark); g.add(stile);
    const topBar = makeBox(0.06, 0.07, leafW, 0, yTop - 0.16, off, MAT.frameDark); g.add(topBar);
    const botBar = makeBox(0.06, 0.09, leafW, 0, 0.12, off, MAT.frameDark); g.add(botBar);
    const handle = makeBox(0.07, 0.5, 0.035, 0.06, 1.15, off + s * (leafW / 2 - 0.16), MAT.metalLight); g.add(handle);
    g.position.set(x + (s < 0 ? -0.08 : 0.08), 0, hingeZ);
    g.rotation.y = s * 0.95;
    scene.add(g);
  }
  const rail = makeBox(0.07, 0.05, z1 - z0 - 0.36, x, yTop - 0.2, 6.7, MAT.frameDark); scene.add(rail);
}

/* ------------------------------ 地上：艺术馆 · 大型会议室 ------------------------------ */
function buildGymInterior() {
  const G = GYM, ix0 = G.x0 + 0.3, ix1 = G.x1 - 0.3, iz0 = G.z0 + 0.3, iz1 = G.z1 - 0.3;

  // 地面：会议厅浅色木地板 + 深色地毯走道
  {
    if (!MAT.meetingFloor) {
      MAT.meetingFloor = new THREE.MeshStandardMaterial({ map: TEX.wood.clone(), color: 0xd9c19c, roughness: 0.62, envMapIntensity: 0.45 });
      MAT.meetingFloor.map.repeat.set(5, 5); MAT.meetingFloor.map.needsUpdate = true;
    }
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(ix1 - ix0, iz1 - iz0), MAT.meetingFloor);
    floor.rotation.x = -Math.PI / 2; floor.position.set((ix0 + ix1) / 2, 0.05, (iz0 + iz1) / 2); floor.receiveShadow = true; scene.add(floor);
    // 中央走道地毯（东西向，连接东门与舞台）
    const carpet = new THREE.MeshStandardMaterial({ color: 0x8b3b3d, roughness: 0.96 });
    addPavedRect(ix0 + 0.2, ix1, 4.72, 7.72, carpet, 0.058, 0.25);
    // 东侧纵向走道
    addPavedRect(ix1 - 0.2, ix1 + 0.02, iz0, 4.7, carpet, 0.058, 0.25);
    addPavedRect(ix1 - 0.2, ix1 + 0.02, 7.74, iz1, carpet, 0.058, 0.25);
    // 南门改实体墙后的装饰：大屏风壁画
  }

  // 舞台（西端）
  {
    const stage = makeBox(2.3, 0.55, 10.0, -41.55, 0.32, 5.5, MAT.wood); stage.castShadow = true; stage.receiveShadow = true; scene.add(stage);
    addCollider(-42.7, -40.4, 0, 0.55, 0.5, 10.5, { tag: 'stage' });
    const step = makeBox(0.32, 0.27, 2.2, -40.24, 0.185, 6.1, MAT.wood); scene.add(step);
    addCollider(-40.4, -40.08, 0, 0.27, 5.0, 7.2, { tag: 'stage-step' });
    const curtain = new THREE.Mesh(new THREE.PlaneGeometry(9.9, 4.2), new THREE.MeshStandardMaterial({ color: 0x8f1f24, roughness: 0.95, side: THREE.DoubleSide }));
    curtain.position.set(-42.65, 2.8, 5.5); curtain.rotation.y = Math.PI / 2; scene.add(curtain);
    for (let i = 0; i < 10; i++) {
      const fold = makeBox(0.12, 4.2, 0.22, -42.58, 2.8, 0.8 + i * 1.05, new THREE.MeshStandardMaterial({ color: i % 2 ? 0x7a1a20 : 0x9c262b, roughness: 0.95 }));
      scene.add(fold);
    }
    // 讲台与话筒
    const podium = makeBox(0.6, 1.1, 0.8, -41.3, 1.12, 6.0, MAT.woodDark); scene.add(podium);
    const mic = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.38, 6), MAT.black); mic.position.set(-41.28, 1.86, 6.0); mic.rotation.z = 0.35; scene.add(mic);
    const micHead = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), MAT.black); micHead.position.set(-41.22, 2.05, 6.0); scene.add(micHead);
    // 舞台横幅
    addSignPlane(makeTextTexture3D('华侨城中学 · 教职工大会', { w: 1800, h: 220, font: `700 120px ${CJK_SERIF}`, color: '#f4e7c4', bg: 'rgba(128,26,32,0.97)' }), 7.2, 0.88, -42.5, 5.1, 5.5, Math.PI / 2, { transparent: false, alphaTest: 0, roughness: 0.85 });
    // 讲台前的绿植
    addPottedPlant(-41.75, 0.6, 1.35, 0.3, 0.9, 'mid');
    addPottedPlant(-41.75, 0.6, 9.7, 0.3, 0.9, 'mid');
    // 舞台下沿 LED 灯带
    const strip = makeBox(0.04, 0.05, 10.0, -40.18, 0.09, 5.5, MAT.lightWarm); scene.add(strip);
  }

  // 讲者（站在讲台后，可被球击中，20 点生命）
  {
    const speaker = new THREE.Group();
    const body = makeStandingFigureMesh({ shirt: 0xf3f5f2, pants: 0x33445c, accent: 0x2d5a9e, name: 'speaker', ponytail: false });
    speaker.add(body);
    speaker.position.set(-41.55, 0.6, 6.0); speaker.rotation.y = -Math.PI / 2;
    scene.add(speaker);
    WORLD.speaker = speaker;
    if (typeof registerCreature === 'function') {
      registerCreature({ group: speaker, kind: 'speaker', name: '主持人', height: 1.75, radius: 0.4, home: { x: speaker.position.x, y: speaker.position.y, z: speaker.position.z } });
    }
  }

  // 会议桌椅 + 参会人员（40+ 人）
  {
    const rows = [-39.9, -37.7, -35.5, -33.3];
    const tableZs = [-0.6, 1.5, 3.6, 8.85];
    const clothMat = new THREE.MeshStandardMaterial({ color: 0x30574a, roughness: 0.93 });
    const skirtMat = new THREE.MeshStandardMaterial({ color: 0x254639, roughness: 0.95 });
    const paperMat = new THREE.MeshStandardMaterial({ color: 0xf1ecdd, roughness: 0.9 });
    const bottleMat = new THREE.MeshPhysicalMaterial({ color: 0xbfe4ef, roughness: 0.08, transparent: true, opacity: 0.72, envMapIntensity: 1.0 });
    const seatAccents = [0x2d5a9e, 0x3f7a5f, 0x3e6e98, 0x7a5c9b, 0x9a5b4b, 0x4a6d8f];
    const skipSeats = new Set([3, 11, 18, 25, 31, 40, 46]);
    let seatIndex = 0, peopleCount = 0;
    WORLD.attendees = [];
    for (let ri = 0; ri < rows.length; ri++) {
      const tx = rows[ri];
      for (let ti = 0; ti < tableZs.length; ti++) {
        const tz = tableZs[ti];
        // 长条会议桌：桌面 + 桌布 + 挡板
        const top = makeBox(0.62, 0.055, 2.06, tx, 0.765, tz, clothMat); top.castShadow = true; top.receiveShadow = true; scene.add(top);
        const apron = makeBox(0.58, 0.18, 2.02, tx, 0.64, tz, skirtMat); scene.add(apron);
        for (const dz of [-0.95, 0.95]) { const leg = makeBox(0.5, 0.7, 0.06, tx, 0.35, tz + dz, MAT.metal); scene.add(leg); }
        // 桌面：文件、矿泉水、话筒
        for (let k = 0; k < 3; k++) {
          const sz = tz - 0.65 + k * 0.65;
          const paper = makeBox(0.3, 0.012, 0.4, tx - 0.08, 0.8, sz, paperMat); scene.add(paper);
          const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.16, 10), bottleMat); cup.position.set(tx + 0.16, 0.875, sz + 0.19); scene.add(cup);
          const mic = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.012, 0.26, 6), MAT.black); mic.position.set(tx - 0.2, 0.92, sz - 0.18); mic.rotation.z = 0.3; scene.add(mic);
        }
        // 椅子与参会者（面向舞台 -x）
        for (let k = 0; k < 3; k++) {
          const sz = tz - 0.65 + k * 0.65;
          const cx = tx + 0.57;
          const seat = makeBox(0.42, 0.05, 0.42, cx, 0.46, sz, MAT.black); scene.add(seat);
          const back = makeBox(0.05, 0.42, 0.42, cx + 0.2, 0.75, sz, MAT.black); scene.add(back);
          for (const dz of [-0.17, 0.17]) { const leg = makeBox(0.035, 0.44, 0.035, cx + 0.02, 0.23, sz + dz, MAT.metal); scene.add(leg); }
          if (skipSeats.has(seatIndex)) { addSeat(cx, 0.49, sz, Math.PI / 2, 0.05, 'meeting'); seatIndex++; continue; }
          seatIndex++;
          const g = new THREE.Group();
          const figure = makeSeatedFigureMesh(seatAccents[(ri + ti + k) % seatAccents.length], ri * 100 + ti * 10 + k + 7);
          g.add(figure);
          g.position.set(tx + 0.55, 0.055, sz);
          scene.add(g);
          WORLD.attendees.push(g);
          if (typeof registerCreature === 'function') {
            registerCreature({ group: g, kind: 'attendee', name: '参会老师', hp: 20, maxHp: 20, height: 1.5, radius: 0.36, hideTarget: g, accent: seatAccents[(ri + ti + k) % seatAccents.length], home: { x: g.position.x, y: g.position.y, z: g.position.z } });
          }
          peopleCount++;
        }
      }
      // 每排会议桌椅的整组碰撞（中间走道 z 4.72–7.72 保持畅通）
      addCollider(tx - 0.37, tx + 1.05, 0, 1.12, iz0 + 0.02, 4.68, { tag: 'meeting-row' });
      addCollider(tx - 0.37, tx + 1.05, 0, 1.12, 7.78, iz1 - 0.02, { tag: 'meeting-row' });
    }
    WORLD.meetingCount = peopleCount + 1;
  }

  // 墙面：馆名、标语、艺术展板
  addSignPlane(makeTextTexture3D('艺 术 馆  ·  多 功 能 会 议 厅', { w: 1600, h: 150, font: `600 78px ${CJK_SERIF}`, color: '#255a44', bg: 'rgba(244,240,230,0.94)' }), 5.0, 0.46, -31.34, 3.62, 6.7, -Math.PI / 2, { transparent: false, alphaTest: 0, roughness: 0.8 });
  // 北墙上部实墙带（高窗上方）
  addSignPlane(makeTextTexture3D('像 树 一 样 成 长', { w: 1400, h: 180, font: `700 100px ${CJK_SERIF}`, color: '#f2e2bf', bg: 'rgba(38,84,66,0.95)' }), 6.2, 0.8, -37.0, 7.48, -1.63, 0, { transparent: false, alphaTest: 0, roughness: 0.82 });
  // 北墙下部实墙带（高窗下方、窗台以上）
  addSignPlane(makeTextTexture3D('立 志 立 德  ·  求 实 求 新', { w: 1500, h: 170, font: `600 90px ${CJK_SERIF}`, color: '#2c5d48', bg: 'rgba(0,0,0,0)' }), 5.4, 0.61, -37.0, 1.78, -1.63, 0, { transparent: true, alphaTest: 0.02 });
  // 艺术展板（抽象画/海报，沿北墙与南墙）
  {
    // 高窗之间的实墙竖条（北墙）
    const artSpots = [[-39.15, -1.62, 1.22], [-34.78, -1.62, 1.28]];
    const palette = [['#d98a5f', '#f2d6a2', '#3f6c7a', '#f5ecd9'], ['#8c3f4a', '#e9c46a', '#2a6f6b', '#f4e8d6']];
    artSpots.forEach(([x, z, w], i) => {
      const { c, x: cx } = makeCanvas(256, 200);
      const pal = palette[i % palette.length];
      cx.fillStyle = pal[3]; cx.fillRect(0, 0, 256, 200);
      const r2 = makeRNG(700 + i * 37);
      for (let k = 0; k < 16; k++) {
        cx.fillStyle = pal[Math.floor(r2() * 3)]; cx.globalAlpha = 0.55 + r2() * 0.35;
        if (k % 3 === 0) cx.fillRect(r2() * 220, r2() * 150, 30 + r2() * 90, 8 + r2() * 32);
        else { cx.beginPath(); cx.ellipse(30 + r2() * 195, 25 + r2() * 150, 10 + r2() * 46, 8 + r2() * 30, r2() * 3, 0, TAU); cx.fill(); }
      }
      cx.globalAlpha = 1;
      const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
      const frame = makeBox(w + 0.14, 1.3, 0.06, x, 4.35, z, MAT.woodDark); scene.add(frame);
      const pic = new THREE.Mesh(new THREE.PlaneGeometry(w, 1.1), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 }));
      pic.position.set(x, 4.35, z + 0.036); scene.add(pic);
    });
  }

  // 天花：灯带 + 吊扇 + 灯光
  for (let i = 0; i < 4; i++) {
    for (const z of [2.4, 8.2]) {
      const l = makeBox(1.5, 0.05, 0.55, -41.2 + i * 2.8, 7.84, z, MAT.lightPanel); scene.add(l);
    }
  }
  makeCeilingFan(-38.0, 7.5, 0.9);
  makeCeilingFan(-34.2, 7.5, 9.8);
  addPointLight(-41.0, 6.2, 3.0, 0xffeccd, 16, 17, 'art-s', 2);
  addPointLight(-35.0, 6.2, 8.0, 0xffeccd, 16, 17, 'art-n', 2);

  // 屋顶露台
  buildGymRoofTerrace();
  // 地下体育馆与楼梯
  buildUndergroundGym();
}

function buildGymRoofTerrace() {
  const G = GYM, y = G.h;
  addPavedRect(-40.5, -33.5, 0.0, 8.8, MAT.roofWood || MAT.wood, y + 0.04, 0.25);
  const parTop = y + 0.95;
  for (const [xa, xb, za, zb] of [[G.x0 + 0.15, G.x1 - 0.15, G.z0 + 0.15, G.z0 + 0.15], [G.x0 + 0.15, G.x1 - 0.15, G.z1 - 0.15, G.z1 - 0.15]]) {
    const w = xb - xa;
    const p = makeBox(w, 0.95, 0.16, (xa + xb) / 2, y + 0.475, za, MAT.whiteWall); p.castShadow = true; p.receiveShadow = true; scene.add(p);
    const cap = makeBox(w, 0.1, 0.26, (xa + xb) / 2, parTop + 0.05, za, MAT.whiteMetal); scene.add(cap);
  }
  for (const x of [G.x0 + 0.15, G.x1 - 0.15]) {
    const w = G.z1 - G.z0 - 0.3;
    const p = makeBox(0.16, 0.95, w, x, y + 0.475, (G.z0 + G.z1) / 2, MAT.whiteWall); p.castShadow = true; p.receiveShadow = true; scene.add(p);
    const cap = makeBox(0.26, 0.1, w, x, parTop + 0.05, (G.z0 + G.z1) / 2, MAT.whiteMetal); scene.add(cap);
  }
  const spots = [[-38.9, 2.5], [-36.0, 6.4], [-39.2, 6.8]];
  for (const [x, z] of spots) {
    const table = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.06, 24), MAT.whiteMetal); table.position.set(x, y + 0.78, z); table.castShadow = true; scene.add(table);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.72, 10), MAT.metal); leg.position.set(x, y + 0.4, z); scene.add(leg);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.05, 20), MAT.metal); base.position.set(x, y + 0.065, z); scene.add(base);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 2.55, 10), MAT.whiteMetal); pole.position.set(x, y + 1.3, z); pole.castShadow = true; scene.add(pole);
    const canopy = new THREE.Mesh(new THREE.ConeGeometry(1.6, 0.55, 20, 1, true), MAT.pinkUmbrella); canopy.position.set(x, y + 2.45, z); canopy.castShadow = true; scene.add(canopy);
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), MAT.whiteMetal); finial.position.set(x, y + 2.75, z); scene.add(finial);
    addCollider(x - 0.3, x + 0.3, y, y + 2.8, z - 0.3, z + 0.3, { tag: 'umbrella' });
    for (const a of [0, Math.PI * 0.8]) {
      const cx = x + Math.cos(a) * 0.92, cz = z + Math.sin(a) * 0.92;
      const seat = makeBox(0.42, 0.06, 0.42, cx, y + 0.45, cz, MAT.whiteMetal); seat.rotation.y = -a; scene.add(seat);
      const back = makeBox(0.42, 0.42, 0.05, cx + Math.cos(a) * 0.19, y + 0.66, cz + Math.sin(a) * 0.19, MAT.whiteMetal); back.rotation.y = -a; scene.add(back);
    }
  }
  for (const [cx, cz, w, d] of [[-35.0, 1.0, 3.0, 1.0], [-34.5, 9.4, 3.6, 1.0], [-41.4, 4.6, 0.9, 4.4]]) {
    const bed = makeBox(w, 0.55, d, cx, y + 0.3, cz, new THREE.MeshStandardMaterial({ color: 0xe7e1d3, roughness: 0.9 })); bed.castShadow = true; scene.add(bed);
    const soil = makeBox(w - 0.14, 0.08, d - 0.14, cx, y + 0.58, cz, new THREE.MeshStandardMaterial({ color: 0x493728, roughness: 1 })); scene.add(soil);
    const count = Math.round(w * d * 1.4);
    for (let i = 0; i < count; i++) {
      const b = new THREE.Mesh(new THREE.IcosahedronGeometry(rand(0.25, 0.42), 1), pick([MAT.leafTopiary, MAT.leafHedge, MAT.leafBlossom]));
      b.position.set(cx + rand(-w / 2 + 0.25, w / 2 - 0.25), y + 0.78, cz + rand(-d / 2 + 0.25, d / 2 - 0.25)); b.scale.y = rand(0.7, 1.2); b.castShadow = true; scene.add(b);
    }
    addCollider(cx - w / 2, cx + w / 2, y, y + 0.65, cz - d / 2, cz + d / 2, { tag: 'roof-bed', noClimbTop: true });
  }
  for (const [px, pz] of [[-34.4, 3.0], [-32.4, 3.0], [-34.4, 5.8], [-32.4, 5.8]]) {
    const p = makeBox(0.12, 2.5, 0.12, px, y + 1.25, pz, MAT.whiteMetal); p.castShadow = true; scene.add(p);
  }
  for (let z = 3.0; z <= 5.8; z += 0.4) { const slat = makeBox(2.4, 0.06, 0.08, -33.4, y + 2.52, z, MAT.woodLight); scene.add(slat); }
  addSignPlane(makeTextTexture3D('艺 术 馆', { w: 640, h: 180, font: `700 112px ${CJK_SERIF}`, color: '#255a44', bg: 'rgba(0,0,0,0)' }), 1.8, 0.5, -37.0, y + 1.45, G.z1 - 0.07, 0, { transparent: true, alphaTest: 0.02 });
}

/* ------------------------------ 地下：体育馆 ------------------------------ */
function makeUGCourtTexture() {
  const W = 2048, H = 2048;
  const { c, x: g } = makeCanvas(W, H);
  const IX0 = UG.x0 + 0.3, IX1 = UG.x1 - 0.3, IZ0 = UG.z0 + 0.3, IZ1 = UG.z1 - 0.3;
  const px = wx => (wx - IX0) / (IX1 - IX0) * W;
  const pz = wz => (wz - IZ0) / (IZ1 - IZ0) * H;
  const sx = W / (IX1 - IX0), sz = H / (IZ1 - IZ0);
  const rect = (x0, x1, z0, z1, fill) => { g.fillStyle = fill; g.fillRect(px(x0), pz(z0), (x1 - x0) * sx, (z1 - z0) * sz); };
  const lineRect = (x0, x1, z0, z1, lw = 0.07) => { g.strokeStyle = 'rgba(250,250,244,0.94)'; g.lineWidth = lw * sx; g.strokeRect(px(x0), pz(z0), (x1 - x0) * sx, (z1 - z0) * sz); };
  const line = (x0, z0, x1, z1, lw = 0.07) => { g.strokeStyle = 'rgba(250,250,244,0.94)'; g.lineWidth = lw * sx; g.beginPath(); g.moveTo(px(x0), pz(z0)); g.lineTo(px(x1), pz(z1)); g.stroke(); };
  const circle = (cx, cz, r, lw = 0.07, fill = null) => { g.beginPath(); g.arc(px(cx), pz(cz), r * sx, 0, TAU); if (fill) { g.fillStyle = fill; g.fill(); } g.lineWidth = lw * sx; g.strokeStyle = 'rgba(250,250,244,0.94)'; g.stroke(); };
  // 基础地面：浅色运动地板（木纹条）
  g.fillStyle = '#d7b482'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 130; i++) { g.fillStyle = i % 2 ? 'rgba(120,80,40,0.055)' : 'rgba(255,246,225,0.05)'; g.fillRect(0, i * H / 130, W, H / 260); }
  // 灰色缓冲区
  rect(IX0, -44.0, IZ0, IZ1, '#c9c9bd');
  rect(-44.0, IX1, IZ0, -1.9, '#c9c9bd');
  rect(-44.0, IX1, 9.4, IZ1, '#c9c9bd');
  // 篮球场（东侧，全场）
  {
    const x0 = -44.0, x1 = -31.0, z0 = -11.2, z1 = -1.9, zc = (z0 + z1) / 2;
    rect(x0, x1, z0, z1, '#d99b5f');
    for (let i = 0; i < 26; i++) { g.fillStyle = i % 2 ? 'rgba(255,225,175,0.06)' : 'rgba(90,45,10,0.05)'; g.fillRect(px(x0) + i * (x1 - x0) * sx / 26, pz(z0), (x1 - x0) * sx / 52, (z1 - z0) * sz); }
    lineRect(x0, x1, z0, z1);
    line((x0 + x1) / 2, z0, (x0 + x1) / 2, z1);
    circle((x0 + x1) / 2, zc, 1.8);
    // 两端禁区 & 罚球圈 & 三分线
    for (const side of [-1, 1]) {
      const bx = side < 0 ? x0 : x1;
      const dir = side < 0 ? 1 : -1;
      const kx1 = bx + dir * 4.2;
      lineRect(side < 0 ? bx : kx1, side < 0 ? kx1 : bx, zc - 1.9, zc + 1.9);
      circle(kx1, zc, 1.8);
      g.strokeStyle = 'rgba(250,250,244,0.94)'; g.lineWidth = 0.07 * sx;
      g.beginPath(); g.arc(px(bx + dir * 1.25), pz(zc), 5.9 * sx, side < 0 ? -Math.PI / 2 : Math.PI / 2, side < 0 ? Math.PI / 2 : Math.PI * 1.5); g.stroke();
      // 篮板投影（视觉提示）
      g.fillStyle = 'rgba(250,250,244,0.82)'; g.fillRect(px(bx + dir * 0.42) - 5, pz(zc - 0.9), 10, 1.8 * sz);
    }
  }
  // 足球场（西侧）
  {
    const x0 = -52.2, x1 = -44.8, z0 = -11.0, z1 = -0.8, xc = (x0 + x1) / 2, zc = (z0 + z1) / 2;
    rect(x0, x1, z0, z1, '#4f9057');
    for (let i = 0; i < 12; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,0.045)' : 'rgba(0,40,10,0.05)'; g.fillRect(px(x0), pz(z0) + i * (z1 - z0) * sz / 12, (x1 - x0) * sx, (z1 - z0) * sz / 24); }
    lineRect(x0, x1, z0, z1);
    line(x0, zc, x1, zc);
    circle(xc, zc, 1.4);
    // 禁区
    lineRect(xc - 2.1, xc + 2.1, z0, z0 + 2.0);
    lineRect(xc - 2.1, xc + 2.1, z1 - 2.0, z1);
    lineRect(xc - 1.0, xc + 1.0, z0, z0 + 0.8);
    lineRect(xc - 1.0, xc + 1.0, z1 - 0.8, z1);
    line(x0 + 1.2, z0 + 0.1, x0 + 1.2, z1 - 0.1, 0.02);
    line(x1 - 1.2, z0 + 0.1, x1 - 1.2, z1 - 0.1, 0.02);
  }
  // 两片标准羽毛球场：6.1m 宽 × 13.4m 长，中线、单打边线、双打后发球线、短发球线按标准比例
  for (const [x0, x1] of [[-46.0, -39.9], [-39.3, -33.2]]) {
    const z0 = -1.3, z1 = 12.1, zc = 5.4, xc = (x0 + x1) / 2;
    rect(x0 - 0.25, x1 + 0.25, z0 - 0.25, z1 + 0.25, '#3d7a66');
    rect(x0, x1, z0, z1, '#4d8f74');
    lineRect(x0, x1, z0, z1);
    line(x0, zc, x1, zc);
    // 中线（短发球线到后发球线）
    line(xc, zc, xc, z1 - 0.76);
    line(xc, zc, xc, z0 + 0.76);
    // 短发球线（距网 1.98m）与双打后发球线（距底线 0.76m）
    line(x0, zc - 1.98, x1, zc - 1.98); line(x0, zc + 1.98, x1, zc + 1.98);
    line(x0, z0 + 0.76, x1, z0 + 0.76); line(x0, z1 - 0.76, x1, z1 - 0.76);
    // 单打边线（距双打边线 0.46m）
    line(x0 + 0.46, z0, x0 + 0.46, z1, 0.035); line(x1 - 0.46, z0, x1 - 0.46, z1, 0.035);
  }
  // 入口缓冲区的警示条 & 场馆名
  g.fillStyle = 'rgba(245,205,80,0.85)'; g.fillRect(px(-36.2), pz(12.68), 1.05 * sx, 0.14 * sz);
  // 地面上大字
  g.save(); g.translate(px(-41.4), pz(-12.0)); g.fillStyle = 'rgba(35,76,62,0.55)'; g.font = `700 ${Math.round(0.95 * sx)}px ${CJK_SERIF}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('华 侨 城 中 学  ·  体 育 馆', 0, 0); g.restore();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return tex;
}

function makeGoalNetTexture() {
  const { c, x } = makeCanvas(256, 256);
  x.clearRect(0, 0, 256, 256); x.strokeStyle = 'rgba(248,248,242,0.92)'; x.lineWidth = 2;
  for (let i = 0; i <= 256; i += 20) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 256); x.stroke(); x.beginPath(); x.moveTo(0, i); x.lineTo(256, i); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
}

function buildUndergroundGym() {
  const U = UG, S = UGS;
  const ix0 = U.x0 + 0.3, ix1 = U.x1 - 0.3, iz0 = U.z0 + 0.3, iz1 = U.z1 - 0.3;
  const floorY = U.floor, ceilY = U.ceil, Hh = ceilY - floorY;

  /* ---------- 碰撞：四壁 + 顶板 + 地面，南墙留门（通往楼梯平台） ---------- */
  const doorX0 = -36.35, doorX1 = -35.25, doorTop = floorY + 2.55;
  addWallCollider(U.x0, doorX0, floorY, ceilY, U.z1 - 0.3, U.z1, { tag: 'ug-south-w' });
  addWallCollider(doorX1, U.x1, floorY, ceilY, U.z1 - 0.3, U.z1, { tag: 'ug-south-e' });
  addWallCollider(doorX0, doorX1, doorTop, ceilY, U.z1 - 0.3, U.z1, { tag: 'ug-south-lintel' });
  addWallCollider(U.x0, U.x1, floorY, ceilY, U.z0, U.z0 + 0.3, { tag: 'ug-north' });
  addWallCollider(U.x0, U.x0 + 0.3, floorY, ceilY, U.z0, U.z1, { tag: 'ug-west' });
  addWallCollider(U.x1 - 0.3, U.x1, floorY, ceilY, U.z0, U.z1, { tag: 'ug-east' });
  addCollider(U.x0, U.x1, ceilY, ceilY + 0.2, U.z0, U.z1, { tag: 'ug-ceiling' });
  addCollider(U.x0, U.x1, floorY - 0.25, floorY, U.z0, U.z1, { tag: 'ug-floor' });
  // 体育馆与服务通道下方（楼梯段下方）地面
  addCollider(-36.35, U.x1, floorY - 0.25, floorY, U.z1, S.z1, { tag: 'ug-floor-s' });

  /* ---------- 视觉：墙、地面、天花 ---------- */
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xdde2d8, roughness: 0.9, envMapIntensity: 0.25 });
  const wallLow = new THREE.MeshStandardMaterial({ color: 0x345f52, roughness: 0.92 });
  const padMatU = new THREE.MeshStandardMaterial({ color: 0x3e6e60, roughness: 0.96 });
  const mkWall = (w, h, d, x, y, z, mat = wallMat) => { const m = makeBox(w, h, d, x, y, z, mat); m.castShadow = true; m.receiveShadow = true; scene.add(m); return m; };
  // 北墙
  mkWall(U.x1 - U.x0, Hh, 0.3, (U.x0 + U.x1) / 2, (floorY + ceilY) / 2, U.z0 + 0.15);
  // 南墙（左右两段 + 门楣）
  mkWall(doorX0 - U.x0, Hh, 0.3, (U.x0 + doorX0) / 2, (floorY + ceilY) / 2, U.z1 - 0.15);
  mkWall(U.x1 - doorX1, Hh, 0.3, (doorX1 + U.x1) / 2, (floorY + ceilY) / 2, U.z1 - 0.15);
  mkWall(doorX1 - doorX0, ceilY - doorTop, 0.3, (doorX0 + doorX1) / 2, (doorTop + ceilY) / 2, U.z1 - 0.15);
  // 西墙 / 东墙
  mkWall(0.3, Hh, U.z1 - U.z0, U.x0 + 0.15, (floorY + ceilY) / 2, (U.z0 + U.z1) / 2);
  mkWall(0.3, Hh, U.z1 - U.z0, U.x1 - 0.15, (floorY + ceilY) / 2, (U.z0 + U.z1) / 2);
  // 地面
  {
    const tex = makeUGCourtTexture();
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(ix1 - ix0, iz1 - iz0), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55, metalness: 0.02, envMapIntensity: 0.5 }));
    floor.rotation.x = -Math.PI / 2; floor.position.set((ix0 + ix1) / 2, floorY + 0.02, (iz0 + iz1) / 2); floor.receiveShadow = true; scene.add(floor);
  }
  // 天花（承重梁 + 灯带）
  {
    mkWall(U.x1 - U.x0, 0.2, U.z1 - U.z0, (U.x0 + U.x1) / 2, ceilY + 0.1, (U.z0 + U.z1) / 2).receiveShadow = false;
    const beamMat = new THREE.MeshStandardMaterial({ color: 0x4a534f, roughness: 0.75, metalness: 0.15 });
    for (let i = 0; i < 5; i++) {
      const bx = -50.6 + i * 4.75;
      const beam = makeBox(0.28, 0.42, U.z1 - U.z0 - 0.4, bx, ceilY - 0.16, (U.z0 + U.z1) / 2, beamMat); beam.castShadow = false; scene.add(beam);
    }
    for (let r = 0; r < 4; r++) {
      for (let k = 0; k < 4; k++) {
        const lx = -50.0 + k * 6.2, lz = -9.2 + r * 6.4;
        const lamp = makeBox(1.7, 0.07, 0.5, lx, ceilY - 0.42, lz, MAT.lightPanel); scene.add(lamp);
        const hanger = makeBox(0.04, 0.3, 0.04, lx, ceilY - 0.2, lz, MAT.metal); scene.add(hanger);
      }
    }
  }
  // 护墙软包 + 踢脚
  const padY = floorY + 0.55;
  const addPad = (w, h, d, x, y, z, mat) => { const m = makeBox(w, h, d, x, y, z, mat); m.receiveShadow = true; scene.add(m); return m; };
  addPad(ix1 - ix0, 1.0, 0.05, (ix0 + ix1) / 2, padY, iz0 + 0.03, wallLow);
  addPad(ix1 - ix0, 0.18, 0.06, (ix0 + ix1) / 2, floorY + 0.1, iz0 + 0.04, wallLow);
  addPad(0.05, 1.0, iz1 - iz0, ix0 + 0.03, padY, (iz0 + iz1) / 2, wallLow);
  addPad(0.05, 1.0, iz1 - iz0, ix1 - 0.03, padY, (iz0 + iz1) / 2, wallLow);
  // 南墙软包
  for (const [a, b] of [[ix0, doorX0 - 0.15], [doorX1 + 0.15, ix1]]) {
    addPad(b - a, 1.0, 0.05, (a + b) / 2, padY, iz1 - 0.03, wallLow);
  }
  // 墙垫（篮球场两侧防撞垫）
  for (const z of [-8.4, -6.5, -4.6]) {
    addPad(0.06, 2.0, 1.5, ix1 - 0.06, floorY + 1.35, z, padMatU);
    const stripeU = makeBox(0.065, 0.1, 1.5, ix1 - 0.062, floorY + 2.28, z, MAT.whiteMetal); scene.add(stripeU);
  }

  // 场馆标识
  addSignPlane(makeTextTexture3D('华 侨 城 中 学  ·  体 育 馆', { w: 1800, h: 220, font: `700 116px ${CJK_SERIF}`, color: '#f2e7c8', bg: 'rgba(32,72,58,0.96)' }), 7.0, 0.86, -38.5, floorY + 3.85, iz0 + 0.08, 0, { transparent: false, alphaTest: 0, roughness: 0.85 });
  addSignPlane(makeTextTexture3D('篮 球  ·  足 球  ·  羽 毛 球', { w: 1500, h: 160, font: `600 84px ${CJK_SANS}`, color: '#eaf1e5', bg: 'rgba(0,0,0,0)' }), 5.2, 0.55, -38.5, floorY + 3.1, iz0 + 0.09, 0, { transparent: true, alphaTest: 0.02 });
  addSignPlane(makeTextTexture3D('以 体 育 人 · 享 受 教 育', { w: 1600, h: 170, font: `600 90px ${CJK_SERIF}`, color: '#2c5d48', bg: 'rgba(244,240,230,0.94)' }), 5.0, 0.54, ix0 + 0.09, floorY + 3.25, -3.0, Math.PI / 2, { transparent: false, alphaTest: 0, roughness: 0.82 });
  addSignPlane(makeTextTexture3D('生命在于运动', { w: 900, h: 140, font: `600 76px ${CJK_SERIF}`, color: '#2c5d48', bg: 'rgba(0,0,0,0)' }), 3.0, 0.46, ix1 - 0.09, floorY + 3.2, 6.4, -Math.PI / 2, { transparent: true, alphaTest: 0.02 });
  // 入口标识
  addSignPlane(makeTextTexture3D('体育馆  ·  篮球场 / 足球场 / 羽毛球场', { w: 1700, h: 140, font: `500 70px ${CJK_SANS}`, color: '#2b5a48', bg: 'rgba(246,242,230,0.95)' }), 4.6, 0.42, (doorX0 + doorX1) / 2, doorTop - 0.06, iz1 - 0.02, Math.PI, { transparent: false, alphaTest: 0, roughness: 0.8 });

  /* ---------- 篮球场：两副篮架 ---------- */
  {
    const zH = -6.55;
    for (const side of [-1, 1]) {
      const bx = side < 0 ? -43.5 : -31.45;      // 篮板 x
      const sx2 = side < 0 ? -43.0 : -31.95;     // 篮圈 x
      const board = makeBox(0.07, 1.06, 1.82, bx, floorY + 3.42, zH, MAT.whiteMetal); board.castShadow = true; scene.add(board);
      const square = makeBox(0.02, 0.44, 0.6, bx + (side < 0 ? 0.045 : -0.045), floorY + 3.34, zH, new THREE.MeshStandardMaterial({ color: 0xd04a3d, roughness: 0.6 })); scene.add(square);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.024, 10, 26), new THREE.MeshStandardMaterial({ color: 0xd5672e, roughness: 0.4, metalness: 0.4 }));
      rim.rotation.x = Math.PI / 2; rim.position.set(sx2, floorY + 3.05, zH); rim.castShadow = true; scene.add(rim);
      const net = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.15, 0.42, 16, 3, true), new THREE.MeshBasicMaterial({ color: 0xf4f4ee, wireframe: true, transparent: true, opacity: 0.5, side: THREE.DoubleSide }));
      net.position.set(sx2, floorY + 2.84, zH); scene.add(net);
      const arm = makeBox(Math.abs(bx - sx2) + 0.5, 0.1, 0.12, (bx + sx2) / 2 + (side < 0 ? -0.25 : 0.25), floorY + 3.62, zH, MAT.metal); scene.add(arm);
      // 吊杆连接天花
      const rod = makeBox(0.07, ceilY - (floorY + 3.62), 0.07, bx + (side < 0 ? -0.5 : 0.5), (floorY + 3.62 + ceilY) / 2, zH, MAT.metal); scene.add(rod);
      const brace = makeBox(0.5, 0.07, 0.1, bx + (side < 0 ? -0.28 : 0.28), floorY + 3.9, zH, MAT.metal); scene.add(brace);
    }
  }
  /* ---------- 足球场：两座小球门 + 球网 ---------- */
  {
    const cx = -48.5;
    const netTex = makeGoalNetTexture();
    for (const end of [-1, 1]) {
      const gz = end < 0 ? -11.0 : -0.8;
      const depth = end < 0 ? 0.65 : 0.65;
      const postMat = new THREE.MeshStandardMaterial({ color: 0xf1f1e8, roughness: 0.5, metalness: 0.15 });
      for (const dx of [-1.5, 1.5]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.75, 10), postMat); post.position.set(cx + dx, floorY + 0.875, gz); post.castShadow = true; scene.add(post);
        const backPost = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.2, 8), postMat); backPost.position.set(cx + dx, floorY + 0.6, gz + end * depth); scene.add(backPost);
        const topBar = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, Math.hypot(depth, 0.6), 8), postMat);
        topBar.rotation.x = Math.PI / 2 - Math.atan2(0.6, depth); topBar.position.set(cx + dx, floorY + 1.5, gz + end * depth / 2); scene.add(topBar);
        // 侧网
        const side = new THREE.Mesh(new THREE.PlaneGeometry(depth, 1.5), new THREE.MeshBasicMaterial({ map: netTex, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }));
        side.rotation.y = Math.PI / 2; side.position.set(cx + dx, floorY + 0.78, gz + end * depth / 2); scene.add(side);
        // 后支撑杆
        const bottomBar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.9, 8), postMat); bottomBar.rotation.x = Math.PI / 2; bottomBar.position.set(cx + dx, floorY + 0.06, gz + end * (depth / 2 + 0.05)); scene.add(bottomBar);
      }
      const cross = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 3.0, 10), postMat); cross.rotation.z = Math.PI / 2; cross.position.set(cx, floorY + 1.75, gz); cross.castShadow = true; scene.add(cross);
      const backTop = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 3.0, 8), postMat); backTop.rotation.z = Math.PI / 2; backTop.position.set(cx, floorY + 1.2, gz + end * depth); scene.add(backTop);
      // 顶网 / 后网：斜置/竖置网格
      const top = new THREE.Mesh(new THREE.PlaneGeometry(3.0, Math.hypot(depth, 0.55)), new THREE.MeshBasicMaterial({ map: netTex, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }));
      top.rotation.x = -Math.atan2(0.55, depth) * -1; top.position.set(cx, floorY + 1.48, gz + end * depth / 2); scene.add(top);
      const back = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 1.2), new THREE.MeshBasicMaterial({ map: netTex, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }));
      back.position.set(cx, floorY + 0.6, gz + end * depth); if (end < 0) back.rotation.y = 0; scene.add(back);
      // 门柱碰撞（小）
      addCollider(cx - 1.58, cx - 1.42, floorY, floorY + 1.75, gz - 0.05, gz + 0.05, { tag: 'goal-post' });
      addCollider(cx + 1.42, cx + 1.58, floorY, floorY + 1.75, gz - 0.05, gz + 0.05, { tag: 'goal-post' });
    }
  }
  /* ---------- 羽毛球场：球网 + 立柱 ---------- */
  for (const [x0, x1] of [[-46.0, -39.9], [-39.3, -33.2]]) {
    const zc = 5.4, xc = (x0 + x1) / 2;
    for (const x of [x0, x1]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 1.55, 10), MAT.metalLight); post.position.set(x, floorY + 0.78, zc); post.castShadow = true; scene.add(post);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.05, 14), MAT.metal); base.position.set(x, floorY + 0.06, zc); scene.add(base);
    }
    const net = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, 0.78), new THREE.MeshBasicMaterial({ map: NET_TEX, transparent: true, alphaTest: 0.15, side: THREE.DoubleSide }));
    net.position.set(xc, floorY + 1.16, zc); net.rotation.y = Math.PI; scene.add(net);
    // 用户要求去掉网中间两根横杆，只保留球网和立柱
  }
  // 休息长凳（东侧走道）
  for (const z of [-9.2, -1.2, 7.2]) {
    const bench = makeBox(0.45, 0.07, 1.6, ix1 - 0.5, floorY + 0.46, z, MAT.woodLight); bench.castShadow = true; bench.receiveShadow = true; scene.add(bench);
    for (const dz of [-0.65, 0.65]) { const leg = makeBox(0.38, 0.45, 0.06, ix1 - 0.5, floorY + 0.225, z + dz, MAT.metal); scene.add(leg); }
    addCollider(ix1 - 0.76, ix1 - 0.24, floorY, floorY + 0.52, z - 0.8, z + 0.8, { tag: 'bench' });
  }
  // 器材柜（东南角）
  {
    const cab = makeBox(2.4, 2.15, 0.55, ix1 - 0.5, floorY + 1.15, 11.4, MAT.woodDark); cab.castShadow = true; scene.add(cab);
    const glass = makeBox(0.03, 1.6, 2.2, ix1 - 0.8, floorY + 1.2, 11.4, MAT.glassClear); scene.add(glass);
    addCollider(ix1 - 0.82, ix1 - 0.2, floorY, floorY + 2.25, 10.6, 12.0, { tag: 'cabinet' });
  }
  // 灯光（地下室需要自己的照明）
  addPointLight(-48.0, floorY + 3.7, -6.0, 0xfff1dc, 26, 17, 'ug-w', 2);
  addPointLight(-37.2, floorY + 3.7, -6.0, 0xfff1dc, 26, 17, 'ug-e', 2);
  addPointLight(-39.0, floorY + 3.7, 5.4, 0xfff1dc, 24, 16, 'ug-s', 2);

  buildStairEnclosure();
}

/* ------------------------------ 启明楼西端：地下楼梯间 ------------------------------ */
function buildStairEnclosure() {
  const S = UGS, U = UG;
  const ix0 = S.x0 + 0.25, ix1 = -27.52, iz0 = S.z0 + 0.25, iz1 = S.z1 - 0.25;
  const topX = S.stairXTop, botX = S.stairXBot, yT = 0, yB = U.floor;
  const drop = yT - yB, run = topX - botX;

  /* 碰撞：四周墙 + 顶 */
  addWallCollider(-36.65, -36.35, yB, 0.02, 12.7, 15.6, { tag: 'stair-west' });
  addWallCollider(-36.65, -27.5, yB, 0.02, 15.35, 15.6, { tag: 'stair-south' });
  addWallCollider(-35.25, -27.5, yB, 0.02, 12.7, 13.0, { tag: 'stair-north' });
  // 楼梯坡道（物理）
  addRampCollider(botX, topX, 12.95, 15.35, yB, yT, { tag: 'stair-ramp' });

  /* 视觉：楼梯间墙体 */
  const wallExt = new THREE.MeshStandardMaterial({ color: 0xe9e5d9, roughness: 0.88 });
  const wallIn = new THREE.MeshStandardMaterial({ color: 0xd8dcd2, roughness: 0.92 });
  // 南墙（外侧带窗） / 北墙 / 西墙
  {
    // 只保留地下两侧墙，不再做地面上那个罩住楼梯的盒子（以前会随分区显隐闪烁，看起来像一块砖）
    const south = makeBox(9.15, -yB, 0.25, -32.075, yB / 2, 15.475, wallExt); south.castShadow = true; south.receiveShadow = true; scene.add(south);
    const north = makeBox(7.75, -yB, 0.3, -31.375, yB / 2, 12.85, wallExt); north.castShadow = true; north.receiveShadow = true; scene.add(north);
    const west = makeBox(0.3, -yB, 2.9, -36.5, yB / 2, 14.15, wallExt); west.castShadow = true; west.receiveShadow = true; scene.add(west);
  }
  // 内部：阶梯（视觉）
  const stepMat = new THREE.MeshStandardMaterial({ color: 0xcac4b4, roughness: 0.9 });
  const noseMat = new THREE.MeshStandardMaterial({ color: 0x4d5852, roughness: 0.6 });
  const n = 26, rise = drop / n, tread = run / n;
  for (let i = 0; i < n; i++) {
    const top = yT - rise * (i + 1);
    const cx = topX - tread * (i + 0.5);
    const h = top - yB;
    const step = makeBox(tread + 0.015, h, 2.36, cx, yB + h / 2, 14.15, stepMat); step.receiveShadow = true; scene.add(step);
    const nose = makeBox(0.05, 0.025, 2.36, topX - tread * i - 0.03, top + 0.0, 14.15, noseMat); scene.add(nose);
    // 中间黄色防滑条
    if (i % 4 === 0) { const strip = makeBox(0.035, 0.012, 2.2, topX - tread * i - 0.06, top + 0.012, 14.15, new THREE.MeshStandardMaterial({ color: 0xe0b53e, roughness: 0.7 })); scene.add(strip); }
  }
  // 扶手（南墙侧）
  {
    const railMat = MAT.metalLight;
    const a = new THREE.Vector3(topX + 0.15, yT + 0.92, 15.1), b = new THREE.Vector3(botX - 0.1, yB + 0.92, 15.1);
    const len = a.distanceTo(b);
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, len, 8), railMat);
    rail.position.copy(a).add(b).multiplyScalar(0.5); rail.rotation.z = Math.PI / 2 - Math.atan2(yT - yB, run); rail.rotation.x = 0; scene.add(rail);
    for (let k = 0; k <= 4; k++) {
      const t = k / 4, px = lerp(topX - 0.2, botX + 0.4, t), py = lerp(yT, yB, t) + 0.92;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.9, 6), railMat); post.position.set(px, py - 0.45, 15.1); scene.add(post);
    }
  }
  // 顶部平台与底部平台铺装
  addPavedRect(-28.6, -27.5, 12.95, 15.35, MAT.floorTile, 0.045, 0.35);
  addPavedRect(-36.35, -35.2, 12.95, 15.35, MAT.floorTile, yB + 0.02, 0.35);
  // 墙上箭头与绿植
  addSignPlane(makeTextTexture3D('体育馆  ↓', { w: 700, h: 240, font: `700 140px ${CJK_SERIF}`, color: '#2b5a48', bg: 'rgba(246,242,230,0.95)' }), 1.45, 0.5, -27.56, 2.45, 14.15, Math.PI / 2, { transparent: false, alphaTest: 0, roughness: 0.8 });
  addSignPlane(makeTextTexture3D('B1  体育馆', { w: 800, h: 200, font: `700 110px ${CJK_SERIF}`, color: '#f1e3c2', bg: 'rgba(36,76,60,0.95)' }), 1.9, 0.48, -35.95, 2.1, 14.15, Math.PI / 2, { transparent: false, alphaTest: 0, roughness: 0.8 });
  // 楼梯间照明
  addPointLight(-32.0, 2.6, 14.15, 0xffe8c8, 9, 8, 'stair-top', 3);
  addPointLight(-33.2, -1.7, 14.15, 0xffe8c8, 7, 7, 'stair-mid', 3);
  // 消防应急灯
  const emerg = makeBox(0.3, 0.12, 0.05, -32.1, 3.2, 15.32, new THREE.MeshStandardMaterial({ color: 0x2c7d57, emissive: 0x2fbd7a, emissiveIntensity: 1.1, roughness: 0.5 })); scene.add(emerg);
}

/* 会议室参会者被招惹后：把坐姿模型换成会走路的站姿模型（隐藏原坐姿，保留同一 Group） */
function standUpAttendee(c) {
  if (!c || c.kind !== 'attendee' || c._standing || typeof makePerson !== 'function') return;
  const g = c.group;
  const p = makePerson(c.accent || 0x2d5a9e, { seed: 'attendee' + c.id, backpack: true });
  p.position.set(0, 0, 0);
  g.add(p);
  for (const ch of g.children) if (ch !== p) ch.visible = false;
  g.userData = p.userData;
  c._standing = p;
}
function resetAttendeeModels(only = null) {
  if (typeof CREATURES === 'undefined') return;
  for (const c of CREATURES) {
    if (only && c !== only) continue;
    if (c.kind !== 'attendee' || !c._standing) continue;
    const st = c._standing;
    if (st.parent) st.parent.remove(st);
    c._standing = null;
    for (const ch of c.group.children) ch.visible = true;
    c.group.userData = null;
    // 恢复成坐姿时让模型回到原位（被追后走回来 / 放弃后回位）
    if (c.home) { c.group.position.set(c.home.x, c.home.y, c.home.z); }
  }
}
