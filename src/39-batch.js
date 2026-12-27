/* ==========================================================================
   39 — 静态场景合批
   校园由上千个独立 Mesh 拼成（窗框、栏杆、长椅、书架、课桌…），
   逐帧提交 3000+ 次 draw call 会让浏览器主线程与显卡都很吃力。
   这里把「不会动、非透明、同材质」的静态网格在世界坐标下合并成少数几个大网格，
   动画物体（旗子、行人、水波、雪花、冰凌等）全部排除在外，保持原有表现。
   v1.14：纯色 Lambert 桶再按顶点色合成极少数大网格；几何/材质/投影一致的
   InstancedMesh 合并实例矩阵。两者都不改变像素结果，只减少 draw call。
   ========================================================================== */
let BATCH_INFO = { groups: 0, meshes: 0, drawSources: 0, tris: 0 };
/** 按区域分批加载：地下体育馆、楼梯间只在玩家靠近/身处其中时才渲染 */
let ZONES = null;
function zoneAtWorld(x, y, z) {
  if (x > -53.8 && x < -29.0 && z > -12.8 && z < 13.8 && y < -0.05) return 'ug';
  if (x > -37.5 && x < -27.45 && z > 12.0 && z < 16.2 && y > -6.0 && y < 4.3) return 'stair';
  return null;
}
function ensureZones() {
  if (ZONES) return ZONES;
  ZONES = {};
  for (const name of ['ug', 'stair']) {
    const g = new THREE.Group(); g.name = 'zone-' + name; g.matrixAutoUpdate = false; scene.add(g);
    ZONES[name] = { group: g, visible: false };
  }
  return ZONES;
}

/* 性能：场景里有大量"同色但各自 new 出来"的静态材质（花坛、书本、桌椅小件…），
   每个独立材质都会挡住合批，让同一种石头/木头拆成几十次 draw call。
   这里把参数完全相同的独立材质归一到一个代表材质上，后面的桶就能把它们合成一个网格。
   运行时会改动的材质（天气/季节/自发光，都在 MAT / WORLD / ENV 里）不参与归一。 */
function runtimeMaterialSet() {
  const s = new Set();
  const add = (v) => {
    if (!v) return;
    if (v.isMaterial) s.add(v);
    else if (Array.isArray(v)) { for (const x of v) add(x); }
  };
  for (const k in MAT) add(MAT[k]);
  for (const k in WORLD) {
    if (k === 'rdStatics' || k === 'treeChunks') continue;
    add(WORLD[k]);
  }
  for (const k in ENV) if (ENV[k] && ENV[k].isMaterial) s.add(ENV[k]);
  return s;
}
function materialSignature(mat) {
  const b = (v) => (v ? 1 : 0);
  const num = (v, d = 0) => (v === undefined || v === null ? d : v);
  const tex = (t) => (t ? t.uuid : '-');
  return [
    mat.type,
    mat.color ? mat.color.getHexString() : '',
    tex(mat.map), tex(mat.normalMap), tex(mat.bumpMap), tex(mat.alphaMap), tex(mat.emissiveMap),
    mat.emissive ? mat.emissive.getHexString() : '',
    num(mat.emissiveIntensity, 1).toFixed(2),
    b(mat.transparent), num(mat.opacity, 1).toFixed(2), num(mat.side, 0),
    b(mat.depthWrite !== false), b(mat.depthTest !== false), num(mat.alphaTest, 0).toFixed(3),
    num(mat.blending, 1), b(mat.wireframe), b(mat.flatShading), b(mat.toneMapped !== false), b(mat.fog !== false),
    b(mat.polygonOffset), num(mat.polygonOffsetFactor, 0), num(mat.polygonOffsetUnits, 0),
    b(mat.vertexColors), b(mat.premultipliedAlpha)
  ].join('|');
}
function zoneFlagVisible(name) { return !ZONES || !ZONES[name] || ZONES[name].visible; }
function updateZoneVisibility() {
  if (!ZONES) return;
  const p = PLAYER;
  const nearStairs = true;   // 楼梯间不再做外罩盒子，也不再随距离闪烁
  const underground = p.y < -0.05;
  const set = (name, vis) => {
    const z = ZONES[name]; if (!z) return;
    if (z.visible !== vis) { z.visible = vis; z.group.visible = vis; }
  };
  set('stair', nearStairs);
  set('ug', underground);
  // 地下物品只在球馆加载时可见 / 可拾取
  if (typeof ITEM_WORLD !== 'undefined') {
    for (const e of ITEM_WORLD.entities) {
      const inUG = e.x > -53.2 && e.x < -29.6 && e.z > -12.2 && e.z < 13.2 && e.y < 0.2;
      if (inUG && !ZONES.ug.visible) { if (e.group.visible) e.group.visible = false; }
      else if (e.state !== 'held' && !e.group.visible) e.group.visible = true;
    }
  }
}

