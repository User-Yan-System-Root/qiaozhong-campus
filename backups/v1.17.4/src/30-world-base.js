/* ==========================================================================
   30 — 场地基础：碰撞体、道路铺装、入口广场、校门、天桥
   ========================================================================== */

/** 注册碰撞盒；climbable=true 的竖直外表面可以攀爬；topY 为可站立顶面高度 */
function addCollider(x0, x1, y0, y1, z0, z1, opts = {}) {
  const a = Math.min(x0, x1), b = Math.max(x0, x1), c = Math.min(z0, z1), d = Math.max(z0, z1);
  const col = {
    x0: a, x1: b, y0: Math.min(y0, y1), y1: Math.max(y0, y1), z0: c, z1: d,
    climbable: opts.climbable !== false, tag: opts.tag || 'solid', noClimbTop: !!opts.noClimbTop
  };
  COLLIDERS.push(col);
  return col;
}

/** 斜坡碰撞盒（可行走的坡面）：沿 x 从 x0 到 x1 高度由 yAtX0 线性变到 yAtX1 */
function addRampCollider(x0, x1, z0, z1, yAtX0, yAtX1, opts = {}) {
  const col = addCollider(x0, x1, Math.min(yAtX0, yAtX1), Math.max(yAtX0, yAtX1), z0, z1, Object.assign({ climbable: false, tag: 'ramp' }, opts));
  col.ramp = { x0: Math.min(x0, x1), x1: Math.max(x0, x1), y0: x0 <= x1 ? yAtX0 : yAtX1, y1: x0 <= x1 ? yAtX1 : yAtX0 };
  return col;
}

/** 位于墙体上的碰撞盒：可攀爬 */
function addWallCollider(x0, x1, y0, y1, z0, z1, opts = {}) {
  return addCollider(x0, x1, y0, y1, z0, z1, Object.assign({ climbable: true, tag: 'wall' }, opts));
}

/** 水平铺装矩形，UV 按世界尺度平铺 */
function addPavedRect(x0, x1, z0, z1, mat, y = 0.03, tile = 0.28) {
  const w = Math.abs(x1 - x0), d = Math.abs(z1 - z0);
  const g = new THREE.PlaneGeometry(w, d, 1, 1);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w * tile, uv.getY(i) * d * tile);
  const m = new THREE.Mesh(g, mat);
  m.rotation.x = -Math.PI / 2;
  m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2);
  m.receiveShadow = true;
  scene.add(m);
  return m;
}

/** 旋转的铺装条带（两点之间） */
function addStrip(x1, z1, x2, z2, width, mat, y = 0.03, tile = 0.28) {
  const dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz);
  const g = new THREE.PlaneGeometry(width, len);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * width * tile, uv.getY(i) * len * tile);
  const m = new THREE.Mesh(g, mat);
  m.rotation.x = -Math.PI / 2; m.rotation.z = Math.atan2(dx, dz); // 平面绕 Z 旋转对齐方向
  m.position.set((x1 + x2) / 2, y, (z1 + z2) / 2);
  m.receiveShadow = true;
  scene.add(m);
  return m;
}

/** 圆形铺装 / 道路圆盘 */
function addPavedDisc(cx, cz, radius, mat, y = 0.028, tile = 0.28, segments = 64) {
  const g = new THREE.CircleGeometry(radius, segments);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * radius * 2 * tile, uv.getY(i) * radius * 2 * tile);
  const m = new THREE.Mesh(g, mat);
  m.rotation.x = -Math.PI / 2; m.position.set(cx, y, cz); m.receiveShadow = true;
  scene.add(m);
  return m;
}

/** 水平椭圆草皮 / 花坛底 */
function addEllipseDisc(cx, cz, rx, rz, mat, y = 0.035, rot = 0) {
  const m = ellipseMesh(rx, rz, mat, y, 48);
  m.position.x = cx; m.position.z = cz; m.rotation.z = rot;
  scene.add(m);
  return m;
}

