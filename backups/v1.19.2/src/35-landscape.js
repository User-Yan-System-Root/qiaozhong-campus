/* ==========================================================================
   35 — 燕晗山、植物、庭院水面、林荫广场、入口花境、城市天际线
   ========================================================================== */

const WATER_MESHES = [];

/* ------------------------------ 树木实例池 ------------------------------ */
const TREE_POOL = {
  trunk: [],
  species: {
    camphor: { list: [], colors: [], mat: null },
    ginkgo: { list: [], colors: [], mat: null },
    maple: { list: [], colors: [], mat: null },
    blossom: { list: [], colors: [], mat: null },
    ficus: { list: [], colors: [], mat: null },
    forest: { list: [], colors: [], mat: null },
    forestLight: { list: [], colors: [], mat: null }
  }
};
const PALM_POOL = { trunk: [], fronds: [] };
const HEDGE_POOL = [];
const FLOWER_POOL = { mats: [], colors: [] };
const GRASS_POOL = [];
const WORLD_TREES = {};
const dummyTree = new THREE.Object3D();

function treeSpeciesName(s) { return s === 'ficus' ? 'camphor' : s; }

/** 添加一棵树（校园树默认有树干碰撞） */
function addTree(x, z, scale = 1, species = 'camphor', opts = {}) {
  const y = opts.y || 0;
  const trunkH = (opts.h || 3.4) * scale * rand(0.9, 1.15);
  const trunkR = 0.22 * scale;
  // 树干
  dummyTree.position.set(x, y + trunkH / 2, z);
  dummyTree.rotation.set(rand(-0.04, 0.04), rand(0, TAU), rand(-0.04, 0.04));
  dummyTree.scale.set(trunkR, trunkH, trunkR);
  dummyTree.updateMatrix();
  TREE_POOL.trunk.push(dummyTree.matrix.clone());
  // 树冠
  const sp = TREE_POOL.species[species] || TREE_POOL.species.camphor;
  const radius = (opts.r || 1.8) * scale;
  const blobs = opts.blobs || [
    [0, 0.98, 0, 1.0],
    [0.58, 0.78, 0.16, 0.72],
    [-0.5, 0.8, -0.18, 0.67],
    [0.08, 1.14, 0.42, 0.58],
    [-0.2, 0.72, 0.48, 0.55]
  ];
  for (const [ox, oy, oz, s] of blobs) {
    dummyTree.position.set(x + ox * radius, y + trunkH + (oy - 0.5) * radius * 1.45, z + oz * radius);
    dummyTree.rotation.set(rand(-0.1, 0.1), rand(0, TAU), rand(-0.1, 0.1));
    dummyTree.scale.set(radius * s * rand(0.88, 1.08), radius * s * rand(0.7, 0.9), radius * s * rand(0.88, 1.08));
    dummyTree.updateMatrix();
    sp.list.push(dummyTree.matrix.clone());
    const c = new THREE.Color().setHSL(rand(-0.015, 0.015) + 0.5, 0, rand(0.86, 1.08));
    sp.colors.push(c);
  }
  if (opts.collide !== false) {
    addCollider(x - trunkR * 1.1, x + trunkR * 1.1, y, y + 3.4, z - trunkR * 1.1, z + trunkR * 1.1, { tag: 'tree' });
  }
  return { x, z, y, trunkH, radius, species };
}

function finalizeTrees() {
  const trunkGeo = new THREE.CylinderGeometry(0.8, 1, 1, 7);
  if (TREE_POOL.trunk.length) {
    const tm = new THREE.InstancedMesh(trunkGeo, MAT.bark, TREE_POOL.trunk.length);
    TREE_POOL.trunk.forEach((m, i) => tm.setMatrixAt(i, m));
    tm.instanceMatrix.needsUpdate = true; tm.castShadow = true; tm.receiveShadow = true; scene.add(tm);
  }
  const blobGeo = roughenGeometry(new THREE.SphereGeometry(1, ENV.softwareGL ? 4 : 6, ENV.softwareGL ? 3 : 4), 0.12, 91);
  const leafSource = { camphor: MAT.leafCamphor, ginkgo: MAT.leafGinkgo, maple: MAT.leafMaple, blossom: MAT.leafBlossom, ficus: MAT.leafCamphor, forest: MAT.leafForest, forestLight: MAT.leafForestLight };
  for (const [name, sp] of Object.entries(TREE_POOL.species)) {
    if (!sp.list.length) continue;
    if (!sp.mat) sp.mat = leafSource[name];
    const mat = sp.mat.clone();
    const far = (name === 'forest' || name === 'forestLight');
    // 按 32m 网格切块实例化：镜头外的树冠块可以被视锥裁掉，显著降低顶点/片元开销
    const chunks = new Map();
    sp.list.forEach((m, i) => {
      const x = m.elements[12], z = m.elements[14];
      const key = Math.floor((x + 80) / 32) + ',' + Math.floor((z + 30) / 32);
      let c = chunks.get(key); if (!c) { c = { mats: [], cols: [] }; chunks.set(key, c); }
      c.mats.push(m); c.cols.push(sp.colors[i]);
    });
    sp.meshes = [];
    for (const [key, c] of chunks) {
      const im = new THREE.InstancedMesh(blobGeo, mat, c.mats.length);
      // 渲染区块裁剪用：32m 树冠块的中心
      const kk = key.split(','); const ccx = Number(kk[0]) * 32 - 80 + 16, ccz = Number(kk[1]) * 32 - 30 + 16;
      im.userData.rdCenter = { x: ccx, z: ccz };
      (WORLD.treeChunks = WORLD.treeChunks || []).push(im);
      c.mats.forEach((m, i) => { im.setMatrixAt(i, m); im.setColorAt(i, c.cols[i]); });
      im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
      // 树冠不投影（树干已经投影），省下大量阴影通道三角形；远处山林也不接收阴影
      im.castShadow = false; im.receiveShadow = !far;
      scene.add(im); sp.meshes.push(im);
    }
    sp.mesh = sp.meshes[0];
  }
}