function batchStaticScene() {
  if (typeof THREE === 'undefined' || !scene) return BATCH_INFO;
  scene.updateMatrixWorld(true);

  /* ---------- 1. 收集必须在运行时单独控制的物体（整棵子树都不合并） ---------- */
  const dynamicRoots = new Set();
  const mark = (o) => { if (o && o.isObject3D) dynamicRoots.add(o); };
  (WORLD.flags || []).forEach(f => mark(f.mesh));
  (WORLD.fans || []).forEach(f => mark(f.group));
  (WORLD.fish || []).forEach(f => mark(f.group));
  (WORLD.birds || []).forEach(f => mark(f.group));
  (WORLD.seated || []).forEach(f => mark(f.group));
  (WORLD.walkers || []).forEach(f => mark(f.group));
  (WORLD.attendees || []).forEach(mark);
  // 衰割是有四肢动画的奔跑者，必须整组保持动态，否则身体部件会被合批留在原地
  if (WORLD.shuaige && WORLD.shuaige.group) mark(WORLD.shuaige.group);
  mark(WORLD.speaker);
  (WORLD.snowCaps || []).forEach(mark);
  (WORLD.iceMeshes || []).forEach(mark);
  (WORLD.puddles || []).forEach(p => mark(p.mesh));
  (WORLD.cloudSprites || []).forEach(mark);
  (ENV.ripples || []).forEach(r => mark(r.mesh));
  (ENV.footprintPool || []).forEach(f => mark(f.mesh));
  mark(camera);
  mark(ENV.rain); mark(ENV.snow); mark(ENV.hail); mark(ENV.icePellets); mark(ENV.splash);
  if (ENV.petals) mark(ENV.petals.pts);
  if (ENV.leaves) mark(ENV.leaves.pts);
  mark(SKY.mesh); if (SKY.glow) mark(SKY.glow);

  const isDynamic = (o) => {
    let p = o;
    while (p) { if (dynamicRoots.has(p)) return true; p = p.parent; }
    return false;
  };

  /* ---------- 2. 可合并的静态网格 ---------- */
  const MERGEABLE_MATS = new Set(['MeshStandardMaterial', 'MeshBasicMaterial', 'MeshLambertMaterial', 'MeshPhongMaterial', 'MeshPhysicalMaterial']);
  const SKIP_ATTRS = new Set(['position', 'normal', 'uv', 'color']);
  const buckets = new Map();
  const toRemove = [];
  ensureZones();
  const runtimeMats = runtimeMaterialSet();
  const canonMats = new Map();
  let dedupedMats = 0;

  scene.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh) return;
    if (isDynamic(o)) return;
    if (o.children && o.children.length) return; // 有子节点的网格通常是逻辑容器，跳过
    if (o.renderOrder) return;
    let mat = o.material;
    if (!mat || Array.isArray(mat) || !MERGEABLE_MATS.has(mat.type)) return;
    const noDepthWrite = mat.depthWrite === false;
    const geo = o.geometry;
    if (!geo || !geo.attributes || !geo.attributes.position || !geo.attributes.normal || !geo.attributes.uv) return;
    if (geo.morphAttributes && Object.keys(geo.morphAttributes).length) return;
    for (const name of Object.keys(geo.attributes)) if (!SKIP_ATTRS.has(name)) return;
    // 归一化同参数的独立材质（跳过顶点色、noBlast 与运行时会被改动的材质；
    // 半透明玻璃也按"透明+不写深度"参与归一，避免每块玻璃单独一个材质/一次 draw call）
    let matKey = mat.uuid;
    if (!mat.vertexColors && !(mat.userData && mat.userData.noBlast) && !runtimeMats.has(mat)) {
      const sig = materialSignature(mat);
      const rep = canonMats.get(sig);
      if (rep) { mat = rep; dedupedMats++; }
      else canonMats.set(sig, mat);
      matKey = 'sig:' + sig;
    }
    // 直接用世界矩阵的平移分量取位置：不依赖闭包捕获的临时向量（微信/部分手机 WebView 会丢闭包变量）
    const wm = o.matrixWorld.elements;
    const zone = zoneAtWorld(wm[12], wm[13], wm[14]);
    const key = `${zone || 'main'}|${matKey}|${noDepthWrite ? 'tr|' : '|'}${o.castShadow ? 1 : 0}|${o.receiveShadow ? 1 : 0}`;
    let b = buckets.get(key);
    if (!b) { b = { mat, cast: o.castShadow, recv: o.receiveShadow, list: [], tris: 0, zone, transparentNoDW: noDepthWrite }; buckets.set(key, b); }
    b.list.push(o);
    b.tris += (geo.index ? geo.index.count : geo.attributes.position.count) / 3;
  });

  /* ---------- 2b. 纯色静态网格按顶点色合批 ----------
     上面的合批按「材质签名」分桶：同材质的合并成一个网格，但颜色不同的纯色材质仍各占一个桶，
     每个桶一次 draw call。校园里有 100+ 个这样的纯色桶（花坛边、长椅、栏杆、底座…）。
     这里把所有「不透明、无贴图、无自发光」的 Lambert 纯色桶再按（区域/投影/受影）
     合成极少数大网格：把材质颜色写进顶点色 attribute，材质换成一个共享的白色
     vertexColors 材质。漫反射色 = 顶点色，着色公式与原来一致，画面不变，
     而每个相机少掉一百多次 draw call（主线程压力主要来自提交 draw call）。
     带贴图 / 半透明 / 自发光 / 运行时会被改色的材质一律跳过，保持原样。 */
  const vcGroups = new Map();
  const vcReject = {};
  const vcNo = (r) => { vcReject[r] = (vcReject[r] || 0) + 1; };
  for (const [key, b] of buckets) {
    if (b.transparentNoDW) continue;
    const m = b.mat;
    if (!m || m.type !== 'MeshLambertMaterial') { vcNo('matType'); continue; }
    if (m.map || m.alphaMap || m.emissiveMap || m.bumpMap || m.normalMap || m.aoMap) { vcNo('texture'); continue; }
    if (m.transparent || m.opacity < 1 || m.depthWrite === false) { vcNo('transparent'); continue; }
    if (m.emissive && m.emissive.getHex() !== 0) { vcNo('emissive'); continue; }
    if (m.vertexColors || m.side !== THREE.FrontSide || m.flatShading) { vcNo('vcolor/side/flat'); continue; }
    if (m.alphaTest > 0 || m.polygonOffset || m.toneMapped === false || m.fog === false) { vcNo('alphaTest/poly/fog'); continue; }
    if (m.userData && (m.userData.noBlast || m.userData.__blastPatched)) { vcNo('noBlast'); continue; }
    if (runtimeMats.has(m)) { vcNo('runtimeMat'); continue; }
    // 桶里只要有一个网格不合格，整桶保持在原来的合批里不动
    let bucketOK = true;
    for (const o of b.list) {
      if (!o.visible) { vcNo('hidden'); bucketOK = false; break; }
      const g = o.geometry;
      if (!g || !g.attributes || !g.attributes.position || !g.attributes.normal || !g.attributes.uv) { vcNo('geoAttrs'); bucketOK = false; break; }
      if (g.morphAttributes && Object.keys(g.morphAttributes).length) { vcNo('morph'); bucketOK = false; break; }
      let attrOK = true;
      for (const name of Object.keys(g.attributes)) if (!SKIP_ATTRS.has(name)) { attrOK = false; break; }
      if (!attrOK) { vcNo('extraAttr'); bucketOK = false; break; }
    }
    if (!bucketOK) continue;
    const vk = `${b.zone || 'main'}|${b.cast ? 1 : 0}|${b.recv ? 1 : 0}`;
    let grp = vcGroups.get(vk);
    if (!grp) { grp = { zone: b.zone, cast: b.cast, recv: b.recv, list: [], keys: [] }; vcGroups.set(vk, grp); }
    for (const o of b.list) grp.list.push({ o, color: m.color });
    grp.keys.push(key);
  }
  let vcGroupCount = 0, vcMeshCount = 0;
  for (const grp of vcGroups.values()) {
    if (grp.list.length < 2) continue;
    const geos = [];
    for (const { o, color } of grp.list) {
      const g = o.geometry.clone();
      g.applyMatrix4(o.matrixWorld);
      const n = g.attributes.position.count;
      const arr = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { arr[i * 3] = color.r; arr[i * 3 + 1] = color.g; arr[i * 3 + 2] = color.b; }
      g.setAttribute('color', new THREE.Float32BufferAttribute(arr, 3));
      geos.push(g);
    }
    let merged;
    try { merged = mergeGeometries(geos); } catch (err) { geos.forEach(g => g.dispose()); continue; }
    geos.forEach(g => g.dispose());
    if (merged.groups) merged.clearGroups();
    const vmat = new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true });
    vmat.name = 'vc';
    const vmesh = new THREE.Mesh(merged, vmat);
    vmesh.castShadow = grp.cast; vmesh.receiveShadow = grp.recv;
    vmesh.matrixAutoUpdate = false;
    vmesh.name = 'batched-vc:' + grp.list.length;
    if (grp.zone && ZONES[grp.zone]) ZONES[grp.zone].group.add(vmesh); else scene.add(vmesh);
    for (const k of grp.keys) buckets.delete(k);
    for (const { o } of grp.list) toRemove.push(o);
    vcGroupCount++; vcMeshCount += grp.list.length;
    merged.userData.batchedCount = grp.list.length;
  }

  /* ---------- 3. 合并每组 ---------- */
  let mergedGroups = 0, mergedMeshes = 0, mergedTris = 0;
  // 记录没有被合并的静态单体：之后按渲染区块距离隐藏（大合并块交给相机远裁剪）
  const rdStatics = [];
  for (const b of buckets.values()) {
    if (b.list.length !== 1 || b.zone) continue;
    const o = b.list[0];
    if (!o.visible || !o.geometry) continue;
    o.geometry.computeBoundingSphere();
    const bs = o.geometry.boundingSphere; if (!bs) continue;
    const wp = o.getWorldPosition(new THREE.Vector3());
    const sc = o.getWorldScale(new THREE.Vector3());
    const rad = bs.radius * Math.max(sc.x, sc.y, sc.z);
    rdStatics.push({ o, x: wp.x, z: wp.z, r: rad, baseVisible: o.visible });
  }
  WORLD.rdStatics = rdStatics;
  for (const b of buckets.values()) {
    if (b.list.length < 2) continue;
    const geos = [];
    for (const o of b.list) {
      const g = o.geometry.clone();
      g.applyMatrix4(o.matrixWorld);
      geos.push(g);
    }
    let merged;
    try { merged = mergeGeometries(geos); } catch (err) { geos.forEach(g => g.dispose()); continue; }
    geos.forEach(g => g.dispose());
    if (merged.groups) merged.clearGroups();
    const mesh = new THREE.Mesh(merged, b.mat);
    mesh.castShadow = b.transparentNoDW ? false : b.cast; mesh.receiveShadow = b.recv;
    if (b.transparentNoDW) mesh.renderOrder = 1;
    mesh.matrixAutoUpdate = false;
    mesh.name = 'batched:' + (b.mat.name || (b.mat.color ? b.mat.color.getHexString() : 'mat'));
    if (b.zone && ZONES[b.zone]) ZONES[b.zone].group.add(mesh); else scene.add(mesh);
    for (const o of b.list) toRemove.push(o);
    mergedGroups++; mergedMeshes += b.list.length; mergedTris += b.tris;
    merged.userData.batchedCount = b.list.length;
  }
  for (const o of toRemove) if (o.parent) o.parent.remove(o);

  /* ---------- 3b. 同类实例化网格合并 ----------
     窗带、窗框、栏杆立柱这些按楼各建一个的 InstancedMesh，几何体参数、材质、投影标记
     完全一致；把它们的实例矩阵拼进同一个 InstancedMesh，画面一模一样，draw call 减半。
     规则很保守：只合并直接挂在场景/区域组下、没有被运行时引用、没有自定义 userData
     （按 32m 分块的树冠带 rdCenter，必须保留分块做视锥/视距裁剪）、不透明、静态缓冲的实例网格。 */
  const instRefs = new Set();
  for (const k in WORLD) {
    const v = WORLD[k]; if (!v) continue;
    if (v.isObject3D) instRefs.add(v);
    else if (v.mesh && v.mesh.isObject3D) instRefs.add(v.mesh);
    else if (v.group && v.group.isObject3D) instRefs.add(v.group);
  }
  for (const k in ENV) { const v = ENV[k]; if (v && v.isObject3D) instRefs.add(v); }
  const instGroups = new Map();
  scene.traverse(o => {
    if (!o.isInstancedMesh || !o.visible || !o.count) return;
    if (instRefs.has(o) || o.renderOrder) return;
    if (o.userData && Object.keys(o.userData).length) return;
    if (o.parent !== scene && !(o.parent && o.parent.parent === scene && o.parent.name && o.parent.name.startsWith('zone-'))) return;
    const m = o.material;
    if (!m || Array.isArray(m) || m.transparent || m.depthWrite === false) return;
    if (o.instanceMatrix && o.instanceMatrix.usage !== THREE.StaticDrawUsage) return;
    const g = o.geometry;
    if (!g || !g.attributes || !g.attributes.position) return;
    if (g.morphAttributes && Object.keys(g.morphAttributes).length) return;
    // 几何签名：基本几何体带 parameters（尺寸/分段），自定义几何体只认同一个对象
    const gk = g.type + '|' + (g.parameters ? JSON.stringify(g.parameters) : g.uuid) + '|' +
      Object.keys(g.attributes).sort().join(',') + '|' + g.attributes.position.count + '|' + (g.index ? 'i' + g.index.count : 'n');
    const zone = o.parent === scene ? '' : o.parent.name;
    const key = [zone, gk, m.uuid, o.castShadow ? 1 : 0, o.receiveShadow ? 1 : 0, o.instanceColor ? 1 : 0, o.frustumCulled ? 1 : 0].join('#');
    let grp = instGroups.get(key);
    if (!grp) { grp = { list: [], first: o, parent: o.parent }; instGroups.set(key, grp); }
    grp.list.push(o);
  });
  let instGroupCount = 0, instMeshCount = 0;
  const tmpM = new THREE.Matrix4();
  const tmpColor = new THREE.Color();
  for (const grp of instGroups.values()) {
    if (grp.list.length < 2) continue;
    const src = grp.first;
    const total = grp.list.reduce((s, o) => s + o.count, 0);
    const im = new THREE.InstancedMesh(src.geometry, src.material, total);
    im.castShadow = src.castShadow; im.receiveShadow = src.receiveShadow;
    im.frustumCulled = src.frustumCulled;
    im.name = 'batched-inst:' + grp.list.length;
    const hasColor = !!src.instanceColor;
    let idx = 0;
    for (const o of grp.list) {
      const srcArr = o.instanceMatrix.array;
      const world = o.matrixWorld;
      for (let i = 0; i < o.count; i++) {
        tmpM.fromArray(srcArr, i * 16);
        if (world) tmpM.premultiply(world);
        im.setMatrixAt(idx, tmpM);
        if (hasColor && o.instanceColor) {
          const ca = o.instanceColor.array;
          tmpColor.setRGB(ca[i * 3], ca[i * 3 + 1], ca[i * 3 + 2]);
          im.setColorAt(idx, tmpColor);
        }
        idx++;
      }
    }
    im.instanceMatrix.needsUpdate = true;
    if (hasColor && im.instanceColor) im.instanceColor.needsUpdate = true;
    if (typeof im.computeBoundingSphere === 'function') im.computeBoundingSphere();
    if (typeof im.computeBoundingBox === 'function') im.computeBoundingBox();
    grp.parent.add(im);
    for (const o of grp.list) if (o.parent) o.parent.remove(o);
    instGroupCount++; instMeshCount += grp.list.length;
  }
  WORLD.batchInst = { groups: instGroupCount, meshes: instMeshCount };

  // 未被合并的零散物体（透明玻璃、单片几何等）也归入所属区域组，保持一致
  const leftovers = [];
  scene.traverse(o => {
    if (!(o.isMesh || o.isInstancedMesh || o.isSprite || o.isPoints || o.isLine)) return;
    let p = o; while (p && p.parent && p.parent !== scene) p = p.parent;
    if (p && p.name && p.name.startsWith('zone-')) return; // 已在区域组中
    const wp = o.getWorldPosition(new THREE.Vector3());
    const zone = zoneAtWorld(wp.x, wp.y, wp.z);
    if (zone) leftovers.push({ o, zone });
  });
  for (const { o, zone } of leftovers) {
    if (ZONES[zone]) { let p = o; while (p && p.parent && p.parent !== scene) p = p.parent; if (p && p.parent === scene) ZONES[zone].group.add(p); }
  }
  // 初始时，地下区域不在视野内 → 不渲染
  if (ZONES.ug) { ZONES.ug.visible = false; ZONES.ug.group.visible = false; }
  if (ZONES.stair) { ZONES.stair.visible = false; ZONES.stair.group.visible = false; }
  if (typeof updateZoneVisibility === 'function') updateZoneVisibility();

  scene.updateMatrixWorld(true);
  BATCH_INFO = { groups: mergedGroups, meshes: mergedMeshes, drawSources: mergedMeshes - mergedGroups, tris: Math.round(mergedTris), singles: [...buckets.values()].filter(b => b.list.length === 1).length, vcGroups: vcGroupCount, vcMeshes: vcMeshCount, vcReject, instGroups: instGroupCount, instMeshes: instMeshCount };
  return BATCH_INFO;
}
