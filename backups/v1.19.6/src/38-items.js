/* ==========================================================================
   38 — 可拾取物品、背包与快捷栏、攻击 / 投掷 / 放置、生物血量、王警卫追捕
   电脑：左键攻击，右键拾取（对准物品）或放置（手持物品），E 打开背包，1–9 选栏位
   手机：攻击 / 拾取 / 放置按钮，点快捷栏选物品，点「⋯」打开背包
   ========================================================================== */
const ITEM_DEFS = {
  bat: { name: '棒球棍', icon: 'i-bat', stack: 1, weapon: true, damage: 7, desc: '近战 7 点伤害；能把地上的球击飞。' },
  racket: { name: '羽毛球拍', icon: 'i-racket', stack: 1, weapon: true, damage: 7, desc: '近战 7 点伤害；能把地上的球击飞。' },
  baseball: { name: '棒球', icon: 'i-baseball', stack: 12, ball: true, damage: 7, speed: 22, radius: 0.075, restOffset: 0.075, desc: '投掷 7 点伤害；背包里有球棒 / 球拍时会击出更快。' },
  basketball: { name: '篮球', icon: 'i-basketball', stack: 6, ball: true, damage: 7, speed: 13.5, radius: 0.24, restOffset: 0.24, desc: '投掷 7 点伤害；体积大，弹得高。' },
  soccer: { name: '足球', icon: 'i-soccer', stack: 6, ball: true, damage: 7, speed: 15, radius: 0.22, restOffset: 0.22, desc: '投掷 7 点伤害；踢/扔出去都会弹跳。' },
  shuttle: { name: '羽毛球', icon: 'i-shuttle', stack: 12, ball: true, damage: 3, speed: 16, radius: 0.09, restOffset: 0.09, desc: '轻，扔得不远；打中生物 3 点伤害。' },
  tnt: { name: 'TNT', icon: 'i-tnt', stack: 64, ball: true, block: true, explosive: true, noGravity: true, damage: 0, speed: 16, radius: 0.24, restOffset: 0.24, desc: '左键扔出后笔直飞行，碰到生物或物体立即爆炸；右键（手机「放置」）可以像木板/羊毛一样放下一个 1m 的 TNT 方块。半径 5 格内只要有 TNT 爆炸，放下的 TNT 也会被引爆（连锁）。爆炸半径 5 格内按 1m 方块炸穿墙体、屋顶和地面，并留下可走进去的弹坑；范围内的生物直接死亡。' },
  volleyball: { name: '排球', icon: 'i-volleyball', stack: 9, ball: true, damage: 7, speed: 32, radius: 0.105, restOffset: 0.105, noGravity: true, cd: 0.2, holdCd: 0.05, desc: '速度是 TNT 的 2 倍，不受重力影响、笔直飞行；连发更快（每秒 20 次）；球越大，一次能撞到的人越多。选中时快捷栏上方会出现直径滑杆：最小 2cm，最大 172cm（人的身高）。' },
  potion_regen: { name: '生命恢复药水', icon: 'i-potion-heal', stack: 9, potion: true, damage: 0, desc: '喝下后每秒恢复 5 颗星，直到 100 颗星回满；效果持续 4 分钟，回满后不再恢复。喝一瓶需要 1 秒。' },
  potion_plus: { name: '生命增加药水', icon: 'i-potion-plus', stack: 9, potion: true, damage: 0, desc: '喝下后直接额外 +25 颗星（受伤先扣额外加的），可以叠加。喝一瓶需要 1 秒。' },
  oak_planks: { name: '橡木木板', icon: 'i-planks', stack: 64, block: true, desc: '像我的世界一样放置：右键（手机「放置」）对准任意表面，就会贴在准星所指的那一面旁边；长按左键（手机长按「攻击」）约 0.45 秒可以挖掉。PVP 模式也能放、能挖。' },
  white_wool: { name: '白色羊毛', icon: 'i-wool', stack: 64, block: true, desc: '可放置的方块（与橡木木板功能相同，只是材质不同）；和我的世界一样对准表面放置，长按左键约 0.45 秒挖掉。PVP 模式也能放、能挖。' }
};
// 排球可调大小：直径范围 2cm（比羽毛球 1/4 还小）~ 1.72m（玩家身高）
const VOLLEY = { baseDiameter: 0.21, diameter: 0.21, min: 0.02, max: 1.72 };
if (typeof WORLD !== 'undefined') WORLD.placedBlocks = WORLD.placedBlocks || [];
const INV = { hotbar: new Array(9).fill(null), bag: new Array(27).fill(null), sel: 0 };
const ITEM_WORLD = { entities: [], nextId: 1, hand: null, handKind: null, handSizeKey: '', swing: 0, swingT: 0, cd: 0, promptT: 0, prompt: '', holdAttack: false, holdStart: 0, breakBlock: null, breakT: 0, breakFx: 0, holdPlace: false, holdPlaceStart: 0, placeCd: 0 };
/** 丢出去 / 仍在地上的临时物品（球、TNT、扔下的东西）的生命周期：
 *  · 停住 22 秒后开始淡出，淡出 1.4 秒后移除；一直在飞的（比如排球）最多 60 秒
 *  · 临时物品最多同时 48 个，超了就让最早停住的那几个先淡出（避免一直丢球越堆越卡）
 *  · 场景里原本摆着的物品（keep）永远保留；玩家放的方块不走这里（永不消失） */
const LOOSE_ITEM = { max: 48, restLife: 30, maxAge: 60, fade: 1.5 };
const CREATURES = [];
const GAME = { over: false, overReason: '', police: null, policeActive: false, policeDist: 999, started: false, pvp: false, pvpDifficulty: 'easy' };
const POLICE_HOME = { x: 0, y: 0, z: 70.5 };

/* ------------------------------ 小工具 ------------------------------ */
function itemMat(hex, rough = 0.7) { return new THREE.MeshStandardMaterial({ color: hex, roughness: rough }); }
function viewDirVec(out = new THREE.Vector3()) {
  const cp = Math.cos(PLAYER.pitch), sp = Math.sin(PLAYER.pitch);
  const sy = Math.sin(PLAYER.yaw), cy = Math.cos(PLAYER.yaw);
  return out.set(-sy * cp, sp, -cy * cp);
}
function viewOrigin(out = new THREE.Vector3()) { return out.set(PLAYER.x, PLAYER.camY, PLAYER.z); }
function hasBatOrRacket() { return invHasKind('bat') || invHasKind('racket'); }
function inAnyModal() { return !!document.querySelector('.modal.open') || GAME.over; }

/* ------------------------------ 物品外观 ------------------------------ */
let ITEM_TEX = null;
function initItemTextures() {
  if (ITEM_TEX) return;
  const mk = (draw, size = 256) => { const { c, x } = makeCanvas(size, size); draw(x, size); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  ITEM_TEX = {
    baseball: mk((x, s) => {
      x.fillStyle = '#f6f3e8'; x.fillRect(0, 0, s, s);
      x.strokeStyle = '#c33a3c'; x.lineWidth = 6; x.lineCap = 'round';
      for (const cx of [s * 0.2, s * 0.8]) {
        x.beginPath();
        for (let i = 0; i <= 20; i++) { const t = i / 20; const y = t * s; const off = Math.sin(t * Math.PI) * s * 0.13; const px = cx + (cx < s / 2 ? off : -off); if (i === 0) x.moveTo(px, y); else x.lineTo(px, y); }
        x.stroke();
        x.lineWidth = 3;
        for (let i = 2; i < 20; i += 2) { const y = i / 20 * s, off = Math.sin(i / 20 * Math.PI) * s * 0.13; const px = cx + (cx < s / 2 ? off : -off); x.beginPath(); x.moveTo(px - 8, y); x.lineTo(px + 8, y + 5); x.stroke(); }
        x.lineWidth = 6;
      }
    }),
    basketball: mk((x, s) => {
      x.fillStyle = '#d9722e'; x.fillRect(0, 0, s, s);
      x.strokeStyle = '#2a1c12'; x.lineWidth = 9;
      x.beginPath(); x.moveTo(0, s * 0.5); x.lineTo(s, s * 0.5); x.stroke();
      x.beginPath(); x.moveTo(s * 0.5, 0); x.lineTo(s * 0.5, s); x.stroke();
      x.beginPath(); x.ellipse(s * 0.5, s * 0.5, s * 0.36, s * 0.48, 0, 0, TAU); x.stroke();
      x.beginPath(); x.ellipse(s * 0.5, s * 0.5, s * 0.48, s * 0.28, 0, 0, TAU); x.stroke();
      x.globalAlpha = 0.08; for (let i = 0; i < 800; i++) { x.fillStyle = '#000'; x.fillRect(Math.random() * s, Math.random() * s, 2, 2); }
    }),
    tntSide: mk((x, s) => {
      // 我的世界风格 TNT：红白竖条 + 黑色 TNT 字
      x.fillStyle = '#c8372f'; x.fillRect(0, 0, s, s);
      x.fillStyle = '#e9e3d6'; x.fillRect(0, s * 0.30, s, s * 0.40);
      x.fillStyle = '#a82b25'; for (let i = 0; i < 9; i++) x.fillRect(0, i * s / 9, s, s / 18);
      x.fillStyle = 'rgba(255,255,255,0.14)'; x.fillRect(0, 0, s * 0.13, s); x.fillRect(s * 0.87, 0, s * 0.13, s);
      x.fillStyle = '#1b1714'; x.font = `900 ${Math.round(s * 0.34)}px "Arial Black", Impact, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText('TNT', s * 0.5, s * 0.5);
      x.globalAlpha = 0.14; for (let i = 0; i < 1400; i++) { x.fillStyle = i % 2 ? '#000' : '#fff'; x.fillRect(Math.random() * s, Math.random() * s, 2, 3); }
      x.globalAlpha = 1;
    }),
    tntTop: mk((x, s) => {
      x.fillStyle = '#b82f28'; x.fillRect(0, 0, s, s);
      x.strokeStyle = 'rgba(30,18,14,0.75)'; x.lineWidth = s * 0.05;
      for (let i = 1; i < 4; i++) { x.beginPath(); x.moveTo(i * s / 4, 0); x.lineTo(i * s / 4, s); x.stroke(); x.beginPath(); x.moveTo(0, i * s / 4); x.lineTo(s, i * s / 4); x.stroke(); }
      x.fillStyle = '#e6dfd1'; x.fillRect(s * 0.32, s * 0.32, s * 0.36, s * 0.36);
      x.fillStyle = '#1b1714'; x.font = `900 ${Math.round(s * 0.2)}px Impact, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('TNT', s * 0.5, s * 0.5);
      x.fillStyle = '#3c3530'; x.fillRect(s * 0.46, s * 0.08, s * 0.08, s * 0.16);
    }),
    soccer: mk((x, s) => {
      x.fillStyle = '#f4f4ee'; x.fillRect(0, 0, s, s);
      x.fillStyle = '#1b1f1e';
      const spots = [[0.5, 0.22, 0.16], [0.2, 0.45, 0.13], [0.8, 0.45, 0.13], [0.5, 0.78, 0.14], [0.28, 0.72, 0.1], [0.72, 0.72, 0.1], [0.15, 0.2, 0.09], [0.85, 0.2, 0.09]];
      for (const [cx, cy, r] of spots) { x.beginPath(); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + 0.3; const px = cx * s + Math.cos(a) * r * s, py = cy * s + Math.sin(a) * r * s; if (i === 0) x.moveTo(px, py); else x.lineTo(px, py); } x.closePath(); x.fill(); }
    }),
    volleyball: mk((x, s) => {
      x.fillStyle = '#f7f6ef'; x.fillRect(0, 0, s, s);
      x.strokeStyle = '#2d6fb3'; x.lineWidth = s * 0.05;
      for (const k of [0.26, 0.5, 0.74]) { x.beginPath(); x.ellipse(s * 0.5, s * 0.5, s * 0.42, s * k, 0, 0, TAU); x.stroke(); }
      x.strokeStyle = '#e7b83a'; x.lineWidth = s * 0.045;
      x.beginPath(); x.ellipse(s * 0.5, s * 0.5, s * 0.22, s * 0.48, 0, 0, TAU); x.stroke();
      x.strokeStyle = 'rgba(30,40,50,0.25)'; x.lineWidth = s * 0.02;
      x.beginPath(); x.arc(s * 0.5, s * 0.5, s * 0.44, 0, TAU); x.stroke();
    }),
    oak_planks: mk((x, s) => {
      x.fillStyle = '#b68652'; x.fillRect(0, 0, s, s);
      const rows = 4;
      for (let i = 0; i < rows; i++) {
        x.fillStyle = i % 2 ? '#c2925c' : '#ad7d49'; x.fillRect(0, i * s / rows, s, s / rows);
        x.strokeStyle = 'rgba(60,38,18,0.55)'; x.lineWidth = s * 0.018; x.beginPath(); x.moveTo(0, i * s / rows); x.lineTo(s, i * s / rows); x.stroke();
        const off = (i % 2) * s * 0.42;
        x.beginPath(); x.moveTo(off, i * s / rows); x.lineTo(off, (i + 1) * s / rows); x.stroke();
        for (let k = 0; k < 14; k++) { x.strokeStyle = 'rgba(80,52,25,0.16)'; x.lineWidth = 2; const yy = i * s / rows + (k / 14) * s / rows; x.beginPath(); x.moveTo(0, yy); x.lineTo(s, yy + Math.sin(k) * 4); x.stroke(); }
      }
    }),
    white_wool: mk((x, s) => {
      x.fillStyle = '#f4f1e9'; x.fillRect(0, 0, s, s);
      const r = makeRNG(77);
      for (let i = 0; i < 2400; i++) { x.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.5)' : 'rgba(190,190,180,0.22)'; x.fillRect(r() * s, r() * s, 2 + r() * 4, 2 + r() * 4); }
      x.strokeStyle = 'rgba(200,200,190,0.25)'; x.lineWidth = 2; for (let k = 0; k < 8; k++) { x.beginPath(); x.moveTo(0, k * s / 8 + 6); x.lineTo(s, k * s / 8 + 6); x.stroke(); }
    })
  };
}

const ITEM_MESH_SHARED = {};
/** 同一种物品共用的几何体 + 材质（球 / 方块），避免每次投掷、放置都新建一套 */
function sharedItemMesh(kind, make) {
  let c = ITEM_MESH_SHARED[kind];
  if (!c) { c = make(); ITEM_MESH_SHARED[kind] = c; }
  return c;
}