/** 棕榈树 */
function addPalm(x, z, h = 7, scale = 1, opts = {}) {
  const y = opts.y || 0;
  dummyTree.position.set(x, y + h / 2, z);
  dummyTree.rotation.set(rand(-0.03, 0.03), rand(0, TAU), rand(-0.03, 0.03));
  dummyTree.scale.set(0.2 * scale, h, 0.2 * scale);
  dummyTree.updateMatrix();
  PALM_POOL.trunk.push(dummyTree.matrix.clone());
  const count = ENV.softwareGL ? 6 : 10;
  for (let i = 0; i < count; i++) {
    const a = i / count * TAU + rand(-0.12, 0.12);
    dummyTree.position.set(x, y + h, z);
    dummyTree.rotation.set(rand(0.32, 0.68), a, 0);
    dummyTree.scale.setScalar(scale * rand(0.85, 1.2));
    dummyTree.updateMatrix();
    PALM_POOL.fronds.push(dummyTree.matrix.clone());
  }
  // 少量垂下的叶
  for (let i = 0; i < 3; i++) {
    dummyTree.position.set(x, y + h - 0.1, z);
    dummyTree.rotation.set(rand(0.9, 1.2), i / 3 * TAU, 0);
    dummyTree.scale.setScalar(scale * 0.8);
    dummyTree.updateMatrix();
    PALM_POOL.fronds.push(dummyTree.matrix.clone());
  }
  if (opts.collide !== false) addCollider(x - 0.28 * scale, x + 0.28 * scale, y, y + 4.2, z - 0.28 * scale, z + 0.28 * scale, { tag: 'palm' });
}

function makeFrondGeometry() {
  const segs = 8, positions = [], indices = [], uvs = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const zz = t * 3.2;
    const yy = -0.9 * Math.pow(t, 1.7);
    const w = (0.55 * (1 - t * 0.9) + 0.02);
    positions.push(-w, yy + Math.sin(t * Math.PI) * 0.16, zz, w, yy + Math.sin(t * Math.PI) * 0.16, zz);
    uvs.push(0, t, 1, t);
    if (i < segs) { const b = i * 2; indices.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(indices); g.computeVertexNormals();
  return g;
}
function finalizePalms() {
  if (!PALM_POOL.trunk.length) return;
  const trunkGeo = new THREE.CylinderGeometry(0.82, 1, 1, 8);
  const tm = new THREE.InstancedMesh(trunkGeo, MAT.trunkPalm, PALM_POOL.trunk.length);
  PALM_POOL.trunk.forEach((m, i) => tm.setMatrixAt(i, m)); tm.instanceMatrix.needsUpdate = true; tm.castShadow = true; scene.add(tm);
  MAT.leafPalm.side = THREE.DoubleSide;
  const fm = new THREE.InstancedMesh(makeFrondGeometry(), MAT.leafPalm, PALM_POOL.fronds.length);
  PALM_POOL.fronds.forEach((m, i) => fm.setMatrixAt(i, m)); fm.instanceMatrix.needsUpdate = true; fm.castShadow = true; fm.receiveShadow = true; scene.add(fm);
}

/** 绿篱 / 灌木带 */
function addHedgeLine(x1, z1, x2, z2, height = 0.75, width = 0.8, step = 0.55, mat = MAT.leafHedge) {
  const dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz);
  const n = Math.max(1, Math.floor(len / step));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const x = x1 + dx * t + rand(-0.08, 0.08), z = z1 + dz * t + rand(-0.08, 0.08);
    const s = rand(0.36, 0.55) * (1 + height * 0.4);
    dummyTree.position.set(x, height * 0.55, z);
    dummyTree.rotation.set(0, rand(0, TAU), 0);
    dummyTree.scale.set(s * (width / 0.8), height * rand(0.8, 1.1), s * (width / 0.8));
    dummyTree.updateMatrix();
    HEDGE_POOL.push({ matrix: dummyTree.matrix.clone(), mat });
  }
}
function finalizeHedges() {
  if (!HEDGE_POOL.length) return;
  const geo = roughenGeometry(new THREE.SphereGeometry(1, ENV.softwareGL ? 5 : 8, ENV.softwareGL ? 3 : 6), 0.1, 77);
  const byMat = new Map();
  for (const h of HEDGE_POOL) { if (!byMat.has(h.mat)) byMat.set(h.mat, []); byMat.get(h.mat).push(h.matrix); }
  for (const [mat, list] of byMat) {
    const im = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((m, i) => im.setMatrixAt(i, m)); im.instanceMatrix.needsUpdate = true; im.castShadow = true; im.receiveShadow = true; scene.add(im);
  }
}

/** 花丛 / 花坛 */
function addFlowerRing(cx, cz, r, count, colorHex, y, jitter = 0.25) {
  for (let i = 0; i < count; i++) {
    const a = rand(0, TAU), rr = r + rand(-jitter, jitter);
    const x = cx + Math.cos(a) * rr, z = cz + Math.sin(a) * rr * 0.72;
    dummyTree.position.set(x, y + rand(-0.01, 0.05), z);
    dummyTree.rotation.set(0, rand(0, TAU), 0);
    dummyTree.scale.setScalar(rand(0.65, 1.15));
    dummyTree.updateMatrix();
    FLOWER_POOL.mats.push(dummyTree.matrix.clone());
    FLOWER_POOL.colors.push(new THREE.Color(colorHex).offsetHSL(rand(-0.015, 0.015), rand(-0.05, 0.05), rand(-0.06, 0.06)));
    // 绿叶
    if (i % 3 === 0) {
      dummyTree.position.set(x + rand(-0.1, 0.1), y - 0.02, z + rand(-0.1, 0.1));
      dummyTree.scale.set(0.16, 0.08, 0.16); dummyTree.updateMatrix();
      FLOWER_POOL.mats.push(dummyTree.matrix.clone()); FLOWER_POOL.colors.push(new THREE.Color(0x3f753f));
    }
  }
}
function addFlowerPatch(cx, cz, rx, rz, count, palette, y) {
  for (let i = 0; i < count; i++) {
    const a = rand(0, TAU), r = Math.sqrt(rng());
    const x = cx + Math.cos(a) * rx * r, z = cz + Math.sin(a) * rz * r;
    dummyTree.position.set(x, y + rand(0, 0.08), z);
    dummyTree.rotation.set(0, rand(0, TAU), 0);
    dummyTree.scale.setScalar(rand(0.6, 1.15));
    dummyTree.updateMatrix();
    FLOWER_POOL.mats.push(dummyTree.matrix.clone());
    FLOWER_POOL.colors.push(new THREE.Color(pick(palette)).offsetHSL(rand(-0.02, 0.02), rand(-0.04, 0.04), rand(-0.08, 0.06)));
  }
}
function finalizeFlowers() {
  if (!FLOWER_POOL.mats.length) return;
  const geo = new THREE.IcosahedronGeometry(0.085, 0);
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.72, envMapIntensity: 0.25 });
  const im = new THREE.InstancedMesh(geo, mat, FLOWER_POOL.mats.length);
  FLOWER_POOL.mats.forEach((m, i) => { im.setMatrixAt(i, m); im.setColorAt(i, FLOWER_POOL.colors[i]); });
  im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; im.castShadow = false; im.receiveShadow = false;
  scene.add(im);
}

