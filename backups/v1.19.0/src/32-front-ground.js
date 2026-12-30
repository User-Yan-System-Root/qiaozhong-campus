/* ==========================================================================
   32 — 启明楼：一层立面、门窗、大厅、走廊与四间教室
   ========================================================================== */

function addPointLight(x, y, z, color, intensity, distance, name = 'lamp', tier = 2) {
  const l = new THREE.PointLight(color, intensity, distance, 2.0);
  l.position.set(x, y, z);
  scene.add(l);
  const zone = name.startsWith('ug-') ? 'ug' : (name.startsWith('stair') ? 'stair' : null);
  WORLD.lamps.push({ light: l, base: intensity, tier, zone });
  return l;
}

/** 室内墙（视觉 + 不可攀爬碰撞） */
function addInteriorWall(x0, x1, z0, z1, y0 = 0.04, y1 = 4.0, mat = MAT.wallInterior, hColl = 4.35) {
  const m = makeBox(Math.abs(x1 - x0), y1 - y0, Math.abs(z1 - z0), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, mat);
  m.castShadow = true; m.receiveShadow = true; scene.add(m);
  addCollider(x0, x1, y0 > 0.5 ? y0 : 0, hColl, z0, z1, { tag: 'interior' });
  return m;
}

/** 开窗的南立面窗带（透明玻璃，可看到教室内部） */
function addClassroomSouthWindows(xA, xB, z, yLow = 1.0, yHigh = 2.82, bays = 3) {
  const w = xB - xA, margin = 0.3, pier = 0.22;
  const bayW = (w - margin * 2 - pier * (bays - 1)) / bays;
  // 下墙与上墙
  const lower = makeBox(w, yLow - 0.04, 0.2, (xA + xB) / 2, (yLow + 0.04) / 2, z, MAT.whiteWall); lower.receiveShadow = true; scene.add(lower);
  const upper = makeBox(w, 4.0 - yHigh, 0.2, (xA + xB) / 2, (yHigh + 4.0) / 2, z, MAT.whiteWall); upper.receiveShadow = true; scene.add(upper);
  // 竖墙垛
  for (let i = 0; i <= bays; i++) {
    const px = i === 0 ? xA + margin / 2 : (i === bays ? xB - margin / 2 : xA + margin + bayW * i + pier * (i - 0.5));
    const pw = i === 0 || i === bays ? margin : pier;
    const pierM = makeBox(pw, 4.0 - 0.04, 0.26, px, 2.02, z, MAT.whiteWall); pierM.castShadow = true; pierM.receiveShadow = true; scene.add(pierM);
  }
  // 每扇窗
  const curtainMat = new THREE.MeshStandardMaterial({ color: 0xf3ead8, roughness: 1, transparent: true, opacity: 0.86, side: THREE.DoubleSide });
  for (let i = 0; i < bays; i++) {
    const xc = xA + margin + bayW * (i + 0.5) + pier * i;
    const glass = makeBox(bayW + 0.02, yHigh - yLow, 0.035, xc, (yLow + yHigh) / 2, z + 0.06, MAT.glassGround); scene.add(glass);
    // 白色窗框
    for (const yy of [yLow, yHigh]) {
      const bar = makeBox(bayW + 0.12, 0.08, 0.12, xc, yy, z + 0.1, MAT.frame); scene.add(bar);
    }
    for (const xx of [xc - bayW / 2, xc, xc + bayW / 2]) {
      const bar = makeBox(0.06, yHigh - yLow + 0.08, 0.11, xx, (yLow + yHigh) / 2, z + 0.1, MAT.frame); scene.add(bar);
    }
    const sill = makeBox(bayW + 0.22, 0.07, 0.3, xc, yLow + 0.035, z - 0.08, MAT.frame); scene.add(sill);
    // 窗帘（两侧）
    for (const s of [-1, 1]) {
      const cur = makeBox(0.28, yHigh - yLow - 0.1, 0.03, xc + s * (bayW / 2 - 0.16), (yLow + yHigh) / 2, z - 0.2, curtainMat);
      scene.add(cur);
    }
  }
}

/** 一层南立面（教室开窗，大厅为实体墙 + 入口门洞） */
function buildSouthGroundFacade() {
  const F = FRONT, z = 24.84;
  // 教室窗带
  for (const r of F.rooms) addClassroomSouthWindows(r.x0, r.x1, z);
  // 教室之间 / 边角的实体墙填缝
  const gaps = [[-27.5, -26.8], [-19.2, -18.8], [-11.8, -11.2], [-2.8, -2.4], [4.8, 5.2], [12.2, 12.5]];
  for (const [a, b] of gaps) {
    const m = makeBox(b - a, 3.96, 0.22, (a + b) / 2, 2.02, z, MAT.whiteWall); m.receiveShadow = true; scene.add(m);
  }
  // 大厅两侧实墙
  for (const [a, b] of [[-11.2, -8.7], [-5.3, -2.8]]) {
    const m = makeBox(b - a, 3.96, 0.24, (a + b) / 2, 2.02, z, MAT.whiteWall); m.castShadow = true; m.receiveShadow = true; scene.add(m);
  }
  // 门楣
  const lintel = makeBox(3.4, 4.0 - 2.9, 0.26, -7.0, (4.0 + 2.9) / 2, z, MAT.whiteWall); lintel.castShadow = true; lintel.receiveShadow = true; scene.add(lintel);
  // 入口玻璃门与门框
  addEntranceGlassDoors(-8.7, -5.3, 24.82, 2.9, true);
}

