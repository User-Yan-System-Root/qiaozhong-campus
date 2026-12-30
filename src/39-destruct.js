/* ==========================================================================
   39d — TNT 可破坏方块：启明楼 1m 方块、草地 1m 方块
   草地方块在 buildGround() 中生成（WORLD.grassTiles）；
   这里补上启明楼外立面的 1m 方块层（WORLD.buildingBlocks），并提供爆炸删除 / 重开恢复。
   ========================================================================== */
function buildDestructibleBlocks() {
  if (!WORLD.grassTiles) return;
  const F = FRONT;
  const cells = [];
  const winSpans = F.rooms.map(r => [r.x0 + 0.15, r.x1 - 0.15]);
  const hallDoor = [-8.7, -5.3];
  const inWin = (x, row) => {
    if (row !== 1 && row !== 2) return false;
    if (x > hallDoor[0] && x < hallDoor[1]) return true;
    return winSpans.some(([a, b]) => x > a && x < b);
  };
  // 南立面 z = 25.0 外侧；北立面 z = 12.5
  for (let xi = -27; xi <= 12; xi++) {
    for (let row = 0; row < 4; row++) {
      const y = row + 0.5;
      if (!inWin(xi, row)) cells.push({ x: xi, y, z: 25.12, face: 's' });
      if (row === 0 || row === 3) cells.push({ x: xi, y, z: 12.38, face: 'n' });
    }
  }
  // 东 / 西山墙 x = 12.5 / -27.5
  for (let zi = 13; zi <= 24; zi++) {
    for (const row of [0, 3]) {
      const y = row + 0.5;
      cells.push({ x: 12.62, y, z: zi, face: 'e' });
      cells.push({ x: -27.62, y, z: zi, face: 'w' });
    }
  }
  const mat = new THREE.MeshStandardMaterial({ map: TEX.concrete.clone(), color: 0xf2eee3, roughness: 0.88, envMapIntensity: 0.3 });
  mat.map.repeat.set(1, 1); mat.map.needsUpdate = true;
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, cells.length);
  const base = new Float32Array(cells.length * 16);
  const removed = new Uint8Array(cells.length);
  const d = new THREE.Object3D();
  cells.forEach((c, i) => {
    d.position.set(c.x, c.y, c.z); d.rotation.set(0, 0, 0); d.scale.set(1, 1, 1); d.updateMatrix();
    mesh.setMatrixAt(i, d.matrix); base.set(d.matrix.elements, i * 16);
  });
  mesh.instanceMatrix.needsUpdate = true; mesh.castShadow = false; mesh.receiveShadow = false;
  // 用户要求去掉楼房周围这层没有碰撞箱的装饰方块：隐藏视觉，但保留破坏数据以兼容 TNT/旧存档
  mesh.visible = false;
  scene.add(mesh);
  WORLD.buildingBlocks = { mesh, cells, base, removed, destroyed: 0 };
}

/** TNT 爆炸：删除半径 R 内的草地方块与教学楼方块；返回删除数量 */
function destroyWorldBlocks(x, y, z, R) {
  let destroyed = 0;
  const gt = WORLD.grassTiles;
  if (gt && gt.mesh) {
    const i0 = Math.max(0, Math.floor(x - R - gt.x0)), i1 = Math.min(gt.nx - 1, Math.ceil(x + R - gt.x0));
    const j0 = Math.max(0, Math.floor(z - R - gt.z0)), j1 = Math.min(gt.nz - 1, Math.ceil(z + R - gt.z0));
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    let dirty = false;
    for (let i = i0; i <= i1; i++) {
      for (let j = j0; j <= j1; j++) {
        const idx = i * gt.nz + j;
        if (gt.removed[idx]) continue;
        const cx = gt.x0 + i + 0.5, cz = gt.z0 + j + 0.5;
        if (Math.hypot(cx - x, 0 - y, cz - z) > R) continue;
        gt.removed[idx] = 1; gt.count--; gt.destroyed++; destroyed++;
        gt.mesh.setMatrixAt(idx, zero); dirty = true;
      }
    }
    if (dirty) gt.mesh.instanceMatrix.needsUpdate = true;
  }
  const bb = WORLD.buildingBlocks;
  if (bb && bb.mesh) {
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    let dirty = false;
    for (let i = 0; i < bb.cells.length; i++) {
      if (bb.removed[i]) continue;
      const c = bb.cells[i];
      if (Math.hypot(c.x - x, c.y - y, c.z - z) > R) continue;
      bb.removed[i] = 1; bb.destroyed++; destroyed++;
      bb.mesh.setMatrixAt(i, zero); dirty = true;
    }
    if (dirty) bb.mesh.instanceMatrix.needsUpdate = true;
  }
  return destroyed;
}