/** 花箱 */
function addPlanterBox(x, z, w, d, h = 0.5, type = 'flower', opts = {}) {
  const stone = new THREE.MeshStandardMaterial({ color: 0xd3ccbd, roughness: 0.9 });
  const soil = new THREE.MeshStandardMaterial({ color: 0x4a3829, roughness: 1 });
  const box = makeBox(w, h, d, x, h / 2, z, stone); box.castShadow = true; box.receiveShadow = true; scene.add(box);
  const soilBox = makeBox(w - 0.12, 0.08, d - 0.12, x, h + 0.01, z, soil); scene.add(soilBox);
  addCollider(x - w / 2, x + w / 2, 0, h, z - d / 2, z + d / 2, { tag: 'planter' });
  if (type === 'flower') {
    addFlowerPatch(x, z, w / 2 - 0.18, d / 2 - 0.18, Math.floor(w * d * 20), opts.palette || [0xc53b3b, 0xe07a5f, 0xf0c75a, 0xefb7c8, 0xf4f0e6], h + 0.03);
    for (let i = 0; i < Math.max(2, Math.floor(w * d * 0.8)); i++) {
      const b = new THREE.Mesh(new THREE.IcosahedronGeometry(rand(0.12, 0.25), 1), MAT.leafHedge);
      b.position.set(x + rand(-w / 2 + 0.15, w / 2 - 0.15), h + 0.12, z + rand(-d / 2 + 0.15, d / 2 - 0.15)); scene.add(b);
    }
  } else if (type === 'shrub') {
    for (let i = 0; i < Math.max(3, Math.floor(w * d * 3)); i++) {
      const b = new THREE.Mesh(new THREE.IcosahedronGeometry(rand(0.18, 0.35), 1), i % 5 === 0 ? MAT.leafTopiary : MAT.leafHedge);
      b.position.set(x + rand(-w / 2 + 0.15, w / 2 - 0.15), h + rand(0.15, 0.35), z + rand(-d / 2 + 0.15, d / 2 - 0.15));
      b.scale.y = rand(0.8, 1.4); b.castShadow = true; scene.add(b);
    }
  }
}

/** 盆栽 */
function addPottedPlant(x, y, z, radius = 0.3, height = 1.0, type = 'mid') {
  const potMat = new THREE.MeshStandardMaterial({ color: type === 'desk' ? 0xd8cbb6 : 0x8e5c42, roughness: 0.85 });
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 0.72, height * 0.32, 16), potMat);
  pot.position.set(x, y + height * 0.16, z); pot.castShadow = true; pot.receiveShadow = true; scene.add(pot);
  const soil = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.9, radius * 0.9, 0.04, 16), new THREE.MeshStandardMaterial({ color: 0x423225, roughness: 1 }));
  soil.position.set(x, y + height * 0.32, z); scene.add(soil);
  const g = new THREE.Group();
  const leafMat = type === 'desk' ? MAT.leafTopiary : MAT.leafHedge;
  if (type === 'tall') {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, height * 0.7, 7), MAT.bark); stem.position.y = height * 0.65; g.add(stem);
    for (let i = 0; i < 6; i++) {
      const leaf = new THREE.Mesh(new THREE.IcosahedronGeometry(rand(0.2, 0.34), 1), leafMat);
      leaf.position.set(rand(-0.25, 0.25), height * (0.62 + rand(0, 0.28)), rand(-0.25, 0.25)); leaf.scale.y = rand(0.7, 1.3); leaf.castShadow = true; g.add(leaf);
    }
  } else {
    for (let i = 0; i < 5; i++) {
      const leaf = new THREE.Mesh(new THREE.IcosahedronGeometry(rand(0.14, 0.28) * (height * 0.9), 1), leafMat);
      leaf.position.set(rand(-0.22, 0.22), height * (0.4 + rand(0, 0.45)), rand(-0.22, 0.22)); leaf.scale.y = rand(0.8, 1.5); leaf.castShadow = true; g.add(leaf);
    }
  }
  g.position.set(x, y + height * 0.28, z);
  scene.add(g);
}

/** 长椅 */
function addBench(x, z, rotY = 0, len = 1.6, y = 0.05) {
  const g = new THREE.Group();
  const woodMat = MAT.woodLight;
  const metalMat = MAT.metal;
  for (let i = 0; i < 3; i++) {
    const slat = makeBox(len, 0.05, 0.12, 0, 0.46, -0.12 + i * 0.13, woodMat); slat.castShadow = true; g.add(slat);
  }
  for (let i = 0; i < 2; i++) {
    const back = makeBox(len, 0.13, 0.05, 0, 0.66 + i * 0.16, 0.23, woodMat); back.castShadow = true; g.add(back);
  }
  for (const s of [-1, 1]) {
    const leg = makeBox(0.06, 0.44, 0.5, s * (len / 2 - 0.18), 0.22, 0, metalMat); leg.castShadow = true; g.add(leg);
    const arm = makeBox(0.06, 0.06, 0.46, s * (len / 2 - 0.18), 0.62, 0, metalMat); g.add(arm);
  }
  g.position.set(x, y, z); g.rotation.y = rotY; scene.add(g);
  const hx = Math.abs(Math.cos(rotY)) * len / 2 + Math.abs(Math.sin(rotY)) * 0.28;
  const hz = Math.abs(Math.sin(rotY)) * len / 2 + Math.abs(Math.cos(rotY)) * 0.28;
  addCollider(x - hx, x + hx, 0, y + 0.55, z - hz, z + hz, { tag: 'bench' });
  // 座位（右键坐上去）：沿长椅长度均匀排几个坐位，面朝长椅正面（和靠背相反的一侧）
  const nSeats = Math.max(1, Math.round(len / 0.6));
  for (let i = 0; i < nSeats; i++) {
    const t = nSeats === 1 ? 0 : (-0.5 + i / (nSeats - 1)) * (len - 0.6);
    addSeat(x + Math.cos(rotY) * t, y + 0.5, z - Math.sin(rotY) * t, rotY, y, 'bench');
  }
  return g;
}

