/* ==========================================================================
   33 — 行知楼（图书馆 / 阅读中心）：外壳、庭院立面、屋顶花园与一层室内
   ========================================================================== */
const REAR = {
  x0: -23.5, x1: 11.5, z0: -17.0, z1: -7.0,
  slabBottom: 4.0, slabTop: 4.35, top: 16.5,
  upper: { x0: -22.2, x1: 10.2, z0: -16.0, z1: -8.2 }
};
const BOOKS = { mats: [], colors: [] };
const LIB_SEATS = { seat: [], back: [], frame: [] };

function buildRearShell() {
  const R = REAR;
  // 一层外墙碰撞（可攀爬）
  for (const [a, b] of [[R.x0, -14.5], [-11.5, 3.0], [5.0, R.x1]]) {
    addWallCollider(a, b, 0, R.slabTop, R.z1 - 0.3, R.z1, { tag: 'rear-south' });
  }
  addWallCollider(R.x0, R.x1, 0, R.slabTop, R.z0, R.z0 + 0.3, { tag: 'rear-north' });
  addWallCollider(R.x0, R.x0 + 0.3, 0, R.slabTop, R.z0, R.z1, { tag: 'rear-west' });
  addWallCollider(R.x1 - 0.3, R.x1, 0, R.slabTop, R.z0, R.z1, { tag: 'rear-east' });
  addCollider(R.x0, R.x1, R.slabBottom, R.slabTop, R.z0, R.z1, { tag: 'rear-slab' });
  addWallCollider(R.upper.x0, R.upper.x1, R.slabTop, R.top, R.upper.z0, R.upper.z1, { tag: 'rear-upper' });
  addPavedRect(R.x0, R.x1, R.z0, R.z1, MAT.paver, 4.355, 0.3);
  WORLD.snowSurfaces.push({ x0: R.x0, x1: R.x1, z0: R.z0, z1: R.z1, y: R.slabTop, kind: 'terrace' });

  // 上部盒体
  const U = R.upper, h = R.top - R.slabTop;
  const shell = makeBox(U.x1 - U.x0, h, U.z1 - U.z0, (U.x0 + U.x1) / 2, R.slabTop + h / 2, (U.z0 + U.z1) / 2, MAT.wallUpper);
  shell.castShadow = true; shell.receiveShadow = true; scene.add(shell);
  // 屋顶铺装
  MAT.roofDeck = MAT.roofDeck || new THREE.MeshStandardMaterial({ color: 0xbdb7a9, roughness: 0.93 });
  const roofW = U.x1 - U.x0 - 0.3, roofD = U.z1 - U.z0 - 0.3;
  addPavedRect(U.x0 + 0.15, U.x1 - 0.15, U.z0 + 0.15, U.z1 - 0.15, MAT.roofDeck, R.top + 0.012, 0.15);
  WORLD.snowSurfaces.push({ x0: U.x0, x1: U.x1, z0: U.z0, z1: U.z1, y: R.top, kind: 'roof' });

  // 水平线脚
  const floors = 3, floorH = h / floors;
  for (let f = 0; f <= floors; f++) {
    const y = R.slabTop + f * floorH + (f === 0 ? 0.12 : (f === floors ? -0.12 : 0));
    const body = new THREE.BoxGeometry(U.x1 - U.x0 + 0.2, 0.22, 0.3);
    for (const z of [U.z1 - 0.02, U.z0 + 0.02]) {
      const b = new THREE.Mesh(body, MAT.whiteMetal); b.position.set((U.x0 + U.x1) / 2, y, z); b.castShadow = true; b.receiveShadow = true; scene.add(b);
    }
    for (const x of [U.x0 + 0.02, U.x1 - 0.02]) {
      const b = makeBox(0.3, 0.22, U.z1 - U.z0, x, y, (U.z0 + U.z1) / 2, MAT.whiteMetal); b.castShadow = true; scene.add(b);
    }
  }
  // 窗（实例化）
  const glassM = [], frameM = [], d = new THREE.Object3D();
  const pushG = (x, y, z, ry, w, hh) => { d.position.set(x, y, z); d.rotation.set(0, ry, 0); d.scale.set(w, hh, 1); d.updateMatrix(); glassM.push(d.matrix.clone()); };
  const pushF = (x, y, z, ry, w, hh, dep) => { d.position.set(x, y, z); d.rotation.set(0, ry, 0); d.scale.set(w, hh, dep); d.updateMatrix(); frameM.push(d.matrix.clone()); };
  for (let f = 0; f < floors; f++) {
    const y0 = R.slabTop + f * floorH + 1.05, y1 = y0 + 1.85, yc = (y0 + y1) / 2;
    // 南立面（庭院）
    for (let k = 0; k < 11; k++) {
      if (k === 2 || k === 6 || k === 10) continue;
      const x = lerp(U.x0 + 1.0, U.x1 - 1.0, (k + 0.5) / 11), w = 2.25;
      pushG(x, yc, U.z1 + 0.035, 0, w, 1.85);
      pushF(x, y0 - 0.08, U.z1 + 0.06, 0, w + 0.2, 0.1, 0.16);
      pushF(x, y1 + 0.08, U.z1 + 0.06, 0, w + 0.2, 0.1, 0.16);
      pushF(x - w / 2, yc, U.z1 + 0.06, 0, 0.08, 2.02, 0.16);
      pushF(x + w / 2, yc, U.z1 + 0.06, 0, 0.08, 2.02, 0.16);
      pushF(x, yc, U.z1 + 0.06, 0, 0.055, 1.82, 0.12);
    }
    // 北立面
    for (let k = 0; k < 11; k++) {
      if (k === 1 || k === 5 || k === 9) continue;
      const x = lerp(U.x0 + 1.0, U.x1 - 1.0, (k + 0.5) / 11), w = 2.25;
      pushG(x, yc, U.z0 - 0.035, Math.PI, w, 1.85);
      pushF(x, y0 - 0.08, U.z0 - 0.06, Math.PI, w + 0.2, 0.1, 0.16);
      pushF(x, y1 + 0.08, U.z0 - 0.06, Math.PI, w + 0.2, 0.1, 0.16);
      pushF(x - w / 2, yc, U.z0 - 0.06, Math.PI, 0.08, 2.02, 0.16);
      pushF(x + w / 2, yc, U.z0 - 0.06, Math.PI, 0.08, 2.02, 0.16);
    }
    // 山墙 2 扇
    for (const sx of [U.x0 - 0.035, U.x1 + 0.035]) {
      const ry = sx < U.x0 ? -Math.PI / 2 : Math.PI / 2;
      for (let k = 0; k < 2; k++) {
        const z = lerp(U.z0 + 1.4, U.z1 - 1.4, (k + 0.5) / 2), w = 1.8;
        pushG(sx, yc, z, ry, w, 1.8);
        pushF(sx, y0 - 0.08, z, ry, w + 0.18, 0.1, 0.16);
        pushF(sx, y1 + 0.08, z, ry, w + 0.18, 0.1, 0.16);
        pushF(sx, yc, z - w / 2, ry, 0.08, 2.0, 0.16);
        pushF(sx, yc, z + w / 2, ry, 0.08, 2.0, 0.16);
      }
    }
  }
  const gm = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), MAT.glassUpper, glassM.length);
  glassM.forEach((m, i) => gm.setMatrixAt(i, m)); gm.instanceMatrix.needsUpdate = true; scene.add(gm);
  const fm = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), MAT.frame, frameM.length);
  frameM.forEach((m, i) => fm.setMatrixAt(i, m)); fm.instanceMatrix.needsUpdate = true; fm.castShadow = true; scene.add(fm);

  // 棕色竖向格栅（南立面）
  for (const x of [-18.2, -10.2, 2.6, 8.4]) {
    const fin = makeBox(0.55, h - 0.3, 0.2, x, R.slabTop + h / 2, U.z1 + 0.06, MAT.brownPanel); fin.castShadow = true; scene.add(fin);
  }
  // 东端木色遮阳格栅
  for (let i = 0; i < 7; i++) {
    const yy = R.slabTop + 1.2 + i * 0.55;
    const slat = makeBox(2.1, 0.08, 0.18, 9.4, yy, U.z1 + 0.18, MAT.brownPanel); slat.castShadow = true; scene.add(slat);
  }

  // 屋顶栏杆
  buildRearRoofRailings();
  buildRearRoofGarden();
}