/** 重开游戏：恢复所有被炸掉的方块 */
function resetWorldBlocks() {
  const gt = WORLD.grassTiles;
  if (gt && gt.mesh) {
    gt.mesh.instanceMatrix.array.set(gt.base);
    gt.mesh.instanceMatrix.needsUpdate = true;
    gt.removed.fill(0);
    // 原本被楼梯洞口隐藏的方块保持隐藏（base 里它们已是 0 缩放）；removed 只标记真正被炸掉的
    gt.destroyed = 0;
    let alive = 0;
    for (let i = 0; i < gt.total; i++) if (gt.base[i * 16] !== 0) alive++;
    gt.count = alive;
  }
  const bb = WORLD.buildingBlocks;
  if (bb && bb.mesh) {
    bb.mesh.instanceMatrix.array.set(bb.base);
    bb.mesh.instanceMatrix.needsUpdate = true;
    bb.removed.fill(0); bb.destroyed = 0;
  }
}

function blocksInfo() {
  return {
    grassAlive: WORLD.grassTiles ? WORLD.grassTiles.count : 0,
    grassDestroyed: WORLD.grassTiles ? WORLD.grassTiles.destroyed : 0,
    buildingAlive: WORLD.buildingBlocks ? WORLD.buildingBlocks.cells.length - WORLD.buildingBlocks.destroyed : 0,
    buildingDestroyed: WORLD.buildingBlocks ? WORLD.buildingBlocks.destroyed : 0,
    buildingTotal: WORLD.buildingBlocks ? WORLD.buildingBlocks.cells.length : 0
  };
}


/* ==========================================================================
   TNT 爆炸的“真·挖洞”：世界空间 1m 方块判定 + 碎片 + 弹坑
   所有建筑/地面材质注入同一个片元丢弃循环：以 1m 方块中心为粒度，
   炸开半径 R 球内的方块 -> 墙体/地面出现带锯齿的立方体缺口，
   而不是只删掉外立面的几片贴片。
   ========================================================================== */
const BLAST = {
  max: 64,
  holes: [],
  craters: [],
  materials: [],
  uniformHoles: { value: Array.from({ length: 64 }, () => new THREE.Vector4(0, 0, 0, 0)) },
  uniformCount: { value: 0 },
  uniformsKey: null,
  tex: null,
  ready: false,
  _written: -1,          // 上一次写进着色器的洞数（用来判断要不要重写 uniform）
  _dirty: false,
  _pos: null
};