/** 路灯 */
function addLampPost(x, z, h = 3.8) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.08, h, 8), MAT.frameDark); pole.position.y = h / 2; pole.castShadow = true; g.add(pole);
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.45, 6), MAT.frameDark); arm.rotation.z = Math.PI / 2; arm.position.set(0.2, h - 0.12, 0); g.add(arm);
  const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.19, 0.32, 8), new THREE.MeshStandardMaterial({ color: 0x2a3331, roughness: 0.5, metalness: 0.4 })); lantern.position.set(0.42, h - 0.28, 0); g.add(lantern);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), MAT.lightWarm); bulb.position.set(0.42, h - 0.34, 0); g.add(bulb);
  g.position.set(x, 0.03, z); scene.add(g);
  addCollider(x - 0.13, x + 0.13, 0, h, z - 0.13, z + 0.13, { tag: 'lamppost' });
  return g;
}

/* ------------------------------ 燕晗山地形 ------------------------------ */
function hillHeight(x, z) {
  const depth = clamp((-z - 19.5) / 58, 0, 1);
  const edge = smoothstep(0, 0.35, depth);
  const base = Math.pow(depth, 0.72) * 25;
  const ridge = fbm(x * 0.018 + 4, z * 0.018 - 3, 5) * 18 * Math.pow(depth, 0.8);
  const bumps = fbm(x * 0.06, z * 0.06, 3) * 3.5 * edge;
  const sideRise = smoothstep(60, 130, Math.abs(x + 4)) * 10 * depth;
  return Math.max(0, (base + ridge + bumps + sideRise) * edge);
}

function buildHill() {
  const W = 260, D = 120, SEGX = 72, SEGZ = 38;
  const geo = new THREE.PlaneGeometry(W, D, SEGX, SEGZ);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const cx = -4, cz = -79.5;
  const colors = [];
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) + cx, z = pos.getZ(i) + cz;
    const h = hillHeight(x, z) + (z < -18 ? 0 : -0.1);
    pos.setY(i, h - 0.1);
    const v = clamp(h / 35, 0, 1);
    const tint = fbm(x * 0.1, z * 0.1, 3);
    const col = new THREE.Color().setHSL(0.28 + tint * 0.025, 0.34 + tint * 0.08, 0.22 + v * 0.05 + tint * 0.05);
    colors.push(col.r, col.g, col.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ map: TEX.grass.clone(), vertexColors: true, roughness: 1, metalness: 0, envMapIntensity: 0.15 });
  mat.map.repeat.set(36, 20); mat.map.needsUpdate = true;
  const hill = new THREE.Mesh(geo, mat);
  hill.position.set(cx, 0, cz); hill.receiveShadow = true; hill.castShadow = false;
  scene.add(hill);

  // 山林：随机树木
  const r = makeRNG(921);
  for (let i = 0; i < 420; i++) {
    const x = -118 + r() * 226;
    const z = -23 - r() * 78;
    const y = hillHeight(x, z) - 0.1;
    if (y < 0.3) continue;
    const scale = 0.9 + r() * 1.3;
    const species = r() < 0.45 ? 'forest' : (r() < 0.8 ? 'forestLight' : (r() < 0.9 ? 'camphor' : 'ginkgo'));
    addTree(x, z, scale, species, { y, h: 3.8, r: 2.1, collide: false, blobs: [[0, 1.0, 0, 1.05], [0.5, 0.82, 0.3, 0.7], [-0.45, 0.82, -0.2, 0.68], [0.1, 1.2, -0.3, 0.53]] });
  }
  // 校园外围树带：西、东、南
  for (let i = 0; i < 52; i++) {
    const side = i % 3;
    let x, z;
    if (side === 0) { x = -56 + rand(-8, 8); z = -18 + rand(0, 82); }
    else if (side === 1) { x = 47 + rand(-5, 10); z = -18 + rand(0, 82); }
    else { x = -55 + rand(0, 108); z = 69 + rand(0, 12); }
    addTree(x, z, rand(0.9, 1.5), pick(['camphor', 'ficus', 'ginkgo', 'maple']), { collide: false });
  }
}

