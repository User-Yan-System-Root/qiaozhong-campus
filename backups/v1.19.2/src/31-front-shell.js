/* ==========================================================================
   31 — 启明楼（教学综合楼）：外壳、立面、屋顶天文台与屋顶花园
   ========================================================================== */
const FRONT = {
  x0: -27.5, x1: 12.5, z0: 12.5, z1: 25.0,
  hWall: 4.0, slabBottom: 4.0, slabTop: 4.35, top: 19.2,
  zClass0: 15.6, zClass1: 24.7, zCorr0: 12.75, zCorr1: 15.4,
  hall: { x0: -11.2, x1: -2.8 },
  rooms: [
    { id: 'q1', name: '七(1)班', subject: 'chinese', x0: -26.8, x1: -19.2, doorX: -24.9, accent: 0x9db88e },
    { id: 'q2', name: '七(2)班', subject: 'english', x0: -18.8, x1: -11.8, doorX: -16.9, accent: 0x9db6c8 },
    { id: 'q3', name: '八(1)班', subject: 'math', x0: -2.4, x1: 4.8, doorX: -0.5, accent: 0xc6b08e },
    { id: 'q4', name: '八(2)班', subject: 'physics', x0: 5.2, x1: 12.2, doorX: 7.1, accent: 0x9dbfba }
  ]
};

/** 曲线正立面的 z 坐标 */
function frontArcZ(x) {
  return 23.35 + 0.7 * Math.cos(((x + 7.5) / 19.5) * Math.PI / 2);
}
function frontArcSlope(x) {
  return -0.7 * (Math.PI / 2 / 19.5) * Math.sin(((x + 7.5) / 19.5) * Math.PI / 2);
}
function frontArcRot(x) { return -Math.atan(frontArcSlope(x)); }

/** 主楼上部与屋顶轮廓点（世界 x,z，逆时针） */
function frontFootprintPoints(inset = 0, n = 28) {
  const x0 = -27.0 + inset, x1 = 12.0 - inset, zBack = 13.7 + inset;
  const pts = [[x0, zBack], [x1, zBack]];
  for (let i = 0; i <= n; i++) {
    const x = lerp(x1, x0, i / n);
    pts.push([x, frontArcZ(x) - inset]);
  }
  return pts;
}