function makeItemMesh(kind, opts = {}) {
  initItemTextures();
  const def = ITEM_DEFS[kind]; const g = new THREE.Group();
  if (kind === 'bat') {
    const wood = new THREE.MeshStandardMaterial({ map: TEX.wood, color: 0xd7a766, roughness: 0.55 });
    const grip = itemMat(0x2a2c2c, 0.9);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.052, 0.78, 12), wood); body.position.y = 0.16; body.castShadow = true; g.add(body);
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.024, 0.24, 10), grip); handle.position.y = -0.33; g.add(handle);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), grip); knob.position.y = -0.46; g.add(knob);
    g.userData.centerY = 0.0;
  } else if (kind === 'racket') {
    const frameMat = itemMat(0x232b2b, 0.45); frameMat.metalness = 0.5;
    const gripMat = itemMat(0x3d6c9e, 0.85);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.3, 8), frameMat); shaft.position.y = -0.3; g.add(shaft);
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.2, 10), gripMat); grip.position.y = -0.49; g.add(grip);
    const head = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.014, 8, 26), frameMat); head.scale.set(0.78, 1, 1); head.position.y = 0.0; g.add(head);
    const strings = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.28), new THREE.MeshBasicMaterial({ color: 0xe9e6d8, transparent: true, opacity: 0.28, side: THREE.DoubleSide, wireframe: true })); strings.position.y = 0.0; g.add(strings);
    g.userData.centerY = 0.0;
  } else if (kind === 'baseball' || kind === 'basketball' || kind === 'soccer' || kind === 'volleyball') {
    // 球：几何体 / 材质按种类共用（一直丢球时不再每颗球都新建一套，省内存也少切状态）
    const spec = { baseball: [0.075, 18, 14, 0.62], basketball: [0.24, 22, 16, 0.82], soccer: [0.22, 22, 16, 0.62], volleyball: [0.105, 24, 18, 0.72] }[kind];
    const c = sharedItemMesh(kind, () => ({ geo: new THREE.SphereGeometry(spec[0], spec[1], spec[2]), mat: new THREE.MeshStandardMaterial({ map: ITEM_TEX[kind], roughness: spec[3] }) }));
    const m = new THREE.Mesh(c.geo, c.mat); m.castShadow = true; g.add(m);
    if (kind === 'volleyball') g.userData.centerY = 0;
  } else if (kind === 'oak_planks' || kind === 'white_wool') {
    const c = sharedItemMesh(kind, () => ({ geo: new THREE.BoxGeometry(1, 1, 1), mat: new THREE.MeshStandardMaterial({ map: ITEM_TEX[kind], roughness: kind === 'white_wool' ? 0.96 : 0.82 }) }));
    const m = new THREE.Mesh(c.geo, c.mat); m.castShadow = true; m.receiveShadow = true; g.add(m);
    g.userData.centerY = 0;
  } else if (kind === 'potion_regen' || kind === 'potion_plus') {
    const col = kind === 'potion_regen' ? 0xe04a4a : 0x59c46a;
    const flask = new THREE.Mesh(new THREE.SphereGeometry(0.062, 14, 10), new THREE.MeshStandardMaterial({ color: col, transparent: true, opacity: 0.88, roughness: 0.25, metalness: 0.1 })); flask.position.y = 0; flask.castShadow = true; g.add(flask);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.07, 8), itemMat(0xd8d4c8, 0.5)); neck.position.y = 0.09; g.add(neck);
    const cork = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.035, 8), itemMat(0x8a6a4a, 0.8)); cork.position.y = 0.14; g.add(cork);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.063, 0.063, 0.022, 14, 1, true), itemMat(0xf4f1e6, 0.6)); band.position.y = 0.0; g.add(band);
    g.userData.centerY = 0;
  } else if (kind === 'tnt') {
    const side = new THREE.MeshStandardMaterial({ map: ITEM_TEX.tntSide, roughness: 0.72 });
    const top = new THREE.MeshStandardMaterial({ map: ITEM_TEX.tntTop, roughness: 0.72 });
    // block: 放置成方块时和木板 / 羊毛一样是 1m 方块（投掷物 / 手持仍是 0.46m）
    const sz = opts.block ? 1 : 0.46;
    const m = new THREE.Mesh(new THREE.BoxGeometry(sz, sz, sz), [side, side, top, top, side, side]);
    m.castShadow = true; g.add(m);
    // 顶上的引线
    const fuse = new THREE.Mesh(new THREE.CylinderGeometry(opts.block ? 0.028 : 0.012, opts.block ? 0.038 : 0.018, opts.block ? 0.34 : 0.16, 6), itemMat(0x3a3430, 0.9)); fuse.position.y = opts.block ? 0.64 : 0.3; fuse.rotation.z = 0.3; g.add(fuse);
    g.userData.centerY = 0;
  } else if (kind === 'shuttle') {
    const cork = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), itemMat(0xe9e3d4, 0.7)); cork.position.y = -0.07; g.add(cork);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.15, 10, 1, true), new THREE.MeshStandardMaterial({ color: 0xf3f1e6, roughness: 0.8, side: THREE.DoubleSide })); cone.position.y = 0.02; cone.rotation.x = Math.PI; g.add(cone);
    g.userData.centerY = 0.0;
  }
  g.userData.kind = kind; g.userData.def = def;
  return g;
}

/* ------------------------------ 世界物品 ------------------------------ */
function spawnWorldItem(kind, x, y, z, opts = {}) {
  const group = makeItemMesh(kind);
  const def = ITEM_DEFS[kind];
  const e = {
    id: ITEM_WORLD.nextId++, kind, group, def,
    x, y, z, vx: 0, vy: 0, vz: 0, state: 'world', home: { x, y, z },
    hitSet: null, age: 0, spin: 0, spawnT: 0,
    radius: def.radius || 0.1, noGravity: !!def.noGravity,
    keep: !!opts.keep, idle: 0, expireAt: 0, baseScale: 1
  };
  if (kind === 'volleyball') { e.radius = VOLLEY.diameter / 2; group.scale.setScalar(VOLLEY.diameter / VOLLEY.baseDiameter); }
  e.baseScale = group.scale.x || 1;
  group.position.set(x, y, z);
  if (opts.yaw !== undefined) group.rotation.y = opts.yaw;
  if (opts.tilt) group.rotation.z = opts.tilt;
  scene.add(group);
  ITEM_WORLD.entities.push(e);
  return e;
}

/** 初始摆放：棒球角、体育馆各场地、艺术馆门口 */
function buildItems() {
  initItemTextures();
  // 棒球角
  spawnWorldItem('bat', -39.2, 0.49, 35.2, { yaw: 0.5, tilt: 0.12 });
  spawnWorldItem('bat', -44.4, 0.49, 33.2, { yaw: -0.4, tilt: -0.1 });
  spawnWorldItem('baseball', -40.7, 0.125, 33.9);
  spawnWorldItem('baseball', -41.6, 0.125, 32.7);
  spawnWorldItem('baseball', -39.9, 0.125, 36.4);
  // 地下体育馆
  const fy = UG.floor + 0.03;
  spawnWorldItem('basketball', -34.6, UG.floor + 0.24, -4.3);
  spawnWorldItem('basketball', -39.8, UG.floor + 0.24, -8.4);
  spawnWorldItem('soccer', -48.5, UG.floor + 0.22, -5.7);
  spawnWorldItem('soccer', -51.2, UG.floor + 0.22, -8.6);
  spawnWorldItem('racket', -43.9, UG.floor + 0.5, 9.9, { yaw: 0.3, tilt: 0.1 });
  spawnWorldItem('racket', -38.9, UG.floor + 0.5, 9.9, { yaw: -0.2, tilt: -0.08 });
  spawnWorldItem('shuttle', -42.4, UG.floor + 0.12, 6.4);
  spawnWorldItem('shuttle', -37.4, UG.floor + 0.12, 4.4);
  spawnWorldItem('shuttle', -36.6, UG.floor + 0.12, 7.3);
  // 地下体育馆的排球（大小跟随当前滑杆设置）
  const vr = VOLLEY.diameter / 2;
  spawnWorldItem('volleyball', -45.6, UG.floor + vr, 1.6);
  spawnWorldItem('volleyball', -47.2, UG.floor + vr, -5.9);
  // 艺术馆东门口（方便拿）
  spawnWorldItem('bat', -29.0, 0.49, 7.9, { yaw: 0.9, tilt: 0.08 });
  // 体育馆入口的 TNT 箱旁
  spawnWorldItem('tnt', -32.2, UG.floor + 0.27, 8.4);
  // 场景里原本摆着的物品永远保留（不会像丢出去的球那样过一会儿淡出）
  for (const e of ITEM_WORLD.entities) e.keep = true;
}

/* ------------------------------ 背包 ------------------------------ */
function invKindCount(kind) {
  let n = 0;
  for (const s of INV.hotbar) if (s && s.kind === kind) n += s.count;
  for (const s of INV.bag) if (s && s.kind === kind) n += s.count;
  return n;
}
function invHasKind(kind) { return invKindCount(kind) > 0; }
function invSelected() { return INV.hotbar[INV.sel]; }
function invAdd(kind, n = 1) {
  const def = ITEM_DEFS[kind]; let left = n;
  // 无限物品：已有的堆叠保持无限，拾取只是把它收进背包/快捷栏
  const tryList = (list) => {
    for (const s of list) {
      if (left <= 0) return;
      if (!s || s.kind !== kind) continue;
      if (s.count === Infinity) { left = 0; return; }
      if (s.count >= def.stack) continue;
      const add = Math.min(def.stack - s.count, left); s.count += add; left -= add;
    }
    for (let i = 0; i < list.length && left > 0; i++) { if (list[i]) continue; const add = Math.min(def.stack, left); list[i] = { kind, count: add }; left -= add; }
  };
  tryList(INV.hotbar);
  if (left > 0) tryList(INV.bag);
  invRefreshUI();
  return n - left;
}
/** 开局/重开时的无限物品：背包里什么都有，永远用不完 */
function grantStarterKit() {
  INV.hotbar.fill(null); INV.bag.fill(null); INV.sel = 0;
  const kit = ['bat', 'racket', 'baseball', 'basketball', 'soccer', 'shuttle', 'tnt', 'volleyball'];
  kit.forEach((k, i) => { INV.hotbar[i] = { kind: k, count: Infinity }; });
  // 背包（快捷栏之外）也放一份同样的无限道具，打开背包就能看到
  kit.forEach((k, i) => { INV.bag[i] = { kind: k, count: Infinity }; });
  if (GAME.pvp) {
    INV.hotbar[8] = { kind: 'potion_regen', count: Infinity };
    INV.bag[8] = { kind: 'potion_regen', count: Infinity };
    INV.bag[9] = { kind: 'potion_plus', count: Infinity };
    INV.bag[10] = { kind: 'oak_planks', count: Infinity };
    INV.bag[11] = { kind: 'white_wool', count: Infinity };
  } else {
    INV.hotbar[8] = { kind: 'oak_planks', count: Infinity };
    INV.bag[10] = { kind: 'oak_planks', count: Infinity };
    INV.bag[11] = { kind: 'white_wool', count: Infinity };
  }
  invRefreshUI(); updateHandModel();
}
function invConsumeSelected(n = 1) {
  const s = INV.hotbar[INV.sel]; if (!s) return false;
  if (s.count === Infinity) return true;        // 无限道具不消耗
  s.count -= n;
  if (s.count <= 0) INV.hotbar[INV.sel] = null;
  invRefreshUI();
  return true;
}
function invSelect(i) {
  INV.sel = clamp(i | 0, 0, 8);
  invRefreshUI();
  updateHandModel();
}
/** 背包内：点击背包格子 → 与当前快捷栏格交换；点击快捷栏 → 选中 */
function bagClickBag(i) {
  const tmp = INV.bag[i]; INV.bag[i] = INV.hotbar[INV.sel]; INV.hotbar[INV.sel] = tmp;
  invRefreshUI(); updateHandModel();
}
function bagClickHotbar(i) { invSelect(i); }

/* ------------------------------ 快捷栏 / 背包 UI ------------------------------ */
function slotHTML(s, sel) {
  const def = s ? ITEM_DEFS[s.kind] : null;
  const icon = def ? `<svg viewBox="0 0 24 24"><use href="#${def.icon}"/></svg>` : '';
  const count = s ? (s.count === Infinity ? `<i class="slot-count">∞</i>` : (s.count > 1 ? `<i class="slot-count">${s.count}</i>` : '')) : '';
  return `<button type="button" class="slot${sel ? ' sel' : ''}${s ? '' : ' empty'}" data-slot>${icon}${count}</button>`;
}
function invRefreshUI() {
  const bar = $('#hotbar-slots');
  if (bar) {
    bar.innerHTML = INV.hotbar.map((s, i) => slotHTML(s, i === INV.sel).replace('<button', `<button data-i="${i}"`)).join('');
  }
  const bagHot = $('#bag-hotbar');
  if (bagHot) bagHot.innerHTML = INV.hotbar.map((s, i) => slotHTML(s, i === INV.sel).replace('<button', `<button data-baghot="${i}"`)).join('');
  const grid = $('#bag-grid');
  if (grid) grid.innerHTML = INV.bag.map((s, i) => slotHTML(s, false).replace('<button', `<button data-bagi="${i}"`)).join('');
  const nameEl = $('#hotbar-name');
  if (nameEl) {
    const s = INV.hotbar[INV.sel];
    nameEl.textContent = s ? ITEM_DEFS[s.kind].name + (s.count === Infinity ? ' ×∞' : (s.count > 1 ? ` ×${s.count}` : '')) : '空手';
  }
  const bagInfo = $('#bag-info');
  if (bagInfo) {
    const s = INV.hotbar[INV.sel];
    bagInfo.innerHTML = s ? `<b>${ITEM_DEFS[s.kind].name} <em>无限</em></b><span>${ITEM_DEFS[s.kind].desc || ''}</span>` : `<b>空手</b><span>对准地上的物品按右键（手机点「拾取」）即可拿起。</span>`;
  }
  const hb = $('#hotbar');
  if (hb) hb.classList.toggle('has-item', !!INV.hotbar[INV.sel]);
  updateHandModel();
  if (typeof updateVolleyUI === 'function') updateVolleyUI();
}

/** 第一人称手持模型（挂在相机上） */
function buildHandModel() {
  const g = new THREE.Group();
  g.name = 'hand-root';
  // 空手：前臂 + 拳头
  const arm = new THREE.Group();
  const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.42), new THREE.MeshStandardMaterial({ color: 0xf3f5f2, roughness: 0.8 }));
  sleeve.position.set(0, -0.02, 0.08); arm.add(sleeve);
  const fist = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10), MAT.skin); fist.position.set(0, 0.0, -0.17); fist.scale.set(1, 0.9, 1.15); arm.add(fist);
  arm.name = 'empty-hand';
  g.add(arm);
  g.userData.empty = arm;
  g.userData.itemHolder = new THREE.Group();
  g.add(g.userData.itemHolder);
  camera.add(g);
  // 让手持物始终绘制在场景之上（不会被近处墙裁掉）
  g.traverse(o => { if (o.isMesh) { o.material.depthTest = false; o.renderOrder = 990; o.castShadow = false; o.receiveShadow = false; o.frustumCulled = false; } });
  g.position.set(0.47, -0.41, -0.84);
  g.rotation.set(0, -0.25, 0);
  g.scale.setScalar(0.48);
  ITEM_WORLD.hand = g;
  g.visible = false;
}
function updateHandModel(force = false) {
  const hand = ITEM_WORLD.hand; if (!hand) return;
  const s = INV.hotbar[INV.sel];
  const kind = s ? s.kind : null;
  const sizeKey = kind === 'volleyball' ? VOLLEY.diameter.toFixed(3) : '';
  if (!force && ITEM_WORLD.handKind === kind && ITEM_WORLD.handSizeKey === sizeKey) return;
  ITEM_WORLD.handKind = kind; ITEM_WORLD.handSizeKey = sizeKey;
  const holder = hand.userData.itemHolder;
  while (holder.children.length) holder.remove(holder.children[0]);
  hand.userData.empty.visible = !kind;
  if (!kind) return;
  const item = makeItemMesh(kind);
  // 手持模型要画在场景之上，所以关掉 depthTest；但球类 / 方块的材质是从 ITEM_MESH_SHARED 共用的，
  // 直接改 o.material.depthTest 会把场景里所有同类球 / 物品的材质一起关掉深度测试（连发排球时满屏穿模、乱叠）。
  // 这里先给手持模型克隆一份自己的材质，再改克隆体；世界里共用的几何体 / 材质保持原样。
  item.traverse(o => {
    if (!o.isMesh) return;
    const prep = m => { const c = m.clone(); c.depthTest = false; return c; };
    o.material = Array.isArray(o.material) ? o.material.map(prep) : prep(o.material);
    o.renderOrder = 991; o.castShadow = false; o.receiveShadow = false; o.frustumCulled = false;
  });
  // 不同物品的握持姿态
  if (kind === 'bat') { item.position.set(0, -0.16, -0.2); item.rotation.set(-0.9, 0.15, 0.5); }
  else if (kind === 'racket') { item.position.set(0, -0.2, -0.22); item.rotation.set(-1.0, 0.2, 0.45); }
  else if (kind === 'basketball') { item.position.set(0.02, -0.2, -0.4); item.scale.setScalar(0.62); }
  else if (kind === 'soccer') { item.position.set(0.02, -0.2, -0.4); item.scale.setScalar(0.68); }
  else if (kind === 'baseball') { item.position.set(0, -0.08, -0.32); item.scale.setScalar(1.25); }
  else if (kind === 'shuttle') { item.position.set(0, -0.06, -0.32); item.scale.setScalar(1.15); item.rotation.x = -0.6; }
  else if (kind === 'tnt') { item.position.set(0, -0.18, -0.38); item.scale.setScalar(0.85); item.rotation.set(0.15, 0.5, 0.1); }
  else if (kind === 'volleyball') { const r = VOLLEY.diameter / 2; item.scale.setScalar(VOLLEY.diameter / VOLLEY.baseDiameter); item.position.set(0.02 + r * 0.25, -0.10 - r * 0.10, -0.30 - r * 0.55); item.rotation.set(0.2, 0.4, 0); }
  else if (kind === 'potion_regen' || kind === 'potion_plus') {
    item.position.set(0.03, -0.16, -0.36); item.scale.setScalar(1.35); item.rotation.z = 0.18;
  }
  else if (kind === 'oak_planks' || kind === 'white_wool') {
    item.position.set(0.02, -0.16, -0.38); item.scale.setScalar(0.42); item.rotation.set(0.15, 0.5, 0.05);
  }
  holder.add(item);
  ITEM_WORLD.handKind = kind;
}

/** 电脑端选中排球时，← → 方向键按步长调整直径（每按一次 2cm） */
function adjustVolleySizeBy(delta) {
  const before = VOLLEY.diameter;
  VOLLEY.diameter = clamp(before + delta, VOLLEY.min, VOLLEY.max);
  if (VOLLEY.diameter === before) return false;
  if (typeof APP_SETTINGS !== 'undefined') {
    APP_SETTINGS.volleyballDiameter = VOLLEY.diameter;
    if (typeof saveSettings === 'function') saveSettings();
  }
  // 只改变手中/之后新扔出的排球；已经落地的排球保持当时的大小
  updateHandModel(true);
  if (typeof updateVolleyUI === 'function') updateVolleyUI();
  return true;
}