function buildRearRoofRailings() {
  const R = REAR, U = R.upper, y = R.top;
  const postM = [], railM = [], d = new THREE.Object3D();
  const push = (arr, x, yy, z, ry, sx, sy, sz) => { d.position.set(x, yy, z); d.rotation.set(0, ry, 0); d.scale.set(sx, sy, sz); d.updateMatrix(); arr.push(d.matrix.clone()); };
  const edges = [
    // x/z 端点，沿长度
    [U.x0, U.z1, U.x1, U.z1], [U.x0, U.z0, U.x1, U.z0]
  ];
  for (const [xa, za, xb, zb] of edges) {
    const len = xb - xa, n = Math.round(len / 2);
    for (let i = 0; i < n; i++) {
      const x = lerp(xa, xb, (i + 0.5) / n);
      if (i % 2 === 0) push(postM, x, y + 0.55, za, 0, 0.08, 1.1, 0.08);
      push(railM, x, y + 1.08, za, 0, len / n * 1.04, 0.07, 0.09);
      push(railM, x, y + 0.58, za, 0, len / n * 0.94, 0.035, 0.04);
    }
  }
  for (const x of [U.x0, U.x1]) {
    const len = U.z1 - U.z0, n = 5;
    for (let i = 0; i < n; i++) {
      const z = lerp(U.z0, U.z1, (i + 0.5) / n);
      if (i % 2 === 0) push(postM, x, y + 0.55, z, Math.PI / 2, 0.08, 1.1, 0.08);
      push(railM, x, y + 1.08, z, Math.PI / 2, len / n * 1.04, 0.07, 0.09);
    }
  }
  const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), MAT.whiteMetal, postM.length);
  postM.forEach((m, i) => posts.setMatrixAt(i, m)); posts.instanceMatrix.needsUpdate = true; posts.castShadow = true; scene.add(posts);
  const rails = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshPhysicalMaterial({ color: 0xdcecf2, roughness: 0.06, metalness: 0.1, transparent: true, opacity: 0.27, envMapIntensity: 1.1, side: THREE.DoubleSide, depthWrite: false }), railM.length);
  railM.forEach((m, i) => rails.setMatrixAt(i, m)); rails.instanceMatrix.needsUpdate = true; scene.add(rails);

  // 一层露台玻璃栏板（简化：仅外侧）
  const R2 = REAR;
  for (let i = 0; i < 10; i++) {
    const x = lerp(R2.x0 + 1, R2.x1 - 1, (i + 0.5) / 10), w = (R2.x1 - R2.x0 - 2) / 10 - 0.08;
    const g = makeBox(w, 0.9, 0.035, x, R2.slabTop + 0.55, R2.z1 - 0.05, new THREE.MeshPhysicalMaterial({ color: 0xe3f2f7, roughness: 0.06, transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false })); scene.add(g);
    const r = makeBox(w, 0.07, 0.09, x, R2.slabTop + 1.04, R2.z1 - 0.05, MAT.whiteMetal); scene.add(r);
  }
}

