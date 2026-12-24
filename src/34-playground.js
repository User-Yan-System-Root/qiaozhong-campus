/* ==========================================================================
   34 — 校外操场：标准 400 米半圆式田径场 + 105×68 足球场 + 围网绿化 + 衰割
   ========================================================================== */
const PLAYGROUND = {
  trackC: 135, straightX: 42.195, laneR: 36.5, laneW: 1.22, laneCount: 8, trackW: 1.22 * 8,
  runR: 36.8, fieldL: 105, fieldW: 68,
  roadZ0: 66.5, roadZ1: 88.5, roadX: 7,
  fenceX: 92, fenceZ0: 84, fenceZ1: 186
};
function inPlaygroundArea(x, z) { return x > -PLAYGROUND.fenceX && x < PLAYGROUND.fenceX && z > PLAYGROUND.fenceZ0 && z < PLAYGROUND.fenceZ1; }

/** 半圆式跑道轮廓：两条 84.39m 直道 + 两个半径 r 的半圆弯道 */
function stadiumShape(rOuter, rInner) {
  const X = PLAYGROUND.straightX;
  const sh = new THREE.Shape();
  sh.moveTo(-X, -rOuter); sh.lineTo(X, -rOuter);
  sh.absarc(X, 0, rOuter, -Math.PI / 2, Math.PI / 2, false);
  sh.lineTo(-X, rOuter);
  sh.absarc(-X, 0, rOuter, Math.PI / 2, Math.PI * 1.5, false);
  sh.closePath();
  if (rInner !== undefined) {
    const h = new THREE.Path();
    h.moveTo(-X, -rInner); h.lineTo(X, -rInner);
    h.absarc(X, 0, rInner, -Math.PI / 2, Math.PI / 2, false);
    h.lineTo(-X, rInner);
    h.absarc(-X, 0, rInner, Math.PI / 2, Math.PI * 1.5, false);
    h.closePath();
    sh.holes.push(h);
  }
  return sh;
}
function addStadiumMesh(rOuter, rInner, y, mat, segs = 64, shadow = true) {
  const geo = new THREE.ShapeGeometry(stadiumShape(rOuter, rInner), segs);
  geo.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(geo, mat);
  m.position.set(0, y, PLAYGROUND.trackC);
  m.receiveShadow = shadow; scene.add(m);
  return m;
}

/** 第 1 道跑圈路径（弯道半径 36.8m，直道 84.39m；s 为沿跑道跑过的距离） */
function trackPathPoint(s) {
  const X = PLAYGROUND.straightX, R = PLAYGROUND.runR, C = PLAYGROUND.trackC;
  const L = X * 2, arc = Math.PI * R, P = 2 * L + 2 * arc;
  s = ((s % P) + P) % P;
  if (s < L) { const t = s / L; return { x: X - t * 2 * X, z: C - R, dx: -1, dz: 0 }; }
  s -= L;
  // 左弯：从上方 (-X, C-R) 沿左侧外弧绕到下方 (-X, C+R)，必须向左鼓出
  if (s < arc) { const a = -Math.PI / 2 - (s / arc) * Math.PI; return { x: -X + Math.cos(a) * R, z: C + Math.sin(a) * R, dx: Math.sin(a), dz: -Math.cos(a) }; }
  s -= arc;
  if (s < L) { const t = s / L; return { x: -X + t * 2 * X, z: C + R, dx: 1, dz: 0 }; }
  s -= L;
  const a = Math.PI / 2 - (s / arc) * Math.PI;
  return { x: X + Math.cos(a) * R, z: C + Math.sin(a) * R, dx: Math.sin(a), dz: -Math.cos(a) };
}