/** 把当前排球直径同步到场景里已有的排球（手里的、地上的、飞行的） */
function applyVolleySizeToAll() {
  const sc = VOLLEY.diameter / VOLLEY.baseDiameter, r = VOLLEY.diameter / 2;
  for (const e of ITEM_WORLD.entities) {
    if (e.kind !== 'volleyball' || e.volleyFixed) continue;
    e.radius = r;
    if (e.group) e.group.scale.setScalar(sc);
  }
}

/* ------------------------------ 目标检测 ------------------------------ */
function pointBlocked(x, y, z, r = 0.08) {
  for (const c of COLLIDERS) {
    if (c.ramp) continue;
    if (typeof blastOpensCollider === 'function' && blastOpensCollider(c, x, y, z)) continue;
    if (x + r < c.x0 || x - r > c.x1 || z + r < c.z0 || z - r > c.z1) continue;
    if (y + r < c.y0 || y - r > c.y1) continue;
    return true;
  }
  return false;
}
function itemAimPoint(e) { return new THREE.Vector3(e.x, e.y, e.z); }
/** 准星对准的最近世界物品：按「到视线的垂直距离」判定，避免小球难以选中 */
function findAimItem(maxDist = 4.0) {
  const o = viewOrigin(), d = viewDirVec();
  let best = null, bestScore = Infinity;
  for (const e of ITEM_WORLD.entities) {
    if (e.state !== 'world' || !e.group.visible) continue;
    const dx = e.x - o.x, dy = e.y - o.y, dz = e.z - o.z;
    const along = dx * d.x + dy * d.y + dz * d.z;
    if (along < -0.2 || along > maxDist + 0.6) continue;
    const dist2 = dx * dx + dy * dy + dz * dz;
    const perp = Math.sqrt(Math.max(0, dist2 - along * along));
    // 小件（棒球）也给出较大的容差；越近容差越宽，拿到手里也能拾取
    const size = e.radius || (e.def && e.def.radius) || 0.1;
    const tol = Math.max(0.34, size * 2.2 + 0.18) + Math.max(0, 1.2 - along) * 0.2;
    if (perp > tol) continue;
    // 简单的遮挡判断：只检查到物品之间的几个采样点，避免隔墙拾取
    let blocked = false;
    const steps = 5;
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      if (pointBlocked(o.x + dx * t, o.y + dy * t, o.z + dz * t, 0.03)) { blocked = true; break; }
    }
    if (blocked) continue;
    const score = along + perp * 2.5;
    if (score < bestScore) { bestScore = score; best = e; }
  }
  return best;
}
function creatureAimPoint(c, out = new THREE.Vector3()) {
  const g = c.group; return out.set(g.position.x, g.position.y + (c.height ? c.height * 0.62 : 0.95), g.position.z);
}
/** 准星对准的最近生物 */
function findAimCreature(maxDist = 3.0, minDot = 0.72) {
  const o = viewOrigin(), d = viewDirVec();
  let best = null, bestT = Infinity;
  for (const c of CREATURES) {
    if (!c.alive) continue;
    const p = creatureAimPoint(c);
    const dx = p.x - o.x, dy = p.y - o.y, dz = p.z - o.z;
    const dist = Math.hypot(dx, dy, dz);
    if (dist > maxDist + 0.6) continue;
    const t = (dx * d.x + dy * d.y + dz * d.z) / Math.max(dist, 0.001);
    if (t < minDot) continue;
    // 视线中点是否被挡住
    const mid = new THREE.Vector3((o.x + p.x) / 2, (o.y + p.y) / 2, (o.z + p.z) / 2);
    if (pointBlocked(mid.x, mid.y, mid.z, 0.05)) continue;
    if (dist < bestT) { bestT = dist; best = c; }
  }
  return best;
}
function creatureById(id) { return CREATURES.find(c => c.id === id) || null; }

/* ------------------------------ 生物注册与受击 ------------------------------ */
let creatureSeq = 1;
function registerCreature(opts) {
  const c = Object.assign({
    id: creatureSeq++, kind: 'student', name: '同学', group: null, hp: 20, maxHp: 20,
    alive: true, respawn: 0, height: 1.55, radius: 0.38, hideTarget: null, home: null,
    hitFlash: 0, wander: false
  }, opts);
  if (c.baseMaxHp === undefined) c.baseMaxHp = c.maxHp;   // 普通模式原始生命（PVP 结束后恢复）
  if (!c.home) c.home = { x: c.group.position.x, y: c.group.position.y, z: c.group.position.z };
  if (!c.hideTarget) c.hideTarget = c.group;
  CREATURES.push(c);
  return c;
}
function damageCreature(c, dmg, dir, source = 'melee') {
  if (!c || !c.alive) return false;
  c.hp = Math.max(0, c.hp - dmg);
  c.hitFlash = 0.22;
  // 击退：给站立生物一点位移；坐着的只在视觉上晃一下
  if (c.kind === 'walker' && c.walker) {
    c.walker.knock = { x: dir.x * 1.6, z: dir.z * 1.6, t: 0.28 };
  }
  spawnHitSparks(creatureAimPoint(c), source === 'throw' ? 12 : 8, source);
  if (typeof c.onAttacked === 'function') c.onAttacked(c, dmg, source);
  if (typeof playHitSound === 'function') playHitSound(source);
  // PVP：玩家主动招惹到的 NPC 会反击（螺舔脚不参与这项）
  if (GAME.pvp && c.kind !== 'girl' && c.alive && (source === 'melee' || source === 'throw')) {
    c.pvpAngry = true;
    if (c.kind === 'runner') c.pvpWeapon = 'fist';
    else if (!c.pvpWeapon) c.pvpWeapon = 'bat';
    const nowP = performance.now() / 1000;
    if (!c.atkCd) { c.atkCd = nowP + 1; c.switchCd = nowP + 2; }
  }
  // 被击倒的人不会复活；只有「重新开始」才会恢复所有人
  if (c.kind === 'guard') { c.respawn = 0; alertAllGuards(); }
  if (c.hp <= 0) {
    c.alive = false; c.respawn = 0;
    if (c.hideTarget) c.hideTarget.visible = false;
  }
  return true;
}
function respawnCreatures(dt) { /* 永久击倒：不再定时复活任何人 */ }

/* ------------------------------ PVP 模式 ------------------------------ */
function pvpInitPlayer() {
  PLAYER.hearts = 100; PLAYER.extraHearts = 0; PLAYER.regenUntil = 0; PLAYER.regenLast = undefined;
  PLAYER.dodgeUntil = 0; PLAYER.dodgeCdUntil = 0; PLAYER.knock = null;
}
function applyPvpHealth() {
  const hard = GAME.pvpDifficulty === 'hard';
  const hp = hard ? 200 : 100;
  for (const c of CREATURES) {
    if (c.kind === 'girl' && !hard) continue;     // 简单模式螺舔脚保持 20；困难模式每个 NPC 都是 200
    c.maxHp = hp; c.hp = hp;
  }
}
/** 退出 PVP / 返回主界面：恢复所有生物原始生命与普通状态 */
function clearPvpState() {
  GAME.pvp = false;
  document.body.classList.remove('pvp-mode');
  for (const c of CREATURES) {
    if (c.kind !== 'girl') { c.maxHp = c.baseMaxHp || 20; c.hp = c.maxHp; }
    else if (c.baseMaxHp) { c.maxHp = c.baseMaxHp; c.hp = Math.min(c.hp, c.maxHp); }
    c.pvpAngry = false; c.pvpWeapon = null; c.atkCd = 0; c.switchCd = 0; c.knock = null;
    if (typeof npcNavClear === 'function') npcNavClear(c);
    if (c.nav && c.nav.breakB && c.nav.breakB.mesh) { try { c.nav.breakB.mesh.scale.setScalar(c.nav.breakB.baseScale || 1); } catch (e) { } }
    if (c.kind === 'runner') { c.attackT = 0; c.attackType = 'punch'; c.nextAttack = 'kick'; }
  }
  for (const gd of (GAME.guards || [])) { gd.state = 'idle'; gd.attackAt = 0; }
  GAME.playerHits = 0;
  PLAYER.regenUntil = 0; PLAYER.regenLast = undefined; PLAYER.dodgeUntil = 0; PLAYER.knock = null;
  if (typeof updatePvpHud === 'function') updatePvpHud();
}
/** PVP NPC 碰撞：身体（脚到头顶）不能撞进碰撞盒（围墙、围栏、方块、建筑……） */
function npcBlockedAt(x, y, z, r = 0.3) {
  return !!bodyBlockedAt(x, y, z, r, 1.7) || pointBlocked(x, y + 0.4, z, r);
}
/** 让 NPC 分轴带碰撞地移动（可以沿墙滑动）；如果它本来就被卡在某个碰撞盒里，允许先走出来 */
function moveNpcWithCollision(g, mx, mz) {
  const y = g.position.y, x = g.position.x, z = g.position.z;
  const stuck = npcBlockedAt(x, y, z, 0.3);
  if (!stuck || !npcBlockedAt(x + mx, y, z, 0.3)) g.position.x = x + mx;
  if (!stuck || !npcBlockedAt(g.position.x, y, z + mz, 0.3)) g.position.z = z + mz;
}
function damagePlayerHearts(n = 1) {
  if (!GAME.pvp || GAME.over) return false;
  const now = performance.now() / 1000;
  if (PLAYER.dodgeUntil > now) {
    return false;
  }
  let left = n;
  if (PLAYER.extraHearts > 0) { const u = Math.min(PLAYER.extraHearts, left); PLAYER.extraHearts -= u; left -= u; }
  PLAYER.hearts = Math.max(0, (PLAYER.hearts !== undefined ? PLAYER.hearts : 100) - left);
  const fl = $('#hurt-flash');
  if (fl) { fl.classList.remove('hit'); void fl.offsetWidth; fl.classList.add('hit'); }
  GAME.shake = Math.max(GAME.shake || 0, 0.45);
  if (typeof playHitSound === 'function') playHitSound('melee');
  if (typeof updatePvpHud === 'function') updatePvpHud();
  if (PLAYER.hearts <= 0) triggerGameOver('pvp');
  return true;
}
function tryDodge() {
  if (!GAME.pvp || GAME.over || !PLAYER.started || PLAYER.paused) return false;
  const now = performance.now() / 1000;
  if (now < PLAYER.dodgeCdUntil) return false;
  PLAYER.dodgeUntil = now + 0.45; PLAYER.dodgeCdUntil = now + 1.2;
  const inp = (typeof currentInput === 'function') ? currentInput() : null;
  if (inp && inp.mag > 0.15) {
    const sy = Math.sin(PLAYER.yaw), cy = Math.cos(PLAYER.yaw);
    PLAYER.x += (-sy * inp.f + cy * inp.s) * 0.55;
    PLAYER.z += (-cy * inp.f - sy * inp.s) * 0.55;
  }
  if (typeof updatePvpHud === 'function') updatePvpHud();
  return true;
}
function updatePvpFighters(dt) {
  if (!GAME.pvp || GAME.over || !PLAYER.started) return;
  const now = performance.now() / 1000;
  const girlOk = typeof GIRL !== 'undefined' && GIRL.creature && GIRL.creature.alive && GIRL.active && GIRL.group.visible;
  for (const c of CREATURES) {
    if (!c.alive || c.kind === 'girl') continue;
    const isGuard = c.kind === 'guard';
    if (isGuard) {
      const rec = (GAME.guards || []).find(gd => gd.creature === c);
      if (!rec || (rec.state !== 'chase' && !c.pvpAngry)) continue;
      if (!c.pvpAngry) { c.pvpAngry = true; if (!c.pvpWeapon) c.pvpWeapon = 'bat'; c.atkCd = now + 1; c.switchCd = now + 2; }
    } else if (!c.pvpAngry) continue;
    const g = c.group;
    const useGirl = girlOk;
    const tx = useGirl ? GIRL.group.position.x : PLAYER.x;
    const ty = useGirl ? GIRL.group.position.y : PLAYER.y;
    const tz = useGirl ? GIRL.group.position.z : PLAYER.z;
    const dx = tx - g.position.x, dz = tz - g.position.z;
    const dh = Math.hypot(dx, dz);
    if (!isGuard) {
      if (c.kind === 'attendee' && c.pvpAngry && typeof standUpAttendee === 'function') standUpAttendee(c);
      const hard = GAME.pvpDifficulty === 'hard';
      // 寻路（39-nav.js）：分轴滑动、绕墙找门 / 洞、踩 1m 台阶；困难模式才搭方块 / 拆方块（拆一块 20 秒）；
      // 简单模式爬不了墙，被挡死时原地什么都不做，5 分钟后带碰撞地走回原位并重置状态
      if (typeof npcNavChase === 'function') {
        const nav = npcNavChase(c, g, tx, tz, ty, hard ? 4.6 : 3.1, dt, { hard, canStep: c.kind !== 'runner', canBuild: hard, canBreak: hard });
        if (nav.returned) { if (dh > 0.04) g.rotation.y = Math.atan2(-dx, -dz); continue; }
        if (nav.gaveUp || nav.returning) {          // 原地待着 / 往家走：不攻击、不攀爬
          c.npcClimbing = false;
          if (g.userData && g.userData.legs) {
            const sw = nav.moved ? Math.sin(now * 8 + c.id) * 0.35 : 0;
            g.userData.legs[0].rotation.x = sw; g.userData.legs[1].rotation.x = -sw;
            g.userData.arms[0].rotation.x = -sw * 0.6; g.userData.arms[1].rotation.x = sw * 0.6;
          }
          if (nav.returning && dh > 0.04) g.rotation.y = Math.atan2(-dx, -dz);
          continue;
        }
        c.npcClimbing = !!nav.climbed;
        c.npcBreaking = !!nav.breaking;
        if (dh > 0.04) g.rotation.y = (c.kind === 'walker' || c.kind === 'runner' || c.kind === 'attendee') ? Math.atan2(-dx, -dz) : Math.atan2(dx, dz);
        if (g.userData && g.userData.legs) {
          if (c.npcBreaking) {
            // 拆方块：对着方块抬手敲（0.5s 一次）
            const sw = Math.sin(now * 6 + c.id) * 0.5;
            g.userData.arms[1].rotation.x = -1.2 + sw * 0.6; g.userData.arms[0].rotation.x = -sw * 0.3;
            g.userData.legs[0].rotation.x = 0; g.userData.legs[1].rotation.x = 0;
          } else if (c.npcClimbing) {
            const sw = Math.sin(now * 5.5 + c.id) * 0.55;
            g.userData.legs[0].rotation.x = sw; g.userData.legs[1].rotation.x = -sw;
            g.userData.arms[0].rotation.x = -sw * 1.15; g.userData.arms[1].rotation.x = sw * 1.15;
          } else {
            const sw = nav.moved ? Math.sin(now * 8 + c.id) * 0.35 : 0;
            g.userData.legs[0].rotation.x = sw; g.userData.legs[1].rotation.x = -sw;
            g.userData.arms[0].rotation.x = -sw * 0.6; g.userData.arms[1].rotation.x = sw * 0.6;
          }
        }
        // 正在拆 / 搭方块时不隔墙打人（下面的攻击判定仍然保留距离和高度差检查）
      }
    }
    // 衰割（操场跑步的成年人）在 PVP 里只会用拳脚：不切换武器、不扔东西，每下 2 点伤害
    if (c.kind === 'runner') {
      if (dh <= 1.9 && now >= (c.atkCd || 0)) {
        c.atkCd = now + 1.0;
        const dir = new THREE.Vector3(dx, 0, dz).normalize();
        if (useGirl) damageCreature(GIRL.creature, 2, dir, 'melee');
        else damagePlayerHearts(2);
        // 攻击动作：普通拳打脚踢；中间有障碍物就用手肘肘开，Z 轴高度差大就伸长手臂
        const targetY = useGirl ? GIRL.group.position.y : PLAYER.y;
        let atk = c.nextAttack === 'kick' ? 'kick' : 'punch';
        let obstacle = false;
        for (let k = 1; k <= 3 && !obstacle; k++) {
          const fx = g.position.x + dx * k / 4, fz = g.position.z + dz * k / 4;
          if (typeof pointBlocked === 'function' && (pointBlocked(fx, g.position.y + 1.0, fz, 0.2) || pointBlocked(fx, targetY + 1.0, fz, 0.2))) obstacle = true;
        }
        if (Math.abs(targetY - g.position.y) > 1.6) atk = 'reach';
        else if (obstacle) atk = 'elbow';
        c.attackType = atk; c.attackDur = 0.36; c.attackT = 0.36;
        if (atk === 'punch' || atk === 'kick') c.nextAttack = atk === 'kick' ? 'punch' : 'kick';
        if (atk === 'elbow') {
          if (typeof spawnHitSparks === 'function') spawnHitSparks(new THREE.Vector3(g.position.x + dx * 0.45, g.position.y + 1.1, g.position.z + dz * 0.45), 10, 'melee');
          if (typeof addBlastHole === 'function') addBlastHole(g.position.x + dx * 0.45, g.position.y + 1.1, g.position.z + dz * 0.45, 0.85);
        }
      }
      continue;
    }
    // 切换武器：间隔 2 秒，切换后 2 秒内不能攻击
    // NPC 也有玩家手里的全部武器（药水除外）：球棒、球拍、各种球和 TNT
    const RANGED = ['baseball', 'basketball', 'soccer', 'shuttle', 'volleyball', 'tnt'];
    const MELEE = ['bat', 'racket'];
    const ranged = RANGED.includes(c.pvpWeapon);
    if (now >= (c.switchCd || 0)) {
      let want = null;
      if (dh > 3.0 && !ranged) want = RANGED[Math.floor(Math.random() * RANGED.length)];
      else if (dh <= 3.0 && ranged) want = MELEE[Math.floor(Math.random() * MELEE.length)];
      if (want) { c.pvpWeapon = want; c.switchCd = now + 2; c.atkCd = Math.max(c.atkCd || 0, now + 2); }
    }
    // 攻击：间隔 1 秒（近战还要求高度差不超过约 2 格，不能隔着楼板打到楼上的玩家）
    if (now >= (c.atkCd || 0)) {
      c.atkCd = now + 1;
      const vdiff = Math.abs((ty || 0) - g.position.y);
      if (dh <= 2.0 && vdiff <= 2.2) {
        const dir = new THREE.Vector3(dx, 0, dz).normalize();
        if (useGirl) damageCreature(GIRL.creature, 7, dir, 'npc');
        else damagePlayerHearts(7);
      } else if (dh < 16 && RANGED.includes(c.pvpWeapon)) {
        npcThrowBall(c, useGirl ? GIRL.group.position : new THREE.Vector3(PLAYER.x, PLAYER.y + 1.0, PLAYER.z), useGirl);
      }
    }
  }
}
function npcThrowBall(c, targetPos, atGirl) {
  const kinds = ['baseball', 'basketball', 'soccer', 'shuttle', 'volleyball', 'tnt'];
  const kind = kinds.includes(c.pvpWeapon) ? c.pvpWeapon : 'volleyball';
  const o = new THREE.Vector3(c.group.position.x, c.group.position.y + 1.25, c.group.position.z);
  const d = new THREE.Vector3(targetPos.x - o.x, targetPos.y + 0.9 - o.y, targetPos.z - o.z);
  const dist = Math.max(1.5, d.length()); d.normalize();
  const speed = clamp(16 + dist * 1.3, 16, 30);
  const e = spawnProjectile(kind, o, { x: d.x * speed, y: d.y * speed, z: d.z * speed }, { fromNpc: true, volleyballDefault: kind === 'volleyball' });
  e.targetGirl = !!atGirl;
}
function updateCreatureKnock(dt) {
  for (const c of CREATURES) {
    if (!c.knock) continue;
    const g = c.group;
    g.position.x += c.knock.x * dt; g.position.z += c.knock.z * dt; g.position.y += c.knock.y * dt;
    c.knock.y -= 18.5 * dt;
    const surf = (typeof supportBelow === 'function') ? supportBelow(g.position.x, g.position.z, g.position.y + 0.2, 0.3) : 0;
    if (surf > -50 && g.position.y <= surf) { g.position.y = surf; c.knock.y = 0; }
    c.knock.x *= (1 - 1.6 * dt); c.knock.z *= (1 - 1.6 * dt);
    c.knock.t -= dt;
    if (c.knock.t <= 0 && g.position.y <= surf + 0.05) c.knock = null;
  }
}
/** 击打 / 投掷命中特效（小光点，几秒消失） */
const FX = { sparks: [] };
function spawnHitSparks(pos, count = 8, source = 'melee') {
  for (let i = 0; i < count; i++) {
    const geo = new THREE.SphereGeometry(0.035, 6, 4);
    const mat = new THREE.MeshBasicMaterial({ color: source === 'throw' ? 0xffe08a : 0xfff3cf, transparent: true, opacity: 0.95, depthWrite: false });
    const m = new THREE.Mesh(geo, mat); m.position.copy(pos);
    m.userData.v = new THREE.Vector3(rand(-1, 1), rand(0.3, 1.6), rand(-1, 1)).multiplyScalar(1.8);
    m.userData.life = rand(0.3, 0.6); m.renderOrder = 5;
    scene.add(m); FX.sparks.push(m);
  }
}
function updateFX(dt) {
  for (let i = FX.sparks.length - 1; i >= 0; i--) {
    const m = FX.sparks[i]; m.userData.life -= dt;
    if (m.userData.life <= 0) { scene.remove(m); m.geometry.dispose(); m.material.dispose(); FX.sparks.splice(i, 1); continue; }
    m.userData.v.y -= 5 * dt; m.position.addScaledVector(m.userData.v, dt); m.material.opacity = Math.max(0, m.userData.life * 1.6);
  }
  if (FX.blasts) {
    for (let i = FX.blasts.length - 1; i >= 0; i--) {
      const b = FX.blasts[i]; b.age += dt;
      const t = b.age / b.life;
      if (t >= 1) { scene.remove(b.mesh); b.mesh.geometry.dispose(); b.mesh.material.dispose(); FX.blasts.splice(i, 1); continue; }
      const m = b.mesh;
      if (b.kind === 'flash') { m.scale.setScalar(0.5 + t * 4.2); m.material.opacity = (1 - t) * 0.95; }
      else if (b.kind === 'fire') { m.scale.setScalar(0.4 + t * 2.6); m.material.opacity = (1 - t) * 0.85; }
      else if (b.kind === 'ring') { m.scale.setScalar(0.5 + t * (b.maxR || 5)); m.material.opacity = (1 - t) * 0.7; }
      else if (b.kind === 'smoke') { m.position.x += (b.vx || 0) * dt; m.position.y += (b.vy || 0) * dt; m.position.z += (b.vz || 0) * dt; m.scale.setScalar(0.7 + t * 1.6); m.material.opacity = (1 - t) * 0.45; }
      else if (b.kind === 'debris') {
        b.v.y -= 16 * dt; m.position.addScaledVector(b.v, dt); m.rotation.x += dt * 5; m.rotation.z += dt * 4;
        if (m.position.y < 0.08) { m.position.y = 0.08; b.v.y = -b.v.y * 0.3; b.v.x *= 0.6; b.v.z *= 0.6; }
      }
    }
  }
}

