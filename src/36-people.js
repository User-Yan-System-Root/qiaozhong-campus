/* ==========================================================================
   36 — 人物：就座的同学、校园里散步的同学
   ========================================================================== */
function hashString(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

function makeMesh(geo, mat, x, y, z) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); return m; }

/** 坐在课桌前的同学：用顶点色合并成 2 个网格（身体 + 可转头的头），
 *  比原来 20 个独立网格少 90% 的 draw call，也大幅减少顶点数。 */
function addSeatedStudent(x, z, seed = 'student', accent = 0x2d5a9e) {
  const r = makeRNG(hashString(String(seed)) || 1);
  const shirt = 0xf3f5f2, skin = 0xf0c9a8, hair = 0x1e1b19, pants = 0x273245, shoe = 0xe9e9e4;
  const trim = new THREE.Color(accent).lerp(new THREE.Color(0x20375e), 0.5).getHex();
  const g = new THREE.Group();

  const bp = [];
  figPart(bp, FIG_GEO_LO.cyl, shirt, 0.1, 0.84, 0, 0.18, 0.54, 0.13, 0, 0, -0.14);
  figPart(bp, FIG_GEO_LO.cyl, trim, 0.075, 0.61, 0, 0.19, 0.08, 0.14, 0, 0, -0.14);
  figPart(bp, FIG_GEO_LO.box, trim, 0.153, 0.88, 0, 0.03, 0.42, 0.055, 0, 0, 0.08);
  for (const s of [-1, 1]) {
    figPart(bp, FIG_GEO_LO.cap, shirt, 0.04, 0.97, s * 0.2, 0.045, 0.21, 0.045);
    figPart(bp, FIG_GEO_LO.cap, shirt, -0.11, 0.83, s * 0.2, 0.039, 0.25, 0.039, 0, 0, Math.PI / 2);
    figPart(bp, FIG_GEO_LO.sph, skin, -0.26, 0.83, s * 0.2, 0.05, 0.04, 0.05);
    figPart(bp, FIG_GEO_LO.cap, pants, -0.17, 0.5, s * 0.11, 0.065, 0.3, 0.065, 0, 0, Math.PI / 2);
    figPart(bp, FIG_GEO_LO.cap, pants, -0.36, 0.25, s * 0.11, 0.055, 0.34, 0.055);
    figPart(bp, FIG_GEO_LO.box, shoe, -0.42, 0.035, s * 0.11, 0.22, 0.08, 0.13);
  }
  const body = figureMesh(bp, 'seated-body');
  g.add(body);

  const hp = [];
  figPart(hp, FIG_GEO_LO.sph, skin, 0, 0, 0, 0.145, 0.154, 0.136);
  figPart(hp, FIG_GEO_LO.hair, hair, 0.015, 0.02, 0, 0.156, 0.156, 0.156, -0.18, 0, 0);
  figPart(hp, FIG_GEO_LO.box, hair, -0.105, 0.075, 0, 0.14, 0.055, 0.22, 0, 0, 0.1);
  figPart(hp, FIG_GEO_LO.sph, hair, 0.085, 0.005, 0, 0.095, 0.14, 0.132);   // 后脑勺头发（背后看不会露出皮肤）
  if (r() > 0.55) {
    figPart(hp, FIG_GEO_LO.cap, hair, 0.18, -0.02, 0.05, 0.045, 0.18, 0.045, 0, 0, -0.45);
    figPart(hp, FIG_GEO_LO.box, trim, 0.14, 0.08, 0.05, 0.06, 0.045, 0.06);
  }
  for (const s of [-1, 1]) figPart(hp, FIG_GEO_LO.sph, skin, 0, -0.005, s * 0.14, 0.028, 0.03, 0.022);
  const head = new THREE.Group();
  head.position.set(0.05, 1.27, 0);
  head.add(figureMesh(hp, 'seated-head'));
  g.add(head);

  g.position.set(x, 0.05, z);
  g.rotation.y = 0;
  scene.add(g);
  WORLD.seated = WORLD.seated || [];
  WORLD.seated.push({ group: g, head, phase: r() * TAU, baseY: 1.27 });
  if (typeof registerCreature === 'function') {
    registerCreature({ group: g, kind: 'seated', name: '同学', height: 1.5, radius: 0.36, home: { x: g.position.x, y: g.position.y, z: g.position.z } });
  }
  return g;
}

/** 站立人物（面向 -z），用于散步；身体/头/背包各合并成 1 个网格，四肢各 1 个，
 *  这样每名同学只有 7 个网格（原来 22 个），四肢仍可单独摆动。 */