/** 玻璃门：深色金属框 + 向两侧打开的两扇门 */
function addEntranceGlassDoors(x0, x1, z, yTop, southFace = true, opening = 1.2) {
  const cx = (x0 + x1) / 2, w = x1 - x0;
  for (const x of [x0, x1]) { const p = makeBox(0.12, yTop, 0.18, x, yTop / 2, z, MAT.frameDark); p.castShadow = true; scene.add(p); }
  const top = makeBox(w + 0.1, 0.12, 0.18, cx, yTop, z, MAT.frameDark); scene.add(top);
  const leafW = w / 2 - 0.24;
  for (const s of [-1, 1]) {
    // 以门框内侧为铰链，门扇向一侧打开
    const g = new THREE.Group();
    const hingeX = s < 0 ? x0 + 0.2 : x1 - 0.2;
    const off = -s * leafW / 2; // 左门扇向 +x 伸展，右门扇向 -x 伸展
    const leaf = makeBox(leafW, yTop - 0.14, 0.045, off, (yTop - 0.14) / 2 + 0.04, 0, MAT.glassClear); g.add(leaf);
    const stile = makeBox(0.07, yTop - 0.14, 0.06, off + s * leafW / 2, (yTop - 0.14) / 2 + 0.04, 0, MAT.frameDark); g.add(stile);
    const topBar = makeBox(leafW, 0.07, 0.06, off, yTop - 0.16, 0, MAT.frameDark); g.add(topBar);
    const botBar = makeBox(leafW, 0.09, 0.06, off, 0.12, 0, MAT.frameDark); g.add(botBar);
    const handle = makeBox(0.035, 0.5, 0.07, off + s * (leafW / 2 - 0.16), 1.15, 0.06, MAT.metalLight); g.add(handle);
    g.position.set(hingeX, 0, z + (southFace ? 0.11 : -0.11));
    g.rotation.y = -s * (southFace ? 1 : -1) * opening * 0.5;
    scene.add(g);
  }
  const rail = makeBox(w - 0.4, 0.05, 0.07, cx, yTop - 0.2, z, MAT.frameDark); scene.add(rail);
}

/** 北侧（庭院面）玻璃走廊立面 */
function addGlazedNorthSegment(xA, xB, z = 12.63, yLow = 0.95, yHigh = 2.85) {
  const w = xB - xA;
  const lower = makeBox(w, yLow - 0.04, 0.2, (xA + xB) / 2, (yLow + 0.04) / 2, z, MAT.whiteWall); lower.receiveShadow = true; scene.add(lower);
  const upper = makeBox(w, 4.0 - yHigh, 0.2, (xA + xB) / 2, (yHigh + 4.0) / 2, z, MAT.whiteWall); upper.receiveShadow = true; scene.add(upper);
  const glass = makeBox(w, yHigh - yLow, 0.035, (xA + xB) / 2, (yLow + yHigh) / 2, z - 0.03, MAT.glassGround); scene.add(glass);
  for (const yy of [yLow, yHigh]) {
    const bar = makeBox(w, 0.09, 0.14, (xA + xB) / 2, yy, z - 0.05, MAT.frame); scene.add(bar);
  }
  const mullions = Math.max(2, Math.round(w / 1.9));
  for (let i = 0; i <= mullions; i++) {
    const bar = makeBox(0.07, yHigh - yLow + 0.08, 0.13, xA + w * i / mullions, (yLow + yHigh) / 2, z - 0.05, MAT.frame); scene.add(bar);
  }
}

function buildNorthGroundFacade() {
  // 碰撞已由外壳函数创建，这里只做视觉
  for (const [a, b] of [[-27.5, -21.5], [-19.5, -8.6], [-5.4, 0.5], [2.5, 12.5]]) addGlazedNorthSegment(a, b);
  // 门洞上方的过梁
  for (const [a, b] of [[-21.5, -19.5], [-8.6, -5.4], [0.5, 2.5]]) {
    const lintel = makeBox(b - a, 1.1, 0.24, (a + b) / 2, 3.45, 12.63, MAT.whiteWall); lintel.castShadow = true; scene.add(lintel);
    // 门框
    for (const x of [a, b]) { const p = makeBox(0.12, 2.9, 0.2, x, 1.45, 12.62, MAT.frameDark); scene.add(p); }
    const top = makeBox(b - a, 0.12, 0.2, (a + b) / 2, 2.9, 12.62, MAT.frameDark); scene.add(top);
    addEntranceGlassDoors(a + 0.12, b - 0.12, 12.62, 2.84, false, 1.0);
  }
}

/** 山墙（东西两侧）一层开窗 */
function buildSideGroundFacade() {
  const zA = 13.0, zB = 24.5, yLow = 0.98, yHigh = 2.82;
  for (const side of [-1, 1]) {
    const x = side < 0 ? -27.36 : 12.36;
    // 西侧 z 13.0–15.3 是一层走廊通往地下体育馆的门洞，其余仍是窗带
    let z0 = zA, z1 = zB;
    if (side < 0) {
      // 门洞上方的墙 + 门框
      const lintel = makeBox(0.22, 4 - 2.7, 2.3, x, (2.7 + 4) / 2, 14.15, MAT.whiteWall); lintel.castShadow = true; scene.add(lintel);
      for (const zz of [13.0, 15.3]) { const post = makeBox(0.16, 2.7, 0.14, x - 0.03, 1.35, zz, MAT.frameDark); scene.add(post); }
      const head = makeBox(0.16, 0.12, 2.44, x - 0.03, 2.7, 14.15, MAT.frameDark); scene.add(head);
      z0 = 15.3;
    }
    // 下墙 / 上墙
    const lower = makeBox(0.2, yLow, z1 - z0, x, yLow / 2 + 0.02, (z0 + z1) / 2, MAT.whiteWall); lower.receiveShadow = true; scene.add(lower);
    const upper = makeBox(0.2, 4 - yHigh, z1 - z0, x, (yHigh + 4) / 2, (z0 + z1) / 2, MAT.whiteWall); upper.receiveShadow = true; scene.add(upper);
    // 窗带分格
    const bays = 4, w = (z1 - z0) / bays;
    for (let i = 0; i < bays; i++) {
      const zc = z0 + w * (i + 0.5);
      const glass = makeBox(0.035, yHigh - yLow, w - 0.24, x + side * 0.02, (yLow + yHigh) / 2, zc, MAT.glassGround); scene.add(glass);
      for (const yy of [yLow, yHigh]) { const bar = makeBox(0.13, 0.08, w, x + side * 0.03, yy, zc, MAT.frame); scene.add(bar); }
      const m1 = makeBox(0.12, yHigh - yLow + 0.1, 0.07, x + side * 0.03, (yLow + yHigh) / 2, zc - w / 2 + 0.12, MAT.frame); scene.add(m1);
      const m2 = m1.clone(); m2.position.z = zc + w / 2 - 0.12; scene.add(m2);
      const m3 = m1.clone(); m3.position.z = zc; scene.add(m3);
    }
  }
}