/* ------------------------------ 声音（程序化，不依赖外部文件） ------------------------------ */
function playHitSound(source = 'melee') {
  if (typeof SOUND === 'undefined' || !SOUND || !SOUND.enabled) return;
  try {
    const ctx = SOUND.ctx, t = ctx.currentTime;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = source === 'throw' ? 'triangle' : 'square';
    o.frequency.setValueAtTime(source === 'throw' ? 420 : 190, t);
    o.frequency.exponentialRampToValueAtTime(source === 'throw' ? 160 : 80, t + 0.16);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    o.connect(g).connect(SOUND.master); o.start(t); o.stop(t + 0.22);
  } catch (e) { }
}
function playSwingSound(heavy = false) {
  if (typeof SOUND === 'undefined' || !SOUND || !SOUND.enabled) return;
  try {
    const ctx = SOUND.ctx, t = ctx.currentTime;
    const len = heavy ? 0.28 : 0.16;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * len), ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) { const k = i / d.length; d[i] = (Math.random() * 2 - 1) * (1 - k) * 0.5; }
    const src = ctx.createBufferSource(); src.buffer = buf;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = heavy ? 420 : 700; f.Q.value = 0.8;
    const g = ctx.createGain(); g.gain.value = heavy ? 0.12 : 0.07;
    src.connect(f).connect(g).connect(SOUND.master); src.start(t);
  } catch (e) { }
}
function playPickupSound() {
  if (typeof SOUND === 'undefined' || !SOUND || !SOUND.enabled) return;
  try {
    const ctx = SOUND.ctx, t = ctx.currentTime;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(520, t); o.frequency.exponentialRampToValueAtTime(880, t + 0.08);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.045, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    o.connect(g).connect(SOUND.master); o.start(t); o.stop(t + 0.18);
  } catch (e) { }
}

/* ------------------------------ 拾取 / 放置 ------------------------------ */
function blockCellKey(x, y, z) { return x.toFixed(2) + ',' + y.toFixed(2) + ',' + z.toFixed(2); }
/** 玩家放的方块（木板 / 羊毛）：按「相邻 6 格有没有方块」只生成露在外面的面。
 *  两个方块贴在一起时，互相贴着的那两个面本来是完全重合的 → 会 z-fighting（花斑、黑点、一条条缝）。
 *  只画露在外面的面就没有重合面了，也不会像整体缩小那样漏出背景缝。 */