/* ------------------------------ 贴图：天然草坪、围网 ------------------------------ */
function makePitchTexture() {
  const W = 1024, H = 664, { c, x } = makeCanvas(W, H);
  x.fillStyle = '#3d7835'; x.fillRect(0, 0, W, H);
  const bands = 10;
  for (let i = 0; i < bands; i++) { x.fillStyle = i % 2 ? '#4a8a40' : '#3a7232'; x.fillRect(Math.floor(i * W / bands), 0, Math.ceil(W / bands) + 1, H); }
  const rnd = makeRNG(90210);
  // 自然草叶/光影噪点，弱化条纹生硬边缘
  for (let i = 0; i < 14000; i++) {
    x.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.045)';
    const w = 2 + rnd() * 11, h = 1 + rnd() * 2.5;
    x.fillRect(rnd() * W, rnd() * H, w, h);
  }
  for (let i = 0; i < 40; i++) {
    // 条纹交界处做一点毛边过渡
    const bx = i * W / bands + (rnd() - 0.5) * 10;
    x.strokeStyle = 'rgba(70,120,58,0.18)'; x.lineWidth = 2 + rnd() * 4;
    x.beginPath(); x.moveTo(bx, 0); for (let yy = 0; yy <= H; yy += 40) x.lineTo(bx + Math.sin(yy * 0.05 + i) * 4, yy); x.stroke();
  }
  const u = px => (px / PLAYGROUND.fieldL + 0.5) * W, v = pz => (pz / PLAYGROUND.fieldW + 0.5) * H;
  const wear = (px, pz, rx, rz, alpha, col = '#b7a56b') => {
    x.save(); x.globalAlpha = alpha; x.fillStyle = col;
    x.beginPath(); x.ellipse(u(px), v(pz), rx * W / PLAYGROUND.fieldL, rz * H / PLAYGROUND.fieldW, 0, 0, Math.PI * 2); x.fill(); x.restore();
  };
  wear(0, 0, 5.2, 5.2, 0.24);                    // 中圈开球点
  wear(41.5, 0, 2.4, 2.4, 0.34); wear(-41.5, 0, 2.4, 2.4, 0.34); // 罚球点
  wear(50.5, 0, 2.2, 8.5, 0.26); wear(-50.5, 0, 2.2, 8.5, 0.26); // 球门区正面
  wear(0, -34, 7, 1.1, 0.16); wear(0, 34, 7, 1.1, 0.16);         // 边线外侧踩踏
  // 碎草屑、落叶
  for (let i = 0; i < 280; i++) { x.fillStyle = rnd() < 0.55 ? 'rgba(212,200,134,0.55)' : 'rgba(118,86,44,0.5)'; x.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 3, 1 + rnd() * 2); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function makeFenceMeshTexture() {
  const S = 64, { c, x } = makeCanvas(S, S);
  x.clearRect(0, 0, S, S);
  x.strokeStyle = 'rgba(215,222,226,0.9)'; x.lineWidth = 2;
  for (let i = 0; i <= 4; i++) { const p = i * S / 4; x.beginPath(); x.moveTo(p, 0); x.lineTo(p, S); x.stroke(); x.beginPath(); x.moveTo(0, p); x.lineTo(S, p); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
}

/* @SHUAIGE */
function shuaigeFrontTexture() {
  const { c, x } = makeCanvas(384, 192);
  x.clearRect(0, 0, 384, 192);
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
  x.font = `900 108px ${CJK_SANS}`;
  x.lineWidth = 16; x.strokeStyle = '#ffffff'; x.strokeText('衰割', 192, 96);
  x.fillStyle = '#17335f'; x.fillText('衰割', 192, 96);
  x.lineWidth = 3; x.strokeStyle = 'rgba(255,255,255,0.7)'; x.strokeText('衰割', 192, 96);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function shuaigeBackTexture() {
  const { c, x } = makeCanvas(512, 320);
  x.clearRect(0, 0, 512, 320);
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
  x.font = '900 82px "Arial Black", Impact, sans-serif';
  x.lineWidth = 12; x.strokeStyle = '#122033'; x.strokeText('SomeBody', 256, 76);
  x.fillStyle = '#f4e7c9'; x.fillText('SomeBody', 256, 76);
  x.font = `800 56px ${CJK_SANS}`;
  x.lineWidth = 10; x.strokeStyle = '#122033'; x.strokeText('夜行肥仔9527', 256, 238);
  x.fillStyle = '#f4e7c9'; x.fillText('夜行肥仔9527', 256, 238);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function buildShuaige() {
  const root = new THREE.Group();
  const M = (hex, rough = 0.85) => new THREE.MeshStandardMaterial({ color: hex, roughness: rough });
  const skin = M(0xe8b98f, 0.7), shirt = M(0x2f6f5f, 0.9), shorts = M(0x24313a, 0.92), hair = M(0x14100e, 0.92), shoe = M(0xf2f2ea, 0.7);
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.175, 0.56, 10), shirt); torso.position.y = 1.08; root.add(torso);
  const hips = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.155, 0.17, 10), shorts); hips.position.y = 0.78; root.add(hips);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.1, 8), skin); neck.position.y = 1.41; root.add(neck);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.145, 12, 10), skin); head.position.y = 1.53; root.add(head);
  const hairM = new THREE.Mesh(new THREE.SphereGeometry(0.153, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.6), hair); hairM.position.y = 1.565; root.add(hairM);
  // 手臂（肩关节 pivot）
  const armL = new THREE.Group(); armL.position.set(-0.235, 1.32, 0); root.add(armL);
  const armR = new THREE.Group(); armR.position.set(0.235, 1.32, 0); root.add(armR);
  for (const [g, s] of [[armL, -1], [armR, 1]]) {
    const a = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.45, 4, 8), skin); a.position.y = -0.255; g.add(a);
    const h = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), skin); h.position.y = -0.53; g.add(h);
    g.rotation.z = s * -0.08;
  }
  // 腿（髋关节 pivot）
  const legL = new THREE.Group(); legL.position.set(-0.095, 0.74, 0); root.add(legL);
  const legR = new THREE.Group(); legR.position.set(0.095, 0.74, 0); root.add(legR);
  for (const g of [legL, legR]) {
    const th = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.25, 4, 8), shorts); th.position.y = -0.16; g.add(th);
    const ca = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.28, 4, 8), skin); ca.position.y = -0.45; g.add(ca);
    const sh = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.085, 0.26), shoe); sh.position.set(0, -0.67, -0.03); g.add(sh);
  }
  root.scale.setScalar(1.05);
  root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; } });
  const front = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.22), new THREE.MeshBasicMaterial({ map: shuaigeFrontTexture(), transparent: true, depthWrite: false }));
  front.position.set(0, 1.17, -0.19); front.rotation.y = Math.PI; front.renderOrder = 2; front.castShadow = false; root.add(front);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.39), new THREE.MeshBasicMaterial({ map: shuaigeBackTexture(), transparent: true, depthWrite: false }));
  back.position.set(0, 1.11, 0.19); back.renderOrder = 2; back.castShadow = false; root.add(back);
  root.userData = { armL, armR, legL, legR, torso, head, baseY: 0.031 };
  const p0 = trackPathPoint(PLAYGROUND.straightX);
  root.position.set(p0.x, 0.031, p0.z);
  root.rotation.y = Math.atan2(-p0.dx, -p0.dz);
  scene.add(root);
  const creature = registerCreature({ group: root, kind: 'runner', name: '衰割', hp: 20, maxHp: 20, height: 1.8, radius: 0.4, hideTarget: null });
  creature.home = { x: p0.x, y: 0.031, z: p0.z };
  creature.attackT = 0; creature.attackType = 'punch'; creature.nextAttack = 'kick';
  WORLD.shuaige = { group: root, creature, runS: PLAYGROUND.straightX, phase: 0 };
}
/* @/SHUAIGE */