/** 文字贴图平面 */
function addSignPlane(tex, w, h, x, y, z, rotY = 0, opts = {}) {
  const mat = new THREE.MeshStandardMaterial({
    map: tex, transparent: opts.transparent !== false, alphaTest: opts.alphaTest ?? 0.08,
    roughness: opts.roughness ?? 0.78, metalness: opts.metalness ?? 0.0, side: opts.doubleSide ? THREE.DoubleSide : THREE.FrontSide,
    emissive: opts.emissive ?? 0x000000, emissiveMap: opts.emissive ? tex : null, emissiveIntensity: opts.emissiveIntensity ?? 0.0,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.position.set(x, y, z); m.rotation.y = rotY;
  m.receiveShadow = false; m.castShadow = false;
  scene.add(m);
  return m;
}

/* ------------------------------ 道路与广场 ------------------------------ */
function buildGround() {
  // 草地基底：改成 1m×1m 的草地方块（可用于 TNT 炸毁）；西端地下楼梯间留出洞口
  const HOLE = { x0: -36.42, x1: -28.58, z0: 12.9, z1: 15.42 };
  const GX0 = -72, GZ0 = -45, GNX = 140, GNZ = 128;
  {
    // 大范围远景草地：在校园草地方块区域留出大洞，避免从炸开的洞口看到这层远景草地
    const farSh = new THREE.Shape(); farSh.moveTo(-352, -369); farSh.lineTo(348, -369); farSh.lineTo(348, 331); farSh.lineTo(-352, 331); farSh.closePath();
    const campusHole = new THREE.Path();
    campusHole.moveTo(GX0, -GZ0); campusHole.lineTo(GX0, -(GZ0 + GNZ)); campusHole.lineTo(GX0 + GNX, -(GZ0 + GNZ)); campusHole.lineTo(GX0 + GNX, -GZ0); campusHole.closePath();
    farSh.holes.push(campusHole);
    const farHole = new THREE.ShapeGeometry(farSh); farHole.rotateX(-Math.PI / 2);
    const farM = new THREE.Mesh(farHole, new THREE.MeshStandardMaterial({ color: 0x3b5f39, roughness: 1 })); farM.position.y = -0.02; scene.add(farM);
    // 炸开草地方块后露出的地下深色底
    const abyss = new THREE.Mesh(new THREE.PlaneGeometry(420, 420), new THREE.MeshStandardMaterial({ color: 0x17120d, roughness: 1 }));
    abyss.rotation.x = -Math.PI / 2; abyss.position.set(-2, -14, 19); scene.add(abyss);
    // 1m 草地方块（只渲染上表面），可逐块删除
    const tileMat = MAT.grass.clone();
    tileMat.map = TEX.grass.clone(); tileMat.map.repeat.set(0.27, 0.25); tileMat.map.needsUpdate = true;
    const tileGeo = new THREE.PlaneGeometry(1, 1); tileGeo.rotateX(-Math.PI / 2);
    const total = GNX * GNZ;
    const mesh = new THREE.InstancedMesh(tileGeo, tileMat, total);
    const base = new Float32Array(total * 16);
    const removed = new Uint8Array(total);
    const d = new THREE.Object3D(); let aliveCount = 0;
    for (let i = 0; i < GNX; i++) {
      for (let j = 0; j < GNZ; j++) {
        const x = GX0 + i + 0.5, z = GZ0 + j + 0.5;
        d.position.set(x, 0, z);
        d.rotation.set(0, ((i * 7 + j * 13) % 4) * Math.PI / 2, 0);
        d.scale.set(1, 1, 1);
        const inHole = x > HOLE.x0 && x < HOLE.x1 && z > HOLE.z0 && z < HOLE.z1;
        if (inHole) { d.scale.set(0, 0, 0); removed[i * GNZ + j] = 1; } else aliveCount++;
        d.updateMatrix();
        mesh.setMatrixAt(i * GNZ + j, d.matrix);
        base.set(d.matrix.elements, (i * GNZ + j) * 16);
      }
    }
    mesh.instanceMatrix.needsUpdate = true; mesh.receiveShadow = true;
    scene.add(mesh);
    WORLD.grassTiles = { mesh, x0: GX0, z0: GZ0, nx: GNX, nz: GNZ, total, base, removed, count: aliveCount, destroyed: 0 };
  }

  // 圆形车道（外圈沥青，内圈草地岛）
  addPavedDisc(0, 41, 14.5, MAT.asphalt, 0.022, 0.25, 72);
  addPavedDisc(0, 41, 8.5, MAT.grass, 0.03, 0.32, 64);
  addPavedDisc(0, 41, 5.6, MAT.paver, 0.035, 0.26, 64);

  // 入口步行大道（校门 → 环岛）
  addPavedRect(-5.5, 5.5, 54.8, 66.2, MAT.paver, 0.032, 0.3);
  // 深色收边线条
  addPavedRect(-5.5, -5.25, 54.8, 66.2, MAT.asphalt, 0.034, 0.3);
  addPavedRect(5.25, 5.5, 54.8, 66.2, MAT.asphalt, 0.034, 0.3);
  // 入口门廊两侧铺装
  addPavedRect(5.7, 24, 55.3, 64.6, MAT.paver, 0.033, 0.28);
  addPavedRect(-25, -5.7, 55.3, 64.6, MAT.paver, 0.032, 0.28);
  // 主楼前人行铺装
  addPavedRect(-33, 20, 24.8, 26.6, MAT.paver, 0.034, 0.28);
  // 连接主楼入口与环岛的通道
  addStrip(-7, 28.5, -7, 30.5, 4.2, MAT.paver, 0.036, 0.28);
  // 林荫广场（东侧）
  addPavedRect(18, 38, 26.6, 54.6, MAT.paver, 0.032, 0.26);
  addStrip(13.5, 41, 18.5, 41, 3.4, MAT.asphalt, 0.026, 0.26);
  // 西侧与东侧林荫道
  addStrip(-31, 9.5, -31, 40.5, 3.0, MAT.paver, 0.033, 0.3);
  addStrip(-33.5, 41.5, -16.5, 41.5, 3.2, MAT.asphalt, 0.027, 0.26);
  addStrip(14.6, 9.2, 14.6, 40.5, 3.0, MAT.paver, 0.033, 0.3);
  // 环岛到林荫广场/西路的连接
  addStrip(-15, 41.5, -18, 41.5, 3.2, MAT.asphalt, 0.027, 0.26);
  addStrip(14, 41, 18.5, 41, 3.4, MAT.asphalt, 0.027, 0.26);
  // 主楼两侧到庭院
  addStrip(-29.5, 25.4, -29.5, 12.2, 2.7, MAT.paver, 0.033, 0.28);
  addStrip(14.2, 25.4, 14.2, 12.2, 2.7, MAT.paver, 0.033, 0.28);
  // 中央庭院主路径
  addStrip(-6.8, 12.4, -6.8, 5.0, 3.0, MAT.paver, 0.034, 0.3);
  addStrip(-6.8, 5.0, -2.0, 1.5, 2.6, MAT.paver, 0.034, 0.3);
  addStrip(-7.8, 5.0, -11.5, 0.5, 2.6, MAT.paver, 0.034, 0.3);
  addStrip(-11.5, 0.5, -13, -6.6, 2.8, MAT.paver, 0.034, 0.3);
  addStrip(-2.0, 1.5, 9.5, 0.0, 2.0, MAT.paver, 0.034, 0.3);
  addStrip(9.5, 0.0, 14.2, 2.0, 2.0, MAT.paver, 0.034, 0.3);
  addStrip(14.2, 2.0, 14.2, -5.0, 2.4, MAT.paver, 0.034, 0.3);
  // 图书馆入口前铺装
  addPavedRect(-17.5, -9.0, -7.0, -4.6, MAT.paver, 0.036, 0.3);
  addStrip(-13, -4.8, -13, -1.0, 3.0, MAT.paver, 0.033, 0.3);
  // 艺术馆入口前小广场（东侧）
  addPavedRect(-31.2, -26.0, 4.2, 9.6, MAT.paver, 0.034, 0.3);
  addStrip(-29.5, 9.4, -29.5, 12.4, 2.5, MAT.paver, 0.033, 0.28);
  // 棒球角铺装
  addPavedRect(-47, -32.5, 29, 39, MAT.paver, 0.03, 0.26);

  // 主楼南侧入口坡道 / 台阶
  addPavedRect(-9.2, -4.8, 24.8, 26.7, MAT.paver, 0.05, 0.3);
  // 图书馆入口坡道
  addPavedRect(-15.0, -11.0, -7.4, -6.7, MAT.paver, 0.05, 0.3);

  // 一些草坪镶边（矮路缘）
  const curbMat = new THREE.MeshStandardMaterial({ color: 0xc7c1b2, roughness: 0.85 });
  const curb = (x, z, w, d, h = 0.16) => {
    const m = makeBox(w, h, d, x, h / 2, z, curbMat); m.receiveShadow = true; m.castShadow = false; scene.add(m);
  };
  curb(0, 26.62, 44, 0.14, 0.12); // 主楼前路缘视觉
  curb(-33.1, 40.4, 0.14, 7, 0.12);
  // 花坛挡墙（环岛中央）
  addFlowerBedRingBase();
}

/** 环岛中央的圆形花坛基座（挡墙 + 种植土） */
function addFlowerBedRingBase() {
  const stone = new THREE.MeshStandardMaterial({ color: 0xd8d2c2, roughness: 0.85 });
  const soil = new THREE.MeshStandardMaterial({ color: 0x4c3a2b, roughness: 1 });
  const cx = 0, cz = 41, R = 3.35, h = 0.5;
  // 用 16 段方石围成圆环
  for (let i = 0; i < 16; i++) {
    const a = i / 16 * TAU;
    const px = cx + Math.cos(a) * R, pz = cz + Math.sin(a) * R;
    const m = makeBox(0.42, h, 1.42, px, h / 2, pz, stone);
    m.rotation.y = -a;
    m.castShadow = true; m.receiveShadow = true; scene.add(m);
    // 碰撞段：稍厚
    addCollider(px - 0.26, px + 0.26, 0, h, pz - 0.74, pz + 0.74, { tag: 'flowerbed' });
  }
  const soilDisc = new THREE.Mesh(new THREE.CircleGeometry(R - 0.16, 40), soil);
  soilDisc.rotation.x = -Math.PI / 2; soilDisc.position.set(cx, 0.44, cz); soilDisc.receiveShadow = true; scene.add(soilDisc);
  // 外围草地小树圈和坐凳
  for (let i = 0; i < 8; i++) {
    const a = (i + 0.5) / 8 * TAU;
    addBench(cx + Math.cos(a) * 7.4, cz + Math.sin(a) * 7.4, a + Math.PI, 1.5);
  }
}

/* ------------------------------ 入口校门 ------------------------------ */
function buildEntrance() {
  const stoneMat = new THREE.MeshStandardMaterial({ map: TEX.concrete, color: 0xf1ede2, roughness: 0.82 });
  // 校名石：东侧入口广场，面向入口来向
  const signGroup = new THREE.Group();
  const slab = makeBox(10.4, 3.3, 0.5, 0, 1.95, 0, stoneMat); slab.castShadow = true; slab.receiveShadow = true; signGroup.add(slab);
  const base = makeBox(11.0, 0.35, 1.0, 0, 0.175, 0, new THREE.MeshStandardMaterial({ color: 0xb7b1a3, roughness: 0.88 })); base.receiveShadow = true; signGroup.add(base);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(10.1, 3.1), new THREE.MeshStandardMaterial({ map: TEX.gateSign, roughness: 0.7 }));
  face.position.set(0, 1.95, 0.255); signGroup.add(face);
  // 背面同款文字
  const back = new THREE.Mesh(new THREE.PlaneGeometry(10.1, 3.1), new THREE.MeshStandardMaterial({ map: TEX.gateSign, roughness: 0.7 }));
  back.position.set(0, 1.95, -0.255); back.rotation.y = Math.PI; signGroup.add(back);
  signGroup.position.set(14.2, 0, 59.4); signGroup.rotation.y = -0.23;
  scene.add(signGroup);
  const cos = Math.cos(0.23), sin = Math.sin(0.23);
  const hx = 5.2 * cos + 0.35 * Math.abs(sin), hz = 5.2 * Math.abs(sin) + 0.45;
  // 近似碰撞（略保守）
  addCollider(14.2 - 5.5, 14.2 + 5.5, 0, 3.7, 59.4 - 1.2, 59.4 + 1.2, { tag: 'sign' });

  // 校门：两侧门柱 + 伸缩门（半开） + 门卫室
  const gateZ = 65.0;
  const pillarMat = new THREE.MeshStandardMaterial({ color: 0xece8dd, roughness: 0.82 });
  for (const sx of [-6.2, 6.2]) {
    const p = makeBox(1.2, 4.2, 1.2, sx, 2.1, gateZ, pillarMat); p.castShadow = true; p.receiveShadow = true; scene.add(p);
    const cap = makeBox(1.5, 0.24, 1.5, sx, 4.32, gateZ, stoneMat); cap.castShadow = true; scene.add(cap);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 8), new THREE.MeshStandardMaterial({ color: 0xffe7b6, emissive: 0xffd88a, emissiveIntensity: 1.1, roughness: 0.5 }));
    lamp.position.set(sx, 4.78, gateZ); scene.add(lamp);
    addCollider(sx - 0.65, sx + 0.65, 0, 4.2, gateZ - 0.65, gateZ + 0.65, { tag: 'gate' });
  }
  // 伸缩门（关闭状态，视觉上有光亮的金属栅格）
  const gateMat = new THREE.MeshStandardMaterial({ color: 0xd4d9da, roughness: 0.35, metalness: 0.8 });
  for (let i = -5; i <= 5; i++) {
    const x = i * 1.02;
    const bar = makeBox(0.04, 2.0, 0.04, x, 1.1, gateZ, gateMat); scene.add(bar);
  }
  for (const y of [0.22, 1.1, 2.02]) {
    const rail = makeBox(11.2, 0.05, 0.05, 0, y, gateZ, gateMat); scene.add(rail);
  }
  const gateRail = makeBox(11.6, 0.12, 0.14, 0, 0.12, gateZ, gateMat); scene.add(gateRail);
  addCollider(-6, 6, 0, 2.2, gateZ - 0.2, gateZ + 0.2, { tag: 'gate' });

  // 门卫室 / 警卫亭：开放式小屋，玩家可以走进来
  {
    const bx = -9.7, bz = 60.7, bw = 3.4, bd = 3.0, bh = 2.9;
    const wallMat = new THREE.MeshStandardMaterial({ map: TEX.concrete, color: 0xf3efe5, roughness: 0.85 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x2b4a3c, roughness: 0.7 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x3a4441, roughness: 0.6, metalness: 0.2 });
    // 地面
    addPavedRect(bx - bw / 2 + 0.25, bx + bw / 2 - 0.25, bz - bd / 2 + 0.25, bz + bd / 2 - 0.2, MAT.floorTile, 0.048, 0.4);
    // 北墙（后墙）
    const back = makeBox(bw, bh, 0.25, bx, bh / 2, bz - bd / 2 + 0.125, wallMat); back.castShadow = true; back.receiveShadow = true; scene.add(back);
    addCollider(bx - bw / 2, bx + bw / 2, 0, bh, bz - bd / 2, bz - bd / 2 + 0.25, { tag: 'booth-wall' });
    // 西墙 / 东墙
    for (const side of [-1, 1]) {
      const wx = bx + side * (bw / 2 - 0.125);
      const w = makeBox(0.25, bh, bd, wx, bh / 2, bz, wallMat); w.castShadow = true; w.receiveShadow = true; scene.add(w);
      addCollider(wx - 0.125, wx + 0.125, 0, bh, bz - bd / 2, bz + bd / 2, { tag: 'booth-wall' });
    }
    // 南墙：门洞 + 服务窗
    const zf = bz + bd / 2 - 0.125;
    const segL = makeBox(0.95, bh, 0.25, bx - 1.225, bh / 2, zf, wallMat); segL.castShadow = true; scene.add(segL);
    addCollider(bx - bw / 2, bx - 0.75, 0, bh, zf - 0.125, zf + 0.125, { tag: 'booth-wall' });
    const segR = makeBox(0.55, bh, 0.25, bx + 1.425, bh / 2, zf, wallMat); segR.castShadow = true; scene.add(segR);
    addCollider(bx + 1.15, bx + bw / 2, 0, bh, zf - 0.125, zf + 0.125, { tag: 'booth-wall' });
    // 服务窗（门洞右侧 x -9.35 .. -8.55）：窗台 + 上墙 + 玻璃
    const sill = makeBox(0.95, 1.0, 0.25, bx + 0.475, 0.5, zf, wallMat); sill.castShadow = true; scene.add(sill);
    addCollider(bx, bx + 0.95, 0, 1.0, zf - 0.125, zf + 0.125, { tag: 'booth-wall' });
    const winTop = makeBox(0.95, 0.62, 0.25, bx + 0.475, bh - 0.31, zf, wallMat); winTop.castShadow = true; scene.add(winTop);
    addCollider(bx, bx + 0.95, 2.28, bh, zf - 0.125, zf + 0.125, { tag: 'booth-wall' });
    const glass = makeBox(0.95, 1.28, 0.04, bx + 0.475, 1.64, zf, MAT.glassDark); scene.add(glass);
    addCollider(bx, bx + 0.95, 1.0, 2.28, zf - 0.06, zf + 0.06, { tag: 'booth-window' });
    // 门框 / 窗框
    for (const x of [bx - 0.75, bx]) { const post = makeBox(0.08, bh, 0.28, x, bh / 2, zf, darkMat); scene.add(post); }
    const lintel = makeBox(0.75, 0.1, 0.28, bx - 0.375, 2.42, zf, darkMat); scene.add(lintel);
    const winFrame = makeBox(1.02, 0.08, 0.3, bx + 0.475, 2.28, zf, darkMat); scene.add(winFrame);
    // 屋顶
    const roof = makeBox(bw + 0.6, 0.22, bd + 0.6, bx, bh + 0.11, bz, darkMat); roof.castShadow = true; scene.add(roof);
    addCollider(bx - bw / 2 - 0.3, bx + bw / 2 + 0.3, bh, bh + 0.3, bz - bd / 2 - 0.3, bz + bd / 2 + 0.3, { tag: 'booth-roof' });
    const guardSign = addSignPlane(makeTextTexture3D('警 卫 亭', { w: 700, h: 200, font: `700 116px ${CJK_SERIF}`, color: '#f3ead5', bg: 'rgba(30,58,47,0.96)' }), 1.5, 0.42, bx, bh - 0.26, bz + bd / 2 + 0.03, 0, { transparent: false, alphaTest: 0, roughness: 0.8 });
    // 内部柜台 + 显示器 + 台账
    const counter = makeBox(2.2, 1.0, 0.42, bx - 0.25, 0.55, bz - bd / 2 + 0.5, MAT.woodDark); counter.castShadow = true; scene.add(counter);
    addCollider(bx - 1.35, bx + 0.85, 0, 1.02, bz - bd / 2 + 0.29, bz - bd / 2 + 0.71, { tag: 'booth-counter' });
    for (const dx of [-0.7, 0.2]) {
      const mon = makeBox(0.5, 0.36, 0.06, bx + dx, 1.32, bz - bd / 2 + 0.52, MAT.black); scene.add(mon);
      const ms = makeBox(0.16, 0.16, 0.16, bx + dx, 1.13, bz - bd / 2 + 0.52, MAT.metal); scene.add(ms);
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.28), new THREE.MeshBasicMaterial({ color: 0x5f9bb0, toneMapped: false })); scr.position.set(bx + dx, 1.32, bz - bd / 2 + 0.55); scene.add(scr);
    }
    const ledger = makeBox(0.45, 0.04, 0.3, bx + 0.7, 1.07, bz - bd / 2 + 0.52, new THREE.MeshStandardMaterial({ color: 0xe8dfc7, roughness: 0.9 })); scene.add(ledger);
    // 座椅与绿植
    const stool = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.46, 12), MAT.black); stool.position.set(bx - 0.2, 0.27, bz - 0.55); scene.add(stool);
    addPottedPlant(bx + 1.32, 0.05, bz + 0.95, 0.22, 0.75, 'desk');
    // 室内灯光（顶灯）
    const lamp = makeBox(0.7, 0.05, 0.4, bx, bh - 0.08, bz, MAT.lightPanel); scene.add(lamp);
    if (typeof addPointLight === 'function') addPointLight(bx, 2.5, bz, 0xffe9c5, 8, 9, 'booth', 3);
  }
  // 门卫室前花池
  addPlanterBox(-12.3, 58.2, 2.2, 1.2, 0.55, 'shrub');
  addPlanterBox(-7.2, 58.2, 1.4, 1.2, 0.55, 'flower');

  // 入口两侧低墙与绿篱（不完全封闭，但作为校园边界）
  const boundaryWallMat = new THREE.MeshStandardMaterial({ color: 0xe7e2d5, roughness: 0.88 });
  for (const [x0, x1] of [[-50, -6.8], [6.8, 44]]) {
    const w = x1 - x0;
    const wall = makeBox(w, 2.1, 0.35, (x0 + x1) / 2, 1.05, 65.8, boundaryWallMat);
    wall.castShadow = true; wall.receiveShadow = true; scene.add(wall);
    const cap = makeBox(w, 0.12, 0.55, (x0 + x1) / 2, 2.16, 65.8, stoneMat); cap.castShadow = true; scene.add(cap);
  }
  addCollider(-52, 44, 0, 2.3, 65.55, 66.05, { tag: 'boundary' });
  // 入口花箱
  addPlanterBox(-6.0, 57.3, 2.4, 1.0, 0.5, 'flower');
  addPlanterBox(6.0, 57.3, 2.4, 1.0, 0.5, 'flower');
}