/* ------------------------------ 内部分隔墙 ------------------------------ */
function buildFrontPartitions() {
  const F = FRONT;
  // 房间之间 / 房间与大厅之间
  addInteriorWall(-19.2, -18.8, 15.6, 24.7);
  addInteriorWall(-11.8, -11.2, 15.6, 24.7);
  addInteriorWall(-2.8, -2.4, 15.6, 24.7);
  addInteriorWall(4.8, 5.2, 15.6, 24.7);

  // 走廊与教室之间的墙（门洞通高，上设过梁）
  const z0 = 15.4, z1 = 15.6;
  for (const r of F.rooms) {
    const d0 = r.doorX - 0.8, d1 = r.doorX + 0.8;
    // 左段
    const left = addInteriorWall(r.x0, d0, z0, z1);
    // 右段
    const right = addInteriorWall(d1, r.x1, z0, z1);
    // 过梁
    addInteriorWall(d0, d1, z0, z1, 2.5, 4.0);
    // 门框（走廊侧）
    for (const x of [d0, d1]) {
      const p = makeBox(0.1, 2.5, 0.08, x, 1.25, z0 - 0.02, MAT.woodDark); scene.add(p);
    }
    const top = makeBox(d1 - d0 + 0.1, 0.1, 0.08, r.doorX, 2.5, z0 - 0.02, MAT.woodDark); scene.add(top);
    // 打开的木门（向教室内开）
    {
      const door = new THREE.Group();
      const panel = makeBox(0.045, 2.28, 1.45, 0, 1.19, 0.72, MAT.wood); panel.castShadow = true; door.add(panel);
      const glass = makeBox(0.055, 0.95, 0.52, 0, 1.55, 0.72, MAT.glassDark); door.add(glass);
      const handle = makeBox(0.06, 0.16, 0.05, 0.06, 1.1, 1.36, MAT.metalLight); door.add(handle);
      door.position.set(d0 + 0.04, 0.05, z1 + 0.04);
      door.rotation.y = -Math.PI * 0.52;
      scene.add(door);
    }
    // 门牌（走廊墙面）
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.375), new THREE.MeshStandardMaterial({ map: TEX.classSigns[r.name], roughness: 0.6 }));
    sign.position.set(r.doorX, 2.83, z0 - 0.045); sign.rotation.y = Math.PI; scene.add(sign);
    // 走廊墙面上的门旁装饰
    const plaque = addSignPlane(makeTextTexture3D(r.name, { w: 640, h: 200, font: `700 118px ${CJK_SERIF}`, color: '#f5edda', bg: 'rgba(27,73,56,1)' }), 0.86, 0.27, r.doorX, 3.25, z0 - 0.05, Math.PI, { transparent: true, alphaTest: 0.01 });
  }
}