function blastVertInject(src) {
  if (src.indexOf('#include <begin_vertex>') < 0) return src;
  return src
    .replace('#include <common>', '#include <common>\nvarying vec3 vBlastPos;')
    .replace('#include <begin_vertex>', `#include <begin_vertex>
      vec4 blastP4 = vec4( transformed, 1.0 );
      #ifdef USE_INSTANCING
        blastP4 = instanceMatrix * blastP4;
      #endif
      vBlastPos = ( modelMatrix * blastP4 ).xyz;`);
}
function blastFragInject(src) {
  if (src.indexOf('#include <clipping_planes_fragment>') < 0) return src;
  return src
    .replace('#include <common>', `#include <common>
      varying vec3 vBlastPos;
      uniform vec4 uBlastHoles[64];
      uniform int uBlastCount;`)
    .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      if ( uBlastCount > 0 ) {
        vec3 blastCell = floor( vBlastPos + 0.5 );
        for ( int bi = 0; bi < 64; bi++ ) {
          if ( bi >= uBlastCount ) break;
          vec3 bd = blastCell - uBlastHoles[ bi ].xyz;
          float br = uBlastHoles[ bi ].w;
          if ( dot( bd, bd ) < br * br ) discard;
        }
      }`);
}
/** 给一个材质注入爆炸挖洞的片元丢弃逻辑（只处理受光照的网格材质） */
function patchBlastMaterial(mat) {
  if (!mat || mat.isShaderMaterial || mat.isSpriteMaterial || mat.isPointsMaterial || mat.isLineBasicMaterial) return false;
  if (!(mat.isMeshStandardMaterial || mat.isMeshPhysicalMaterial || mat.isMeshLambertMaterial || mat.isMeshPhongMaterial || mat.isMeshBasicMaterial)) return false;
  if (mat.userData && mat.userData.noBlast) return false;
  if (mat.userData && mat.userData.__blastPatched) return false;
  mat.userData = mat.userData || {};
  mat.userData.__blastPatched = true;
  const prevHook = mat.onBeforeCompile;
  mat.onBeforeCompile = function (shader, renderer) {
    if (typeof prevHook === 'function') prevHook.call(this, shader, renderer);
    shader.uniforms.uBlastHoles = BLAST.uniformHoles;
    shader.uniforms.uBlastCount = BLAST.uniformCount;
    shader.vertexShader = blastVertInject(shader.vertexShader);
    shader.fragmentShader = blastFragInject(shader.fragmentShader);
  };
  const prevKey = typeof mat.customProgramCacheKey === 'function' ? mat.customProgramCacheKey.bind(mat) : null;
  mat.customProgramCacheKey = function () { return 'blast|' + (prevKey ? prevKey() : '') + '|' + (mat.type || ''); };
  BLAST.materials.push(mat);
  return true;
}

/** 启动时调用一次（必须在场景、合批、动态物体都建好后）：给所有材质注入爆炸挖洞 */
function initBlastSystem() {
  if (BLAST.ready) return;
  BLAST.ready = true;
  scene.traverse(o => {
    if (!o.isMesh) return;
    if (o.userData && o.userData.noBlast) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) patchBlastMaterial(m);
  });
}

/** 树木、路灯、长凳这类小体积道具在爆炸里整个消失（避免留下半截隐形碰撞把玩家卡在坑沿） */
function blastRemoveProps(x, y, z, R) {
  if (typeof COLLIDERS === 'undefined') return;
  const RR = R + 0.6;
  for (const c of COLLIDERS) {
    if (c.ramp || c.blastGone) continue;
    const w = c.x1 - c.x0, d = c.z1 - c.z0;
    if (Math.max(w, d) > 2.8) continue;         // 长墙/整栋楼保留"局部破洞"，不整块删除
    const cx = (c.x0 + c.x1) / 2, cz = (c.z0 + c.z1) / 2;
    const dx = cx - x, dz = cz - z;
    // 爆炸球与道具在竖直方向上的间隙
    const vgap = c.y0 > y + R ? c.y0 - (y + R) : (c.y1 < y - R ? (y - R) - c.y1 : 0);
    if (dx * dx + dz * dz + vgap * vgap <= RR * RR) c.blastGone = true;
  }
}
/** 记录一次爆炸球（视觉挖洞用）。
 *  以前超过 64 次就把最早的洞丢掉 → 炸过的墙会「恢复成好墙」，但碰撞里那些洞还在（只是贴图恢复了，其实没修好）。
 *  现在所有洞都留在 BLAST.holes 里，着色器每帧只取离镜头最近的 64 个（见 updateBlastUniforms），
 *  走远了再回来、炸再多也一直是破的。 */
function addBlastHole(x, y, z, R) {
  blastRemoveProps(x, y, z, R);
  BLAST.holes.push({ x, y, z, r: R });
  BLAST._written = -1;
  BLAST._dirty = true;
  updateBlastUniforms(camera.position, true);
}

/** 把最近的 64 个爆炸洞写进着色器 uniform（洞本身都留着，不会「恢复」） */
function updateBlastUniforms(pos, force = false) {
  const arr = BLAST.uniformHoles.value;
  const n = BLAST.holes.length;
  if (n === 0) {
    if (BLAST.uniformCount.value !== 0 || force) {
      BLAST.uniformCount.value = 0;
      for (let i = 0; i < BLAST.max; i++) arr[i].set(0, 0, 0, 0);
    }
    return;
  }
  if (n <= BLAST.max) {
    // 不超过 64 个：全部写进着色器（数量没变就不用重写）
    if (BLAST._written === n && !force) return;
    for (let i = 0; i < n; i++) { const h = BLAST.holes[i]; arr[i].set(h.x, h.y, h.z, h.r); }
    for (let i = n; i < BLAST.max; i++) arr[i].set(0, 0, 0, 0);
    BLAST.uniformCount.value = n;
    BLAST._written = n;
    return;
  }
  // 超过 64 个：挑离镜头最近的 64 个送进着色器（远处看不到，走近了会自动重新选进来）
  const cx = pos ? pos.x : 0, cy = pos ? pos.y : 0, cz = pos ? pos.z : 0;
  const lp = BLAST._pos;
  if (!force && !BLAST._dirty && lp) {
    const mx = cx - lp.x, my = cy - lp.y, mz = cz - lp.z;
    if (mx * mx + my * my + mz * mz < 2.25 && BLAST._written === BLAST.max) return;   // 镜头没怎么动就不用重排
  }
  const order = [];
  for (let i = 0; i < n; i++) {
    const h = BLAST.holes[i];
    const dx = h.x - cx, dy = h.y - cy, dz = h.z - cz;
    order.push({ i, d: dx * dx + dy * dy + dz * dz });
  }
  order.sort((a, b) => a.d - b.d);
  const k = Math.min(BLAST.max, n);
  for (let i = 0; i < k; i++) { const h = BLAST.holes[order[i].i]; arr[i].set(h.x, h.y, h.z, h.r); }
  for (let i = k; i < BLAST.max; i++) arr[i].set(0, 0, 0, 0);
  BLAST.uniformCount.value = k;
  BLAST._written = k;
  BLAST._dirty = false;
  BLAST._pos = { x: cx, y: cy, z: cz };
}

/* ------------------------------ 弹坑（可走进去的地面坑） ------------------------------ */
function craterTexture() {
  if (BLAST.tex) return BLAST.tex;
  const size = 256, cells = 8, cs = size / cells;
  const { c, x } = makeCanvas(size, size);
  const palette = ['#3d3128', '#5a4635', '#4d3d2e', '#6b5745', '#54402f', '#7a6a56', '#342a22', '#8a7a66'];
  for (let i = 0; i < cells; i++) for (let j = 0; j < cells; j++) {
    x.fillStyle = palette[(i * 5 + j * 7 + ((i * j) % 3)) % palette.length];
    x.fillRect(i * cs + 1, j * cs + 1, cs - 2, cs - 2);
    x.fillStyle = 'rgba(0,0,0,0.18)'; x.fillRect(i * cs, j * cs, cs, 2); x.fillRect(i * cs, j * cs, 2, cs);
    x.fillStyle = 'rgba(255,255,255,0.07)'; x.fillRect(i * cs + 2, j * cs + 2, cs - 4, 2);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  BLAST.tex = t; return t;
}
/** 建造一个碗形弹坑网格；从坑沿到坑底是一条可上下的缓坡 */
function buildCraterMesh(x, z, R, depth) {
  const segs = 44, rings = 10, Rb = R * 1.04;
  const pos = [], uv = [], norm = [], idx = [];
  for (let i = 0; i <= rings; i++) {
    const rr = (i / rings) * Rb;
    const k = rr / Rb;
    const y = -depth * (1 - k * k) - 0.035;
    for (let j = 0; j <= segs; j++) {
      const a = j / segs * TAU;
      const ca = Math.cos(a), sa = Math.sin(a);
      pos.push(ca * rr, y, sa * rr);
      // 平面上 1m 一格的地层纹理
      uv.push((ca * rr) / 1.1, (sa * rr) / 1.1);
      const sl = 2 * depth * k / Rb;
      const nx = -sl * ca, nz = -sl * sa, ny = 1;
      const nl = Math.hypot(nx, ny, nz);
      norm.push(nx / nl, ny / nl, nz / nl);
    }
  }
  const row = segs + 1;
  for (let i = 0; i < rings; i++) for (let j = 0; j < segs; j++) {
    const a = i * row + j, b = a + 1, c = a + row, d = c + 1;
    idx.push(a, b, c, b, d, c);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  geo.setIndex(idx);
  const mat = new THREE.MeshLambertMaterial({ map: craterTexture(), color: 0xcfc5b4, side: THREE.DoubleSide });
  mat.userData = { noBlast: true };
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, 0.02, z);
  mesh.receiveShadow = true; mesh.castShadow = false;
  mesh.userData.noBlast = true;
  mesh.renderOrder = -1;
  scene.add(mesh);
  return mesh;
}
/** 根据地面爆炸生成一个坑（半径随爆炸高度略微缩小），返回坑信息 */
function addCrater(x, y, z, R) {
  // 只处理校园地表（y≈0）的爆炸；地下体育馆的爆炸不在这里开地面坑
  if (y < -1.0) return null;
  const dy = 0.5 - y;                       // 地面方块中心 y=0.5 与爆心的竖直距离
  if (Math.abs(dy) >= R - 0.15) return null; // 球够不到地面方块
  const Rg = Math.sqrt(Math.max(0.25, R * R - dy * dy));
  const depth = Math.max(0.55, Math.min(1.95, Rg * 0.38));
  // 同一个位置附近反复炸：保留更深的那次，避免重叠闪烁
  for (const c of BLAST.craters) {
    if (Math.hypot(c.x - x, c.z - z) < 0.8 && c.R >= Rg - 0.3) return c;
  }
  const mesh = buildCraterMesh(x, z, Rg, depth);
  const crater = { x, z, R: Rg, depth, mesh };
  BLAST.craters.push(crater);
  return crater;
}
/** 建筑室内地面（含楼板）不下陷：避免楼外爆炸把楼内地板也算成弹坑 */
function insideBuildingFloor(x, z) {
  if (typeof FRONT !== 'undefined' && x > FRONT.x0 - 0.2 && x < FRONT.x1 + 0.2 && z > FRONT.z0 - 0.2 && z < FRONT.z1 + 0.2) return true;
  if (typeof GYM !== 'undefined' && x > GYM.x0 - 0.2 && x < GYM.x1 + 0.2 && z > GYM.z0 - 0.2 && z < GYM.z1 + 0.2) return true;
  if (x > -23.7 && x < 11.7 && z > -17.2 && z < -6.8) return true;   // 行知楼 / 图书馆
  return false;
}
/** 地面高度（坑内为碗形坡面，坑外为 0），供玩家/生物支撑判定 */
function craterHeightAt(x, z) {
  let h = 0;
  for (const c of BLAST.craters) {
    const d = Math.hypot(x - c.x, z - c.z);
    if (d < c.R) {
      const hh = -c.depth * (1 - (d / c.R) * (d / c.R));
      if (hh < h) h = hh;
    }
  }
  return h;
}
/** 爆炸把地面/一层的墙掏空后，玩家和物品能不能从缺口穿过去 */
function blastOpensCollider(c, x, y, z) {
  if (c.blastGone) return true;               // 小道具已被整个炸掉
  if (!BLAST.holes.length) return false;
  if (c.ramp) return false;
  // 只给"薄墙"开口（一层/艺术馆/楼梯间等），楼层与整栋楼的体量碰撞不开口，
  // 这样炸穿艺术馆或楼体外墙时人也能从洞里走进去，但不会因为炸到屋顶就漏进楼里。
  const thick = Math.min(c.x1 - c.x0, c.z1 - c.z0);
  if (thick > 1.2) return false;
  for (const h of BLAST.holes) {
    const dx = x - h.x, dy = y - h.y, dz = z - h.z;
    // 多给 0.3m 的容差：玩家身体有半径，中心在坑沿外一点时也要能跨过被炸掉的树干/门框
    if (dx * dx + dy * dy + dz * dz < (h.r + 0.3) * (h.r + 0.3)) return true;
  }
  return false;
}
/** 重新开始：清空爆炸视觉挖洞与弹坑（已经炸掉的方块由 resetWorldBlocks 恢复） */
function resetBlast() {
  BLAST.holes.length = 0;
  BLAST.uniformCount.value = 0;
  BLAST._written = -1; BLAST._dirty = true; BLAST._pos = null;
  for (let i = 0; i < BLAST.max; i++) BLAST.uniformHoles.value[i].set(0, 0, 0, 0);
  if (typeof COLLIDERS !== 'undefined') for (const c of COLLIDERS) c.blastGone = false;
  for (const c of BLAST.craters) {
    if (c.mesh) {
      if (c.mesh.parent) c.mesh.parent.remove(c.mesh);
      try { c.mesh.geometry.dispose(); c.mesh.material.dispose(); } catch (e) { }
    }
  }
  BLAST.craters.length = 0;
}
function blastInfo() {
  return { holes: BLAST.holes.length, craters: BLAST.craters.length, materials: BLAST.materials.length };
}