/** 主楼入口雨棚（视觉 + 柱子碰撞） */
function buildEntranceCanopy() {
  const cx = -6.8, z0 = 25.0, z1 = 28.3, w = 9.0, y = 3.78;
  const slab = makeBox(w, 0.28, z1 - z0, cx, y, (z0 + z1) / 2, MAT.whiteMetal);
  slab.castShadow = true; slab.receiveShadow = true; scene.add(slab);
  const fascia = makeBox(w + 0.2, 0.34, 0.16, cx, y, z1 + 0.02, new THREE.MeshStandardMaterial({ color: 0xf7f3e9, roughness: 0.7 })); scene.add(fascia);
  const label = addSignPlane(makeTextTexture3D('启 明 楼', { w: 768, h: 160, font: `700 96px ${CJK_SERIF}`, color: '#255a44', bg: 'rgba(0,0,0,0)' }), 2.6, 0.55, cx, y, z1 + 0.11, 0, { transparent: true, alphaTest: 0.01 });
  for (const sx of [-10.6, -3.0]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.22, y, 14), MAT.whiteMetal);
    col.position.set(sx, y / 2, z1 - 0.1); col.castShadow = true; col.receiveShadow = true; scene.add(col);
    addCollider(sx - 0.24, sx + 0.24, 0, y, z1 - 0.34, z1 + 0.14, { tag: 'column' });
  }
  // 雨棚下暖色筒灯
  for (let i = -1; i <= 1; i++) {
    const l = new THREE.Mesh(new THREE.CircleGeometry(0.12, 16), MAT.lightWarm);
    l.rotation.x = Math.PI / 2; l.position.set(cx + i * 2.6, y - 0.15, (z0 + z1) / 2); scene.add(l);
  }
}