function buildFrontShell() {
  const F = FRONT;
  MAT.roofDeck = new THREE.MeshStandardMaterial({ color: 0xbdb7a9, roughness: 0.93, envMapIntensity: 0.25 });

  // ---------- 一层外墙碰撞（可攀爬）与楼板 ----------
  // 南立面：中间为大厅门洞
  addWallCollider(F.x0, -8.7, 0, F.slabTop, 24.7, 25.0, { tag: 'front-south' });
  addWallCollider(-5.3, F.x1, 0, F.slabTop, 24.7, 25.0, { tag: 'front-south' });
  // 北立面：大厅门 + 两处走廊门
  for (const [a, b] of [[F.x0, -21.5], [-19.5, -8.6], [-5.4, 0.5], [2.5, F.x1]]) {
    addWallCollider(a, b, 0, F.slabTop, 12.5, 12.75, { tag: 'front-north' });
  }
  // 东西山墙
  // 西墙在一层走廊尽头开门，通往地下体育馆楼梯间
  addWallCollider(F.x0, F.x0 + 0.25, 0, F.slabTop, 12.5, 12.95, { tag: 'front-west' });
  addWallCollider(F.x0, F.x0 + 0.25, 0, F.slabTop, 15.3, 25.0, { tag: 'front-west' });
  addWallCollider(F.x0, F.x0 + 0.25, 2.7, F.slabTop, 12.95, 15.3, { tag: 'front-west-lintel' });
  addWallCollider(F.x1 - 0.25, F.x1, 0, F.slabTop, 12.5, 25.0, { tag: 'front-east' });
  // 一层顶板 / 二层露台
  addCollider(F.x0, F.x1, F.slabBottom, F.slabTop, F.z0, F.z1, { tag: 'front-slab' });
  // 上部四层体量（简化碰撞，前缘覆盖曲线立面）
  addWallCollider(-27.0, 12.0, F.slabTop, F.top, 13.7, 24.09, { tag: 'front-upper' });

  // 露台地面
  addPavedRect(F.x0, F.x1, F.z0, F.z1, MAT.paver, 4.355, 0.3);
  WORLD.snowSurfaces.push({ x0: F.x0, x1: F.x1, z0: F.z0, z1: F.z1, y: F.slabTop, kind: 'terrace' });

  // ---------- 上部体量：挤出成型的白色外壳 ----------
  const pts = frontFootprintPoints(0, 28);
  const shape = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], -p[1])));
  const shellGeo = new THREE.ExtrudeGeometry(shape, { depth: F.top - F.slabTop, bevelEnabled: false, steps: 1, curveSegments: 1 });
  shellGeo.rotateX(-Math.PI / 2); shellGeo.translate(0, F.slabTop, 0);
  const shell = new THREE.Mesh(shellGeo, MAT.wallUpper);
  shell.castShadow = true; shell.receiveShadow = true; scene.add(shell);

  // 屋顶铺装（略微内缩）
  const roofShape = new THREE.Shape(frontFootprintPoints(0.12, 28).map(p => new THREE.Vector2(p[0], -p[1])));
  const roofGeo = new THREE.ShapeGeometry(roofShape);
  roofGeo.rotateX(-Math.PI / 2); roofGeo.translate(0, F.top + 0.012, 0);
  const roofDeck = new THREE.Mesh(roofGeo, MAT.roofDeck); roofDeck.receiveShadow = true; scene.add(roofDeck);

  // 上部楼体内胆：平时被外壳完全挡住，TNT 在外壳上炸出方块缺口后，
  // 透过缺口看到的是这个深色内腔，而不是透明的背面或天空（我的世界式“炸穿楼房”）。
  {
    const innerMat = new THREE.MeshBasicMaterial({ color: 0x1a1c1e, fog: true });
    innerMat.userData = { noBlast: true };
    const inner = new THREE.Mesh(new THREE.BoxGeometry(38.2, F.top - F.slabTop - 0.55, 9.25), innerMat);
    inner.position.set(-7.5, (F.slabTop + 0.32 + F.top - 0.2) / 2, 18.52);
    inner.userData.noBlast = true;
    inner.name = 'front-upper-cavity';
    scene.add(inner);
    // 内腔里几层深色楼板，让大缺口看起来有层次
    const slabMat = new THREE.MeshBasicMaterial({ color: 0x26292c, fog: true });
    slabMat.userData = { noBlast: true };
    for (let f = 1; f < 4; f++) {
      const slab = new THREE.Mesh(new THREE.BoxGeometry(38.0, 0.18, 9.0), slabMat);
      slab.position.set(-7.5, F.slabTop + f * (F.top - F.slabTop) / 4, 18.5);
      slab.userData.noBlast = true; scene.add(slab);
    }
  }

  // ---------- 檐口水平线脚（曲线 + 直段） ----------
  const bands = [];
  const bandDummy = new THREE.Object3D();
  const pushBand = (x, y, z, ry, w, h = 0.22, d = 0.34) => {
    bandDummy.position.set(x, y, z); bandDummy.rotation.set(0, ry, 0); bandDummy.scale.set(w, h, d); bandDummy.updateMatrix();
    bands.push(bandDummy.matrix.clone());
  };
  const floors = 4, floorH = (F.top - F.slabTop) / floors;
  // 曲线前檐：每层楼板线
  for (let f = 0; f <= floors; f++) {
    const y = F.slabTop + f * floorH + (f === 0 ? 0.12 : (f === floors ? -0.12 : 0));
    const segs = 30;
    for (let i = 0; i < segs; i++) {
      const xm = lerp(-27.0, 12.0, (i + 0.5) / segs);
      const dxSeg = 39.0 / segs, dzSeg = frontArcSlope(xm) * dxSeg;
      const len = Math.hypot(dxSeg, dzSeg) * 1.12;
      pushBand(xm, y, frontArcZ(xm) + 0.02, frontArcRot(xm), len, 0.22, 0.34);
    }
  }
  // 背立面与山墙水平线脚
  for (let f = 0; f <= floors; f++) {
    const y = F.slabTop + f * floorH + (f === 0 ? 0.12 : (f === floors ? -0.12 : 0));
    pushBand(-7.5, y, 13.7 - 0.02, 0, 39.0, 0.22, 0.34);
    for (const x of [-27.02, 12.02]) pushBand(x, y, 18.85, Math.PI / 2, 10.35, 0.22, 0.34);
  }
  const bandMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), MAT.whiteMetal, bands.length);
  bands.forEach((m, i) => bandMesh.setMatrixAt(i, m));
  bandMesh.castShadow = true; bandMesh.receiveShadow = true; bandMesh.instanceMatrix.needsUpdate = true; scene.add(bandMesh);

  // ---------- 曲线立面开窗 ----------
  MAT.glassUpper.side = THREE.DoubleSide;
  const glassM = [], frameM = [];
  const d = new THREE.Object3D();
  const pushGlass = (x, y, z, ry, w, h) => { d.position.set(x, y, z); d.rotation.set(0, ry, 0); d.scale.set(w, h, 1); d.updateMatrix(); glassM.push(d.matrix.clone()); };
  const pushFrame = (x, y, z, ry, w, h, dep) => { d.position.set(x, y, z); d.rotation.set(0, ry, 0); d.scale.set(w, h, dep); d.updateMatrix(); frameM.push(d.matrix.clone()); };

  const bayCount = 14;
  let brownBayX = 4.8;
  for (let f = 0; f < floors; f++) {
    const yb = F.slabTop + f * floorH;
    const y0 = yb + 1.05, y1 = y0 + 1.9;
    for (let k = 0; k < bayCount; k++) {
      const x = lerp(-27.0, 12.0, (k + 0.5) / bayCount);
      const bayW = 36.6 / bayCount;
      const blank = (k === 2 || k === 8 || k === 13 || Math.abs(x - brownBayX) < 1.25);
      if (blank) continue;
      const z = frontArcZ(x), ry = frontArcRot(x);
      const w = Math.min(2.0, bayW - 0.5);
      pushGlass(x, (y0 + y1) / 2, z + 0.075, ry, w, 1.9);
      // 窗框
      pushFrame(x, y0 - 0.08, z + 0.1, ry, w + 0.18, 0.1, 0.16);
      pushFrame(x, y1 + 0.08, z + 0.1, ry, w + 0.18, 0.1, 0.16);
      pushFrame(x - w / 2, (y0 + y1) / 2, z + 0.1, ry, 0.08, 2.06, 0.16);
      pushFrame(x + w / 2, (y0 + y1) / 2, z + 0.1, ry, 0.08, 2.06, 0.16);
      pushFrame(x, (y0 + y1) / 2, z + 0.1, ry, 0.055, 1.86, 0.12);
      // 窗台
      pushFrame(x, y0 - 0.18, z + 0.17, ry, w + 0.45, 0.08, 0.42);
    }
  }
  // 背立面开窗（面向庭院）
  for (let f = 0; f < floors; f++) {
    const yb = F.slabTop + f * floorH;
    const y0 = yb + 1.05, y1 = y0 + 1.9;
    for (let k = 0; k < 11; k++) {
      if (k === 1 || k === 5 || k === 9) continue;
      const x = lerp(-25.7, 10.7, (k + 0.5) / 11);
      const w = 2.3;
      pushGlass(x, (y0 + y1) / 2, 13.67, Math.PI, w, 1.9);
      pushFrame(x, y0 - 0.08, 13.63, Math.PI, w + 0.2, 0.1, 0.16);
      pushFrame(x, y1 + 0.08, 13.63, Math.PI, w + 0.2, 0.1, 0.16);
      pushFrame(x - w / 2, (y0 + y1) / 2, 13.63, Math.PI, 0.08, 2.06, 0.16);
      pushFrame(x + w / 2, (y0 + y1) / 2, 13.63, Math.PI, 0.08, 2.06, 0.16);
    }
  }
  // 山墙开窗
  for (let f = 0; f < floors; f++) {
    const yb = F.slabTop + f * floorH;
    const y0 = yb + 1.05, y1 = y0 + 1.9;
    for (let k = 0; k < 3; k++) {
      if (k === 1 && f === 0) continue;
      const z = lerp(15.0, 22.6, (k + 0.5) / 3), w = 1.65;
      pushGlass(-27.045, (y0 + y1) / 2, z, -Math.PI / 2, w, 1.9);
      pushGlass(12.045, (y0 + y1) / 2, z, Math.PI / 2, w, 1.9);
      for (const sx of [-27.03, 12.03]) {
        const ry = sx < 0 ? -Math.PI / 2 : Math.PI / 2;
        pushFrame(sx, y0 - 0.08, z, ry, w + 0.18, 0.1, 0.16);
        pushFrame(sx, y1 + 0.08, z, ry, w + 0.18, 0.1, 0.16);
        pushFrame(sx, (y0 + y1) / 2, z - w / 2, ry, 0.08, 2.06, 0.16);
        pushFrame(sx, (y0 + y1) / 2, z + w / 2, ry, 0.08, 2.06, 0.16);
      }
    }
  }
  const glassMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), MAT.glassUpper, glassM.length);
  glassM.forEach((m, i) => glassMesh.setMatrixAt(i, m));
  glassMesh.instanceMatrix.needsUpdate = true; glassMesh.castShadow = false; glassMesh.receiveShadow = false; scene.add(glassMesh);
  const frameMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), MAT.frame, frameM.length);
  frameM.forEach((m, i) => frameMesh.setMatrixAt(i, m));
  frameMesh.instanceMatrix.needsUpdate = true; frameMesh.castShadow = true; frameMesh.receiveShadow = true; scene.add(frameMesh);

  // 标志性棕色竖向体块（靠近天文台）
  {
    const bx = 4.85, bz = frontArcZ(bx) + 0.11, ry = frontArcRot(bx);
    const panel = makeBox(1.9, 14.7, 0.3, bx, F.slabTop + 7.35, bz, MAT.brownPanel);
    panel.rotation.y = ry; panel.castShadow = true; panel.receiveShadow = true; scene.add(panel);
    // 棕色体块上的窄窗
    for (let f = 0; f < floors; f++) {
      const wy = F.slabTop + f * floorH + 2.0;
      const win = makeBox(0.55, 1.8, 0.05, bx + 0.45, wy, bz + 0.17, MAT.glassUpper);
      win.rotation.y = ry; scene.add(win);
    }
  }

  WORLD.snowSurfaces.push({ x0: -26.9, x1: 11.9, z0: 13.8, z1: 23.35, y: F.top, kind: 'roof' });

  // ---------- 屋顶栏杆 ----------
  buildFrontRoofRailings();

  // ---------- 屋顶校名、校徽、天文台、屋顶花园 ----------
  buildFrontRoofFeatures();
}