function buildRearRoofGarden() {
  const R = REAR, U = R.upper, y = R.top;
  // 木平台
  addPavedRect(-8.6, 3.8, -13.0, -9.1, MAT.roofWood || MAT.wood, y + 0.04, 0.22);
  // 花池
  const bedMat = new THREE.MeshStandardMaterial({ color: 0xe7e1d3, roughness: 0.9 });
  const soil = new THREE.MeshStandardMaterial({ color: 0x493728, roughness: 1 });
  const beds = [
    [-20.3, -14.4, 2.8, 1.2], [-20.3, -11.6, 2.8, 1.2], [-20.3, -8.9, 2.8, 1.1],
    [6.1, -13.9, 2.0, 3.2], [6.1, -10.1, 2.0, 2.8]
  ];
  for (const [cx, cz, w, d] of beds) {
    const bed = makeBox(w, 0.55, d, cx, y + 0.28, cz, bedMat); bed.castShadow = true; bed.receiveShadow = true; scene.add(bed);
    const s = makeBox(w - 0.18, 0.08, d - 0.18, cx, y + 0.55, cz, soil); scene.add(s);
    addCollider(cx - w / 2, cx + w / 2, y, y + 0.6, cz - d / 2, cz + d / 2, { tag: 'roof-bed', noClimbTop: true });
    const count = Math.round(w * d * 1.3);
    for (let i = 0; i < count; i++) {
      const bush = new THREE.Mesh(new THREE.IcosahedronGeometry(rand(0.22, 0.38), 1), pick([MAT.leafTopiary, MAT.leafHedge, MAT.leafPalm]));
      bush.position.set(cx + rand(-w / 2 + 0.25, w / 2 - 0.25), y + 0.73, cz + rand(-d / 2 + 0.25, d / 2 - 0.25));
      bush.scale.y = rand(0.7, 1.2); bush.castShadow = true; scene.add(bush);
    }
  }
  // 砾石小径装饰
  addPavedRect(-17.2, 4.8, -13.4, -12.2, new THREE.MeshStandardMaterial({ color: 0xd9d2c0, roughness: 0.95 }), y + 0.02, 0.5);
  // 廊架 + 坐凳
  for (const [px, pz] of [[-5.4, -13.4], [2.6, -13.4], [-5.4, -9.6], [2.6, -9.6]]) {
    const p = makeBox(0.12, 2.5, 0.12, px, y + 1.25, pz, MAT.whiteMetal); p.castShadow = true; scene.add(p);
  }
  for (let z = -13.5; z <= -9.5; z += 0.38) {
    const slat = makeBox(8.1, 0.05, 0.09, -1.4, y + 2.52, z, MAT.woodLight); scene.add(slat);
  }
  for (const z of [-13.4, -11.5, -9.6]) {
    const beam = makeBox(8.2, 0.1, 0.1, -1.4, y + 2.5, z, MAT.whiteMetal); scene.add(beam);
  }
  addBench(-1.4, -9.45, 0, 2.0, y + 0.08);
  addBench(-9.0, -11.0, Math.PI / 2, 1.8, y + 0.08);
  // 设备间
  const eq = makeBox(2.0, 1.3, 1.6, 9.2, y + 0.65, -15.3, new THREE.MeshStandardMaterial({ color: 0xd1d3ce, roughness: 0.7, metalness: 0.2 })); eq.castShadow = true; scene.add(eq);
  addCollider(8.2, 10.2, y, y + 1.3, -16.1, -14.5, { tag: 'roof-equip', noClimbTop: true });
}