/* ------------------------------ 地面、天花、灯光 ------------------------------ */
function buildFrontFloorsAndCeiling() {
  const F = FRONT;
  // 大厅地面
  addPavedRect(F.hall.x0, F.hall.x1, F.zCorr0, F.zClass1, MAT.floorTile, 0.045, 0.3);
  // 走廊地面（东西两段）
  addPavedRect(F.x0 + 0.25, F.hall.x0, F.zCorr0, F.zCorr1, MAT.floorTile, 0.046, 0.3);
  addPavedRect(F.hall.x1, F.x1 - 0.25, F.zCorr0, F.zCorr1, MAT.floorTile, 0.046, 0.3);
  // 教室地面
  if (!MAT.classroomFloor) {
    MAT.classroomFloor = new THREE.MeshStandardMaterial({ map: TEX.wood.clone(), color: 0xd9be92, roughness: 0.58, envMapIntensity: 0.4 });
    MAT.classroomFloor.map.repeat.set(1.5, 1.5); MAT.classroomFloor.map.needsUpdate = true;
  }
  for (const r of F.rooms) addPavedRect(r.x0, r.x1, 15.6, 24.7, MAT.classroomFloor, 0.05, 0.22);

  // 室内整体天花（天花板在楼板下方）
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(F.x1 - F.x0 - 0.5, F.z1 - F.z0 - 0.5), MAT.ceiling);
  ceil.rotation.x = Math.PI / 2; ceil.position.set((F.x0 + F.x1) / 2, 3.985, (F.z0 + F.z1) / 2); ceil.receiveShadow = true; scene.add(ceil);

  // 大厅地面校徽
  const floorEmblem = new THREE.Mesh(new THREE.CircleGeometry(1.25, 48), new THREE.MeshStandardMaterial({ map: TEX.emblem, transparent: true, roughness: 0.55, opacity: 0.88, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  floorEmblem.rotation.x = -Math.PI / 2; floorEmblem.position.set(-7.0, 0.052, 18.0); scene.add(floorEmblem);

  // 大厅吊顶灯带 与 筒灯
  for (let i = 0; i < 4; i++) {
    const l = makeBox(0.72, 0.05, 1.2, -8.8 + i * 1.25, 3.94, 20.3, MAT.lightPanel); scene.add(l);
  }
  // 走廊吸顶灯
  for (const x of [-25.0, -22.2, -18.0, -14.2, -6.9, 0.2, 4.5, 8.4, 11.2]) {
    const l = makeBox(0.62, 0.05, 1.25, x, 3.94, 14.15, MAT.lightPanel); scene.add(l);
  }

  addPointLight(-7.0, 3.1, 21.3, 0xffe9c8, 12, 15, 'hall', 2);
  addPointLight(-7.0, 3.1, 14.0, 0xffedcf, 8, 13, 'hall-north', 2);
  addPointLight(-20.0, 3.0, 14.0, 0xfff1d8, 7, 12, 'corr-w', 3);
  addPointLight(4.5, 3.0, 14.0, 0xfff1d8, 7, 12, 'corr-e', 3);
}

/* ------------------------------ 大厅 ------------------------------ */
function buildHall() {
  const F = FRONT, hw = F.hall;
  // 东墙：办学理念 + 荣誉柜
  addSignPlane(TEX.mottoWall.grow, 4.6, 1.54, hw.x1 - 0.035, 2.95, 20.2, -Math.PI / 2, { transparent: false, alphaTest: 0, roughness: 0.7 });
  // 荣誉柜
  {
    const cab = new THREE.Group();
    const woodMat = MAT.woodDark;
    const cabX = hw.x1 - 0.42, z0 = 17.3, z1 = 22.7, h = 1.82;
    // 柜体
    const back = makeBox(0.06, h, z1 - z0, cabX - 0.22, h / 2, (z0 + z1) / 2, woodMat); cab.add(back);
    for (const z of [z0, z1, (z0 + z1) / 2]) {
      const side = makeBox(0.42, h, 0.06, cabX, h / 2, z, woodMat); cab.add(side);
    }
    for (const yy of [0.08, h / 2, h]) {
      const shelf = makeBox(0.42, 0.07, z1 - z0, cabX, yy, (z0 + z1) / 2, woodMat); cab.add(shelf);
    }
    const glass = makeBox(0.03, h - 0.2, z1 - z0 - 0.1, cabX + 0.23, h / 2, (z0 + z1) / 2, MAT.glassClear); cab.add(glass);
    // 奖杯
    const gold = new THREE.MeshStandardMaterial({ color: 0xe2b450, metalness: 0.85, roughness: 0.25, envMapIntensity: 1.2 });
    const silver = new THREE.MeshStandardMaterial({ color: 0xcbd3d6, metalness: 0.85, roughness: 0.28, envMapIntensity: 1.1 });
    for (let i = 0; i < 10; i++) {
      const m = i % 3 === 0 ? silver : gold;
      const z = z0 + 0.45 + (i % 5) * 0.86;
      const shelfY = i < 5 ? 0.12 : h / 2 + 0.12;
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.045, 0.26, 10), m); cup.position.set(cabX, shelfY + 0.18, z); cab.add(cup);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.06, 12), MAT.black); base.position.set(cabX, shelfY + 0.03, z); cab.add(base);
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), m); ball.position.set(cabX, shelfY + 0.36, z); cab.add(ball);
    }
    scene.add(cab);
    addCollider(cabX - 0.28, cabX + 0.28, 0, h + 0.1, z0, z1, { tag: 'cabinet' });
    addSignPlane(makeTextTexture3D('荣 誉 柜', { w: 480, h: 128, font: `600 64px ${CJK_SERIF}`, color: '#e9d7ae', bg: 'rgba(20,32,26,0)' }), 1.25, 0.34, hw.x1 - 0.52, h + 0.28, 20.0, -Math.PI / 2, { transparent: true, alphaTest: 0.02 });
  }

  // 接待台（西墙展板下方）
  {
    const x0 = hw.x0 + 0.35, x1 = hw.x0 + 1.02, z0 = 18.80, z1 = 22.35, topY = 1.06;
    const front = makeBox(x1 - x0, topY - 0.08, z1 - z0, (x0 + x1) / 2, (topY - 0.08) / 2 + 0.04, (z0 + z1) / 2, MAT.wood); front.castShadow = true; front.receiveShadow = true; scene.add(front);
    const top = makeBox(x1 - x0 + 0.14, 0.08, z1 - z0 + 0.16, (x0 + x1) / 2, topY, (z0 + z1) / 2, MAT.frame); top.castShadow = true; scene.add(top);
    // 台面摆设
    const sign = makeBox(0.6, 0.38, 0.05, x0 + 0.22, topY + 0.24, z0 + 0.9, new THREE.MeshStandardMaterial({ color: 0x254a3c, roughness: 0.6 })); sign.rotation.y = Math.PI / 2; scene.add(sign);
    addSignPlane(makeTextTexture3D('来宾登记', { w: 360, h: 220, font: `700 64px ${CJK_SERIF}`, color: '#f4ead2', bg: 'rgba(0,0,0,0)' }), 0.5, 0.3, x0 + 0.19, topY + 0.25, z0 + 0.9, Math.PI / 2, { transparent: true, alphaTest: 0.03 });
    const monitor = makeBox(0.05, 0.42, 0.62, x0 + 0.35, topY + 0.42, z0 + 2.2, MAT.black); scene.add(monitor);
    const stand = makeBox(0.16, 0.16, 0.16, x0 + 0.35, topY + 0.16, z0 + 2.2, MAT.metal); scene.add(stand);
    addPottedPlant(x0 + 0.32, topY + 0.04, z1 - 0.35, 0.22, 0.55, 'desk');
    // 访客证 / 宣传册
    const stack = makeBox(0.22, 0.05, 0.32, x0 + 0.3, topY + 0.065, z0 + 1.6, new THREE.MeshStandardMaterial({ color: 0xdfd6c1, roughness: 0.9 })); scene.add(stack);
    addCollider(x0 - 0.06, x1 + 0.04, 0, topY + 0.04, z0, z1, { tag: 'desk' });
  }

  // 入口内侧的学校木牌 / 指示
  addSignPlane(makeTextTexture3D('行知楼 · 阅读中心', { w: 1024, h: 160, font: `600 78px ${CJK_SERIF}`, color: '#f2e6cc', bg: 'rgba(0,0,0,0)' }), 2.6, 0.4, -7.0, 3.35, 12.84, 0, { transparent: true, alphaTest: 0.02 });
  // 大厅绿植
  addPottedPlant(hw.x0 + 0.5, 0.05, 23.9, 0.45, 1.5, 'tall');
  addPottedPlant(hw.x1 - 0.55, 0.05, 23.9, 0.45, 1.45, 'tall');
  addPottedPlant(hw.x1 - 0.55, 0.05, 16.1, 0.38, 1.2, 'mid');
  // 候客长凳（东墙）
  addBench(hw.x1 - 0.65, 16.4, Math.PI / 2, 1.5, 0.05);
  // 大厅悬挂的指示牌
  addSignPlane(makeTextTexture3D('教学区  ←  走廊  ·  教室    |    庭院  →', { w: 1400, h: 120, font: `500 54px ${CJK_SANS}`, color: '#395248', bg: 'rgba(240,236,224,0.95)' }), 4.6, 0.4, -7.0, 3.45, 16.6, 0, { transparent: true, alphaTest: 0.01, roughness: 0.8 });
  for (const sx of [-8.9, -5.1]) { const rod = makeBox(0.025, 0.55, 0.025, sx, 3.72, 16.6, MAT.metal); scene.add(rod); }
}