/* ------------------------------ 校园植物与庭院 ------------------------------ */
function buildCampusPlanting() {
  // 主楼前：对植香樟
  for (const x of [-30.0, -24.0, -18.5, 15.8, 19.3]) {
    addTree(x, 27.1, rand(0.85, 1.1), 'camphor', { collide: true });
  }
  // 环岛内圈树与花
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * TAU + 0.35;
    const x = Math.cos(a) * 6.9, z = 41 + Math.sin(a) * 6.9;
    addTree(x, z, rand(0.65, 0.8), i % 2 ? 'blossom' : 'ginkgo', { collide: true });
  }
  addFlowerRing(0, 41, 3.02, 300, 0xd8393b, 0.48, 0.13);
  addFlowerRing(0, 41, 2.58, 240, 0xf0c75a, 0.49, 0.12);
  addFlowerRing(0, 41, 2.12, 200, 0xf2efe3, 0.49, 0.1);
  addFlowerRing(0, 41, 1.7, 160, 0xd94e61, 0.49, 0.08);
  addFlowerRing(0, 41, 1.25, 100, 0xef9cba, 0.49, 0.07);
  // 环岛外圈的花境（长条）
  for (let i = 0; i < 6; i++) {
    const a0 = 2.42 + i * 0.09;
    const x = Math.cos(a0) * 15.4, z = 41 + Math.sin(a0) * 15.4;
    addPlanterBox(x, z, 2.0, 1.25, 0.5, 'flower', { palette: [0xcf3d3d, 0xe7784b, 0xf1c85b, 0xf3e7d3] });
  }
  // 林荫广场树阵
  const gridX = [21.4, 26.3, 31.2, 36.1], gridZ = [29.5, 35.0, 40.5, 46.0, 51.5];
  for (const gx of gridX) for (const gz of gridZ) {
    addPlanterBox(gx, gz, 1.35, 1.35, 0.42, 'shrub');
    addTree(gx, gz, rand(0.72, 0.95), pick(['ginkgo', 'blossom', 'camphor', 'maple']), { collide: true });
  }
  // 树阵之间的长椅
  for (const [bx, bz] of [[23.8, 32.2], [33.8, 32.2], [23.8, 43.2], [33.8, 43.2], [23.8, 48.8], [33.8, 48.8]]) addBench(bx, bz, 0, 1.8);
  // 中央庭院：大榕树 + 环形座椅
  {
    const deckCx = 1.6, deckCz = 2.0;
    addPavedDisc(deckCx, deckCz, 3.55, MAT.paver, 0.045, 0.3, 48);
    // 环形木座
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * TAU;
      addBench(deckCx + Math.cos(a) * 3.05, deckCz + Math.sin(a) * 3.05, -a + Math.PI / 2, 1.3, 0.05);
    }
    // 高大榕树：树干 + 树冠由实例池生成
    const tree = addTree(deckCx, deckCz, 1.6, 'ficus', { collide: true, h: 4.6, r: 2.2, blobs: [
      [0, 1.15, 0, 1.15], [0.7, 0.85, 0.2, 0.8], [-0.65, 0.9, -0.2, 0.78], [0.05, 1.25, 0.55, 0.7], [0.2, 0.78, -0.6, 0.66], [-0.3, 1.33, -0.2, 0.58]
    ] });
    // 额外粗壮板根
    for (let i = 0; i < 4; i++) {
      const a = i / 4 * TAU + 0.4;
      const root = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.3, 1.2, 6), MAT.bark);
      root.position.set(deckCx + Math.cos(a) * 0.65, 0.55, deckCz + Math.sin(a) * 0.65);
      root.rotation.z = Math.cos(a) * 0.4; root.rotation.x = Math.sin(a) * 0.4; root.castShadow = true; scene.add(root);
    }
  }
  // 庭院西侧水池
  buildCourtyardPond(-17.2, 1.0);
  // 庭院花境与观赏草
  for (const [x, z, w, d] of [[-24.8, 7.2, 2.4, 4.0], [-24.6, -3.6, 2.2, 3.2], [10.4, 5.8, 2.5, 3.4], [10.4, -3.4, 2.3, 3.6]]) {
    addPlanterBox(x, z, w, d, 0.42, 'flower', { palette: [0xe7b1c4, 0xf3d06f, 0xf0efe6, 0xcf6b6b] });
    addTree(x + rand(-0.3, 0.3), z + rand(-0.4, 0.4), rand(0.55, 0.72), pick(['blossom', 'ginkgo']), { collide: false });
  }
  // 庭院东侧竹林
  for (let i = 0; i < 12; i++) {
    const x = 11.2 + rand(-0.4, 0.4), z = 8.6 - i * 0.36;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, rand(2.4, 3.5), 5), new THREE.MeshStandardMaterial({ color: 0x6a8b47, roughness: 0.8 }));
    stem.position.set(x, 1.4, z); scene.add(stem);
    const leaves = new THREE.Mesh(new THREE.IcosahedronGeometry(rand(0.3, 0.45), 1), MAT.leafBamboo); leaves.position.set(x, rand(2.2, 2.9), z); leaves.scale.y = 0.6; scene.add(leaves);
  }
  // 庭院步道边小叶榄仁 / 棕榈
  addPalm(-11.0, 9.2, 6.4, 0.9);
  addPalm(7.7, 7.0, 5.6, 0.8);
  addPalm(16.0, 55.8, 7.2, 1.0);
  addPalm(-20.4, 51.5, 6.4, 0.9);
  addPalm(13.8, 33.2, 7.0, 0.95);
  addPalm(-25.8, 31.5, 6.6, 0.9);
  // 入口对植棕榈
  addPalm(-8.6, 52.2, 7.6, 1.0);
  addPalm(8.6, 52.2, 7.6, 1.0);
  // 东侧树下地被
  addHedgeLine(20.0, 27.7, 37.5, 27.7, 0.5, 0.7, 0.62);
  addHedgeLine(38.0, 28.0, 38.0, 53.5, 0.55, 0.7, 0.62);
  // 主楼南侧绿篱
  addHedgeLine(-30.5, 25.8, 13.5, 25.8, 0.45, 0.7, 0.58);
  // 行知楼后方 / 山脚绿篱
  addHedgeLine(-27.0, -18.0, 15.0, -18.0, 1.1, 1.2, 0.62);
  // 图书馆北侧窗下花境
  for (const x of [-20.5, -16.2, -8.0, -3.0, 2.2, 8.6]) {
    addPlanterBox(x, -17.25, 1.8, 0.7, 0.38, 'flower', { palette: [0xe7b1c4, 0xf4df9f, 0xe8efe7] });
  }
  // 体育馆周边
  addPlanterBox(-42.2, 12.2, 1.4, 1.2, 0.42, 'flower', { palette: [0xcf6d7b, 0xf0c75a] });
  addPlanterBox(-32.5, 12.2, 1.4, 1.2, 0.42, 'flower', { palette: [0xefefe6, 0xd45f57] });
  addTree(-44.0, 12.6, 1.0, 'camphor', { collide: true });
  addTree(-30.0, 13.2, 0.9, 'ginkgo', { collide: true });
  // 校门绿化
  addHedgeLine(-24.8, 64.9, -7.2, 64.9, 0.8, 1.1, 0.65);
  addHedgeLine(7.2, 64.9, 23.5, 64.9, 0.8, 1.1, 0.65);
  addTree(-27.3, 61.0, 1.2, 'camphor', { collide: true });
  addTree(24.8, 61.2, 1.15, 'ficus', { collide: true });
  // 校园西侧棒球角与树
  addTree(-48.0, 52.3, 1.15, 'camphor', { collide: false });
  addTree(-47.5, 44.8, 1.05, 'ginkgo', { collide: false });
  addTree(-48.0, 25.8, 1.2, 'ficus', { collide: false });
  // 屋顶小树：主楼与行知楼
  // 使用小型盆栽树（不是实例树，避免树根穿过楼板）
}