const BLOCK_FACE_DEFS = [
  { d: [1, 0, 0], n: [1, 0, 0], v: [[0.5, -0.5, 0.5], [0.5, -0.5, -0.5], [0.5, 0.5, -0.5], [0.5, 0.5, 0.5]] },
  { d: [-1, 0, 0], n: [-1, 0, 0], v: [[-0.5, -0.5, -0.5], [-0.5, -0.5, 0.5], [-0.5, 0.5, 0.5], [-0.5, 0.5, -0.5]] },
  { d: [0, 1, 0], n: [0, 1, 0], v: [[-0.5, 0.5, 0.5], [0.5, 0.5, 0.5], [0.5, 0.5, -0.5], [-0.5, 0.5, -0.5]] },
  { d: [0, -1, 0], n: [0, -1, 0], v: [[-0.5, -0.5, -0.5], [0.5, -0.5, -0.5], [0.5, -0.5, 0.5], [-0.5, -0.5, 0.5]] },
  { d: [0, 0, 1], n: [0, 0, 1], v: [[-0.5, -0.5, 0.5], [0.5, -0.5, 0.5], [0.5, 0.5, 0.5], [-0.5, 0.5, 0.5]] },
  { d: [0, 0, -1], n: [0, 0, -1], v: [[0.5, -0.5, -0.5], [-0.5, -0.5, -0.5], [-0.5, 0.5, -0.5], [0.5, 0.5, -0.5]] }
];
const BLOCK_GEO_CACHE = {};
const BLOCK_MAT_CACHE = {};
function placedBlockMaterial(kind) {
  let m = BLOCK_MAT_CACHE[kind];
  if (!m) { m = new THREE.MeshStandardMaterial({ map: ITEM_TEX[kind], roughness: kind === 'white_wool' ? 0.96 : 0.82 }); BLOCK_MAT_CACHE[kind] = m; }
  return m;
}
/** mask：第 f 位 = 这一面被相邻方块的挡住了（不生成） */
function placedBlockGeometry(mask) {
  if (BLOCK_GEO_CACHE[mask]) return BLOCK_GEO_CACHE[mask];
  const pos = [], nor = [], uv = [], idx = [];
  let n = 0;
  for (let f = 0; f < 6; f++) {
    if (mask & (1 << f)) continue;
    const def = BLOCK_FACE_DEFS[f];
    for (let i = 0; i < 4; i++) { pos.push(def.v[i][0], def.v[i][1], def.v[i][2]); nor.push(def.n[0], def.n[1], def.n[2]); }
    uv.push(0, 0, 1, 0, 1, 1, 0, 1);
    idx.push(n, n + 1, n + 2, n, n + 2, n + 3); n += 4;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeBoundingSphere();
  BLOCK_GEO_CACHE[mask] = g;
  return g;
}
function placedBlockAt(x, y, z) {
  const key = blockCellKey(x, y, z);
  for (const b of (WORLD.placedBlocks || [])) if (b.key === key) return b;
  return null;
}
/** 重新算这个方块要画哪几个面（相邻格有方块就挡掉那面） */
function refreshPlacedBlockMesh(b, force) {
  if (!b || !b.mesh || (b.kind !== 'oak_planks' && b.kind !== 'white_wool')) return;
  let mask = 0;
  for (let f = 0; f < 6; f++) { const d = BLOCK_FACE_DEFS[f].d; if (placedBlockAt(b.x + d[0], b.y + d[1], b.z + d[2])) mask |= (1 << f); }
  if (!force && b.mask === mask) return;
  b.mask = mask;
  b.mesh.geometry = placedBlockGeometry(mask);
}
function refreshPlacedBlockNeighbours(x, y, z) {
  for (let f = 0; f < 6; f++) { const d = BLOCK_FACE_DEFS[f].d; const nb = placedBlockAt(x + d[0], y + d[1], z + d[2]); if (nb) refreshPlacedBlockMesh(nb, false); }
}
function placeBlockAt(kind, x, y, z) {
  if (!ITEM_DEFS[kind] || !ITEM_DEFS[kind].block) return null;
  WORLD.placedBlocks = WORLD.placedBlocks || [];
  const key = blockCellKey(x, y, z);
  if (WORLD.placedBlocks.some(b => b.key === key)) return null;
  // 玩家放的方块永不消失（以前超过 260 块会把最早的挤掉，堆高了飞下去会发现下面的方块和碰撞箱都没了）
  initItemTextures();
  // 木板 / 羊毛：只画露在外面的面（见 placedBlockGeometry）——相邻方块贴着的面不重叠，不会有 z-fighting 花斑/黑缝
  let mesh;
  if (kind === 'oak_planks' || kind === 'white_wool') mesh = new THREE.Mesh(placedBlockGeometry(0), placedBlockMaterial(kind));
  else mesh = makeItemMesh(kind, { block: true });
  mesh.position.set(x, y, z);
  mesh.castShadow = true; mesh.receiveShadow = true; scene.add(mesh);
  const col = addCollider(x - 0.5, x + 0.5, y - 0.5, y + 0.5, z - 0.5, z + 0.5, { tag: 'placed-block', climbable: true });
  const b = { kind, x, y, z, mesh, col, key, baseScale: 1, mask: 0 };
  WORLD.placedBlocks.push(b);
  refreshPlacedBlockMesh(b, true);
  refreshPlacedBlockNeighbours(x, y, z);
  return b;
}
function removePlacedBlock(b, silent) {
  if (!b) return;
  if (b.mesh && b.mesh.parent) b.mesh.parent.remove(b.mesh);
  if (b.col) { const i = COLLIDERS.indexOf(b.col); if (i >= 0) COLLIDERS.splice(i, 1); }
  const i = (WORLD.placedBlocks || []).indexOf(b); if (i >= 0) WORLD.placedBlocks.splice(i, 1);
  refreshPlacedBlockNeighbours(b.x, b.y, b.z);
  if (!silent && typeof spawnHitSparks === 'function') spawnHitSparks(new THREE.Vector3(b.x, b.y, b.z), 8, 'melee');
}
function resetPlacedBlocks() {
  if (typeof resetBlockBreak === 'function') resetBlockBreak();
  for (const b of (WORLD.placedBlocks || []).slice()) removePlacedBlock(b, true);
  WORLD.placedBlocks = [];
  GAME.tntChain = [];
}
/** 射线 ↔ 轴对齐盒（slab 法）：返回进入距离 t、命中轴 axis（'x'|'y'|'z'）与外法线 side（±1），未命中返回 null */
function rayAabb(o, d, x0, x1, y0, y1, z0, z1, maxT) {
  let tmin = 0, tmax = maxT, axis = '', side = 0;
  const axes = [['x', x0, x1], ['y', y0, y1], ['z', z0, z1]];
  for (const [k, lo, hi] of axes) {
    const oo = o[k], dd = d[k];
    if (Math.abs(dd) < 1e-9) { if (oo < lo || oo > hi) return null; continue; }
    let t1 = (lo - oo) / dd, t2 = (hi - oo) / dd, s1 = -1;
    if (t1 > t2) { const tt = t1; t1 = t2; t2 = tt; s1 = 1; }
    if (t1 > tmin) { tmin = t1; axis = k; side = s1; }
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return null;
  }
  if (!axis || tmin < 0 || tmin > maxT) return null;
  return { t: tmin, axis, side };
}
/** 准星真正瞄到的玩家方块（射线穿过方块碰撞箱，取最近的一个） */
function findAimPlacedBlock(maxDist = 3.6) {
  const o = viewOrigin(), d = viewDirVec();
  let best = null, bestT = maxDist;
  for (const b of (WORLD.placedBlocks || [])) {
    const hit = rayAabb(o, d, b.x - 0.5, b.x + 0.5, b.y - 0.5, b.y + 0.5, b.z - 0.5, b.z + 0.5, bestT);
    if (hit && hit.t < bestT) { bestT = hit.t; best = b; }
  }
  return best;
}
/** 我的世界式放置目标：从眼睛沿准星发射射线，只认**最近**命中的那一个表面（墙、地面、屋顶、已有方块……），
 *  按《我的世界》的规则：命中的那一格沿命中面的法线整格平移 1 —— 方块贴在准星所指的那个面外侧。
 *  · 三个轴都严格对齐 1m 网格（中心永远是整数 + 0.5）。
 *  · 这个面外侧放不下时（那格被别的碰撞盒 / 自己的碰撞箱占住）就**放不了**（返回 null），
 *    不会再像以前那样「跳过这个面、把方块丢到后面更远的另一个表面上」。
 *  · 命中面本身不在网格上时（0.3m 厚的墙内侧、花坛顶、树干……），命中的那一格按「命中点往面里退
 *    0.5mm 取整」再加一格法线来算：格子始终落在命中面外侧，不会压住命中物体。 */
function findPlaceTarget(maxDist = 4.5, opts = null) {
  const o = viewOrigin(), d = viewDirVec();
  let hit = null;
  for (const c of COLLIDERS) {
    if (c.blastGone) continue;
    const h = rayAabb(o, d, c.x0, c.x1, c.y0, c.y1, c.z0, c.z1, maxDist);
    if (!h) continue;
    if (hit && h.t >= hit.t) continue;
    const hx = o.x + d.x * h.t, hy = o.y + d.y * h.t, hz = o.z + d.z * h.t;
    // 被 TNT 炸开的薄墙 / 被炸掉的道具不算有效表面（射线穿过破洞继续往后找）
    if (!c.ramp && typeof blastOpensCollider === 'function' && blastOpensCollider(c, hx, hy, hz)) continue;
    hit = { t: h.t, axis: h.axis, side: h.side, x: hx, y: hy, z: hz, col: c };
  }
  // 草地 / 广场地面（y = 0）
  if (d.y < -1e-6) {
    const tg = (0 - o.y) / d.y;
    if (tg > 0 && tg <= maxDist && (!hit || tg < hit.t)) hit = { t: tg, axis: 'y', side: 1, x: o.x + d.x * tg, y: 0, z: o.z + d.z * tg, col: null };
  }
  if (!hit) return null;
  // 坡道 / 楼梯斜面不是 1m 方块的贴合面：不把方块穿过去放到楼梯后面
  if (hit.col && hit.col.ramp) return null;

  const ax = hit.axis, side = hit.side;
  const nx = ax === 'x' ? side : 0, ny = ax === 'y' ? side : 0, nz = ax === 'z' ? side : 0;
  // 命中的那一格 = 命中点往命中面里退 0.5mm 取整；放置格 = 那一格沿法线平移 1 格
  const inside = -side * 0.0005;
  const hcx = Math.floor(hit.x + (ax === 'x' ? inside : 0)) + 0.5;
  const hcy = Math.floor(hit.y + (ax === 'y' ? inside : 0)) + 0.5;
  const hcz = Math.floor(hit.z + (ax === 'z' ? inside : 0)) + 0.5;
  let cx = hcx + nx, cy = hcy + ny, cz = hcz + nz;
  // 保险：放置格不能压住命中的那个碰撞盒（非整格对齐的厚墙等极端情况），压住就沿法线再往外挪一格
  const hc = hit.col;
  const overlapsHit = (px, py, pz) => {
    if (!hc) return false;
    const e = 1e-4;
    return px + 0.5 > hc.x0 + e && px - 0.5 < hc.x1 - e && py + 0.5 > hc.y0 + e && py - 0.5 < hc.y1 - e && pz + 0.5 > hc.z0 + e && pz - 0.5 < hc.z1 - e;
  };
  const usable = (px, py, pz) => {
    if (overlapsHit(px, py, pz)) return false;
    // 不能放进自己的碰撞箱（跳起来碰撞箱离地时就能在脚下放）
    if (px + 0.5 > PLAYER.x - PLAYER.radius && px - 0.5 < PLAYER.x + PLAYER.radius &&
        pz + 0.5 > PLAYER.z - PLAYER.radius && pz - 0.5 < PLAYER.z + PLAYER.radius &&
        py + 0.5 > PLAYER.y + 0.001 && py - 0.5 < PLAYER.y + PLAYER.height) return false;
    // 目标格必须是空的（不能嵌进墙、地面或其他方块里）
    if (pointBlocked(px, py, pz, 0.45)) return false;
    // 距离限制（与我的世界的放置距离一致，约 4.5 格）
    if (Math.hypot(px - o.x, py - o.y, pz - o.z) > maxDist + 0.8) return false;
    return true;
  };
  for (let k = 0; k < 4 && overlapsHit(cx, cy, cz); k++) { cx += nx; cy += ny; cz += nz; }
  if (usable(cx, cy, cz)) return { x: cx, y: cy, z: cz, t: hit.t, nx, ny, nz };
  // 一直按住放置键时（opts.hold）：准星正对着的那一格放不下（被自己身体 / 已有方块占住）→
  // 就在命中那一列往上叠（像继续往上垒墙），长按不会「放一会儿就停」。
  // 但如果命中那一列就是自己脚下（低头对着地板一直按），不能往上叠 —— 否则会在自己头顶放方块。
  if (opts && opts.hold) {
    const pcx = Math.floor(PLAYER.x) + 0.5, pcz = Math.floor(PLAYER.z) + 0.5;
    const ownColumn = Math.abs(hcx - pcx) < 0.01 && Math.abs(hcz - pcz) < 0.01;
    if (!ownColumn) {
      for (let k = 1; k <= 6; k++) {
        const px = hcx, py = hcy + k, pz = hcz;
        if (usable(px, py, pz)) return { x: px, y: py, z: pz, t: hit.t, nx: 0, ny: 1, nz: 0 };
      }
    }
  }
  return null;
}
function destroyPlacedBlocks(x, y, z, R) {
  for (const b of (WORLD.placedBlocks || []).slice()) if (Math.hypot(b.x - x, b.y - y, b.z - z) <= R) removePlacedBlock(b, true);
}


function tryPickup(quiet = false) {
  if (GAME.over || !PLAYER.started || PLAYER.paused || inAnyModal()) return false;
  const e = findAimItem();
  if (!e) return false;
  const added = invAdd(e.kind, 1);
  if (added <= 0) return false;
  removeWorldItem(e);
  playPickupSound();
  updateInteractPrompt(true);
  return true;
}
function removeWorldItem(e) {
  if (e.group && e.group.parent) e.group.parent.remove(e.group);
  const i = ITEM_WORLD.entities.indexOf(e); if (i >= 0) ITEM_WORLD.entities.splice(i, 1);
}
/** 把手中的一件物品放到准星所指的地面（没有物品时返回 false） */
/** 把手中的一件物品放到准星所指的地面（没有物品时返回 false）；opts.hold = 长按连发（放不下时往上叠） */
function tryPlace(opts = null) {
  if (GAME.over || !PLAYER.started || PLAYER.paused || inAnyModal()) return false;
  const s = INV.hotbar[INV.sel];
  if (!s) return false;
  const def = ITEM_DEFS[s.kind];
  const o = viewOrigin(), d = viewDirVec();
  // 方块物品（橡木木板 / 白色羊毛 / TNT）：我的世界式放置 —— 从眼睛沿准星发射射线，找最近的表面
  // （墙、地面、屋顶、已有方块……），把方块贴在准星所指的那个面外侧；不再无视俯仰角一律放到“前方 2.2m 的地面上”
  if (def.block) {
    const target = findPlaceTarget(4.5, opts);
    if (!target) return false;
    if (!invConsumeSelected(1)) return false;
    placeBlockAt(s.kind, target.x, target.y, target.z);
    playPickupSound(); updateInteractPrompt(true); return true;
  }
  // 沿视线向前找落点：先试地面，再试准星方向 1.6m 处
  // 坐着时 PLAYER.y 是座面高度（不是脚底），落点要按椅子所在的那层地面来算
  const footY = PLAYER.seated ? ((PLAYER.seat && PLAYER.seat.fy !== undefined) ? PLAYER.seat.fy : 0) : PLAYER.y;
  let tx = PLAYER.x + d.x * 1.7, tz = PLAYER.z + d.z * 1.7, ty = footY + 0.02;
  // 往下看时落点随俯仰变近；找地面
  for (let step = 0.4; step <= 4.2; step += 0.2) {
    const px = o.x + d.x * step, py = o.y + d.y * step, pz = o.z + d.z * step;
    if (py <= footY + 0.02 && d.y < -0.05) { tx = px; tz = pz; break; }
  }
  // 检查落点是否被挡住，否则退回到玩家面前
  const restY = (s.kind === 'volleyball') ? VOLLEY.diameter / 2 : (def.restOffset !== undefined ? def.restOffset : 0.48);
  let surf = supportBelow(tx, tz, footY + 0.25);
  if (surf < -50) surf = footY;
  ty = surf + restY;
  if (pointBlocked(tx, ty, tz, s.kind === 'volleyball' ? Math.min(0.9, VOLLEY.diameter / 2) : 0.12)) {
    tx = PLAYER.x + d.x * 0.9; tz = PLAYER.z + d.z * 0.9;
    surf = supportBelow(tx, tz, footY + 0.25); if (surf < -50) surf = footY;
    ty = surf + restY;
    if (pointBlocked(tx, ty, tz, s.kind === 'volleyball' ? Math.min(0.9, VOLLEY.diameter / 2) : 0.12)) return false;
  }
  if (!invConsumeSelected(1)) return false;
  spawnWorldItem(s.kind, tx, ty, tz, { yaw: rand(0, TAU) });
  playPickupSound();
  updateInteractPrompt(true);
  return true;
}
/** 电脑右键（手机「放置」键）：坐着时按手里的东西放方块 / 扔球 / 喝药水（空手才站起来）；
 *  对准物品先拾取；对准椅子坐上去；否则放置。返回是否真的放置了（用于右键长按连发） */
function contextAction() {
  if (GAME.over || !PLAYER.started || PLAYER.paused || inAnyModal()) return false;
  // 坐在椅子上也能正常用右键：手里有方块就放方块、有球/棒/药水就扔出去 / 喝，空手才站起来
  if (PLAYER.seated) return typeof seatedRightClick === 'function' ? seatedRightClick() : false;
  if (findAimItem()) { tryPickup(); return false; }
  // 对准椅子 / 长椅 / 沙发 → 坐上去（跳跃站起来）。如果椅子前面还挡着墙或方块，就不抢放置
  if (typeof findAimSeat === 'function') {
    const hit = findAimSeat();
    if (hit) {
      const o = viewOrigin(), d = viewDirVec();
      const solid = (typeof nearestSolidDist === 'function') ? nearestSolidDist(o, d, 4.5) : Infinity;
      if (hit.t <= solid + 0.25 && sitOnSeat(hit.seat)) return false;
    }
  }
  return tryPlace();
}
/** 放置键长按连发（手机长按「放置」按钮 / 电脑按住右键）：第一次按下已经放了一次，按住约 0.3 秒后每 0.18 秒再放一次。
 *  连发时把 opts.hold 传下去：准星那一格被自己身体 / 方块占住时改成往上叠，长按不会「放一会儿就停」。 */
function startHoldPlace() {
  if (!PLAYER.started || GAME.over) return;
  if (!ITEM_WORLD.holdPlace) { ITEM_WORLD.holdPlace = true; ITEM_WORLD.holdPlaceStart = performance.now() / 1000; ITEM_WORLD.placeCd = 0; }
}
function stopHoldPlace() { ITEM_WORLD.holdPlace = false; ITEM_WORLD.placeCd = 0; }
function updateHoldPlace() {
  if (!ITEM_WORLD.holdPlace) return;
  if (!PLAYER.started || GAME.over || inAnyModal() || document.body.classList.contains('photo-mode')) { stopHoldPlace(); return; }
  const now = performance.now() / 1000;
  if (now - ITEM_WORLD.holdPlaceStart < 0.3) return;
  if (now < ITEM_WORLD.placeCd) return;
  ITEM_WORLD.placeCd = now + 0.18;
  tryPlace({ hold: true });
}

/* ------------------------------ 攻击 / 投掷 ------------------------------ */
function spawnProjectile(kind, origin, velocity, opts = {}) {
  const def = ITEM_DEFS[kind];
  const e = {
    id: ITEM_WORLD.nextId++, kind, group: makeItemMesh(kind), def,
    x: origin.x, y: origin.y, z: origin.z, vx: velocity.x, vy: velocity.y, vz: velocity.z,
    state: 'flying', home: null, hitSet: new Set(), age: 0, spin: 0, spawnT: kind === 'volleyball' ? 0.02 : 0.1,
    noGravity: !!def.noGravity, explosive: !!def.explosive, radius: def.radius || 0.1
  };
  if (opts.fromNpc) { e.fromNpc = true; e.ownerId = opts.ownerId; }
  if (kind === 'volleyball') {
    if (opts.volleyballDefault) { e.radius = VOLLEY.baseDiameter / 2; e.group.scale.setScalar(1); e.volleyFixed = true; }
    else { e.radius = VOLLEY.diameter / 2; e.group.scale.setScalar(VOLLEY.diameter / VOLLEY.baseDiameter); }
  }
  e.group.position.set(e.x, e.y, e.z);
  e.baseScale = e.group.scale.x || 1;
  e.idle = 0; e.expireAt = 0;
  scene.add(e.group); ITEM_WORLD.entities.push(e);
  e.group.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return e;
}
function launchWorldItem(e, dir, speed) {
  e.state = 'flying'; e.hitSet = new Set(); e.age = 0; e.spawnT = 0.12;
  e.vx = dir.x * speed; e.vy = dir.y * speed + (e.noGravity ? 0 : 2.0); e.vz = dir.z * speed;
}
/** 取消正在进行的方块挖掘并恢复方块外观 */
function resetBlockBreak() {
  const b = ITEM_WORLD.breakBlock;
  if (b && b.mesh) { try { b.mesh.scale.setScalar(b.baseScale || 1); } catch (e) { } }
  ITEM_WORLD.breakBlock = null; ITEM_WORLD.breakT = 0;
}
/** 长按挖方块：必须一直按住攻击键、准星一直对着同一块方块，约 0.45 秒后挖掉（PVP / 普通模式通用） */
function updateBlockBreaking(dt) {
  const b = ITEM_WORLD.breakBlock;
  if (!b) return;
  const cancel = () => resetBlockBreak();
  if (inAnyModal() || GAME.over || !PLAYER.started || !ITEM_WORLD.holdAttack || !(WORLD.placedBlocks || []).includes(b)) return cancel();
  if (findAimPlacedBlock(3.6) !== b) return cancel();
  ITEM_WORLD.breakT += dt;
  ITEM_WORLD.breakFx = (ITEM_WORLD.breakFx || 0) - dt;
  if (ITEM_WORLD.breakFx <= 0) {
    ITEM_WORLD.breakFx = 0.14;
    if (typeof spawnHitSparks === 'function') spawnHitSparks(new THREE.Vector3(b.x, b.y, b.z), 3, 'melee');
    if (typeof playHitSound === 'function') playHitSound('melee');
  }
  const need = 0.45;
  // 挖掘进度反馈：方块越挖越明显地轻微晃动
  if (b.mesh) {
    const k = Math.min(0.07, ITEM_WORLD.breakT / need * 0.07);
    b.mesh.scale.setScalar((b.baseScale || 1) * (1 + k * Math.sin(ITEM_WORLD.breakT * 55)));
  }
  if (ITEM_WORLD.breakT >= need) {
    if (b.mesh) b.mesh.scale.setScalar(b.baseScale || 1);
    removePlacedBlock(b);
    ITEM_WORLD.breakBlock = null; ITEM_WORLD.breakT = 0;
  }
}
function doAttack() {
  if (GAME.over || !PLAYER.started || PLAYER.paused || inAnyModal()) return null;
  const now = performance.now() / 1000;
  // 长按 1 秒后进入连发：默认每 0.1s 一次（每秒 10 次）；排球等道具可以有自己的更快间隔
  const holdFiring = !!(ITEM_WORLD.holdAttack && now - ITEM_WORLD.holdStart >= 1.0);
  if (now < ITEM_WORLD.cd) return null;
  const sel = invSelected();
  const def = sel ? ITEM_DEFS[sel.kind] : null;
  const o = viewOrigin(), d = viewDirVec();
  if (def && def.potion) {
    if (ITEM_WORLD.drink) return null;
    ITEM_WORLD.drink = { kind: sel.kind, until: now + 1.0 };
    return { type: 'drink', kind: sel.kind };
  }
  // 我的世界式挖掘：准星对准玩家放下的方块时优先挖方块（长按攻击键约 0.45 秒挖掉；
  // 任何手持物品都可以，PVP 模式同样有效）。如果准星先对准了更近的生物，仍然优先攻击生物。
  const meleeReach = def && def.weapon ? 2.9 : 2.35;
  const aimCreature = findAimCreature(meleeReach, 0.6);
  const aimBlock = aimCreature ? null : findAimPlacedBlock(3.6);
  if (aimBlock) {
    if (ITEM_WORLD.breakBlock !== aimBlock) {
      resetBlockBreak();
      ITEM_WORLD.breakBlock = aimBlock; ITEM_WORLD.breakT = 0; ITEM_WORLD.breakFx = 0;
      ITEM_WORLD.swingT = 0; ITEM_WORLD.swing = 1;
      playSwingSound(false);
    }
    return { type: 'break', kind: aimBlock.kind, progress: ITEM_WORLD.breakT };
  }
  resetBlockBreak();
  ITEM_WORLD.swingT = 0; ITEM_WORLD.swing = 1;
  if (def && def.ball) {
    const bat = hasBatOrRacket();
    if (def.explosive) {
      // TNT：沿视线笔直扔出，不受重力 / 球棒加成影响
      invConsumeSelected(1);
      const speed = def.speed;
      const origin = new THREE.Vector3(o.x + d.x * 0.5, o.y + d.y * 0.5 - 0.1, o.z + d.z * 0.5);
      spawnProjectile('tnt', origin, { x: d.x * speed, y: d.y * speed, z: d.z * speed });
      ITEM_WORLD.cd = now + (holdFiring ? (def.holdCd || 0.1) : 0.5);
      playSwingSound(false);
      return { type: 'throw', kind: 'tnt', straight: true };
    }
    // 排球等 noGravity 球：沿准星笔直飞行，不受重力 / 球棒加成影响
    if (def.noGravity) {
      invConsumeSelected(1);
      const speed = def.speed;
      const rad = sel.kind === 'volleyball' ? VOLLEY.diameter / 2 : (def.radius || 0.1);
      const off = Math.max(0.5, rad + 0.25);
      // 生成点严格落在准星射线上（以前 y 方向多减了 0.1，球心比瞄准线低 10cm，
      // 排球看起来就会偏在准星下面 —— 直飞的球应当正好从准星中心出去）
      const origin = new THREE.Vector3(o.x + d.x * off, o.y + d.y * off, o.z + d.z * off);
      spawnProjectile(sel.kind, origin, { x: d.x * speed, y: d.y * speed, z: d.z * speed });
      ITEM_WORLD.cd = now + (holdFiring ? (def.holdCd || 0.1) : (def.cd || 0.42));
      playSwingSound(bat);
      return { type: 'throw', kind: sel.kind, straight: true };
    }
    // 投掷 / 用球棒击球
    const speed = def.speed * (bat ? 1.45 : 1.0);
    invConsumeSelected(1);
    const origin = new THREE.Vector3(o.x + d.x * 0.5, o.y + d.y * 0.5 - 0.1, o.z + d.z * 0.5);
    spawnProjectile(sel.kind, origin, { x: d.x * speed, y: d.y * speed + (bat ? 2.6 : 1.7), z: d.z * speed });
    ITEM_WORLD.cd = now + (holdFiring ? (def.holdCd || 0.1) : (def.cd || 0.42));
    playSwingSound(bat);
    return { type: 'throw', kind: sel.kind, bat };
  }
  // 近战：先看生物，再看地上的球
  const dmg = def && def.weapon ? 7 : 1;
  let result = { type: 'swing', damage: dmg };
  const target = aimCreature;
  if (target) {
    damageCreature(target, dmg, d, 'melee');
    result = { type: 'hit', target: target.kind, damage: dmg, hp: target.hp };
  }
  if (def && def.weapon) {
    const ball = findAimItem(2.6, 0.5);
    if (ball && ball.def.ball) {
      launchWorldItem(ball, d, ball.kind === 'volleyball' ? ITEM_DEFS.volleyball.speed : (sel.kind === 'bat' ? 24 : 18));
      result.ball = ball.kind; result.type = result.type === 'hit' ? 'hit+ball' : 'ball';
      playHitSound('throw');
    } else if (result.type !== 'hit' && sel.kind === 'bat') {
      // 手持「棒球棍」攻击、背包里有球时，像击球一样把球打出去（不变的原有逻辑）
      const ballKind = ['baseball', 'basketball', 'soccer', 'shuttle', 'volleyball'].find(k => invHasKind(k));
      if (ballKind) {
        const bdef = ITEM_DEFS[ballKind];
        // 从背包 / 快捷栏扣除一件球
        for (const list of [INV.hotbar, INV.bag]) { let done = false; for (const sl of list) { if (sl && sl.kind === ballKind) { sl.count--; if (sl.count <= 0) { const idx = list.indexOf(sl); list[idx] = null; } done = true; break; } } if (done) break; }
        invRefreshUI();
        const speed = bdef.speed * (bdef.noGravity ? 1.0 : 1.5);
        // 直飞的球（排球）生成点同样严格落在准星射线上；有重力的球保留原来的小下偏（抛出去会走弧线）
        const origin = new THREE.Vector3(o.x + d.x * 0.7, o.y + d.y * 0.7 - (bdef.noGravity ? 0 : 0.1), o.z + d.z * 0.7);
        spawnProjectile(ballKind, origin, { x: d.x * speed, y: d.y * speed + (bdef.noGravity ? 0 : 2.8), z: d.z * speed });
        result.ball = ballKind; result.type = 'ball'; result.batHit = true;
        playHitSound('throw');
      }
    } else if (result.type !== 'hit' && sel.kind === 'racket') {
      // 手持「羽毛球拍」攻击：像用球拍击球一样打出一只「羽毛球」（不再凭空扔棒球，也不会什么都不发生）
      const sdef = ITEM_DEFS.shuttle;
      const speed = sdef.speed * 1.45;
      const origin = new THREE.Vector3(o.x + d.x * 0.7, o.y + d.y * 0.7 - 0.1, o.z + d.z * 0.7);
      spawnProjectile('shuttle', origin, { x: d.x * speed, y: d.y * speed + 2.8, z: d.z * speed });
      result.ball = 'shuttle'; result.type = 'ball'; result.batHit = true;
      playHitSound('throw');
    }
  }
  ITEM_WORLD.cd = now + (holdFiring ? 0.1 : (def && def.weapon ? 0.5 : 0.3));
  playSwingSound(!!(def && def.weapon));
  return result;
}

/* ------------------------------ TNT 爆炸 ------------------------------ */
/** 连锁引爆：5 格范围内放置好的 TNT 方块，检测到附近有 TNT 爆炸后延迟一小会儿跟着爆炸（像我的世界一样） */
function scheduleTntChain(x, y, z, R) {
  if (!GAME.tntChain) GAME.tntChain = [];
  const now = performance.now() / 1000;
  for (const b of (WORLD.placedBlocks || []).slice()) {
    if (b.kind !== 'tnt' || b._fuseTnt) continue;
    if (Math.hypot(b.x - x, b.y - y, b.z - z) > R) continue;
    b._fuseTnt = true;
    GAME.tntChain.push({ x: b.x, y: b.y, z: b.z, at: now + 0.12 + Math.random() * 0.12 });
  }
}
/** 每帧处理待引爆的 TNT 方块：从地图上移除方块本身，然后在它的位置爆炸 */
function updateTntChain() {
  if (!GAME.tntChain || !GAME.tntChain.length) return;
  const now = performance.now() / 1000;
  for (let i = 0; i < GAME.tntChain.length; i++) {
    const t = GAME.tntChain[i];
    if (now < t.at) continue;
    GAME.tntChain.splice(i, 1); i--;
    const b = (WORLD.placedBlocks || []).find(p => p.kind === 'tnt' && Math.abs(p.x - t.x) < 0.01 && Math.abs(p.y - t.y) < 0.01 && Math.abs(p.z - t.z) < 0.01);
    if (b) removePlacedBlock(b, true);
    explodeTNT(t.x, t.y, t.z);
  }
}
function explodeTNT(x, y, z) {
  const R = 5;
  GAME.shake = 1;
  playBoomSound();
  spawnExplosionFx(x, y, z, R);
  GAME.explosions = (GAME.explosions || 0) + 1;
  // 先记录 5 格内放下的 TNT，让它们连锁爆炸（普通模式和 PVP 都会触发）
  scheduleTntChain(x, y, z, R);
  if (GAME.pvp) {
    // PVP：不伤害玩家 / NPC，也不破坏地图；只把附近的人按方向击飞（最远约 10 格）
    for (const c of CREATURES) {
      if (!c.alive) continue;
      const p = creatureAimPoint(c);
      const dx = p.x - x, dz = p.z - z;
      const dist = Math.max(0.6, Math.hypot(dx, dz));
      if (dist > R) continue;
      const k = 1 - dist / R;
      c.knock = { x: dx / dist * (8 + 13 * k), y: 4 + 8 * k, z: dz / dist * (8 + 13 * k), t: 0.95 };
    }
    {
      const dx = PLAYER.x - x, dz = PLAYER.z - z;
      const dist = Math.max(0.6, Math.hypot(dx, dz));
      if (dist <= R) {
        const k = 1 - dist / R;
        PLAYER.knock = { x: dx / dist * (8 + 13 * k), z: dz / dist * (8 + 13 * k), t: 0.95 };
        PLAYER.vy = Math.max(PLAYER.vy || 0, 4 + 6 * k);
        PLAYER.onGround = false;
      }
    }
    return;
  }
  if (typeof destroyPlacedBlocks === 'function') destroyPlacedBlocks(x, y, z, R);
  // 真·挖洞：给全场景材质记录爆炸球（按 1m 方块挖掉墙体和地面），并在地面留下可走进去的弹坑
  if (typeof addBlastHole === 'function') addBlastHole(x, y, z, R);
  if (typeof addCrater === 'function') addCrater(x, y, z, R);
  // 半径 5 格内的其他生物（不含玩家）直接死亡
  for (const c of CREATURES.slice()) {
    if (!c.alive) continue;
    const p = creatureAimPoint(c);
    if (Math.hypot(p.x - x, p.y - y, p.z - z) <= R) {
      damageCreature(c, 9999, new THREE.Vector3(p.x - x, 0, p.z - z).normalize(), 'tnt');
    }
  }
  // 爆炸范围内的草地方块 / 教学楼方块被炸掉
  if (typeof destroyWorldBlocks === 'function') destroyWorldBlocks(x, y, z, R);
}

function spawnExplosionFx(x, y, z, R) {
  if (!FX.blasts) FX.blasts = [];
  const t = performance.now() / 1000;
  // 闪光
  const flash = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 12), new THREE.MeshBasicMaterial({ color: 0xffe7ac, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending }));
  flash.position.set(x, y, z); flash.scale.setScalar(0.5); scene.add(flash);
  FX.blasts.push({ mesh: flash, age: 0, life: 0.32, kind: 'flash' });
  // 火球
  for (let i = 0; i < 3; i++) {
    const fire = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 9), new THREE.MeshBasicMaterial({ color: i === 0 ? 0xffb347 : 0xff6a1f, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }));
    fire.position.set(x + rand(-0.5, 0.5), y + rand(-0.2, 0.5), z + rand(-0.5, 0.5));
    fire.scale.setScalar(0.4 + i * 0.25); scene.add(fire);
    FX.blasts.push({ mesh: fire, age: 0, life: 0.5 + i * 0.08, kind: 'fire' });
  }
  // 冲击波圆环
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.8, 1.1, 40), new THREE.MeshBasicMaterial({ color: 0xfff0c8, transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.set(x, Math.max(y, y - 0.5) + 0.1, z); scene.add(ring);
  FX.blasts.push({ mesh: ring, age: 0, life: 0.7, kind: 'ring', maxR: R });
  // 烟雾
  for (let i = 0; i < 10; i++) {
    const smoke = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ color: i % 2 ? 0x4b4640 : 0x777066, transparent: true, opacity: 0.55, depthWrite: false }));
    smoke.position.set(x + rand(-1.2, 1.2), y + rand(0, 1.4), z + rand(-1.2, 1.2));
    smoke.scale.setScalar(rand(0.6, 1.4)); scene.add(smoke);
    FX.blasts.push({ mesh: smoke, age: 0, life: rand(1.0, 1.9), kind: 'smoke', vx: rand(-1, 1), vy: rand(0.8, 2.4), vz: rand(-1, 1) });
  }
  // 碎块
  for (let i = 0; i < 18; i++) {
    const deb = new THREE.Mesh(new THREE.BoxGeometry(rand(0.12, 0.3), rand(0.12, 0.3), rand(0.12, 0.3)), new THREE.MeshStandardMaterial({ color: i % 3 === 0 ? 0x4e9a3f : (i % 3 === 1 ? 0xd8d2c2 : 0x777066), roughness: 0.9 }));
    deb.position.set(x + rand(-0.6, 0.6), y + rand(0, 0.8), z + rand(-0.6, 0.6)); deb.castShadow = false; scene.add(deb);
    const v = new THREE.Vector3(rand(-1, 1), rand(0.8, 1.6), rand(-1, 1)).normalize().multiplyScalar(rand(4, 9));
    FX.blasts.push({ mesh: deb, age: 0, life: rand(0.8, 1.5), kind: 'debris', v });
  }
}