/* ------------------------------ 天桥（启明楼 ↔ 行知楼） ------------------------------ */
function buildSkybridge() {
  const x0 = -21.2, x1 = -18.4, zA = 12.5, zB = -7.0, yFloor = 4.95, h = 2.6;
  const length = zA - zB, zc = (zA + zB) / 2;
  // 桥面
  const floor = makeBox(x1 - x0, 0.28, length, (x0 + x1) / 2, yFloor, zc, new THREE.MeshStandardMaterial({ color: 0xe9e6dc, roughness: 0.8 }));
  floor.castShadow = true; floor.receiveShadow = true; scene.add(floor);
  // 顶
  const roof = makeBox(x1 - x0 + 0.25, 0.18, length, (x0 + x1) / 2, yFloor + h, zc, MAT.whiteMetal);
  roof.castShadow = true; scene.add(roof);
  // 两侧玻璃与横梁
  for (const sx of [x0, x1]) {
    const glass = makeBox(0.06, h - 0.3, length - 0.4, sx, yFloor + h / 2 + 0.05, zc, MAT.glassGround);
    glass.castShadow = false; glass.receiveShadow = false; scene.add(glass);
    for (const yy of [yFloor + 0.25, yFloor + h - 0.25]) {
      const beam = makeBox(0.1, 0.1, length, sx, yy, zc, MAT.frame); scene.add(beam);
    }
    for (let z = zB + 1.2; z < zA; z += 2.8) {
      const post = makeBox(0.09, h - 0.2, 0.09, sx, yFloor + h / 2, z, MAT.frame); scene.add(post);
    }
  }
  // 底部灯光条
  for (let z = zB + 2; z < zA; z += 3.0) {
    const strip = makeBox(0.5, 0.04, 1.2, (x0 + x1) / 2, yFloor - 0.18, z, MAT.lightPanel); scene.add(strip);
  }
  // 支承圆柱
  for (const z of [zA - 2.2, zc, zB + 2.2]) {
    for (const x of [x0 + 0.35, x1 - 0.35]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.27, yFloor, 16), MAT.whiteMetal);
      col.position.set(x, yFloor / 2, z); col.castShadow = true; col.receiveShadow = true; scene.add(col);
      addCollider(x - 0.3, x + 0.3, 0, yFloor, z - 0.3, z + 0.3, { tag: 'bridge-column' });
    }
  }
  // 桥面人行连接提示（视觉上的小平台，与两侧建筑相接）
  addCollider(x0, x1, yFloor - 0.14, yFloor + 0.14, zB, zA, { tag: 'skybridge', noClimbTop: true });
}