/* ------------------------------ 一层外立面 ------------------------------ */
function buildRearGroundFacade() {
  const R = REAR;
  // 南立面玻璃幕墙（面向庭院）
  const z = R.z1 - 0.12, yTop = 3.18;
  for (const [a, b] of [[R.x0, -14.5], [-11.5, 3.0], [5.0, R.x1]]) {
    const w = b - a;
    const low = makeBox(w, 0.22, 0.2, (a + b) / 2, 0.15, z, MAT.whiteWall); low.receiveShadow = true; scene.add(low);
    const upper = makeBox(w, 4.0 - yTop, 0.2, (a + b) / 2, (4.0 + yTop) / 2, z, MAT.whiteWall); upper.receiveShadow = true; scene.add(upper);
    const glass = makeBox(w, yTop - 0.24, 0.035, (a + b) / 2, (yTop + 0.24) / 2, z + 0.03, MAT.glassGround); scene.add(glass);
    for (const yy of [0.24, yTop]) { const bar = makeBox(w, 0.1, 0.14, (a + b) / 2, yy, z + 0.04, MAT.frame); scene.add(bar); }
    const n = Math.max(1, Math.round(w / 2.2));
    for (let i = 0; i <= n; i++) {
      const bar = makeBox(0.08, yTop - 0.2, 0.14, a + w * i / n, (yTop + 0.24) / 2, z + 0.04, MAT.frame); scene.add(bar);
    }
  }
  // 入口门
  addEntranceGlassDoors(-14.5, -11.5, z + 0.02, 2.9, true, 1.3);
  addEntranceGlassDoors(3.0, 5.0, z + 0.02, 2.9, true, 1.1);
  // 门楣上方文字
  addSignPlane(TEX.mottoWall.library, 5.4, 1.65, -13.0, 3.36, z + 0.13, 0, { transparent: false, alphaTest: 0, roughness: 0.7 });
  // 入口雨棚
  const cx = -13.0, cz = -5.95; const canopy = makeBox(5.8, 0.22, 2.2, cx, 3.72, cz, MAT.whiteMetal); canopy.castShadow = true; canopy.receiveShadow = true; scene.add(canopy);
  const fascia = makeBox(5.9, 0.28, 0.12, cx, 3.72, -4.86, new THREE.MeshStandardMaterial({ color: 0xf4f0e5, roughness: 0.7 })); scene.add(fascia);
  addSignPlane(makeTextTexture3D('行 知 楼  ·  阅 读 中 心', { w: 1024, h: 128, font: `600 68px ${CJK_SERIF}`, color: '#255a44', bg: 'rgba(0,0,0,0)' }), 3.4, 0.42, cx, 3.72, -4.79, 0, { transparent: true, alphaTest: 0.02 });
  for (const sx of [-15.4, -10.6]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 3.62, 12), MAT.whiteMetal); col.position.set(sx, 1.81, -4.98); col.castShadow = true; scene.add(col);
    addCollider(sx - 0.2, sx + 0.2, 0, 3.7, -5.18, -4.78, { tag: 'column' });
  }

  // 北立面（面向山林）与东西山墙：开窗
  const winBand = (x0, x1, z, yLow = 0.95, yHigh = 3.05, bays = 4, north = true) => {
    const w = x1 - x0;
    const lower = makeBox(w, yLow, 0.22, (x0 + x1) / 2, yLow / 2 + 0.02, z, MAT.whiteWall); lower.receiveShadow = true; scene.add(lower);
    const upper = makeBox(w, 4.0 - yHigh, 0.22, (x0 + x1) / 2, (yHigh + 4.0) / 2, z, MAT.whiteWall); upper.receiveShadow = true; scene.add(upper);
    const glass = makeBox(w, yHigh - yLow, 0.035, (x0 + x1) / 2, (yLow + yHigh) / 2, z - (north ? 0.03 : -0.03), MAT.glassGround); scene.add(glass);
    for (const yy of [yLow, yHigh]) { const bar = makeBox(w, 0.09, 0.15, (x0 + x1) / 2, yy, z - (north ? 0.05 : -0.05), MAT.frame); scene.add(bar); }
    const n = bays;
    for (let i = 0; i <= n; i++) {
      const bar = makeBox(0.075, yHigh - yLow + 0.08, 0.14, x0 + w * i / n, (yLow + yHigh) / 2, z - (north ? 0.05 : -0.05), MAT.frame); scene.add(bar);
    }
    // 窗台
    const sill = makeBox(w, 0.09, 0.34, (x0 + x1) / 2, yLow, z - (north ? -0.18 : 0.18), MAT.frame); scene.add(sill);
  };
  winBand(R.x0, R.x1, R.z0 + 0.11, 0.95, 3.05, 9, true);
  // 东西山墙
  for (const side of [-1, 1]) {
    const x = side < 0 ? R.x0 + 0.11 : R.x1 - 0.11;
    const z0 = -16.4, z1 = -7.6;
    const lower = makeBox(0.22, 0.95, z1 - z0, x, 0.5, (z0 + z1) / 2, MAT.whiteWall); scene.add(lower);
    const upper = makeBox(0.22, 0.95, z1 - z0, x, 3.53, (z0 + z1) / 2, MAT.whiteWall); scene.add(upper);
    const glass = makeBox(0.035, 2.1, z1 - z0, x + side * 0.02, 2.0, (z0 + z1) / 2, MAT.glassGround); scene.add(glass);
    for (const yy of [0.95, 3.05]) { const bar = makeBox(0.13, 0.09, z1 - z0, x + side * 0.03, yy, (z0 + z1) / 2, MAT.frame); scene.add(bar); }
    for (let i = 0; i < 4; i++) { const z = lerp(z0, z1, (i + 0.5) / 4); const bar = makeBox(0.13, 2.15, 0.08, x + side * 0.03, 2.0, z, MAT.frame); scene.add(bar); }
  }
}