/* ------------------------------ 走廊 ------------------------------ */
function buildCorridor() {
  const F = FRONT;
  // 走廊文化海报（避开教室门）
  const posters = [
    [-22.3, 0], [-14.2, 1], [2.5, 2], [10.4, 3]
  ];
  for (const [x, i] of posters) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 1.12), new THREE.MeshStandardMaterial({ map: TEX.posters[i % TEX.posters.length], roughness: 0.65 }));
    p.position.set(x, 2.28, 15.39); p.rotation.y = Math.PI; scene.add(p);
    const frame = makeBox(0.92, 1.2, 0.04, x, 2.28, 15.38, MAT.woodDark); scene.add(frame);
    p.position.z = 15.355;
  }
  // 长凳
  addBench(-14.6, 13.3, Math.PI, 1.35, 0.05);
  addBench(8.6, 13.3, Math.PI, 1.35, 0.05);
  // 饮水机
  {
    const g = new THREE.Group();
    const body = makeBox(0.5, 1.15, 0.45, 0, 0.575, 0, new THREE.MeshStandardMaterial({ color: 0xe8ecea, roughness: 0.55 })); g.add(body);
    const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.5, 16), new THREE.MeshPhysicalMaterial({ color: 0x9ed3ea, roughness: 0.05, transparent: true, opacity: 0.7, envMapIntensity: 1.0 })); bottle.position.y = 1.42; g.add(bottle);
    const tap = makeBox(0.22, 0.25, 0.08, 0, 0.95, 0.26, MAT.metalLight); g.add(tap);
    g.position.set(-26.4, 0.04, 13.05); scene.add(g);
    addCollider(-26.7, -26.1, 0, 1.65, 12.8, 13.3, { tag: 'dispenser' });
  }
  // 灭火器箱
  const ext = makeBox(0.5, 0.7, 0.16, -12.4, 1.2, 15.28, new THREE.MeshStandardMaterial({ color: 0xb62326, roughness: 0.55 })); scene.add(ext);
  addSignPlane(makeTextTexture3D('消防器材', { w: 300, h: 80, font: `600 40px ${CJK_SANS}`, color: '#fff3e0', bg: 'rgba(0,0,0,0)' }), 0.48, 0.14, -12.4, 1.38, 15.19, Math.PI, { transparent: true, alphaTest: 0.02 });
  // 走廊绿植
  addPottedPlant(-12.1, 0.05, 13.05, 0.32, 1.05, 'mid');
  addPottedPlant(0.3, 0.05, 13.05, 0.3, 1.0, 'mid');
  // 悬挂班牌 / 安全出口
  const exit = addSignPlane(makeTextTexture3D('安全出口  EXIT', { w: 384, h: 128, font: `700 56px ${CJK_SANS}`, color: '#f6fff9', bg: 'rgba(25,122,82,0.95)' }), 0.8, 0.27, -7.0, 2.82, 12.71, 0, { transparent: false, alphaTest: 0, emissive: 0x1f8a5e, emissiveIntensity: 0.4 });
}