function playBoomSound() {
  if (typeof SOUND === 'undefined' || !SOUND || !SOUND.enabled) return;
  try {
    const ctx = SOUND.ctx, t = ctx.currentTime;
    const len = 0.7;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * len), ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) { const k = i / d.length; d[i] = (Math.random() * 2 - 1) * Math.pow(1 - k, 2.2); }
    const src = ctx.createBufferSource(); src.buffer = buf;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(700, t); f.frequency.exponentialRampToValueAtTime(80, t + 0.6);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.35, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
    src.connect(f).connect(g).connect(SOUND.master); src.start(t);
    const o = ctx.createOscillator(), og = ctx.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(38, t + 0.45);
    og.gain.setValueAtTime(0.3, t); og.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
    o.connect(og).connect(SOUND.master); o.start(t); o.stop(t + 0.6);
  } catch (e) { }
}

/* ------------------------------ 投掷物每帧更新 ------------------------------ */
/** 球体沿 dir 扫描固定碰撞盒（碰撞盒按球半径向外扩）：返回最近命中 { t, nx, ny, nz } 或 null */
function sweepBallColliders(e, dir, maxT) {
  const ox = e.x, oy = e.y, oz = e.z;
  const r = e.radius || (e.def && e.def.radius) || 0.1;
  const tx = ox + dir.x * maxT, ty = oy + dir.y * maxT, tz = oz + dir.z * maxT;
  const sx0 = Math.min(ox, tx) - r - 0.01, sx1 = Math.max(ox, tx) + r + 0.01;
  const sy0 = Math.min(oy, ty) - r - 0.01, sy1 = Math.max(oy, ty) + r + 0.01;
  const sz0 = Math.min(oz, tz) - r - 0.01, sz1 = Math.max(oz, tz) + r + 0.01;
  let bestT = maxT, nx = 0, ny = 0, nz = 0, found = false;
  const o = { x: ox, y: oy, z: oz };
  for (const c of COLLIDERS) {
    if (c.ramp || c.blastGone) continue;
    if (c.x1 + r < sx0 || c.x0 - r > sx1 || c.y1 + r < sy0 || c.y0 - r > sy1 || c.z1 + r < sz0 || c.z0 - r > sz1) continue;
    const h = rayAabb(o, dir, c.x0 - r, c.x1 + r, c.y0 - r, c.y1 + r, c.z0 - r, c.z1 + r, bestT);
    if (!h || h.t >= bestT) continue;
    if (typeof blastOpensCollider === 'function' && blastOpensCollider(c, ox + dir.x * h.t, oy + dir.y * h.t, oz + dir.z * h.t)) continue;
    bestT = h.t; nx = h.axis === 'x' ? h.side : 0; ny = h.axis === 'y' ? h.side : 0; nz = h.axis === 'z' ? h.side : 0; found = true;
  }
  return found ? { t: bestT, nx, ny, nz } : null;
}
/** 把卡进碰撞盒里的球沿最小穿透方向推出来，避免“粘在墙上” */
function depenetrateBall(e) {
  const r = (e.radius || (e.def && e.def.radius) || 0.1) * 0.98;
  for (let pass = 0; pass < 3; pass++) {
    let best = null;
    for (const c of COLLIDERS) {
      if (c.ramp || c.blastGone) continue;
      const x0 = c.x0 - r, x1 = c.x1 + r, y0 = c.y0 - r, y1 = c.y1 + r, z0 = c.z0 - r, z1 = c.z1 + r;
      if (e.x <= x0 || e.x >= x1 || e.y <= y0 || e.y >= y1 || e.z <= z0 || e.z >= z1) continue;
      if (typeof blastOpensCollider === 'function' && blastOpensCollider(c, e.x, e.y, e.z)) continue;
      const dx = Math.min(e.x - x0, x1 - e.x), dy = Math.min(e.y - y0, y1 - e.y), dz = Math.min(e.z - z0, z1 - e.z);
      const m = Math.min(dx, dy, dz);
      if (!best || m < best.m) best = { m, dx, dy, dz, x0, x1, y0, y1, z0, z1 };
    }
    if (!best) return;
    if (best.m === best.dy) e.y = (e.y - best.y0 < best.y1 - e.y) ? best.y0 - 0.002 : best.y1 + 0.002;
    else if (best.m === best.dx) e.x = (e.x - best.x0 < best.x1 - e.x) ? best.x0 - 0.002 : best.x1 + 0.002;
    else e.z = (e.z - best.z0 < best.z1 - e.z) ? best.z0 - 0.002 : best.z1 + 0.002;
  }
}
/** 球的环境反弹：碰到墙 / 地面 / 方块 / 围栏都会弹回去；普通球每次碰撞损耗一点能量直到停下，
    排球（volleyball）每次都是完全弹性反弹，速度永远不衰减。返回球下方的地面高度。 */