/* ------------------------------ 图书馆室内 ------------------------------ */
function addBookshelfUnit(cx, cz, len, H, depth, sideMode, seed = 1) {
  // sideMode: +1 书朝 +x；-1 书朝 -x；0 双面
  const frameMat = MAT.woodDark;
  const z0 = cz - len / 2, z1 = cz + len / 2;
  const boardYs = [0.1, 0.62, 1.14, 1.66, 2.15];
  // 侧板
  for (const z of [z0, z1]) {
    const side = makeBox(depth + 0.04, H, 0.06, cx, H / 2, z, frameMat); side.castShadow = true; side.receiveShadow = true; scene.add(side);
  }
  // 背板 / 中隔板
  if (sideMode === 0) {
    const mid = makeBox(0.05, H, len, cx, H / 2, cz, frameMat); mid.castShadow = true; scene.add(mid);
  } else {
    const back = makeBox(0.05, H, len, cx - sideMode * (depth / 2), H / 2, cz, frameMat); back.castShadow = true; scene.add(back);
  }
  // 顶板 / 底板 / 层板
  for (const yy of [...boardYs, H - 0.04]) {
    const shelf = makeBox(depth + 0.03, 0.055, len, cx, yy, cz, frameMat); shelf.castShadow = true; shelf.receiveShadow = true; scene.add(shelf);
  }
  addCollider(cx - depth / 2 - 0.04, cx + depth / 2 + 0.04, 0, H, z0, z1, { tag: 'bookshelf' });

  // 书本
  const sides = sideMode === 0 ? [1, -1] : [sideMode];
  const r = makeRNG(seed * 17 + 3);
  for (const sd of sides) {
    for (let li = 0; li < 4; li++) {
      const baseY = boardYs[li] + 0.03;
      let z = z0 + 0.08;
      while (z < z1 - 0.12) {
        const th = 0.035 + r() * 0.055;
        const bh = 0.22 + r() * 0.18;
        if (baseY + bh > H - 0.08) break;
        const bd = 0.2 + r() * 0.08;
        const bx = cx + sd * (depth * 0.26 + (r() - 0.5) * 0.05);
        dummySetMatrix(BOOKS.mats, BOOKS.colors, bx, baseY + bh / 2, z + th / 2, 0, (r() - 0.5) * 0.12, 0, bd, bh, th, pickBookColor(r));
        z += th + 0.012 + (r() > 0.9 ? 0.14 : 0);
      }
    }
  }
}
const _dummy = new THREE.Object3D();
function dummySetMatrix(arr, colors, x, y, z, rx, ry, rz, sx, sy, sz, color) {
  _dummy.position.set(x, y, z); _dummy.rotation.set(rx, ry, rz); _dummy.scale.set(sx, sy, sz); _dummy.updateMatrix();
  arr.push(_dummy.matrix.clone()); if (colors) colors.push(color);
}
function pickBookColor(r) {
  const cols = [0x9d3a35, 0x345f8a, 0x3f7651, 0xc29a45, 0x6b4b7d, 0xb76a45, 0xd8d2c4, 0x2e525d, 0x7e3b45, 0x5d7b4c];
  return cols[Math.floor(r() * cols.length)];
}
function finalizeBooks() {
  if (!BOOKS.mats.length) return;
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82, envMapIntensity: 0.25 });
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, BOOKS.mats.length);
  BOOKS.mats.forEach((m, i) => { mesh.setMatrixAt(i, m); mesh.setColorAt(i, new THREE.Color(BOOKS.colors[i] || 0x888888)); });
  mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.castShadow = true; mesh.receiveShadow = true; scene.add(mesh);
}

function addReadingChairSet(cx, cz, len, depth) {
  const seats = LIB_SEATS;
  const add = (arr, x, y, z, sx, sy, sz, ry = 0) => { _dummy.position.set(x, y, z); _dummy.rotation.set(0, ry, 0); _dummy.scale.set(sx, sy, sz); _dummy.updateMatrix(); arr.push(_dummy.matrix.clone()); };
  const chairPositions = [];
  const n = Math.max(2, Math.round(len / 0.75));
  for (let i = 0; i < n; i++) {
    const x = cx - len / 2 + 0.35 + i * (len - 0.7) / Math.max(1, n - 1);
    chairPositions.push([x, cz - depth / 2 - 0.3, Math.PI]); // 北侧，面向南（桌子）
    chairPositions.push([x, cz + depth / 2 + 0.3, 0]);       // 南侧，面向北
  }
  for (const [x, z, rot] of chairPositions) {
    // 椅子本地：座面朝 -z 为“前”的简化箱子，靠背在 +z 端
    const backSide = rot === 0 ? 1 : -1;
    add(seats.seat, x, 0.45, z, 0.42, 0.04, 0.4);
    add(seats.back, x, 0.74, z + backSide * 0.2, 0.42, 0.4, 0.045);
    add(seats.frame, x - 0.19, 0.22, z, 0.035, 0.42, 0.36);
    add(seats.frame, x + 0.19, 0.22, z, 0.035, 0.42, 0.36);
    addSeat(x, 0.47, z, rot, 0.05, 'chair');     // 可坐（右键）
  }
  return chairPositions;
}