/* ------------------------------ 屋顶栏杆 ------------------------------ */
function buildFrontRoofRailings() {
  const F = FRONT;
  const postM = [], railM = [];
  const d = new THREE.Object3D();
  const push = (arr, x, y, z, ry, sx, sy, sz) => { d.position.set(x, y, z); d.rotation.set(0, ry, 0); d.scale.set(sx, sy, sz); d.updateMatrix(); arr.push(d.matrix.clone()); };
  const yBase = F.top;
  // 曲线前缘
  const segs = 30;
  for (let i = 0; i < segs; i++) {
    const xm = lerp(-27.0, 12.0, (i + 0.5) / segs);
    const slope = frontArcSlope(xm);
    const segLen = Math.hypot(39 / segs, slope * 39 / segs) * 1.06;
    const ry = frontArcRot(xm);
    const z = frontArcZ(xm);
    if (i % 2 === 0) push(postM, xm, yBase + 0.55, z, ry, 0.08, 1.1, 0.08);
    push(railM, xm, yBase + 1.08, z, ry, segLen, 0.07, 0.09);
    push(railM, xm, yBase + 0.58, z, ry, segLen, 0.035, 0.04);
    // 玻璃栏板
    push(railM, xm, yBase + 0.6, z - 0.02, ry, segLen * 0.94, 0.92, 0.025);
  }
  // 背立面
  for (let i = 0; i < 18; i++) {
    const x = lerp(-27, 12, (i + 0.5) / 18), len = 39 / 18 * 1.05;
    push(postM, x, yBase + 0.55, 13.72, 0, 0.08, 1.1, 0.08);
    push(railM, x, yBase + 1.08, 13.72, 0, len, 0.07, 0.09);
  }
  // 山墙
  for (const x of [-27.0, 12.0]) {
    for (let i = 0; i < 5; i++) {
      const z = lerp(13.8, 23.6, (i + 0.5) / 5), len = 9.8 / 5 * 1.05;
      push(postM, x, yBase + 0.55, z, Math.PI / 2, 0.08, 1.1, 0.08);
      push(railM, x, yBase + 1.08, z, Math.PI / 2, len, 0.07, 0.09);
    }
  }
  const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), MAT.whiteMetal, postM.length);
  postM.forEach((m, i) => posts.setMatrixAt(i, m));
  posts.castShadow = true; posts.instanceMatrix.needsUpdate = true; scene.add(posts);
  const rails = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshPhysicalMaterial({ color: 0xdcecf2, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.28, envMapIntensity: 1.2, side: THREE.DoubleSide, depthWrite: false }), railM.length);
  railM.forEach((m, i) => rails.setMatrixAt(i, m));
  rails.instanceMatrix.needsUpdate = true; scene.add(rails);

  // 一层露台沿口栏板（白墙 + 玻璃）
  const terraceGlass = [];
  const edgeGlass = (x, z, w, ry) => {
    const g = makeBox(w, 0.9, 0.04, x, F.slabTop + 0.55, z, new THREE.MeshPhysicalMaterial({ color: 0xe3f2f7, roughness: 0.06, metalness: 0.05, transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false }));
    g.rotation.y = ry; scene.add(g);
    const topRail = makeBox(w, 0.08, 0.1, x, F.slabTop + 1.05, z, MAT.whiteMetal); topRail.rotation.y = ry; scene.add(topRail);
  };
  // 前缘：分段留出攀爬翻越的“视线”，但视觉上仍连续
  for (let i = 0; i < 14; i++) {
    const x = lerp(F.x0 + 1.2, F.x1 - 1.2, (i + 0.5) / 14), w = (F.x1 - F.x0 - 2.4) / 14 - 0.08;
    const post = makeBox(0.08, 1.08, 0.08, x - (F.x1 - F.x0 - 2.4) / 28, F.slabTop + 0.54, F.z1 - 0.08, MAT.whiteMetal); scene.add(post);
    edgeGlass(x + (F.x1 - F.x0 - 2.4) / 28, F.z1 - 0.08, w, 0);
  }
  for (const x of [F.x0 + 0.08, F.x1 - 0.08]) {
    for (let i = 0; i < 5; i++) edgeGlass(x, lerp(F.z0 + 0.8, F.z1 - 0.8, (i + 0.5) / 5), 2.1, Math.PI / 2);
  }
  for (let i = 0; i < 14; i++) {
    const x = lerp(F.x0 + 1.2, F.x1 - 1.2, (i + 0.5) / 14), w = (F.x1 - F.x0 - 2.4) / 14 - 0.08;
    edgeGlass(x, F.z0 + 0.08, w, 0);
  }
}