function moveBallWithBounce(e, dt) {
  const def = e.def, r = e.radius || def.radius || 0.1;
  const elastic = e.kind === 'volleyball';
  const wallRest = elastic ? 1 : 0.72, wallFric = elastic ? 1 : 0.94;
  const groundRest = elastic ? 1 : 0.6, groundFric = elastic ? 1 : 0.86;
  if (!e.noGravity) e.vy -= 18.5 * dt;
  // 先确保没有卡在墙里（例如贴着墙生成 / 被挤进碰撞盒）
  if (pointBlocked(e.x, e.y, e.z, r * 0.97)) depenetrateBall(e);
  let remaining = dt;
  for (let bounce = 0; bounce < 4 && remaining > 1e-5; bounce++) {
    const vx = e.vx, vy = e.vy, vz = e.vz;
    const speed = Math.hypot(vx, vy, vz);
    if (speed < 1e-5) break;
    const dir = { x: vx / speed, y: vy / speed, z: vz / speed };
    const maxT = speed * remaining;
    const hit = sweepBallColliders(e, dir, maxT);
    if (!hit) { e.x += dir.x * maxT; e.y += dir.y * maxT; e.z += dir.z * maxT; remaining = 0; break; }
    const adv = Math.max(0, hit.t - 0.001);
    e.x += dir.x * adv; e.y += dir.y * adv; e.z += dir.z * adv;
    remaining -= adv / speed;
    const { nx, ny, nz } = hit;
    if (nx) { e.vx = -e.vx * wallRest; if (!elastic) { e.vy *= wallFric; e.vz *= wallFric; } }
    else if (ny) { e.vy = -e.vy * wallRest; if (!elastic) { e.vx *= wallFric; e.vz *= wallFric; } }
    else if (nz) { e.vz = -e.vz * wallRest; if (!elastic) { e.vx *= wallFric; e.vy *= wallFric; } }
  }
  // 地面 / 台阶 / 弹坑（supportBelow 处理平地、斜坡、方块顶、地板）
  let surf = supportBelow(e.x, e.z, e.y + 0.06, 0.05);
  if (surf < -50) surf = 0;
  if (e.y - r < surf) {
    e.y = surf + r;
    if (e.vy < 0) {
      if (elastic) e.vy = -e.vy;                      // 排球：原速反弹，永不衰减
      else if (e.vy < -1.2) {
        e.vy = -e.vy * groundRest; e.vx *= groundFric; e.vz *= groundFric;
        if (typeof spawnSplash === 'function' && typeof puddleAt === 'function' && ENV.current.wetness > 0.5 && surf < 0.2 && puddleAt(e.x, e.z)) spawnSplash(e.x, surf + 0.05, e.z, 0.5, 4);
      } else { e.vy = 0; e.vx *= 0.9; e.vz *= 0.9; }
    } else if (e.vy === 0) { e.vx *= 0.9; e.vz *= 0.9; }
  }
  return surf;
}
/** 清理丢出去 / 仍在地上的临时物品：停住一会儿就淡出消失，超出数量上限时最早停住的先走；
 *  场景原本摆着的（keep）不动，玩家放的方块不在这里管（永不消失）。 */
function updateLooseItems(dt) {
  const now = performance.now() / 1000;
  const ents = ITEM_WORLD.entities;
  const loose = [];
  for (let i = ents.length - 1; i >= 0; i--) {
    const e = ents[i];
    if (e.keep) continue;
    if (e.expireAt) {
      const k = 1 - (now - e.expireAt) / LOOSE_ITEM.fade;
      if (k <= 0.04) { removeWorldItem(e); continue; }
      e.group.scale.setScalar((e.baseScale || 1) * k);
      continue;
    }
    if (e.state === 'world') e.idle = (e.idle || 0) + dt;
    if ((e.state === 'world' && e.idle > LOOSE_ITEM.restLife) || e.age > LOOSE_ITEM.maxAge) { e.expireAt = now; continue; }
    loose.push(e);
  }
  // 超过上限：让最早扔出来、已经停住的那几个开始淡出
  if (loose.length > LOOSE_ITEM.max) {
    const rest = loose.filter(e => e.state === 'world').sort((a, b) => a.id - b.id);
    let over = loose.length - LOOSE_ITEM.max;
    for (const e of rest) { if (over <= 0) break; e.expireAt = now; over--; }
  }
}

function updateProjectiles(dt) {
  for (let i = ITEM_WORLD.entities.length - 1; i >= 0; i--) {
    const e = ITEM_WORLD.entities[i];
    if (e.state !== 'flying') continue;
    const def = e.def;
    const r = e.radius || def.radius || 0.1;
    e.age += dt; e.spawnT = Math.max(0, e.spawnT - dt);
    if (!e.noGravity) e.vy -= 18.5 * dt;
    if (e.explosive) {
      const nx0 = e.x + e.vx * dt, ny0 = e.y + e.vy * dt, nz0 = e.z + e.vz * dt;
      // 碰到人物
      let hitCreature = false;
      if (e.spawnT <= 0) {
        for (const c of CREATURES) {
          if (!c.alive) continue;
          const p = creatureAimPoint(c);
          const dx = nx0 - p.x, dy = ny0 - p.y, dz = nz0 - p.z;
          if (dx * dx + dy * dy + dz * dz < (0.55 + r) * (0.55 + r)) { hitCreature = true; break; }
        }
      }
      const surf0 = supportBelow(nx0, nz0, e.y + 0.05, 0.05);
      const hitGround = surf0 > -50 && ny0 - r <= surf0;
      const hitWall = pointBlocked(nx0, ny0, nz0, r * 0.8);
      if (hitCreature || hitGround || hitWall || e.age > 12) {
        explodeTNT(nx0, hitGround ? surf0 + 0.15 : ny0, nz0);
        removeWorldItem(e);
        continue;
      }
      e.x = nx0; e.y = ny0; e.z = nz0;
      e.group.position.set(e.x, e.y, e.z);
      e.group.rotation.x += dt * 3; e.group.rotation.y += dt * 4;
      continue;
    }
    // 球类：沿速度方向扫描碰撞并反弹（墙 / 地面 / 方块 / 围栏 / 屋顶都会弹回去）。
    // 普通球每次碰撞损耗一部分能量直到停下；排球始终原速反弹、永不衰减。
    const surf = moveBallWithBounce(e, dt);
    // 生物命中
    if (e.spawnT <= 0 && e.hitSet) {
      for (const c of CREATURES) {
        if (!c.alive || e.hitSet.has(c.id)) continue;
        if (e.fromNpc && c.kind !== 'girl') continue;   // NPC 的球只打螺舔脚，不误伤其他 NPC
        const p = creatureAimPoint(c);
        const dx = e.x - p.x, dy = e.y - p.y, dz = e.z - p.z;
        if (dx * dx + dy * dy + dz * dz < (0.48 + r) * (0.48 + r)) {
          e.hitSet.add(c.id);
          const dir = new THREE.Vector3(e.vx, 0.2, e.vz).normalize();
          damageCreature(c, def.damage || 7, dir, 'throw');
          // 排球（尤其是调大以后）会继续向前飞，一次穿过人群可同时打到半径内的所有人；
          // 其他球类仍然会反弹。
          if (e.kind !== 'volleyball') {
            e.vx *= -0.35; e.vy = Math.abs(e.vy) * 0.4 + 1.0; e.vz *= -0.35;
          }
        }
      }
      // NPC 扔出的球命中玩家（PVP）
      if (e.fromNpc && GAME.pvp) {
        const pdx = e.x - PLAYER.x, pdy = e.y - (PLAYER.y + 1.0), pdz = e.z - PLAYER.z;
        if (pdx * pdx + pdy * pdy + pdz * pdz < (0.5 + r) * (0.5 + r)) {
          damagePlayerHearts(def.damage || 7);
          e.vx *= -0.3; e.vz *= -0.3;
        }
      }
    }
    e.group.position.set(e.x, e.y, e.z);
    e.spin += (Math.hypot(e.vx, e.vz) + Math.abs(e.vy)) * dt * 2.2;
    if (def.ball) { e.group.rotation.x += e.vz * dt * 4; e.group.rotation.z -= e.vx * dt * 4; }
    // 普通球停稳后回到可拾取状态（排球一直满能量弹跳，不会停下）
    const speed = Math.hypot(e.vx, e.vy, e.vz);
    const onGroundBall = Math.abs(e.y - (surf + r)) < 0.06;
    if (e.kind !== 'volleyball' && e.age > 0.35 && speed < 0.9 && onGroundBall) {
      e.state = 'world'; e.vx = 0; e.vy = 0; e.vz = 0;
      e.y = surf + r; e.group.position.set(e.x, e.y, e.z);
      e.hitSet = null;
    }
    // 兜底：只在球已经落在地面附近时才把它转为可拾取状态；以前到 14 秒就无条件把速度清零，
    // 排球在空中弹跳 / 被抛上天后超过 14 秒就会在半空中突然静止卡住（它不是永动物体，会像冻住一样）
    if (e.kind !== 'volleyball' && e.age > 14 && onGroundBall) { e.state = 'world'; e.vx = e.vy = e.vz = 0; e.hitSet = null; }
  }
}

/* ------------------------------ 手持模型与准星提示 ------------------------------ */
function updateHandAndPrompt(dt) {
  const hand = ITEM_WORLD.hand;
  if (hand) {
    const bob = PLAYER.bobAmt || 0;
    const sway = Math.sin((PLAYER.bobPhase || 0) * 2) * 0.012 * bob;
    // 攻击挥动
    let swingAmt = 0;
    if (ITEM_WORLD.swing > 0) {
      ITEM_WORLD.swingT += dt * 5.2;
      if (ITEM_WORLD.swingT >= 1) { ITEM_WORLD.swing = 0; ITEM_WORLD.swingT = 0; }
      else swingAmt = Math.sin(ITEM_WORLD.swingT * Math.PI);
    }
    const sel = invSelected();
    const def = sel ? ITEM_DEFS[sel.kind] : null;
    hand.position.set(0.47 + sway, -0.41 + Math.abs(sway) * 0.5 - swingAmt * 0.05, -0.84 + swingAmt * 0.14);
    hand.rotation.set(-swingAmt * 1.15, -0.25 + swingAmt * 0.25, swingAmt * 0.35);
    hand.visible = PLAYER.started && !document.body.classList.contains('photo-mode') && !GAME.over && !document.querySelector('.modal.open');
  }
  // 准星提示（0.12s 刷新一次）
  ITEM_WORLD.promptT -= dt;
  if (ITEM_WORLD.promptT <= 0) { ITEM_WORLD.promptT = 0.12; updateInteractPrompt(false); }
}
function updateInteractPrompt(force = false) {
  // 用户要求：去掉游戏内所有提示文字（拾取 / 挖掘 / 放置……）——这里只保留准星对可交互目标的高亮，不显示任何文字
  const el = $('#interact-hint'); const cross = $('#crosshair');
  if (el) el.classList.remove('show');
  if (!PLAYER.started || GAME.over || document.body.classList.contains('photo-mode')) { if (cross) cross.classList.remove('interact'); return; }
  let active = !!findAimItem() || !!findAimPlacedBlock(3.6);
  if (!active && typeof findAimSeat === 'function') active = !!findAimSeat();
  if (cross) cross.classList.toggle('interact', active);
}