/* ------------------------------ 水池 ------------------------------ */
function buildCourtyardPond(cx, cz) {
  const rx = 4.2, rz = 2.5;
  // 水面
  const water = new THREE.Mesh(new THREE.CircleGeometry(1, 56), MAT.water);
  water.scale.set(rx, rz, 1); water.rotation.x = -Math.PI / 2; water.position.set(cx, 0.14, cz); water.receiveShadow = true; scene.add(water);
  MAT.water.map = null; if (!ENV.softwareGL) { MAT.water.normalMap = TEX.waterNormal; MAT.water.normalScale.set(0.28, 0.28); } MAT.water.needsUpdate = true;
  WATER_MESHES.push(water);
  // 石质池沿
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xccc5b5, roughness: 0.9 });
  const torus = new THREE.Mesh(new THREE.TorusGeometry(1, 0.075, 10, 72), rimMat);
  torus.rotation.x = Math.PI / 2; torus.scale.set(rx, rz, 1); torus.position.set(cx, 0.19, cz); torus.castShadow = true; torus.receiveShadow = true; scene.add(torus);
  // 池沿碰撞：16 段
  for (let i = 0; i < 16; i++) {
    const a = i / 16 * TAU;
    const x = cx + Math.cos(a) * rx, z = cz + Math.sin(a) * rz;
    addCollider(x - 0.32, x + 0.32, 0, 0.35, z - 0.26, z + 0.26, { tag: 'pond-rim' });
  }
  // 池底深色衬底
  const liner = new THREE.Mesh(new THREE.CircleGeometry(1, 48), new THREE.MeshStandardMaterial({ color: 0x30433d, roughness: 0.85 }));
  liner.scale.set(rx - 0.08, rz - 0.08, 1); liner.rotation.x = -Math.PI / 2; liner.position.set(cx, 0.06, cz); scene.add(liner);
  // 睡莲
  const padMat = new THREE.MeshStandardMaterial({ color: 0x4b7d4b, roughness: 0.75, side: THREE.DoubleSide });
  for (let i = 0; i < 12; i++) {
    const a = rand(0, TAU), rr = rand(0.2, 0.85);
    const pad = new THREE.Mesh(new THREE.CircleGeometry(rand(0.18, 0.35), 16, 0.2, TAU - 0.5), padMat);
    pad.rotation.x = -Math.PI / 2; pad.rotation.z = rand(0, TAU);
    pad.position.set(cx + Math.cos(a) * rx * rr, 0.155, cz + Math.sin(a) * rz * rr); scene.add(pad);
  }
  // 石块
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x8d8d82, roughness: 0.95, flatShading: true });
  for (let i = 0; i < 12; i++) {
    const a = rand(0, TAU), rr = rand(0.75, 1.08);
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(rand(0.18, 0.5), 0), rockMat);
    rock.position.set(cx + Math.cos(a) * rx * rr, 0.22, cz + Math.sin(a) * rz * rr); rock.rotation.set(rand(0, 1), rand(0, TAU), 0); rock.scale.y = 0.7; rock.castShadow = true; scene.add(rock);
  }
  // 锦鲤
  for (let i = 0; i < 5; i++) {
    const fish = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 6), new THREE.MeshStandardMaterial({ color: pick([0xe97532, 0xf4ead8, 0xd85335, 0xf0b24a]), roughness: 0.4 }));
    body.scale.set(1.7, 0.6, 0.7); fish.add(body);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.14, 6), new THREE.MeshStandardMaterial({ color: 0xe3a35f, roughness: 0.5 }));
    tail.rotation.z = Math.PI / 2; tail.position.x = -0.16; fish.add(tail);
    fish.position.set(cx + rand(-2.5, 2.5), 0.13, cz + rand(-1.2, 1.2));
    scene.add(fish);
    WORLD.fish = WORLD.fish || [];
    WORLD.fish.push({ group: fish, cx, cz, rx: rand(1.2, 3.0), rz: rand(0.5, 1.5), phase: rand(0, TAU), speed: rand(0.12, 0.28) });
  }
  // 池边观赏草
  for (let i = 0; i < 14; i++) {
    const a = rand(0, TAU);
    const x = cx + Math.cos(a) * (rx + rand(0.35, 0.75)), z = cz + Math.sin(a) * (rz + rand(0.35, 0.65));
    const grass = new THREE.Mesh(new THREE.ConeGeometry(rand(0.18, 0.3), rand(0.45, 0.9), 5), MAT.leafHedge);
    grass.position.set(x, 0.35, z); grass.castShadow = true; scene.add(grass);
  }
  // 池边坐凳
  addBench(cx + rx + 1.2, cz - 0.5, Math.PI / 2, 1.4);
  addBench(cx - rx - 1.2, cz + 0.7, Math.PI / 2, 1.4);
}