function buildPlayground() {
  const C = PLAYGROUND.trackC;
  // 草地基底（校园草地方块 z<=83 之外，高于远景草地 4cm）
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(196, 106), new THREE.MeshStandardMaterial({ color: 0x4b7a3d, roughness: 0.98 }));
  grass.rotation.x = -Math.PI / 2; grass.position.set(0, 0.02, 136); grass.receiveShadow = true; scene.add(grass);
  // 校门到操场的沥青路 + 白色标线
  const road = new THREE.Mesh(new THREE.PlaneGeometry(15.2, 22.5), new THREE.MeshStandardMaterial({ color: 0x56595d, roughness: 0.96 }));
  road.rotation.x = -Math.PI / 2; road.position.set(0, 0.05, 77.75); road.receiveShadow = true; scene.add(road);
  const whiteMat = new THREE.MeshBasicMaterial({ color: 0xf2efe2 });
  for (let z = 68; z <= 82; z += 3.2) { const d = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.012, 1.4), whiteMat); d.position.set(0, 0.065, z); scene.add(d); }

  // 环形塑胶跑道（8 条 × 1.22m，内沿半径 36.5m，直道 84.39m）
  const trackMat = new THREE.MeshStandardMaterial({ color: 0xb64a30, roughness: 0.92 });
  addStadiumMesh(PLAYGROUND.laneR + PLAYGROUND.trackW, PLAYGROUND.laneR, 0.06, trackMat, 72);
  // 内场天然草坪（整块半圆内场）
  addStadiumMesh(PLAYGROUND.laneR, undefined, 0.05, new THREE.MeshStandardMaterial({ color: 0x3f7a3a, roughness: 0.98 }), 64);
  // 排水土沟 + 砂石过渡带 + 白色路缘石（约 6cm 高）
  addStadiumMesh(36.32, 35.82, 0.066, new THREE.MeshStandardMaterial({ color: 0x7e7059, roughness: 1 }), 48);
  {
    const sh = stadiumShape(36.5, 36.32);
    const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.065, bevelEnabled: false, curveSegments: 48 });
    geo.rotateX(-Math.PI / 2);
    const curb = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xf0efe6, roughness: 0.82 }));
    curb.position.set(0, 0.06, C); curb.receiveShadow = true; scene.add(curb);
  }
  // 9 条白色分道线：r = 36.5 + k×1.22
  for (let k = 0; k <= 8; k++) {
    const r = PLAYGROUND.laneR + k * PLAYGROUND.laneW;
    addStadiumMesh(r + 0.03, Math.max(36.0, r - 0.03), 0.105, whiteMat, 72, false);
  }
  // 起终点线、接力区标线（上直道）
  const topZ = C - (PLAYGROUND.laneR + PLAYGROUND.trackW / 2);
  const addTrackBar = (x, w) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.012, PLAYGROUND.trackW), whiteMat); m.position.set(x, 0.108, topZ); scene.add(m); };
  addTrackBar(0, 0.10); addTrackBar(42.1, 0.10); addTrackBar(-42.1, 0.10);
  for (const rx of [-21, -19, -17, 17, 19, 21]) addTrackBar(rx, 0.06);

  // 中央 105×68 足球场：天然草坪 + 修剪条纹 + 磨损
  const pitch = new THREE.Mesh(new THREE.PlaneGeometry(PLAYGROUND.fieldL, PLAYGROUND.fieldW), new THREE.MeshStandardMaterial({ map: makePitchTexture(), roughness: 0.96 }));
  pitch.rotation.x = -Math.PI / 2; pitch.position.set(0, 0.075, C); pitch.receiveShadow = true; scene.add(pitch);
  // 足球场白色标线
  const addLine = (x, z, w, d) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.012, d), whiteMat); m.position.set(x, 0.092, C + z); scene.add(m); };
  addLine(0, -34, 105, 0.12); addLine(0, 34, 105, 0.12);
  addLine(-52.5, 0, 0.12, 68); addLine(52.5, 0, 0.12, 68);
  addLine(0, 0, 0.12, 68);
  for (const sx of [-1, 1]) {
    addLine(sx * 36, 0, 0.12, 40.32);
    addLine(sx * (52.5 + 36) / 2, -20.16, 16.5, 0.12);
    addLine(sx * (52.5 + 36) / 2, 20.16, 16.5, 0.12);
    addLine(sx * 47, 0, 0.12, 18.32);
    addLine(sx * (52.5 + 47) / 2, -9.16, 5.5, 0.12);
    addLine(sx * (52.5 + 47) / 2, 9.16, 5.5, 0.12);
  }
  const addFlatRing = (r, w, x, z, thetaStart = 0, thetaLen = Math.PI * 2) => {
    const g = new THREE.RingGeometry(Math.max(0.01, r - w / 2), r + w / 2, 64, 1, thetaStart, thetaLen);
    g.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(g, whiteMat); m.position.set(x, 0.095, C + z); scene.add(m);
  };
  addFlatRing(9.15, 0.12, 0, 0);
  addFlatRing(9.15, 0.12, 41.5, 0, Math.PI - 0.927, 1.854);
  addFlatRing(9.15, 0.12, -41.5, 0, -0.927, 1.854);
  const addSpot = (x, z, r) => { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 16), whiteMat); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.097, C + z); scene.add(m); };
  addSpot(0, 0, 0.17); addSpot(41.5, 0, 0.15); addSpot(-41.5, 0, 0.15);

  // 南北两端球门（宽 7.32m，高 2.44m，白色圆柱门柱 + 网兜）
  const goalMat = new THREE.MeshStandardMaterial({ color: 0xf4f4ee, roughness: 0.45, metalness: 0.15 });
  const netTex = makeFenceMeshTexture(); netTex.repeat.set(6, 2); netTex.needsUpdate = true;
  const netMat = new THREE.MeshBasicMaterial({ map: netTex, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false });
  for (const sx of [-1, 1]) {
    const gx = sx * 52.5;
    const postGeo = new THREE.CylinderGeometry(0.065, 0.065, 2.44, 10);
    for (const zz of [-3.66, 3.66]) { const post = new THREE.Mesh(postGeo, goalMat); post.position.set(gx, 0.075 + 1.22, C + zz); post.castShadow = true; scene.add(post); }
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 7.32, 10), goalMat); bar.rotation.x = Math.PI / 2; bar.position.set(gx, 0.075 + 2.44, C); bar.castShadow = true; scene.add(bar);
    // 网兜（后网 + 两个侧网）
    const back = new THREE.Mesh(new THREE.PlaneGeometry(7.32, 2.44), netMat); back.rotation.y = Math.PI / 2; back.position.set(gx + sx * 1.45, 0.075 + 1.22, C); back.renderOrder = 1; scene.add(back);
    for (const zz of [-3.66, 3.66]) {
      const side = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 2.44), netMat);
      side.position.set(gx + sx * 0.725, 0.075 + 1.22, C + zz); side.renderOrder = 1; scene.add(side);
    }
  }

  // 路两侧护栏（可攀爬）
  const railMat = new THREE.MeshStandardMaterial({ color: 0x97a0a5, roughness: 0.5, metalness: 0.35 });
  for (const side of [-1, 1]) {
    const rx = side * 7;
    for (let z = 67; z <= 88; z += 3) { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 1.08, 8), railMat); post.position.set(rx, 0.54, z); post.castShadow = true; scene.add(post); }
    for (const yy of [0.62, 1.04]) { const bar = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 21.4), railMat); bar.position.set(rx, yy, 77.5); bar.castShadow = true; scene.add(bar); }
    addCollider(rx - 0.12, rx + 0.12, 0, 1.12, 66.8, 88.4, { climbable: true, tag: 'rail' });
  }
  /* @SHUAIGE */
  buildShuaige();
  /* @/SHUAIGE */

  // 操场外围连续金属网状围栏（约 2.6m 高，内侧混凝土压顶/排水压边）
  const FX = PLAYGROUND.fenceX, FZ0 = PLAYGROUND.fenceZ0, FZ1 = PLAYGROUND.fenceZ1, GAP = 7.6;
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0xbdbab0, roughness: 0.9 });
  const meshTexBase = makeFenceMeshTexture();
  const addFenceRun = (x0, z0, x1, z1) => {
    const len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.ceil(len / 3.4));
    const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
    for (let i = 0; i <= n; i++) {
      const t = i / n, px = x0 + (x1 - x0) * t, pz = z0 + (z1 - z0) * t;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 2.6, 8), railMat); post.position.set(px, 1.3, pz); post.castShadow = true; scene.add(post);
    }
    for (const yy of [0.35, 2.5]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(Math.max(0.07, Math.abs(x1 - x0)), 0.07, Math.max(0.07, Math.abs(z1 - z0))), railMat);
      bar.position.set(mx, yy, mz); scene.add(bar);
    }
    const base = new THREE.Mesh(new THREE.BoxGeometry(Math.max(0.24, Math.abs(x1 - x0)), 0.22, Math.max(0.24, Math.abs(z1 - z0))), concreteMat);
    base.position.set(mx, 0.11, mz); base.receiveShadow = true; scene.add(base);
    const tex = meshTexBase.clone(); tex.needsUpdate = true; tex.repeat.set(Math.max(1, len / 0.65), 2.1 / 0.65);
    const mMesh = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.82, side: THREE.DoubleSide, depthWrite: false });
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(len, 2.1), mMesh);
    if (Math.abs(x1 - x0) >= Math.abs(z1 - z0)) panel.position.set(mx, 1.35, mz);
    else { panel.rotation.y = Math.PI / 2; panel.position.set(mx, 1.35, mz); }
    panel.renderOrder = 1; scene.add(panel);
    addCollider(Math.min(x0, x1) - 0.12, Math.max(x0, x1) + 0.12, 0, 2.6, Math.min(z0, z1) - 0.12, Math.max(z0, z1) + 0.12, { climbable: true, tag: 'fence' });
  };
  addFenceRun(-FX, FZ0, -GAP, FZ0); addFenceRun(GAP, FZ0, FX, FZ0);
  addFenceRun(FX, FZ0, FX, FZ1); addFenceRun(FX, FZ1, -FX, FZ1); addFenceRun(-FX, FZ1, -FX, FZ0);

  // 围网外行道树与灌木（4–6m 高）
  const trunkGeo = new THREE.CylinderGeometry(0.14, 0.22, 1, 7);
  const leafGeo = new THREE.SphereGeometry(1, 8, 6);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b5137, roughness: 0.95 });
  const leafMats = [0x4d8a46, 0x3e7a3c, 0x5a9a50].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.95 }));
  const addTree = (x, z, h, r) => {
    const tr = new THREE.Mesh(trunkGeo, trunkMat); tr.scale.set(1, h * 0.45, 1); tr.position.set(x, h * 0.225, z); tr.castShadow = true; scene.add(tr);
    for (let i = 0; i < 2; i++) {
      const lm = new THREE.Mesh(leafGeo, leafMats[(i + Math.abs(Math.round(x + z))) % leafMats.length]);
      lm.position.set(x + (i ? 0.45 : -0.35), h * 0.72 + i * h * 0.13, z + (i ? -0.25 : 0.3));
      lm.scale.set(r * (1 - i * 0.18), r * (0.9 - i * 0.12), r * (1 - i * 0.18)); lm.castShadow = true; scene.add(lm);
    }
  };
  for (let z = 92; z <= 178; z += 14) {
    const h1 = 4.9 + (z % 3) * 0.35, h2 = 4.6 + (z % 4) * 0.3;
    addTree(-97, z, h1, 1.7); addTree(97, z, h2, 1.65);
  }
  for (let x = -78; x <= 78; x += 18) {
    if (Math.abs(x) < 12) continue;
    addTree(x, 190, 5.1, 1.7); addTree(x, 80, 4.7, 1.55);
  }
  const shrubGeo = new THREE.SphereGeometry(0.55, 8, 6);
  const shrubMat = new THREE.MeshStandardMaterial({ color: 0x3f7a3a, roughness: 0.96 });
  for (let z = 90; z <= 180; z += 6) { for (const sx of [-1, 1]) { const s = new THREE.Mesh(shrubGeo, shrubMat); s.position.set(sx * 93.8, 0.32, z); s.scale.set(1.1, 0.7, 1.1); s.castShadow = true; scene.add(s); } }
  for (let x = -84; x <= 84; x += 8) { if (Math.abs(x) < 10) continue; for (const zz of [85.8, 184.2]) { const s = new THREE.Mesh(shrubGeo, shrubMat); s.position.set(x, 0.32, zz); s.scale.set(1.05, 0.65, 1.05); s.castShadow = true; scene.add(s); } }

  WORLD.playground = { trackC: C, x0: -FX, x1: FX, z0: FZ0, z1: FZ1 };
}