/* ------------------------------ 王警卫与保安 ------------------------------ */
const GUARD_POSTS = [
  { name: '保安', x: -10.7, z: 60.5, yaw: Math.PI },
  { name: '保安', x: -9.75, z: 60.4, yaw: Math.PI },
  { name: '保安', x: -8.8, z: 60.5, yaw: Math.PI },
  { name: '王警卫', x: -9.0, z: 61.4, yaw: Math.PI },
  { name: '保安', x: -11.85, z: 62.95, yaw: Math.PI },
  { name: '保安', x: -7.75, z: 62.95, yaw: Math.PI }
];
const GUARD_LABEL_TEX = {};
function guardLabelTex(name) {
  if (GUARD_LABEL_TEX[name]) return GUARD_LABEL_TEX[name];
  const txt = name === '王警卫' ? '王 警 卫' : '保 安';
  const tex = makeTextTexture3D(txt, { w: 512, h: 160, font: `700 92px ${CJK_SANS}`, color: '#fff4d6', bg: 'rgba(0,0,0,0)' });
  GUARD_LABEL_TEX[name] = tex; return tex;
}
function makeGuardGroup(name) {
  const g = new THREE.Group();
  const body = makeStandingFigureMesh({
    shirt: 0x26384d, pants: 0x1d2a3a, accent: 0x152233, cap: true, capColor: 0x182538,
    belt: true, badge: 0xd9b451, shoes: 0x15191c, name: 'guard-body'
  });
  g.add(body);
  const tex = guardLabelTex(name);
  const mkLabel = (z, ry, w, h, y) => {
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(0, y, z); m.rotation.y = ry; m.renderOrder = 3; g.add(m);
  };
  mkLabel(0.16, 0, 0.46, 0.145, 1.18);
  mkLabel(-0.15, Math.PI, 0.46, 0.145, 1.22);
  const baton = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.52, 8), MAT.black); baton.position.set(0.3, 0.72, -0.02); baton.rotation.z = 0.25; g.add(baton);
  return g;
}
function buildGuards() {
  GAME.guards = []; GAME.playerHits = 0; GAME.guardsAlertedAll = false; GAME.policeActive = false; GAME.policeDist = 999;
  GUARD_POSTS.forEach((post, i) => {
    const g = makeGuardGroup(post.name);
    g.position.set(post.x, 0.05, post.z); g.rotation.y = post.yaw;
    scene.add(g);
    const home = { x: post.x, y: 0.05, z: post.z };
    const rec = { index: i, group: g, home, homeYaw: post.yaw, state: 'idle', attackAt: 0, name: post.name, creature: null };
    const creature = registerCreature({
      group: g, kind: 'guard', name: post.name, hp: 20, maxHp: 20, height: 1.75, radius: 0.4, home, hideTarget: g, guard: rec,
      onRespawn: () => { rec.state = GAME.guardsAlertedAll ? 'chase' : 'idle'; g.position.set(home.x, home.y, home.z); g.rotation.z = 0; g.rotation.x = 0; g.rotation.y = rec.homeYaw; }
    });
    rec.creature = creature;
    GAME.guards.push(rec);
  });
  GAME.police = GAME.guards[3] ? GAME.guards[3].group : null;
  updateGuardHUD();
}
/** 翻越校门：王警卫从警卫亭里冲出来追人 */
function startPoliceChase() {
  if (GAME.over) return;
  if (!GAME.guards || !GAME.guards.length) return;
  const lead = GAME.guards.find(g => g.name === '王警卫' && g.creature.alive) || GAME.guards.find(g => g.creature.alive);
  if (!lead) return;
  if (lead.state !== 'chase') {
    lead.state = 'chase';
    if (typeof showToast === 'function') showToast('王警卫从警卫亭里冲了出来！', 'info');
  }
  GAME.policeActive = true;
  updateGuardHUD();
}
/** 攻击 / 击倒任何一名警卫：警卫亭里所有警卫都会追出来 */
function alertAllGuards() {
  if (!GAME.guards) return;
  let changed = false;
  for (const g of GAME.guards) {
    if (!g.creature.alive) continue;
    if (g.state !== 'chase') { g.state = 'chase'; changed = true; }
  }
  GAME.guardsAlertedAll = true;
  GAME.policeActive = true;
  if (changed && typeof showToast === 'function') showToast('所有警卫都被惊动了！', 'info');
  updateGuardHUD();
}
function maybeStartPolice() {
  if (GAME.over || !PLAYER.started) return;
  if (PLAYER.z > 66.35) {
    // 校门外去操场的路和操场本身是安全区；只有翻出护栏（离开道路走廊）才会被王警卫追
    const onRoad = PLAYER.x > -7.4 && PLAYER.x < 7.4 && PLAYER.z < 89.5;
    const safe = onRoad || (typeof inPlaygroundArea === 'function' && inPlaygroundArea(PLAYER.x, PLAYER.z));
    if (!safe) startPoliceChase();
  }
  GAME.policeActive = !!(GAME.guards && GAME.guards.some(g => g.creature.alive && g.state === 'chase'));
}
/** 长按连发：按住攻击键超过 1 秒后，以每 0.1s 一次（每秒 10 次）持续攻击 / 投掷 */
function startHoldAttack() {
  if (!PLAYER.started || GAME.over) return;
  if (!ITEM_WORLD.holdAttack) { ITEM_WORLD.holdAttack = true; ITEM_WORLD.holdStart = performance.now() / 1000; }
}
function stopHoldAttack() { ITEM_WORLD.holdAttack = false; ITEM_WORLD.holdStart = 0; }
function updateHoldAttack() {
  if (!ITEM_WORLD.holdAttack) return;
  if (!PLAYER.started || GAME.over || inAnyModal() || document.body.classList.contains('photo-mode')) { stopHoldAttack(); return; }
  const now = performance.now() / 1000;
  if (now - ITEM_WORLD.holdStart >= 1.0) doAttack();
}
/** 警卫追击 HUD：10 个红点代表还能承受的攻击次数 */
function updateGuardHUD() {
  const el = $('#guard-hud'); if (!el) return;
  const hits = GAME.playerHits || 0;
  const active = !!(GAME.guards && GAME.guards.some(g => g.creature && g.creature.alive && g.state === 'chase')) || hits > 0;
  el.classList.toggle('show', active && !GAME.over);
  const pips = $('#guard-pips');
  if (pips) {
    let html = '';
    for (let i = 0; i < 10; i++) html += `<i class="${i < hits ? 'hit' : ''}"></i>`;
    pips.innerHTML = html;
  }
  const cnt = $('#guard-hit-count'); if (cnt) cnt.textContent = `${hits}/10`;
}
function updateGuards(dt) {
  if (!GAME.guards || GAME.over) return;
  const now = performance.now() / 1000;
  let px = PLAYER.x, pz = PLAYER.z, py = PLAYER.y;
  const girlFight = GAME.pvp && typeof GIRL !== 'undefined' && GIRL.creature && GIRL.creature.alive && GIRL.active && GIRL.group.visible;
  if (girlFight) { px = GIRL.group.position.x; pz = GIRL.group.position.z; py = GIRL.group.position.y; }
  let nearest = 999;
  for (const gd of GAME.guards) {
    const c = gd.creature, grp = gd.group;
    if (!c.alive) continue;
    let x = grp.position.x, y = grp.position.y, z = grp.position.z;
    const dx = px - x, dz = pz - z, distH = Math.hypot(dx, dz);
    if (gd.state === 'chase') {
      const hard = GAME.pvp && GAME.pvpDifficulty === 'hard';
      const speed = gd.name === '王警卫' ? (hard ? 5.0 : 4.45) : (hard ? 4.6 : 4.15);
      let climbing = false;
      let breaking = false;
      // PVP 下警卫也走和普通 NPC 一样的寻路（不再“被挡住就到处乱放方块 / 直接往上飘”）：
      // 简单模式踩 1m 台阶 / 绕路走洞口，被挡死就原地等 5 分钟后回岗；困难模式遇到墙 / 玩家垫高的方块才
      // 在脚下垫方块一级一级上去，实在过不去就拆挡路的那一块（20 秒）。
      if (GAME.pvp && typeof npcNavChase === 'function') {
        const nav = npcNavChase(c, grp, px, pz, py, speed, dt, { hard, canStep: true, canBuild: hard, canBreak: hard });
        if (nav.returned) { gd.state = 'idle'; grp.rotation.z = 0; grp.rotation.x = 0; grp.rotation.y = gd.homeYaw; continue; }
        if (nav.gaveUp || nav.returning) {
          grp.rotation.z = 0; grp.rotation.x = 0;
          continue;
        }
        climbing = !!nav.climbed; breaking = !!nav.breaking;
        x = grp.position.x; y = grp.position.y; z = grp.position.z;
        const t = now;
        if (breaking) {
          grp.rotation.z = 0; grp.rotation.x = 0;
          grp.position.y = y + Math.abs(Math.sin(t * 6 + gd.index)) * 0.02;
        } else {
          grp.rotation.y = Math.atan2(px - x, pz - z);
          grp.position.y = y + Math.abs(Math.sin(t * (climbing ? 7 : 11) + gd.index)) * 0.045;
          grp.rotation.z = climbing ? Math.sin(t * 7 + gd.index) * 0.16 : Math.sin(t * 11 + gd.index) * 0.035;
          grp.rotation.x = climbing ? Math.sin(t * 7 + gd.index) * 0.08 : 0;
        }
        const d3 = Math.hypot(px - x, (py + 1.0) - (y + 1.0), pz - z);
        if (d3 < 1.5 && now >= gd.attackAt) {
          gd.attackAt = now + 1.0;
          if (!GAME.pvp) guardHitPlayer(gd);
        }
        nearest = Math.min(nearest, Math.hypot(px - x, py - y, pz - z));
        continue;
      }
      if (distH > 0.85) {
        const mx = dx / distH * speed * dt, mz = dz / distH * speed * dt;
        const blockedX = pointBlocked(x + mx, y + 0.4, z, 0.3) || bodyBlockedAt(x + mx, y, z, 0.3, 1.7);
        const blockedZ = pointBlocked(x, y + 0.4, z + mz, 0.3) || bodyBlockedAt(x, y, z + mz, 0.3, 1.7);
        if (blockedX || blockedZ) {
          // 普通模式：前面被挡住就往上爬：手扒住墙沿，不会被同一帧的重力拉回去
          climbing = true;
          y += 4.6 * dt;
          if (blockedX && !blockedZ) z += mz;
          else if (blockedZ && !blockedX) x += mx;
        } else { x += mx; z += mz; }
      }
      const surf = supportBelow(x, z, y + 0.1, 0.3);
      if (climbing) {
        if (surf > -50 && y < surf) y = surf;
      } else if (surf > -50 && y > surf + 0.02) {
        y = Math.max(surf, y - 7.5 * dt);
        if (y < surf) y = surf;
      } else if (surf > -50) y = surf;
      if (y < -8) y = 0;
      grp.position.set(x, y, z);
      grp.rotation.y = Math.atan2(px - x, pz - z);
      const t = now;
      grp.position.y = y + Math.abs(Math.sin(t * (climbing ? 7 : 11) + gd.index)) * 0.045;
      grp.rotation.z = climbing ? Math.sin(t * 7 + gd.index) * 0.16 : Math.sin(t * 11 + gd.index) * 0.035;
      grp.rotation.x = climbing ? Math.sin(t * 7 + gd.index) * 0.08 : 0;
      // 每秒钟攻击玩家一次，累计 10 次即失败
      const d3 = Math.hypot(px - x, (py + 1.0) - (y + 1.0), pz - z);
      if (d3 < 1.5 && now >= gd.attackAt) {
        gd.attackAt = now + 1.0;
        if (!GAME.pvp) guardHitPlayer(gd);
      }
    } else {
      // 警卫亭值守：固定在岗位地面高度，只有极小的呼吸起伏（此前每帧读当前 y 再叠浮动，误差会一路累积往上飘）
      const home = gd.home || (gd.home = { x, y, z });
      grp.position.x = home.x; grp.position.z = home.z;
      grp.position.y = home.y + Math.abs(Math.sin(now * 1.5 + gd.index)) * 0.01;
      if (distH < 9) grp.rotation.y = Math.atan2(px - x, pz - z);
    }
    nearest = Math.min(nearest, Math.hypot(px - x, py - y, pz - z));
  }
  GAME.policeDist = nearest;
  GAME.policeActive = GAME.guards.some(g => g.creature.alive && g.state === 'chase');
}
function guardHitPlayer(gd) {
  if (GAME.over) return;
  // PVP 里警卫也使用武器、按血条结算，统一由 updatePvpFighters 处理；这里只保留普通模式的 10 次计数
  if (GAME.pvp) return;
  GAME.playerHits = Math.min(10, (GAME.playerHits || 0) + 1);
  updateGuardHUD();
  // 受伤反馈：红色闪屏 + 镜头震动 + 音效
  const fl = $('#hurt-flash');
  if (fl) { fl.classList.remove('hit'); void fl.offsetWidth; fl.classList.add('hit'); }
  GAME.shake = Math.max(GAME.shake || 0, 0.55);
  playHitSound('melee');
  if (GAME.playerHits >= 10) { triggerGameOver('guard'); }
}

/* ------------------------------ 失败与重开 ------------------------------ */
function triggerGameOver(reason = 'guard') {
  if (GAME.over) return;
  GAME.over = true; GAME.overReason = reason;
  PLAYER.paused = true; PLAYER.dragLook = false;
  try { if (document.pointerLockElement) document.exitPointerLock(); } catch (e) { }
  const rh = $('#resume-hint'); if (rh) rh.classList.remove('show');
  const el = $('#gameover'); if (el) el.classList.add('show');
  const reasonEl = $('#gameover-why');
  if (reasonEl) reasonEl.textContent = reason === 'guard'
    ? '被警卫击中 10 次，这次漫游就结束了。'
    : reason === 'pvp'
      ? '你在 PVP 战斗中被击倒了，这次漫游就结束了。'
      : '被王警卫抓住了，这次漫游就结束了。';
  document.body.classList.add('game-over');
}
function restartGame(opts = {}) {
  GAME.over = false; GAME.overReason = ''; GAME.policeActive = false; GAME.policeDist = 999;
  GAME.playerHits = 0; GAME.guardsAlertedAll = false; GAME.shake = 0;
  const el = $('#gameover'); if (el) el.classList.remove('show');
  const rh = $('#resume-hint'); if (rh) rh.classList.remove('show');
  document.body.classList.remove('game-over');
  // 清空所有动态物品（投掷物、已放置的），恢复初始摆放
  for (const e of ITEM_WORLD.entities.slice()) removeWorldItem(e);
  ITEM_WORLD.entities.length = 0;
  // 生物复位
  for (const c of CREATURES) { c.alive = true; c.hp = c.maxHp; c.respawn = 0; c.knock = null; c.pvpAngry = false; c.pvpWeapon = null; c.atkCd = 0; c.switchCd = 0; c.npcClimbing = false; c.npcBreaking = false; if (typeof npcNavClear === 'function') npcNavClear(c); if (c.home) c.group.position.set(c.home.x, c.home.y, c.home.z); if (c.hideTarget) c.hideTarget.visible = true; }
  for (const gd of (GAME.guards || [])) { gd.state = 'idle'; gd.attackAt = 0; gd.group.rotation.z = 0; gd.group.rotation.x = 0; gd.group.rotation.y = gd.homeYaw; gd.group.position.set(gd.home.x, gd.home.y, gd.home.z); }
  if (typeof WORLD !== 'undefined' && WORLD.shuaige) {
    WORLD.shuaige.runS = (typeof PLAYGROUND !== 'undefined') ? PLAYGROUND.straightX : 0; WORLD.shuaige.phase = 0;
    const rc = WORLD.shuaige.creature; if (rc) { rc.attackT = 0; rc.attackType = 'punch'; rc.nextAttack = 'kick'; }
  }
  if (GAME.pvp) { if (typeof applyPvpHealth === 'function') applyPvpHealth(); if (typeof pvpInitPlayer === 'function') pvpInitPlayer(); if (typeof updatePvpHud === 'function') updatePvpHud(); }
  if (typeof resetWorldBlocks === 'function') resetWorldBlocks();
  if (typeof resetPlacedBlocks === 'function') resetPlacedBlocks();
  if (typeof resetAttendeeModels === 'function') resetAttendeeModels();
  if (typeof resetBlast === 'function') resetBlast();
  if (typeof resetGirl === 'function') resetGirl();
  updateGuardHUD();
  // 无限道具重新发放
  grantStarterKit();
  buildItems();
  resetPlayer();
  PLAYER.paused = false;
  if (!opts.noLock && PLAYER.mode === 'desktop' && !PLAYER.testMode) requestPointerLock();
}

/* ------------------------------ 每帧更新 ------------------------------ */
/** 生命恢复药水：按真实时间结算，严格每秒 5 颗星。
    之前有两个漏洞：① 单帧结算被 clamp 到最多 0.25s，帧间隔比 0.25s 长时（卡顿 / 低帧率）多出来的时间被丢掉，
    实际速度就达不到 5/s；② 打开背包等弹窗时 updateItems 提前 return，恢复直接停住。
    现在每次结算都用真实经过时间（只截到药水结束时刻），不受帧率与弹窗影响。 */
function updatePotionRegen() {
  const now = performance.now() / 1000;
  if (PLAYER.regenLast === undefined) { PLAYER.regenLast = now; return; }
  const elapsed = now - PLAYER.regenLast;
  PLAYER.regenLast = now;
  if (!GAME.pvp || GAME.over || !PLAYER.started) return;
  if (!(PLAYER.regenUntil > 0) || elapsed <= 0) return;
  const start = now - elapsed;
  const end = Math.min(now, PLAYER.regenUntil);
  const active = end - start;
  if (active <= 0) return;
  if (PLAYER.hearts < 100) {
    PLAYER.hearts = Math.min(100, PLAYER.hearts + 5 * active);
    if (typeof updatePvpHud === 'function') updatePvpHud();
  }
}
function updateItems(dt, t) {
  if (!PLAYER.started) return;
  if (typeof updateZoneVisibility === 'function') updateZoneVisibility();
  if (typeof updateRenderDistanceVisibility === 'function') updateRenderDistanceVisibility();
  // 生命恢复药水按真实时间累计（见 updatePotionRegen）：无论帧率高低、有没有打开弹窗，都严格每秒 5 颗星
  updatePotionRegen();
  // 打开背包 / 弹窗或失败界面时暂停物品、投掷物与追捕（避免看背包时被抓）
  if (inAnyModal()) { const hand = ITEM_WORLD.hand; if (hand) hand.visible = false; if (ITEM_WORLD.breakBlock) resetBlockBreak(); if (ITEM_WORLD.holdPlace) stopHoldPlace(); return; }
  // 长按连发：按住攻击键 1 秒后持续攻击 / 投掷
  updateHoldAttack();
  // 长按挖掘玩家放下的方块（我的世界式，PVP 同样可用）
  updateBlockBreaking(dt);
  // 长按放置键连发
  updateHoldPlace();
  // 被附近 TNT 爆炸引燃的 TNT 方块：延迟一下后连锁爆炸
  updateTntChain();
  if (ITEM_WORLD.drink) {
    const nowD = performance.now() / 1000;
    if (nowD >= ITEM_WORLD.drink.until) {
      const k = ITEM_WORLD.drink.kind;
      if (k === 'potion_regen') { PLAYER.regenUntil = nowD + 240; PLAYER.regenLast = nowD; }
      else { PLAYER.extraHearts = Math.min(100, (PLAYER.extraHearts || 0) + 25); }
      ITEM_WORLD.drink = null;
      if (typeof updatePvpHud === 'function') updatePvpHud();
    }
  }
  if (GAME.pvp) {
    if (typeof updatePvpFighters === 'function') updatePvpFighters(dt);
    if (typeof updateCreatureKnock === 'function') updateCreatureKnock(dt);
    if (typeof updatePvpHud === 'function') updatePvpHud();
  }
  updateProjectiles(dt);
  updateLooseItems(dt);
  updateFX(dt);
  respawnCreatures(dt);
  updateGuards(dt);
  updateHandAndPrompt(dt);
  // 爆炸镜头震动
  if (GAME.shake > 0) {
    GAME.shake = Math.max(0, GAME.shake - dt * 1.7);
    const a = GAME.shake * 0.08;
    camera.position.x += (Math.random() - 0.5) * a;
    camera.position.y += (Math.random() - 0.5) * a;
    camera.position.z += (Math.random() - 0.5) * a * 0.5;
  }
  // 教学楼里的女生：遇见判定、跟随与语音
  if (typeof updateGirl === 'function') updateGirl(dt, t);
  if (typeof updatePlayground === 'function') updatePlayground(dt, t);
  // 翻越校门 / 围墙后启动追捕
  maybeStartPolice();
  // 手持物/快捷栏随状态刷新
  const s = INV.hotbar[INV.sel];
  const wantKind = s ? s.kind : null;
  if (ITEM_WORLD.handKind !== wantKind) updateHandModel();
}