/* ------------------------------ 教室 ------------------------------ */
function buildClassroom(room) {
  const x0 = room.x0, x1 = room.x1, z0 = 15.6, z1 = 24.7, zc = 20.15, depth = x1 - x0;
  const accentColor = new THREE.Color(room.accent).lerp(new THREE.Color(0xd9dfd4), 0.45);
  const wainMat = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.88, envMapIntensity: 0.25 });

  // 墙裙（前墙、后墙、门墙、南窗下）
  const addWain = (x, y, z, w, h, d) => { const m = makeBox(w, h, d, x, y, z, wainMat); m.receiveShadow = true; scene.add(m); };
  addWain(x0 + 0.025, 0.56, zc, 0.02, 1.0, 9.0);
  addWain(x1 - 0.025, 0.56, zc, 0.02, 1.0, 9.0);
  addWain((x0 + (room.doorX - 0.8)) / 2, 0.56, z0 + 0.025, room.doorX - 0.8 - x0, 1.0, 0.02);
  addWain((room.doorX + 0.8 + x1) / 2, 0.56, z0 + 0.025, x1 - (room.doorX + 0.8), 1.0, 0.02);
  addWain((x0 + x1) / 2, 0.5, z1 - 0.03, depth, 0.92, 0.02);

  // 黑板 + 智能屏 + 班牌
  {
    const bx = x0 + 0.064;
    const frame = makeBox(0.06, 2.56, 6.0, x0 + 0.028, 1.92, zc, MAT.woodDark); frame.castShadow = false; scene.add(frame);
    const board = new THREE.Mesh(new THREE.PlaneGeometry(5.45, 2.3), new THREE.MeshStandardMaterial({ map: TEX.boards[room.subject], roughness: 0.86 }));
    board.position.set(bx, 1.95, zc); board.rotation.y = Math.PI / 2; scene.add(board);
    // 智能屏
    const screenBezel = makeBox(0.045, 1.68, 2.88, x0 + 0.085, 1.95, zc, MAT.black); scene.add(screenBezel);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 1.52), new THREE.MeshBasicMaterial({ map: TEX.screens[room.subject], toneMapped: false, color: 0xf4f4f4 }));
    screen.position.set(x0 + 0.112, 1.95, zc); screen.rotation.y = Math.PI / 2; scene.add(screen);
    // 班牌
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.56), new THREE.MeshStandardMaterial({ map: TEX.classSigns[room.name], roughness: 0.55 }));
    sign.position.set(x0 + 0.05, 3.36, zc); sign.rotation.y = Math.PI / 2; scene.add(sign);
    // 黑板上方标语
    addSignPlane(makeTextTexture3D('专心听讲 · 积极思考 · 踊跃发言', { w: 1300, h: 110, font: `600 56px ${CJK_SERIF}`, color: '#fbefd3', bg: 'rgba(0,0,0,0)' }), 4.4, 0.37, x0 + 0.055, 3.1, zc, Math.PI / 2, { transparent: true, alphaTest: 0.02 });
    // 粉笔槽
    const tray = makeBox(0.16, 0.06, 1.2, x0 + 0.14, 0.8, zc - 1.2, MAT.metalLight); scene.add(tray);
    // 黑板擦
    const eraser = makeBox(0.12, 0.06, 0.24, x0 + 0.18, 0.86, zc + 1.6, new THREE.MeshStandardMaterial({ color: 0x31413a, roughness: 0.9 })); scene.add(eraser);
  }

  // 后墙学习园地 + 海报
  {
    const wallX = x1 - 0.035;
    const board = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.7), new THREE.MeshStandardMaterial({ map: TEX.bulletin, roughness: 0.9 }));
    board.position.set(x1 - 0.056, 2.35, zc); board.rotation.y = -Math.PI / 2; scene.add(board);
    const bf = makeBox(0.035, 1.82, 3.52, x1 - 0.022, 2.35, zc, MAT.woodDark); scene.add(bf);
    // 两侧海报
    for (const [dz, idx] of [[-3.55, 0], [3.55, 2]]) {
      const t = TEX.posters[(idx + (room.subject === 'english' ? 1 : 0)) % TEX.posters.length];
      const p = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 1.15), new THREE.MeshStandardMaterial({ map: t, roughness: 0.7 }));
      p.position.set(wallX - 0.005, 2.35, zc + dz); p.rotation.y = -Math.PI / 2; scene.add(p);
    }
  }

  // 天花板灯（4 盏）与吊扇
  for (let i = 0; i < 3; i++) {
    const l = makeBox(0.65, 0.045, 1.25, x0 + depth * (0.28 + i * 0.22), 3.945, zc, MAT.lightPanel); scene.add(l);
  }
  makeCeilingFan(x0 + depth * 0.56, 3.43, zc);

  // 空调柜机（后墙角）
  {
    const ac = makeBox(0.34, 1.9, 0.7, x1 - 0.22, 1.0, z0 + 0.55, new THREE.MeshStandardMaterial({ color: 0xf1f0ea, roughness: 0.6 })); ac.castShadow = true; scene.add(ac);
    const vent = makeBox(0.02, 0.55, 0.5, x1 - 0.4, 1.45, z0 + 0.55, MAT.metal); scene.add(vent);
    addCollider(x1 - 0.42, x1 - 0.02, 0, 2.0, z0 + 0.18, z0 + 0.95, { tag: 'ac' });
  }

  // 讲台 / 教师桌
  {
    const tx = x0 + 1.15, topH = 1.04;
    const top = makeBox(0.62, 0.07, 2.0, tx, topH, zc, MAT.woodLight); top.castShadow = true; scene.add(top);
    const front = makeBox(0.06, 0.92, 1.9, tx - 0.27, 0.52, zc, MAT.wood); scene.add(front);
    const back = makeBox(0.06, 0.9, 1.9, tx + 0.27, 0.51, zc, MAT.woodDark); scene.add(back);
    for (const z of [zc - 0.92, zc + 0.92]) { const side = makeBox(0.55, 0.92, 0.05, tx, 0.52, z, MAT.woodDark); scene.add(side); }
    // 教师椅
    const chair = new THREE.Group();
    const seat = makeBox(0.46, 0.07, 0.46, 0, 0.47, 0, MAT.black); chair.add(seat);
    const chairBack = makeBox(0.06, 0.52, 0.44, 0.21, 0.78, 0, MAT.black); chair.add(chairBack);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.42, 8), MAT.metal); stem.position.y = 0.25; chair.add(stem);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.3, 0.04, 14), MAT.metal); base.position.y = 0.05; chair.add(base);
    chair.position.set(tx + 0.72, 0.05, zc); chair.rotation.y = 0; scene.add(chair);
    addSeat(tx + 0.72, 0.56, zc, Math.PI / 2, 0.05, 'chair');     // 教师椅可坐（面朝讲台 / 黑板）
    // 显示器（面向教师）
    const mon = makeBox(0.045, 0.38, 0.6, tx + 0.14, 1.36, zc - 0.35, MAT.black); scene.add(mon);
    const monStand = makeBox(0.14, 0.22, 0.14, tx + 0.14, 1.13, zc - 0.35, MAT.metal); scene.add(monStand);
    // 教师用书、粉笔盒、绿植
    for (let i = 0; i < 3; i++) {
      const b = makeBox(0.24, 0.045, 0.32, tx - 0.06, topH + 0.08 + i * 0.05, zc + 0.45, new THREE.MeshStandardMaterial({ color: [0x615845, 0x8b5c44, 0x466a58][i], roughness: 0.85 }));
      b.rotation.y = 0.1 * i; scene.add(b);
    }
    addPottedPlant(tx - 0.02, topH + 0.04, zc - 0.78, 0.16, 0.4, 'desk');
    addCollider(tx - 0.36, tx + 0.34, 0, topH + 0.04, zc - 1.02, zc + 1.02, { tag: 'teacher-desk' });
  }

  // ---------- 学生课桌椅（实例化） ----------
  const accum = { top: [], frame: [], seat: [], back: [], chairFrame: [], books: [] };
  const bookColors = [0xb84a3e, 0x3f6c9e, 0x4f8a5e, 0xd6b358, 0x6e5b8a, 0xe4dfd2, 0x2f5d6b, 0x9c5d42];
  const dummy = new THREE.Object3D();
  const addInst = (arr, x, y, z, sx, sy, sz, ry = 0, rx = 0) => {
    dummy.position.set(x, y, z); dummy.rotation.set(rx, ry, 0); dummy.scale.set(sx, sy, sz); dummy.updateMatrix(); arr.push(dummy.matrix.clone());
  };
  const rowFrac = [0.36, 0.58, 0.80], colOffs = [2.15, 4.55, 6.95];
  const chairsForStudents = [];
  for (let ri = 0; ri < 3; ri++) {
    const rowX = x0 + depth * rowFrac[ri];
    for (let ci = 0; ci < 3; ci++) {
      const pairZ = z0 + colOffs[ci];
      for (const s of [-1, 1]) {
        const z = pairZ + s * 0.335;
        // 课桌
        addInst(accum.top, rowX, 0.75, z, 0.52, 0.04, 0.62, 0);
        addInst(accum.frame, rowX, 0.37, z - 0.245, 0.44, 0.72, 0.035, 0);
        addInst(accum.frame, rowX, 0.37, z + 0.245, 0.44, 0.72, 0.035, 0);
        addInst(accum.frame, rowX, 0.68, z, 0.46, 0.025, 0.5, 0);
        // 椅子
        const cx = rowX + 0.57;
        addInst(accum.seat, cx, 0.45, z, 0.40, 0.04, 0.42, 0);
        addInst(accum.back, cx + 0.21, 0.76, z, 0.045, 0.4, 0.42, 0);
        addInst(accum.chairFrame, cx, 0.22, z - 0.19, 0.36, 0.42, 0.03, 0);
        addInst(accum.chairFrame, cx, 0.22, z + 0.19, 0.36, 0.42, 0.03, 0);
        addInst(accum.chairFrame, cx + 0.18, 0.62, z, 0.035, 0.42, 0.38, 0);
        // 书本
        const nb = rng() > 0.35 ? 2 : 1;
        for (let b = 0; b < nb; b++) {
          addInst(accum.books, rowX + rand(-0.1, 0.08), 0.79 + b * 0.038, z + rand(-0.16, 0.16), rand(0.18, 0.25), 0.032, rand(0.25, 0.32), rand(-0.14, 0.14));
          accum.books.color = true;
        }
        chairsForStudents.push({ x: cx - 0.02, z, row: ri, col: ci, side: s });
        addSeat(cx, 0.47, z, Math.PI / 2, 0, 'chair');     // 学生椅可坐（面朝黑板）
      }
      // 整组课桌椅碰撞
      addCollider(rowX - 0.3, rowX + 0.86, 0, 0.98, pairZ - 0.7, pairZ + 0.7, { tag: 'desk' });
    }
  }
  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  const mkInst = (mats, mat, count) => {
    const mesh = new THREE.InstancedMesh(boxGeo, mat, mats.length); mats.forEach((m, i) => mesh.setMatrixAt(i, m)); mesh.instanceMatrix.needsUpdate = true; mesh.castShadow = true; mesh.receiveShadow = true; scene.add(mesh); return mesh;
  };
  mkInst(accum.top, MAT.woodLight);
  mkInst(accum.frame, MAT.metalLight);
  mkInst(accum.seat, MAT.woodLight);
  mkInst(accum.back, MAT.woodLight);
  mkInst(accum.chairFrame, MAT.metalLight);
  const books = new THREE.InstancedMesh(boxGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82 }), accum.books.length);
  for (let i = 0; i < accum.books.length; i++) {
    books.setMatrixAt(i, accum.books[i]);
    books.setColorAt(i, new THREE.Color(bookColors[i % bookColors.length]));
  }
  books.instanceMatrix.needsUpdate = true; books.instanceColor.needsUpdate = true; books.castShadow = true; scene.add(books);

  // 2–3 名就座的同学
  const studentSlots = [chairsForStudents[1], chairsForStudents[7], chairsForStudents[13]];
  for (const s of studentSlots) {
    if (typeof addSeatedStudent === 'function') addSeatedStudent(s.x, s.z, room.subject + s.x.toFixed(1), room.accent);
  }

  // 房间氛围灯
  addPointLight(x0 + depth * 0.5, 3.05, zc, 0xffe7c2, 10, 10.5, 'classroom-' + room.id, 3);

  // 教室专属的小陈设
  if (room.subject === 'chinese') {
    // 图书角
    const shelf = makeBox(0.3, 1.05, 1.5, x0 + 0.36, 0.58, z1 - 0.8, MAT.wood); shelf.castShadow = true; scene.add(shelf);
    addCollider(x0 + 0.2, x0 + 0.52, 0, 1.12, z1 - 1.62, z1 + 0.02, { tag: 'bookshelf' });
    for (let i = 0; i < 6; i++) {
      const b = makeBox(0.22, rand(0.25, 0.34), 0.06, x0 + 0.36, 0.86 + Math.floor(i / 3) * 0.27, z1 - 1.35 + (i % 3) * 0.16, new THREE.MeshStandardMaterial({ color: pick([0xb8544a, 0x3f6c9e, 0x4f8a5e, 0xd6b358]), roughness: 0.85 }));
      scene.add(b);
    }
  } else if (room.subject === 'english') {
    // 英语角单词卡
    for (let i = 0; i < 5; i++) {
      const t = makeTextTexture3D(['in', 'on', 'under', 'behind', 'next to'][i], { w: 256, h: 160, font: `700 86px ${CJK_SANS}`, color: '#294f70', bg: 'rgba(232,243,250,0.96)' });
      addSignPlane(t, 0.42, 0.26, x1 - 0.06, 2.75 - (i % 3) * 0.34, z0 + 1.3 + (i % 2) * 0.5, -Math.PI / 2, { transparent: false, alphaTest: 0.01, roughness: 0.8 });
    }
  } else if (room.subject === 'math') {
    // 几何模型
    const models = new THREE.Group();
    const wireMat = new THREE.MeshStandardMaterial({ color: 0x2f6b8f, roughness: 0.4, metalness: 0.2 });
    const tet = new THREE.Mesh(new THREE.TetrahedronGeometry(0.18), wireMat); tet.position.set(0, 0.16, 0); models.add(tet);
    const cube = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.24), new THREE.MeshStandardMaterial({ color: 0xe0b25a, roughness: 0.5 })); cube.position.set(0.35, 0.14, 0.25); cube.rotation.y = 0.5; models.add(cube);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.3, 16), new THREE.MeshStandardMaterial({ color: 0x986b8f, roughness: 0.55 })); cone.position.set(-0.3, 0.16, 0.35); models.add(cone);
    models.position.set(x0 + 0.92, 0.45, z1 - 1.0); scene.add(models);
    const table = makeBox(0.75, 0.45, 0.75, x0 + 1.05, 0.27, z1 - 1.0, MAT.woodLight); scene.add(table);
    addCollider(x0 + 0.68, x0 + 1.42, 0, 0.5, z1 - 1.38, z1 - 0.62, { tag: 'teacher-table' });
  } else if (room.subject === 'physics') {
    // 物理实验小推车
    const cart = new THREE.Group();
    const top = makeBox(1.1, 0.06, 0.55, 0, 0.86, 0, MAT.metalLight); cart.add(top);
    for (const x of [-0.48, 0.48]) for (const z of [-0.21, 0.21]) {
      const leg = makeBox(0.05, 0.8, 0.05, x, 0.42, z, MAT.metal); cart.add(leg);
    }
    const wheelMat = MAT.rubber;
    for (const x of [-0.43, 0.43]) for (const z of [-0.21, 0.21]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.05, 12), wheelMat); w.rotation.z = Math.PI / 2; w.position.set(x, 0.08, z); cart.add(w);
    }
    // 音叉 / 弹簧 / 小车
    const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.32, 8), MAT.metal); fork.position.set(-0.25, 1.05, 0); cart.add(fork);
    const spring = new THREE.Mesh(new THREE.TorusKnotGeometry(0.07, 0.018, 40, 6, 2, 5), MAT.metal); spring.position.set(0.12, 1.0, 0.1); spring.scale.set(0.8, 1.6, 0.8); cart.add(spring);
    const car = makeBox(0.22, 0.1, 0.14, 0.4, 0.94, -0.05, new THREE.MeshStandardMaterial({ color: 0xc84b39, roughness: 0.5 })); cart.add(car);
    cart.position.set(x0 + 0.82, 0.05, z0 + 1.55); scene.add(cart);
    addCollider(x0 + 0.16, x0 + 1.46, 0, 1.15, z0 + 1.16, z0 + 1.92, { tag: 'lab-cart' });
  }
}

/* ------------------------------ 吊扇 ------------------------------ */
function makeCeilingFan(x, y, z) {
  const g = new THREE.Group();
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.38, 8), MAT.metal); rod.position.y = 0.19; g.add(rod);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.14, 14), MAT.frameDark); hub.position.y = -0.1; g.add(hub);
  const bladeMat = new THREE.MeshStandardMaterial({ color: 0xdedbd0, roughness: 0.65 });
  for (let i = 0; i < 3; i++) {
    const blade = makeBox(0.92, 0.025, 0.16, 0.5, -0.15, 0, bladeMat);
    const holder = new THREE.Group(); holder.rotation.y = i * TAU / 3; holder.add(blade); g.add(holder);
  }
  g.position.set(x, y, z);
  scene.add(g);
  WORLD.fans.push({ group: g, speed: rand(1.4, 2.4), axis: 'y' });
}

/* ------------------------------ 入口与一层装配 ------------------------------ */
function buildFrontGround() {
  buildSouthGroundFacade();
  buildNorthGroundFacade();
  buildSideGroundFacade();
  buildFrontPartitions();
  buildFrontFloorsAndCeiling();
  buildHall();
  buildCorridor();
  for (const room of FRONT.rooms) buildClassroom(room);
}