function makePerson(accent = 0x2d5a9e, opts = {}) {
  const g = new THREE.Group();
  const trim = accent;
  const shirt = 0xf3f5f2, skin = 0xf0c9a8, hair = 0x1e1b19, pants = 0x273245, shoe = 0xecece6;

  // 躯干 + 领边 + 拉链
  const bp = [];
  figPart(bp, FIG_GEO_LO.cyl, shirt, 0, 1.09, 0, 0.18, 0.52, 0.13);
  figPart(bp, FIG_GEO_LO.cyl, trim, 0, 0.86, 0, 0.19, 0.08, 0.14);
  figPart(bp, FIG_GEO_LO.box, trim, 0, 1.08, -0.146, 0.03, 0.38, 0.02);
  g.add(figureMesh(bp, 'walker-body'));

  // 头
  const hp = [];
  figPart(hp, FIG_GEO_LO.sph, skin, 0, 0, 0, 0.145, 0.154, 0.136);
  figPart(hp, FIG_GEO_LO.hair, hair, 0, 0.02, 0, 0.155, 0.155, 0.155, -0.16, 0, 0);
  figPart(hp, FIG_GEO_LO.box, hair, 0, 0.075, -0.1, 0.22, 0.055, 0.12, -0.1, 0, 0);
  if (opts.ponytail) figPart(hp, FIG_GEO_LO.cap, hair, 0.04, -0.02, 0.18, 0.045, 0.18, 0.045, 0.45, 0, 0);
  const head = new THREE.Group();
  head.position.y = 1.53;
  head.add(figureMesh(hp, 'walker-head'));
  g.add(head);

  // 腿（可摆动）
  const legs = [];
  for (const s of [-1, 1]) {
    const leg = new THREE.Group();
    const lp = [];
    figPart(lp, FIG_GEO_LO.cap, pants, 0, -0.19, 0, 0.065, 0.32, 0.065);
    figPart(lp, FIG_GEO_LO.cap, pants, 0, -0.57, 0, 0.055, 0.32, 0.055);
    figPart(lp, FIG_GEO_LO.box, shoe, 0, -0.78, -0.04, 0.13, 0.075, 0.23);
    const legMesh = figureMesh(lp, 'walker-leg');
    legMesh.castShadow = false;
    leg.add(legMesh);
    leg.position.set(s * 0.105, 0.82, 0);
    g.add(leg); legs.push(leg);
  }
  // 手臂
  const arms = [];
  for (const s of [-1, 1]) {
    const arm = new THREE.Group();
    const ap = [];
    figPart(ap, FIG_GEO_LO.cap, shirt, 0, -0.17, 0, 0.047, 0.26, 0.047);
    figPart(ap, FIG_GEO_LO.cap, shirt, 0, -0.45, 0, 0.041, 0.24, 0.041);
    figPart(ap, FIG_GEO_LO.sph, skin, 0, -0.6, 0, 0.048, 0.054, 0.048);
    const armMesh = figureMesh(ap, 'walker-arm');
    armMesh.castShadow = false;
    arm.add(armMesh);
    arm.position.set(s * 0.205, 1.33, 0);
    g.add(arm); arms.push(arm);
  }
  // 书包
  if (opts.backpack !== false) {
    const bagCol = opts.bagColor || 0x3c5c77;
    const gp = [];
    figPart(gp, FIG_GEO_LO.box, bagCol, 0, 1.12, 0.19, 0.28, 0.36, 0.16);
    figPart(gp, FIG_GEO_LO.box, bagCol, 0, 1.05, 0.28, 0.2, 0.16, 0.06);
    for (const s of [-1, 1]) figPart(gp, FIG_GEO_LO.box, bagCol, s * 0.12, 1.15, -0.15, 0.035, 0.38, 0.035, 0.1, 0, 0);
    g.add(figureMesh(gp, 'walker-bag'));
  }
  g.userData = { legs, arms, head, phase: opts.phase || 0, kind: 'person' };
  return g;
}