/* ------------------------------ 棒球角 ------------------------------ */
function buildBaseballCorner() {
  const turfTex = (() => {
    const { c, x } = makeCanvas(1024, 640);
    x.fillStyle = '#3d6b3f'; x.fillRect(0, 0, 1024, 640);
    const r = makeRNG(441);
    for (let i = 0; i < 12000; i++) { x.fillStyle = r() > 0.5 ? `rgba(120,160,85,${r() * 0.15})` : `rgba(30,55,30,${r() * 0.2})`; x.fillRect(r() * 1024, r() * 640, 1 + r() * 2, 1 + r() * 2); }
    // 打击区白线
    x.strokeStyle = 'rgba(245,245,238,0.9)'; x.lineWidth = 5;
    x.strokeRect(750, 220, 150, 180);
    x.beginPath(); x.moveTo(700, 340); x.lineTo(720, 360); x.lineTo(820, 450); x.stroke();
    // 本垒板
    x.fillStyle = 'rgba(245,245,238,0.95)'; x.beginPath();
    x.moveTo(780, 430); x.lineTo(820, 430); x.lineTo(835, 450); x.lineTo(800, 470); x.lineTo(765, 450); x.closePath(); x.fill();
    x.strokeStyle = 'rgba(245,245,238,0.4)'; x.lineWidth = 2; x.strokeRect(24, 24, 976, 592);
    x.fillStyle = 'rgba(245,245,238,0.55)'; x.font = `600 28px ${CJK_SANS}`; x.textAlign = 'left'; x.fillText('OCT  BASEBALL', 44, 76);
    return canvasTexture(c, { repeat: [1, 1], anisotropy: 8 });
  })();
  const mat = new THREE.MeshStandardMaterial({ map: turfTex, roughness: 0.92, envMapIntensity: 0.2 });
  addPavedRect(-46.3, -33.5, 30.2, 38.8, mat, 0.042, 0.095);
  // 打击笼框架
  const postMat = MAT.metal;
  const posts = [[-45.0, 31.6], [-40.5, 31.6], [-45.0, 36.8], [-40.5, 36.8]];
  for (const [x, z] of posts) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 3.0, 8), postMat); p.position.set(x, 1.5, z); p.castShadow = true; scene.add(p);
    addCollider(x - 0.12, x + 0.12, 0, 3.0, z - 0.12, z + 0.12, { tag: 'baseball-post' });
  }
  for (const [xa, za, xb, zb, y] of [[-45.0, 31.6, -40.5, 31.6, 3.0], [-45.0, 36.8, -40.5, 36.8, 3.0], [-45.0, 31.6, -45.0, 36.8, 3.0]]) {
    const bar = makeBox(Math.abs(xb - xa) || 0.06, 0.06, Math.abs(zb - za) || 0.06, (xa + xb) / 2, y, (za + zb) / 2, postMat); scene.add(bar);
  }
  const netMat = new THREE.MeshBasicMaterial({ map: NET_TEX, transparent: true, alphaTest: 0.15, side: THREE.DoubleSide, opacity: 0.65 });
  const netBack = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 2.9), netMat); netBack.position.set(-45.0, 1.55, 34.2); netBack.rotation.y = Math.PI / 2; scene.add(netBack);
  const netTop = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 5.2), netMat); netTop.rotation.x = -Math.PI / 2; netTop.position.set(-42.75, 3.0, 34.2); netTop.rotation.z = Math.PI / 2; scene.add(netTop);
  // 打击座
  const teeBase = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.4, 0.08, 16), MAT.rubber); teeBase.position.set(-40.0, 0.09, 34.4); scene.add(teeBase);
  const tee = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.85, 8), MAT.metal); tee.position.set(-40.0, 0.52, 34.4); scene.add(tee);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 8), new THREE.MeshStandardMaterial({ color: 0xf7f4e9, roughness: 0.65 })); ball.position.set(-40.0, 0.97, 34.4); ball.castShadow = true; scene.add(ball);
  // 散落的棒球和球棒
  for (let i = 0; i < 5; i++) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), new THREE.MeshStandardMaterial({ color: 0xf5f2e7, roughness: 0.7 }));
    b.position.set(-41.0 + rand(-1.5, 1.5), 0.1, 32.4 + rand(-0.7, 0.7)); scene.add(b);
  }
  const bat = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.055, 0.95, 8), new THREE.MeshStandardMaterial({ map: TEX.wood, color: 0xd7a766, roughness: 0.6 }));
  bat.position.set(-39.0, 0.14, 35.8); bat.rotation.z = Math.PI / 2; bat.rotation.y = 0.4; scene.add(bat);
  // 场地牌
  const signTex = makeTextTexture3D('侨中棒球  ·  深圳市高水平运动项目', { w: 1400, h: 220, font: `600 76px ${CJK_SERIF}`, color: '#eaddbd', bg: 'rgba(20,54,39,0.94)' });
  addSignPlane(signTex, 4.2, 0.66, -48.5, 2.05, 34.6, Math.PI / 2, { transparent: false, alphaTest: 0, roughness: 0.8 });
  // 围网边界
  for (let i = 0; i < 6; i++) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.4, 6), MAT.metal);
    p.position.set(-33.0, 1.2, 30.6 + i * 1.6); scene.add(p);
  }
  addBench(-34.8, 37.8, Math.PI, 1.6);
}

/* ------------------------------ 城市远景 ------------------------------ */
function buildCityBackdrop() {
  const { c, x } = makeCanvas(256, 512);
  x.fillStyle = '#8194a4'; x.fillRect(0, 0, 256, 512);
  const r = makeRNG(1001);
  for (let yy = 8; yy < 512; yy += 18) {
    for (let xx = 8; xx < 256; xx += 18) {
      const lit = r() > 0.55;
      x.fillStyle = lit ? `rgba(255,240,205,${0.2 + r() * 0.5})` : `rgba(40,60,75,${0.3 + r() * 0.3})`;
      x.fillRect(xx, yy, 10, 9);
    }
  }
  x.strokeStyle = 'rgba(230,240,248,0.12)'; x.lineWidth = 2;
  for (let xx = 0; xx < 256; xx += 36) { x.beginPath(); x.moveTo(xx, 0); x.lineTo(xx, 512); x.stroke(); }
  const tex = canvasTexture(c, { repeat: [1, 1], anisotropy: 4 });
  const matA = new THREE.MeshStandardMaterial({ map: tex, color: 0xb6c4cd, roughness: 0.68, metalness: 0.15, envMapIntensity: 0.3 });
  const matB = new THREE.MeshStandardMaterial({ map: tex, color: 0x9caab6, roughness: 0.6, metalness: 0.25, envMapIntensity: 0.3 });
  const rb = makeRNG(1201);
  for (let i = 0; i < 34; i++) {
    let x, z;
    // 城市背景楼全部放在操场（x -54..54, z 84..187）之外
    if (i < 20) { x = -140 + rb() * 300; z = 205 + rb() * 65; }
    else if (i < 29) { x = 120 + rb() * 150; z = -30 + rb() * 190; }
    else { x = -230 + rb() * 140; z = 80 + rb() * 140; }
    const w = 10 + rb() * 18, d = 10 + rb() * 18, h = 22 + rb() * 72;
    const b = makeBox(w, h, d, x, h / 2 - 0.2, z, rb() > 0.5 ? matA : matB);
    b.castShadow = false; b.receiveShadow = false; scene.add(b);
    // 楼顶设备
    if (rb() > 0.4) { const cap = makeBox(w * 0.4, 2 + rb() * 4, d * 0.4, x, h + 1, z, MAT.metal); scene.add(cap); }
  }
}