/* ------------------------------ 屋顶特色 ------------------------------ */
function buildFrontRoofFeatures() {
  const F = FRONT, y = F.top;

  // 红色校名（屋顶南缘）
  const signTex = TEX.roofSign;
  const signMat = new THREE.MeshStandardMaterial({ map: signTex, transparent: true, alphaTest: 0.08, roughness: 0.5, side: THREE.DoubleSide, metalness: 0.15, emissive: 0x6b1010, emissiveMap: signTex, emissiveIntensity: 0.1 });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(17.2, 2.7), signMat);
  sign.position.set(-8.0, y + 1.42, 23.88); sign.rotation.y = 0; scene.add(sign);
  for (const sx of [-15.5, -8.0, -0.6]) {
    const post = makeBox(0.1, 1.5, 0.1, sx, y + 0.75, 23.8, MAT.metalLight); post.castShadow = true; scene.add(post);
  }
  // 屋顶校徽圆盘
  {
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.95, 40), new THREE.MeshStandardMaterial({ map: TEX.emblem, transparent: true, alphaTest: 0.1, roughness: 0.55, side: THREE.DoubleSide }));
    disc.position.set(-18.6, y + 1.15, 23.68); scene.add(disc);
    const stand = makeBox(0.1, 1.15, 0.1, -18.6, y + 0.6, 23.66, MAT.metalLight); scene.add(stand);
    const stand2 = stand.clone(); stand2.position.x = -17.8; scene.add(stand2);
  }

  // ---------- 天文台 ----------
  const obs = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({ map: TEX.concrete, color: 0xeeeade, roughness: 0.8 });
  const baseCyl = new THREE.Mesh(new THREE.CylinderGeometry(2.45, 2.55, 1.25, 32), baseMat);
  baseCyl.position.y = 0.625; baseCyl.castShadow = true; baseCyl.receiveShadow = true; obs.add(baseCyl);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(2.52, 2.52, 0.22, 32), MAT.brownPanel); band.position.y = 1.0; obs.add(band);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.32, 0.12, 10, 40), MAT.metalLight); ring.rotation.x = Math.PI / 2; ring.position.y = 1.28; obs.add(ring);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(2.3, 40, 20, 0, TAU, 0, Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: 0xcfd8dc, metalness: 0.92, roughness: 0.22, envMapIntensity: 1.4, clearcoat: 0.5 }));
  dome.position.y = 1.28; dome.castShadow = true; dome.receiveShadow = true; obs.add(dome);
  // 穹顶分缝
  for (let i = 0; i < 6; i++) {
    const seam = new THREE.Mesh(new THREE.TorusGeometry(2.3, 0.025, 4, 32, Math.PI), new THREE.MeshStandardMaterial({ color: 0x7a8588, metalness: 0.8, roughness: 0.4 }));
    seam.rotation.y = i / 6 * Math.PI; seam.position.y = 1.28; obs.add(seam);
  }
  // 观测缝
  const slit = new THREE.Mesh(new THREE.BoxGeometry(0.28, 2.3, 0.12), new THREE.MeshStandardMaterial({ color: 0x1c2225, roughness: 0.4, metalness: 0.5 }));
  slit.position.set(-0.9, 2.5, 2.45); slit.rotation.x = -0.7; slit.rotation.z = 0.42; obs.add(slit);
  // 基座门与梯
  const door = makeBox(0.9, 1.75, 0.08, 0, 0.95, 2.48, new THREE.MeshStandardMaterial({ color: 0x314c43, roughness: 0.5 })); obs.add(door);
  const ladderMat = MAT.metalLight;
  for (const sx of [-0.32, 0.32]) { const rail = makeBox(0.045, 2.1, 0.045, sx, 1.6, 2.68, ladderMat); obs.add(rail); }
  for (let yy = 0.6; yy < 2.6; yy += 0.28) { const rung = makeBox(0.64, 0.035, 0.035, 0, yy, 2.68, ladderMat); obs.add(rung); }
  obs.position.set(0.9, y, 18.5); scene.add(obs);
  addCollider(-1.75, 3.55, y, y + 4.0, 15.85, 21.15, { tag: 'observatory', noClimbTop: true });

  // ---------- 屋顶花园 ----------
  MAT.roofWood = new THREE.MeshStandardMaterial({ map: TEX.wood, color: 0xdcc09a, roughness: 0.75 });
  const gardenDeck = makeBox(7.0, 0.08, 8.0, 7.7, y + 0.05, 18.4, MAT.roofWood);
  gardenDeck.receiveShadow = true; scene.add(gardenDeck);
  // 花池
  const bedMat = new THREE.MeshStandardMaterial({ color: 0xe8e3d6, roughness: 0.88 });
  const soilMat = new THREE.MeshStandardMaterial({ color: 0x4a3827, roughness: 1 });
  for (let i = 0; i < 3; i++) {
    const bz = 15.4 + i * 2.6;
    const bx = 6.0;
    const bed = makeBox(1.3, 0.52, 2.1, bx, y + 0.26, bz, bedMat); bed.castShadow = true; bed.receiveShadow = true; scene.add(bed);
    const soil = makeBox(1.12, 0.1, 1.92, bx, y + 0.5, bz, soilMat); scene.add(soil);
    addCollider(bx - 0.65, bx + 0.65, y, y + 0.55, bz - 1.05, bz + 1.05, { tag: 'roof-bed', noClimbTop: true });
    // 小灌木
    for (let k = 0; k < 4; k++) {
      const bush = new THREE.Mesh(new THREE.IcosahedronGeometry(0.3, 1), MAT.leafTopiary);
      bush.position.set(bx + rand(-0.3, 0.3), y + 0.72, bz - 0.75 + k * 0.5); bush.scale.set(1, rand(0.7, 1.1), 1); bush.castShadow = true; scene.add(bush);
    }
  }
  // 攀藤廊架
  const pergola = new THREE.Group();
  for (const [px, pz] of [[9.4, 20.6], [9.4, 22.4], [10.7, 20.6], [10.7, 22.4]]) {
    const p = makeBox(0.12, 2.5, 0.12, px, y + 1.25, pz, MAT.whiteMetal); pergola.add(p);
  }
  for (let z = 20.4; z <= 22.6; z += 0.36) {
    const slat = makeBox(1.7, 0.05, 0.08, 10.05, y + 2.52, z, MAT.woodLight); pergola.add(slat);
  }
  for (const z of [20.6, 21.5, 22.4]) {
    const p = makeBox(1.6, 0.1, 0.1, 10.05, y + 2.5, z, MAT.whiteMetal); pergola.add(p);
  }
  scene.add(pergola);
  // 廊架下长凳
  addBench(8.2, 21.5, Math.PI / 2, 1.6, y + 0.09);
  // 屋顶灌木点缀（靠后侧）
  for (const [bx, bz, s] of [[-22, 15.0, 0.6], [-24.5, 17.5, 0.5], [10.0, 15.2, 0.65], [-14, 14.4, 0.45]]) {
    const bush = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 1), MAT.leafTopiary);
    bush.position.set(bx, y + 0.55, bz); bush.castShadow = true; scene.add(bush);
  }
  // 屋顶设备 / 太阳能板
  const equipMat = new THREE.MeshStandardMaterial({ color: 0xc9ccc8, roughness: 0.6, metalness: 0.2 });
  const equip = makeBox(2.4, 1.1, 1.8, -21.0, y + 0.55, 22.0, equipMat); equip.castShadow = true; scene.add(equip);
  addCollider(-22.2, -19.8, y, y + 1.1, 21.1, 22.9, { tag: 'roof-equip', noClimbTop: true });
  const solar = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const panel = makeBox(1.6, 0.05, 0.95, 0, 0, 0, new THREE.MeshPhysicalMaterial({ color: 0x1d3b58, metalness: 0.6, roughness: 0.18, envMapIntensity: 1.1, clearcoat: 1 }));
    panel.position.set(-7.5 + i * 1.75, y + 0.75, 15.0); panel.rotation.x = -0.62; panel.castShadow = true; solar.add(panel);
  }
  scene.add(solar);
  addCollider(-8.5, -4.2, y, y + 1.2, 14.4, 15.6, { tag: 'solar', noClimbTop: true });
  // 屋顶保温水箱
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 1.4, 20), MAT.metalLight); tank.position.set(-11, y + 0.7, 21.4); tank.castShadow = true; scene.add(tank);
  addCollider(-11.75, -10.25, y, y + 1.4, 20.65, 22.15, { tag: 'tank', noClimbTop: true });
  // 屋顶坐凳
  addBench(-20.0, 20.0, 0.25, 1.5, y + 0.02);
}