function buildLibraryInterior() {
  const R = REAR;
  // 室内范围（与外壳对应）
  const ix0 = R.x0 + 0.3, ix1 = R.x1 - 0.3, iz0 = R.z0 + 0.3, iz1 = R.z1 - 0.3;
  // 地面
  if (!MAT.libraryFloor) {
    MAT.libraryFloor = new THREE.MeshStandardMaterial({ map: TEX.wood.clone(), color: 0xe2c79c, roughness: 0.55, envMapIntensity: 0.45 });
    MAT.libraryFloor.map.repeat.set(1.4, 1.4); MAT.libraryFloor.map.needsUpdate = true;
  }
  addPavedRect(ix0, ix1, iz0, iz1, MAT.libraryFloor, 0.048, 0.22);
  // 天花
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(ix1 - ix0, iz1 - iz0), MAT.ceiling);
  ceil.rotation.x = Math.PI / 2; ceil.position.set((ix0 + ix1) / 2, 3.985, (iz0 + iz1) / 2); ceil.receiveShadow = true; scene.add(ceil);
  // 天花木格栅
  for (let z = -14.0; z <= -8.0; z += 0.86) {
    const slat = makeBox(ix1 - ix0 - 2.2, 0.1, 0.12, (ix0 + ix1) / 2, 3.82, z, MAT.woodDark); slat.castShadow = false; scene.add(slat);
  }
  // 墙裙：木色护墙
  const woodWain = new THREE.MeshStandardMaterial({ map: TEX.wood, color: 0xc49f71, roughness: 0.7 });
  const addWain = (x, y, z, w, h, d) => { const m = makeBox(w, h, d, x, y, z, woodWain); m.receiveShadow = true; scene.add(m); };
  addWain(ix0 + 0.025, 0.62, (iz0 + iz1) / 2, 0.02, 1.12, iz1 - iz0);
  addWain(ix1 - 0.025, 0.62, (iz0 + iz1) / 2, 0.02, 1.12, iz1 - iz0);

  // 主入口地毯 + 入口指示
  addPavedRect(-14.8, -11.2, -10.6, -7.45, new THREE.MeshStandardMaterial({ color: 0x7d4a3d, roughness: 1, envMapIntensity: 0.1 }), 0.053, 0.3);
  addSignPlane(makeTextTexture3D('阅读中心  ·  请保持安静', { w: 900, h: 120, font: `500 58px ${CJK_SERIF}`, color: '#e9d9b9', bg: 'rgba(0,0,0,0)' }), 2.8, 0.4, -13.0, 3.47, -7.44, 0, { transparent: true, alphaTest: 0.02 });

  // 借阅台（偏东，避开主入口）
  {
    const cx = -9.0, cz = -8.15, w = 2.6, d = 0.78, h = 1.08;
    const front = makeBox(w, h - 0.08, 0.12, cx, (h - 0.08) / 2 + 0.04, cz + d / 2, MAT.wood); front.castShadow = true; scene.add(front);
    const top = makeBox(w + 0.12, 0.07, d + 0.1, cx, h, cz, MAT.frame); top.castShadow = true; scene.add(top);
    for (const sx of [cx - w / 2 + 0.12, cx + w / 2 - 0.12]) {
      const side = makeBox(0.07, h, d, sx, h / 2, cz, MAT.woodDark); scene.add(side);
      const kick = makeBox(0.1, 0.12, d, sx, 0.06, cz, MAT.woodDark); scene.add(kick);
    }
    addSignPlane(makeTextTexture3D('图书借阅 · 阅读中心', { w: 1024, h: 280, font: `700 96px ${CJK_SERIF}`, color: '#f3ead4', bg: 'rgba(0,0,0,0)' }), 1.85, 0.5, cx, 0.68, cz + d / 2 + 0.07, 0, { transparent: true, alphaTest: 0.05 });
    // 台面：显示器、书堆、绿植
    const mon = makeBox(0.05, 0.38, 0.58, cx + 0.75, 1.32, cz, MAT.black); scene.add(mon);
    const stand = makeBox(0.15, 0.18, 0.15, cx + 0.75, 1.12, cz, MAT.metal); scene.add(stand);
    addPottedPlant(cx - 0.95, h + 0.04, cz, 0.18, 0.42, 'desk');
    for (let i = 0; i < 3; i++) {
      const b = makeBox(0.28, 0.045, 0.34, cx - 0.2 + i * 0.04, h + 0.09 + i * 0.052, cz - 0.12 + i * 0.03, new THREE.MeshStandardMaterial({ color: pick([0x8b5c44, 0x3e6b7c, 0x567a4d, 0xbfa25a]), roughness: 0.8 }));
      b.rotation.y = rand(-0.2, 0.2); scene.add(b);
    }
    addCollider(cx - w / 2 - 0.05, cx + w / 2 + 0.05, 0, h + 0.04, cz - d / 2, cz + d / 2, { tag: 'desk' });
  }

  // 西墙书架（面朝东）
  addBookshelfUnit(-22.8, -13.25, 4.7, 2.35, 0.42, 1, 1);
  // 三组双面书架岛
  addBookshelfUnit(-6.0, -13.45, 3.3, 2.2, 0.62, 0, 2);
  addBookshelfUnit(0.5, -13.45, 3.3, 2.2, 0.62, 0, 3);
  addBookshelfUnit(7.0, -13.45, 3.3, 2.2, 0.62, 0, 4);
  // 东墙书架（面朝西）
  addBookshelfUnit(10.78, -14.25, 2.0, 2.35, 0.42, -1, 5);

  // 阅读长桌 3 张 + 椅子
  const tableMats = [];
  const tableXs = [-5.5, 0.5, 6.5], tableZ = -9.95;
  for (const tx of tableXs) {
    const top = makeBox(2.3, 0.07, 1.05, tx, 0.76, tableZ, MAT.woodLight); top.castShadow = true; top.receiveShadow = true; scene.add(top);
    for (const sx of [tx - 0.95, tx + 0.95]) {
      const leg = makeBox(0.07, 0.72, 0.88, sx, 0.37, tableZ, MAT.metal); leg.castShadow = true; scene.add(leg);
    }
    addCollider(tx - 1.2, tx + 1.2, 0, 0.82, tableZ - 0.58, tableZ + 0.58, { tag: 'table' });
    // 桌面物件
    for (let i = 0; i < 3; i++) {
      const bx = tx - 0.7 + i * 0.68 + rand(-0.1, 0.1), bz = tableZ + rand(-0.25, 0.25);
      const b = makeBox(0.24, 0.035, 0.32, bx, 0.815, bz, new THREE.MeshStandardMaterial({ color: pickBookColor(rng), roughness: 0.8 })); b.rotation.y = rand(-0.3, 0.3); scene.add(b);
    }
    addPottedPlant(tx + 0.82, 0.8, tableZ - 0.25, 0.12, 0.28, 'desk');
    const lamp = makeTableLamp(tx - 0.95, 0.8, tableZ + 0.28, 0.9); scene.add(lamp);
    addReadingChairSet(tx, tableZ, 2.1, 1.05);
  }
  // 椅子实例
  const seatMat = MAT.woodLight;
  const mkSeat = (arr, mat, shadowFlag = true) => {
    if (!arr.length) return;
    const m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, arr.length);
    arr.forEach((mm, i) => m.setMatrixAt(i, mm)); m.instanceMatrix.needsUpdate = true; m.castShadow = shadowFlag; m.receiveShadow = true; scene.add(m);
  };
  mkSeat(LIB_SEATS.seat, seatMat); mkSeat(LIB_SEATS.back, seatMat); mkSeat(LIB_SEATS.frame, MAT.metalLight);

  // 西侧休闲阅读区
  {
    // 地毯
    addPavedRect(-21.6, -15.9, -11.5, -7.7, new THREE.MeshStandardMaterial({ color: 0x8f5042, roughness: 1 }), 0.054, 0.25);
    addPavedRect(-21.1, -16.4, -11.0, -8.2, new THREE.MeshStandardMaterial({ color: 0xb27a63, roughness: 1 }), 0.056, 0.24);
    // 沙发靠西墙，面朝东
    const sofaMat = new THREE.MeshStandardMaterial({ color: 0x6f8273, roughness: 0.92 });
    const sofa = new THREE.Group();
    const base = makeBox(0.95, 0.42, 2.2, 0, 0.32, 0, sofaMat); sofa.add(base);
    const back = makeBox(0.22, 0.75, 2.2, -0.38, 0.75, 0, sofaMat); sofa.add(back);
    for (const z of [-1.02, 1.02]) { const arm = makeBox(0.95, 0.62, 0.18, 0, 0.55, z, sofaMat); sofa.add(arm); }
    for (let i = 0; i < 3; i++) {
      const cushion = makeBox(0.62, 0.16, 0.62, 0.16, 0.59, -0.65 + i * 0.65, new THREE.MeshStandardMaterial({ color: pick([0x8ea392, 0xa1b3a0, 0x7c907f]), roughness: 0.95 })); sofa.add(cushion);
      const pillow = makeBox(0.16, 0.36, 0.36, -0.22, 0.78, -0.65 + i * 0.65, new THREE.MeshStandardMaterial({ color: pick([0xc9a06b, 0x9a5a4a, 0xd4c6a8]), roughness: 0.95 }));
      pillow.rotation.z = 0.18; sofa.add(pillow);
    }
    sofa.position.set(-21.25, 0.05, -9.4); scene.add(sofa);
    addCollider(-22.0, -20.6, 0, 1.15, -10.65, -8.15, { tag: 'sofa' });
    for (const dz of [-0.65, 0, 0.65]) addSeat(-21.09, 0.72, -9.4 + dz, -Math.PI / 2, 0.05, 'sofa');   // 沙发可坐（面朝东）
    // 圆形茶几
    const table = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 0.06, 30), MAT.woodLight); table.position.set(-19.35, 0.47, -9.4); table.castShadow = true; scene.add(table);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 0.42, 12), MAT.metal); stem.position.set(-19.35, 0.24, -9.4); scene.add(stem);
    const base2 = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.04, 20), MAT.metal); base2.position.set(-19.35, 0.05, -9.4); scene.add(base2);
    addCollider(-19.95, -18.75, 0, 0.52, -10.0, -8.8, { tag: 'coffee-table' });
    addPottedPlant(-19.35, 0.5, -9.4, 0.12, 0.3, 'desk');
    // 两把单人沙发椅
    for (const [cx, cz, rot] of [[-17.6, -8.3, Math.PI], [-17.6, -10.6, 0]]) {
      const chair = new THREE.Group();
      const mat = new THREE.MeshStandardMaterial({ color: 0x91a592, roughness: 0.95 });
      const seat = makeBox(0.72, 0.42, 0.72, 0, 0.35, 0, mat); chair.add(seat);
      const bk = makeBox(0.72, 0.65, 0.18, 0, 0.72, 0.32, mat); chair.add(bk);
      for (const s of [-1, 1]) { const arm = makeBox(0.14, 0.55, 0.72, s * 0.36, 0.5, 0, mat); chair.add(arm); }
      chair.position.set(cx, 0.05, cz); chair.rotation.y = rot; scene.add(chair);
      addCollider(cx - 0.48, cx + 0.48, 0, 1.15, cz - 0.48, cz + 0.48, { tag: 'armchair' });
      addSeat(cx, 0.61, cz, rot, 0.05, 'armchair');     // 单人沙发椅可坐
    }
    // 落地灯
    const floorLamp = makeFloorLamp(-21.55, 0.05, -11.85); scene.add(floorLamp);
    addCollider(-21.8, -21.3, 0, 1.7, -12.1, -11.6, { tag: 'lamp' });
  }

  // 东侧懒人沙发阅读角
  {
    const colors = [0xc58d5f, 0x8e6a8f, 0x6f927c, 0xb65f56];
    const spots = [[9.4, -10.9], [10.2, -12.0], [9.0, -12.1], [10.3, -10.8]];
    spots.forEach(([x, z], i) => {
      const bean = new THREE.Mesh(new THREE.SphereGeometry(0.52, 20, 14), new THREE.MeshStandardMaterial({ color: colors[i], roughness: 0.98 }));
      bean.scale.set(1.0, 0.72, 1.0); bean.position.set(x, 0.42, z); bean.castShadow = true; scene.add(bean);
    });
    addCollider(8.6, 10.8, 0, 0.85, -12.65, -10.35, { tag: 'beanbags' });
    const st = makeBox(0.36, 0.36, 0.36, 10.15, 0.26, -11.55, MAT.woodLight); scene.add(st);
  }


  // 西墙理念牌
  addSignPlane(TEX.mottoWall.grow, 4.5, 1.2, ix0 + 0.04, 3.25, -13.25, Math.PI / 2, { transparent: false, alphaTest: 0, roughness: 0.7 });

  // 北侧窗边阅读坐垫
  const seatMat2 = new THREE.MeshStandardMaterial({ color: 0xa16f56, roughness: 1 });
  for (const x of [-11.0, -6.5, -2.0, 2.5, 7.0]) {
    const bench = makeBox(2.6, 0.42, 0.55, x, 0.25, -16.25, MAT.wood); bench.castShadow = true; scene.add(bench);
    const cushion = makeBox(2.4, 0.14, 0.46, x, 0.52, -16.2, seatMat2); scene.add(cushion);
    addCollider(x - 1.35, x + 1.35, 0, 0.6, -16.55, -15.95, { tag: 'window-seat' });
    for (const dx of [-0.8, 0, 0.8]) addSeat(x + dx, 0.59, -16.2, Math.PI, 0.05, 'window-seat');   // 窗边坐垫可坐（面朝室内）
  }

  // 吊灯（桌上方）
  for (let i = 0; i < 5; i++) {
    const x = -7.5 + i * 3.7;
    scene.add(makePendantLamp(x, 3.8, -9.95, 2.55));
  }
  // 点光源
  addPointLight(-4.0, 2.8, -10.0, 0xffe7c0, 12, 11, 'library-w', 2);
  addPointLight(4.5, 2.8, -10.0, 0xffe7c0, 12, 11, 'library-e', 2);
  addPointLight(-17.2, 2.7, -9.2, 0xffd9a3, 8, 9, 'library-lounge', 3);
  addPointLight(-12.8, 3.0, -8.0, 0xfff0d4, 7, 9, 'library-entry', 3);

  // 绿植
  addPottedPlant(-15.2, 0.05, -14.4, 0.55, 1.8, 'tall');
  addPottedPlant(9.9, 0.05, -15.6, 0.42, 1.35, 'mid');
  addPottedPlant(2.0, 0.05, -8.0, 0.35, 1.1, 'mid');
  addPottedPlant(-21.6, 0.05, -7.85, 0.36, 1.2, 'mid');
  // 还书车
  const cart = new THREE.Group();
  const ctop = makeBox(0.9, 0.05, 0.55, 0, 0.84, 0, MAT.metalLight); cart.add(ctop);
  for (const x of [-0.4, 0.4]) for (const z of [-0.22, 0.22]) { const leg = makeBox(0.04, 0.8, 0.04, x, 0.4, z, MAT.metal); cart.add(leg); }
  for (const x of [-0.35, 0.35]) for (const z of [-0.2, 0.2]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.04, 10), MAT.rubber); w.rotation.z = Math.PI / 2; w.position.set(x, 0.07, z); cart.add(w); }
  for (let i = 0; i < 4; i++) { const b = makeBox(0.24, 0.045, 0.32, -0.25 + i * 0.14, 0.9 + (i % 2) * 0.05, -0.05, new THREE.MeshStandardMaterial({ color: pickBookColor(rng), roughness: 0.8 })); cart.add(b); }
  cart.position.set(-11.5, 0.05, -8.9); scene.add(cart);
  addCollider(-12.05, -10.95, 0, 1.0, -9.25, -8.55, { tag: 'cart' });
}