/* ------------------------------ 飞鸟与旗帜 ------------------------------ */
function buildAmbientLife() {
  // 飞鸟
  WORLD.birds = [];
  for (let i = 0; i < 7; i++) {
    const g = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({ color: 0x2b2f2e, side: THREE.DoubleSide });
    const wingL = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.18), mat);
    const wingR = wingL.clone();
    wingL.position.x = -0.3; wingR.position.x = 0.3;
    const pivotL = new THREE.Group(); pivotL.add(wingL);
    const pivotR = new THREE.Group(); pivotR.add(wingR);
    pivotL.position.x = -0.02; pivotR.position.x = 0.02;
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 5), mat); body.scale.set(1.8, 0.7, 0.7); g.add(body);
    g.add(pivotL); g.add(pivotR);
    scene.add(g);
    WORLD.birds.push({ group: g, pivotL, pivotR, cx: rand(-20, 25), cz: rand(-5, 45), r: rand(10, 30), y: rand(14, 30), phase: rand(0, TAU), speed: rand(0.08, 0.19), flap: rand(4, 7) });
  }
  // 国旗
  buildFlagpole();
}

function buildFlagpole() {
  const x = 16.5, z = 30.6;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.11, 13.2, 12), MAT.metalLight);
  pole.position.set(x, 6.6, z); pole.castShadow = true; scene.add(pole);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.75, 0.5, 16), new THREE.MeshStandardMaterial({ color: 0xd8d3c5, roughness: 0.85 })); base.position.set(x, 0.25, z); base.receiveShadow = true; scene.add(base);
  addCollider(x - 0.7, x + 0.7, 0, 0.55, z - 0.7, z + 0.7, { tag: 'flag-base' });
  // 国旗贴图
  const { c, x: ctx } = makeCanvas(768, 512);
  ctx.fillStyle = '#c5282c'; ctx.fillRect(0, 0, 768, 512);
  ctx.fillStyle = '#f8d84a';
  const drawStar = (cx, cy, r, rot = 0) => {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + rot + i * Math.PI / 5; const rr = i % 2 ? r * 0.382 : r; ctx.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
    ctx.closePath(); ctx.fill();
  };
  drawStar(150, 150, 62);
  const stars = [[260, 78], [310, 128], [310, 202], [260, 250]];
  for (let i = 0; i < stars.length; i++) drawStar(stars[i][0], stars[i][1], 22, -0.5);
  const tex = canvasTexture(c, { repeat: [1, 1], anisotropy: 8 }); tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  const geo = new THREE.PlaneGeometry(3.2, 2.13, 24, 12);
  const mat = new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, roughness: 0.8, metalness: 0.0 });
  const flag = new THREE.Mesh(geo, mat);
  flag.position.set(x + 1.65, 11.7, z);
  flag.castShadow = true; scene.add(flag);
  // 旗杆连接端固定；右侧飘动（几何绕 x 轴方向）
  const basePos = geo.attributes.position.array.slice();
  WORLD.flags.push({ mesh: flag, base: basePos, w: 3.2, h: 2.13 });
  // 小校旗
  const schoolFlagTex = makeTextTexture3D('华侨城中学', { w: 640, h: 420, font: `700 130px ${CJK_SERIF}`, color: '#f6f2e8', bg: 'rgba(29,91,65,0.96)' });
  const flag2 = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 1.4, 20, 10), new THREE.MeshStandardMaterial({ map: schoolFlagTex, side: THREE.DoubleSide, roughness: 0.8 }));
  flag2.position.set(x - 1.1, 9.1, z + 0.1); flag2.castShadow = true; scene.add(flag2);
  WORLD.flags.push({ mesh: flag2, base: flag2.geometry.attributes.position.array.slice(), w: 2.1, h: 1.4 });
}

/* ------------------------------ 校园边界与主景装配 ------------------------------ */
function buildCampusBoundaries() {
  // 不可见边界（校园可探索范围）
  addCollider(-50.5, -49.5, 0, 30, -19.5, 66.2, { tag: 'boundary' });
  addCollider(43.0, 44.0, 0, 30, -19.5, 66.2, { tag: 'boundary' });
  addCollider(-50.5, 44.0, 0, 30, -19.5, -18.6, { tag: 'boundary' });
  // 西、东、北侧的美化围栏 / 绿篱
  addHedgeLine(-49.8, -18.4, -49.8, 64.5, 1.4, 1.2, 0.65);
  addHedgeLine(43.0, -18.4, 43.0, 64.5, 1.4, 1.2, 0.65);
  addHedgeLine(-49.8, -18.4, 43.0, -18.4, 1.5, 1.2, 0.62);
  // 后山脚石墙
  const stone = new THREE.MeshStandardMaterial({ color: 0xb9b3a5, roughness: 0.92 });
  const wall = makeBox(93, 1.2, 0.45, -3.4, 0.6, -18.75, stone); wall.castShadow = true; wall.receiveShadow = true; scene.add(wall);
  // 西路与东路的路灯
  for (const [x, z] of [[-33.5, 24], [-33.5, 34], [-33.5, 48], [-13.2, 55], [12.2, 55], [17.2, 46], [17.2, 33], [8.0, 26.9], [-24.8, 26.9], [-8.2, 33.0], [8.2, 33.0], [-29.4, 12.0], [13.9, 10.0]]) {
    addLampPost(x, z, 3.6);
  }
  // 环岛四角灯
  for (const a of [0.3, Math.PI - 0.4, Math.PI + 0.6, TAU - 0.5]) {
    addLampPost(Math.cos(a) * 9.0 + 0.5, 41 + Math.sin(a) * 9.0, 3.2);
  }
}

function buildLandscape() {
  buildHill();
  buildCampusPlanting();
  buildBaseballCorner();
  buildCityBackdrop();
  buildCampusBoundaries();
  buildAmbientLife();
  finalizeTrees();
  finalizePalms();
  finalizeHedges();
  finalizeFlowers();
  finalizeBooks();
}