function updateWalkers(dt, t) {
  if (!WORLD.walkers) return;
  for (const w of WORLD.walkers) {
    if (!w.group.visible) continue;
    // PVP 中被玩家招惹（或已倒下）的同学不再走固定路线，由 updatePvpFighters 接管接近与攻击
    if (w.creature && (w.creature.pvpAngry || !w.creature.alive)) continue;
    // 路径推进
    w.t = (w.t || 0) + (w.pingpong ? 1 : 1) * dt;
    let x, z, faceX, faceZ;
    if (w.type === 'ring') {
      const a = (w.phase || 0) + t * w.speed;
      x = w.cx + Math.cos(a) * w.rx; z = w.cz + Math.sin(a) * w.rz;
      faceX = -Math.sin(a) * w.rx; faceZ = Math.cos(a) * w.rz;
    } else {
      // 沿折线路径往返
      const total = w.totalLen;
      let dist = (w.phase * total + t * w.speed) % (total * 2);
      const dir = dist > total ? -1 : 1;
      if (dir < 0) dist = total * 2 - dist;
      let acc = 0, idx = 0;
      for (; idx < w.segs.length; idx++) { if (acc + w.segs[idx].len >= dist) break; acc += w.segs[idx].len; }
      const seg = w.segs[Math.min(idx, w.segs.length - 1)];
      const s = (dist - acc) / seg.len;
      x = lerp(seg.x1, seg.x2, s); z = lerp(seg.z1, seg.z2, s);
      faceX = (seg.x2 - seg.x1) * dir; faceZ = (seg.z2 - seg.z1) * dir;
    }
    // 被击退时的短暂位移
    let kx = 0, kz = 0;
    if (w.knock) {
      w.knock.t -= dt;
      if (w.knock.t <= 0) w.knock = null;
      else { const k = Math.max(0, w.knock.t / 0.28); kx = w.knock.x * k; kz = w.knock.z * k; }
    }
    w.group.position.set(x + kx, 0.04, z + kz);
    w.group.rotation.y = Math.atan2(-faceX, -faceZ);
    const ud = w.group.userData;
    const swing = Math.sin(t * w.stepRate + (w.phaseOffset || 0));
    ud.legs[0].rotation.x = swing * 0.52;
    ud.legs[1].rotation.x = -swing * 0.52;
    ud.arms[0].rotation.x = -swing * 0.35;
    ud.arms[1].rotation.x = swing * 0.35 + 0.08;
    w.group.position.y = 0.04 + Math.abs(Math.sin(t * w.stepRate)) * 0.025;
  }
}

function buildPeople() {
  // 散步的同学（不参与碰撞，避免阻挡玩家）
  const p1 = makePerson(0x2d5a9e, { banColor: 0x3c5c77, seed: 'p1', ponytail: true, phase: 0.2 });
  scene.add(p1);
  WORLD.walkers = WORLD.walkers || [];
  WORLD.walkers.push({ group: p1, type: 'ring', cx: 0, cz: 41, rx: 4.55, rz: 4.55, phase: 0.3, speed: 0.34, stepRate: 5.4, phaseOffset: 0 });
  const p2 = makePerson(0x3f7a5f, { bagColor: 0x7a4c3c, seed: 'p2', phase: 1.2, ponytail: false });
  scene.add(p2);
  {
    const pts = [[19.2, 28.2], [38.2, 28.2], [38.2, 53.6], [19.2, 53.6]];
    const segs = []; let totalLen = 0;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      segs.push({ x1: a[0], z1: a[1], x2: b[0], z2: b[1], len }); totalLen += len;
    }
    WORLD.walkers.push({ group: p2, type: 'path', segs, totalLen, phase: 0.12, speed: 1.15, stepRate: 6.0 });
  }
  const p3 = makePerson(0x3e6e98, { bagColor: 0x2f4358, seed: 'p3', phase: 2.4, ponytail: true });
  scene.add(p3);
  {
    const pts = [[-23.5, 25.9], [11.0, 25.9]];
    const segs = [{ x1: pts[0][0], z1: pts[0][1], x2: pts[1][0], z2: pts[1][1], len: pts[1][0] - pts[0][0] }];
    WORLD.walkers.push({ group: p3, type: 'path', segs, totalLen: segs[0].len, phase: 0.6, speed: 1.0, stepRate: 5.2 });
  }
  const p4 = makePerson(0x7a5c9b, { bagColor: 0x5d4b3e, seed: 'p4', phase: 0.9, ponytail: false });
  scene.add(p4);
  {
    const pts = [[-6.8, 11.4], [-6.8, 5.2], [-2.6, 2.7], [-2.6, 0.7], [-7.6, -2.0], [-11.0, -4.8], [-13.0, -6.2]];
    const segs = []; let totalLen = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1]; const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      segs.push({ x1: a[0], z1: a[1], x2: b[0], z2: b[1], len }); totalLen += len;
    }
    WORLD.walkers.push({ group: p4, type: 'path', segs, totalLen, phase: 0.08, speed: 0.9, stepRate: 5.0 });
  }
  // 所有行走的同学都注册为可互动生物（20 点生命，屏幕上不显示血量）
  if (typeof registerCreature === 'function') {
    for (const w of WORLD.walkers) {
      w.creature = registerCreature({ group: w.group, kind: 'walker', walker: w, name: '同学', height: 1.7, radius: 0.42, home: { x: w.group.position.x, y: 0.04, z: w.group.position.z } });
    }
  }
}