/* ------------------------------ 灯具 ------------------------------ */
function makeTableLamp(x, y, z, scale = 1) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.04, 14), MAT.metal); base.position.y = 0.02; g.add(base);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.3, 8), MAT.metal); pole.position.y = 0.17; g.add(pole);
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.2, 0.2, 16, 1, true), new THREE.MeshStandardMaterial({ color: 0x2e5a45, roughness: 0.6, side: THREE.DoubleSide })); shade.position.y = 0.38; g.add(shade);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), MAT.lightWarm); bulb.position.y = 0.33; g.add(bulb);
  g.position.set(x, y, z); g.scale.setScalar(scale);
  return g;
}

function makeFloorLamp(x, y, z) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.05, 18), MAT.metal); base.position.y = 0.03; g.add(base);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.5, 10), MAT.metal); pole.position.y = 0.78; g.add(pole);
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.38, 0.34, 20, 1, true), new THREE.MeshStandardMaterial({ color: 0xe6d2ab, roughness: 0.9, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })); shade.position.y = 1.65; g.add(shade);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 8), MAT.lightWarm); bulb.position.y = 1.58; g.add(bulb);
  g.position.set(x, y, z); return g;
}

function makePendantLamp(x, y, z, drop = 1.2) {
  const g = new THREE.Group();
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, drop, 6), MAT.metal); rod.position.y = y - drop / 2 + 0.02; g.add(rod);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 0.1, 16), MAT.metal); cap.position.y = y - drop; g.add(cap);
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.4, 0.28, 24, 1, true), new THREE.MeshStandardMaterial({ color: 0x254c3e, roughness: 0.45, metalness: 0.4, side: THREE.DoubleSide, envMapIntensity: 0.8 })); shade.position.y = y - drop - 0.18; g.add(shade);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 10), MAT.lightWarm); bulb.position.y = y - drop - 0.2; g.add(bulb);
  g.position.set(x, 0, z);
  return g;
}