function updatePlayground(dt, t) {
  /* @SHUAIGE */
  const sg = WORLD.shuaige; if (!sg || !sg.creature || !sg.creature.alive) return;
  const c = sg.creature, g = sg.group, u = g.userData, base = u.baseY;
  // 用真实位移求速度：跑步步频与摆幅跟着速度走，停下来就不会继续凭空跑动
  const px = sg.lastX === undefined ? g.position.x : sg.lastX, pz = sg.lastZ === undefined ? g.position.z : sg.lastZ;
  const moved = Math.hypot(g.position.x - px, g.position.z - pz);
  sg.lastX = g.position.x; sg.lastZ = g.position.z;
  const speed = moved / Math.max(dt, 0.0001);
  const attacking = c.pvpAngry && c.attackT > 0;
  if (!c.pvpAngry) {
    sg.runS += dt * 4.6;
    const p = trackPathPoint(sg.runS);
    g.position.set(p.x, base, p.z);
    g.rotation.y = Math.atan2(-p.dx, -p.dz);
    sg.phase = (sg.phase || 0) + dt * 4.6 * 2.35;
    const sw = Math.sin(sg.phase);
    u.legL.rotation.x = sw * 0.95; u.legR.rotation.x = -sw * 0.95;
    u.armL.rotation.x = -sw * 0.85; u.armR.rotation.x = sw * 0.85;
    g.position.y = base + Math.abs(Math.sin(sg.phase)) * 0.055;
  } else if (attacking) {
    c.attackT = Math.max(0, c.attackT - dt);
    const dur = c.attackDur || 0.36;
    const sw = Math.sin(clamp(1 - c.attackT / dur, 0, 1) * Math.PI);
    // 默认收腿收手，再按攻击方式摆动作
    u.legL.rotation.x = 0.08 * sw; u.legR.rotation.x = -0.08 * sw;
    u.armL.rotation.x = 0.15 * sw; u.armR.rotation.x = -0.15 * sw;
    u.armL.rotation.z = 0.08; u.armR.rotation.z = -0.08;
    u.armL.scale.y = 1; u.armR.scale.y = 1; u.torso.rotation.x = 0;
    if (c.attackType === 'kick') {
      u.legR.rotation.x = -sw * 1.45; u.legL.rotation.x = sw * 0.25;
      u.armL.rotation.x = -sw * 0.6; u.armR.rotation.x = sw * 0.9;
    } else if (c.attackType === 'elbow') {
      // 手肘顶出去把墙/围栏肘开一个洞
      u.armR.rotation.x = -sw * 1.25; u.armR.rotation.z = -0.08 - sw * 0.7; u.armR.scale.y = 1 + sw * 0.25;
      u.armL.rotation.x = sw * 0.45; u.torso.rotation.x = sw * 0.22;
      u.legL.rotation.x = sw * 0.3; u.legR.rotation.x = -sw * 0.8;
    } else if (c.attackType === 'reach') {
      // 高度差很远时把手臂夸张地伸出去
      u.armR.rotation.x = -sw * 1.65; u.armR.scale.y = 1 + sw * 2.8;
      u.armL.rotation.x = sw * 0.35; u.torso.rotation.x = -sw * 0.12;
      u.legL.rotation.x = sw * 0.2; u.legR.rotation.x = -sw * 0.35;
    } else {
      u.armR.rotation.x = -sw * 1.9; u.armL.rotation.x = sw * 0.5;
      u.legL.rotation.x = sw * 0.2; u.legR.rotation.x = -sw * 0.2;
    }
    g.position.y = base;
  } else {
    const amp = Math.min(1, speed / 4.6);
    const freq = speed > 0.08 ? Math.max(2.2, speed * 2.6) : 0;
    sg.phase = (sg.phase || 0) + dt * freq;
    const sw = Math.sin(sg.phase) * 0.9 * amp;
    u.legL.rotation.x = sw; u.legR.rotation.x = -sw;
    u.armL.rotation.x = -sw * 0.85; u.armR.rotation.x = sw * 0.85;
    if (amp < 0.12) {
      u.armL.rotation.x = -0.05 + Math.sin(t * 1.5) * 0.025;
      u.armR.rotation.x = 0.05 - Math.sin(t * 1.5) * 0.025;
    }
    u.armL.rotation.z = 0.08; u.armR.rotation.z = -0.08;
    u.armL.scale.y = 1; u.armR.scale.y = 1; u.torso.rotation.x = 0;
    g.position.y = base + Math.abs(Math.sin(sg.phase)) * 0.04 * amp;
  }
  if (!attacking) { u.armL.scale.y = 1; u.armR.scale.y = 1; u.torso.rotation.x = 0; u.armL.rotation.z = 0.08; u.armR.rotation.z = -0.08; }
  /* @/SHUAIGE */
}