/** 主楼入口玻璃门、外墙细节（由 buildFrontGround 调用） */
function addGlassDoorway(x0, x1, z, yTop, opts = {}) {
  // 固定玻璃边框（深色金属）与上方门楣
  const w = x1 - x0;
  const frameMat = MAT.frameDark;
  const top = makeBox(w + 0.2, 0.12, 0.16, (x0 + x1) / 2, yTop + 0.12, z, frameMat); scene.add(top);
  for (const x of [x0, x1]) {
    const post = makeBox(0.14, yTop, 0.16, x, yTop / 2, z, frameMat); post.castShadow = true; scene.add(post);
    // 玻璃门扇（向外/内开启，呈打开状态）
    const leaf = makeBox(0.06, yTop - 0.15, w / 2 - 0.1, x + (opts.doorOffset ?? 0), (yTop - 0.15) / 2 + 0.03, z + (opts.openZ ?? 0.7), MAT.glassClear);
    leaf.rotation.y = opts.leafRot ?? 0.35; scene.add(leaf);
    const leafFrame = makeBox(0.08, 0.08, w / 2 - 0.1, x, yTop - 0.15, z + (opts.openZ ?? 0.7), frameMat); scene.add(leafFrame);
  }
  // 上下玻璃横挡
  const mid = makeBox(w, 0.08, 0.12, (x0 + x1) / 2, yTop * 0.5, z, frameMat); scene.add(mid);
}
