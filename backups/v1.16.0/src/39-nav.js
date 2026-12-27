/* ==========================================================================
   39 — PVP 生物寻路（简单 / 困难）
   目标（用户要求）：
   · 生物在 PVP 里不再直接“飘”上墙。简单模式不能爬墙，只能走、踩上 1m 方块、钻炸开的洞；
     实在到不了（被墙 / 方块封死）就原地什么都不做，5 分钟后带碰撞地走回原位、重置状态；
     玩家再次靠近（或再打它）会重新开始追。
   · 困难模式不乱放方块：遇到挡路的墙 / 玩家垫高的方块，才在自己脚下垫方块一级一级上去
     （玩家搭高时也跟着搭高，够得着就打玩家）；实在被挡死（例如玩家把路封死）就拆掉挡路的
     方块 —— 拆任何方块都要 20 秒，期间方块会晃、冒火花。
   · 会沿着挡路的墙往两边找缺口 / 炸开的洞（分轴滑动 + 绕行），不会卡在墙角发呆。
   ========================================================================== */
const NPC_NAV = { breakSeconds: 20, giveUpSeconds: 300, returnSpeed: 3.2, riseSpeed: 5.5 };

function npcNavOf(c) {
  if (!c.nav) {
    c.nav = {
      side: 0, detour: 0, bestD: Infinity, bestT: 0, stuckT: 0,
      breakB: null, breakT: 0, breakFx: 0, riseTo: 0,
      giveUpUntil: 0, reengageAt: 0, returning: false, returnStuckT: 0
    };
  }
  return c.nav;
}
function npcNavClear(c) { if (c) { c.nav = null; c.navGiveUp = false; c.navReturning = false; } }

/** 把 NPC 朝 (nx,nz) 挪一步：分轴碰撞滑动 + 自动踩上 1m 台阶（玩家搭的方块、路缘、矮台）。
 *  allowStep=false 时不抬脚（衰割的 y 由操场跑道逻辑控制）。
 *  返回 'move'（平地走）| 'climb'（踩上 1m 台阶）| ''（走不动） */
function npcMoveStep(g, nx, nz, allowStep = true, r = 0.3) {
  const y = g.position.y, x0 = g.position.x, z0 = g.position.z;
  const blocked = (xx, zz, yy) => npcBlockedAt(xx, yy, zz, r);
  if (blocked(x0, z0, y)) { g.position.x = nx; g.position.z = nz; return 'move'; }   // 本来就被卡在碰撞盒里：允许先走出来
  if (!blocked(nx, nz, y)) { g.position.x = nx; g.position.z = nz; return 'move'; }
  let x = x0, z = z0;
  if (!blocked(nx, z, y)) x = nx;
  if (!blocked(x, nz, y)) z = nz;
  if (Math.abs(x - x0) > 1e-3 || Math.abs(z - z0) > 1e-3) { g.position.x = x; g.position.z = z; return 'move'; }
  if (!allowStep) return '';
  // 1m 台阶：脚底抬到 y+1 左右（最多 1.2m），有支撑且上方不卡
  // 注意：探测点要落在台阶顶面内侧一点（0.75m 内），不能停在碰撞盒边缘之外，
  // 否则 supportBelow 用 r*0.86 判重叠时探不到台阶顶面，就永远踩不上去。
  const probes = [[nx, nz]];
  const ux = nx - x0, uz = nz - z0, ul = Math.hypot(ux, uz);
  if (ul > 1e-6) {
    const ux1 = ux / ul, uz1 = uz / ul;
    for (const d of [0.42, 0.62, 0.86]) probes.push([x0 + ux1 * d, z0 + uz1 * d]);
    // 终点刚好贴在台阶面上时，再多探 0.25m 进到顶面里（处理 1m 方块整格贴脸的情况）
    probes.push([nx + ux1 * 0.3, nz + uz1 * 0.3]);
  }
  const stepR = Math.min(0.28, r * 0.93);
  for (const [cx, cz] of probes) {
    const sup = supportBelow(cx, cz, y + 1.06, stepR);    if (sup > y + 0.72 && sup <= y + 1.2 && !blocked(cx, cz, sup)) {
      g.position.x = cx; g.position.z = cz; g.position.y = sup; return 'climb';
    }
  }
  return '';
}

/** 在脚下垫一个方块（困难模式）：放好后返回新高度，否则返回 0 */
function npcPillarUp(c, g) {
  const now = performance.now() / 1000;
  const nav = npcNavOf(c);
  if (now < (nav.pillarCd || 0)) return 0;
  const bx = Math.floor(g.position.x) + 0.5, bz = Math.floor(g.position.z) + 0.5;
  const by = Math.floor(g.position.y + 0.02) + 0.5;
  const newY = by + 0.5;
  if (newY - g.position.y < 0.55) return 0;
  // 放好以后要能站人：头顶不卡
  if (npcBlockedAt(g.position.x, newY, g.position.z, 0.3)) return 0;
  if (pointBlocked(bx, by, bz, 0.45)) return 0;                        // 这格已经是别的碰撞盒（墙 / 已有方块）
  if ((WORLD.placedBlocks || []).some(b => b.key === blockCellKey(bx, by, bz))) return 0;
  const kind = ((c.id || 0) % 2) ? 'white_wool' : 'oak_planks';
  const b = placeBlockAt(kind, bx, by, bz);
  if (!b) return 0;
  nav.pillarCd = now + 0.28;
  nav.riseTo = newY;
  return newY;
}

/** 找挡在面前（身体高度）的玩家方块：拆它（困难模式） */
function npcFindBlockingPlaced(g, ux, uz) {
  let best = null, bestD = 1e9;
  const y = g.position.y;
  for (const b of (WORLD.placedBlocks || [])) {
    if (b.y + 0.5 <= y + 0.05 || b.y - 0.5 >= y + 1.75) continue;      // 不在身体高度
    const dx = b.x - g.position.x, dz = b.z - g.position.z;
    const d = Math.hypot(dx, dz);
    if (d > 1.25) continue;
    if (d > 0.35 && (dx * ux + dz * uz) / d < 0.25) continue;          // 不在前方
    if (d < bestD) { bestD = d; best = b; }
  }
  return best;
}

/** PVP 生物朝目标移动（替代原来“被挡住就往上飘 / 到处乱放方块”的逻辑）。
 *  opts: { hard, canStep, canBuild, canBreak }
 *  返回 { moved, climbed, breaking, gaveUp, returning, returned, breakingBlock } */
function npcNavChase(c, g, tx, tz, ty, speed, dt, opts = {}) {
  const nav = npcNavOf(c);
  const now = performance.now() / 1000;
  const hard = opts.hard !== false;
  const canStep = opts.canStep !== false;
  const canBuild = hard && opts.canBuild !== false;
  const canBreak = hard && opts.canBreak !== false;
  const r = 0.3;
  const out = { moved: false, climbed: false, breaking: false, gaveUp: false, returning: false, returned: false, breakingBlock: null };

  /* ---------- 1. 正在拆方块（困难模式，20 秒） ---------- */
  if (nav.breakB) {
    const b = nav.breakB;
    if (!(WORLD.placedBlocks || []).includes(b)) { nav.breakB = null; nav.breakT = 0; }
    else {
      nav.breakT += dt;
      nav.breakFx -= dt;
      if (nav.breakFx <= 0) {
        nav.breakFx = 0.45;
        if (typeof spawnHitSparks === 'function') spawnHitSparks(new THREE.Vector3(b.x, b.y, b.z), 3, 'melee');
        if (typeof playHitSound === 'function') playHitSound('melee');
      }
      if (b.mesh) {
        const k = Math.min(0.07, nav.breakT / NPC_NAV.breakSeconds * 0.07);
        b.mesh.scale.setScalar(1 + k * Math.sin(nav.breakT * 55));
      }
      if (nav.breakT >= NPC_NAV.breakSeconds) {
        if (b.mesh) b.mesh.scale.setScalar(1);
        if (typeof removePlacedBlock === 'function') removePlacedBlock(b);
        nav.breakB = null; nav.breakT = 0;
      }
      out.breaking = true; out.breakingBlock = b;
      return out;
    }
  }

  /* ---------- 2. 正在垫高自己（困难模式）：一级一级快速升上去 ---------- */
  if (nav.riseTo > g.position.y + 0.01) {
    g.position.y = Math.min(nav.riseTo, g.position.y + NPC_NAV.riseSpeed * dt);
    out.climbed = true;
    if (g.position.y >= nav.riseTo - 0.01) nav.riseTo = 0;
    return out;
  }
  nav.riseTo = 0;

  /* ---------- 3. 放弃中（简单模式）：原地什么都不做，5 分钟后走回原位 ---------- */
  if (nav.giveUpUntil) {
    const pd = Math.hypot(tx - g.position.x, tz - g.position.z);
    if (now < nav.giveUpUntil) {
      if (pd < 4.0 && now >= nav.reengageAt) {          // 玩家再次靠近：重新开始追
        nav.giveUpUntil = 0; nav.returning = false; nav.bestD = Infinity; nav.bestT = now; nav.stuckT = 0; nav.side = 0; nav.detour = 0;
      } else { out.gaveUp = true; return out; }
    } else {
      nav.giveUpUntil = 0; nav.returning = true; nav.returnStuckT = 0;
      nav.bestD = Infinity; nav.bestT = now; nav.stuckT = 0; nav.side = 0; nav.detour = 0;
    }
  }

  /* ---------- 4. 回家（带碰撞地走回原位） ---------- */
  const home = c.home;
  if (nav.returning) {
    // 散步的同学（walker）本来就走固定路线：回家 = 解除追击，updateWalkers 会立刻把它接回原来的路线
    if (c.kind === 'walker' && c.walker) {
      nav.returning = false; c.pvpAngry = false; c.pvpWeapon = null; c.navReturning = false;
      if (typeof npcOnReturnedHome === 'function') npcOnReturnedHome(c);
      out.returned = true;
      return out;
    }
    if (!home) { nav.returning = false; c.pvpAngry = false; out.returned = true; return out; }
    tx = home.x; tz = home.z; ty = home.y;
    const hd = Math.hypot(tx - g.position.x, tz - g.position.z);
    if (hd < 0.45) {
      g.position.x = home.x; g.position.z = home.z;
      if (Math.abs(home.y - g.position.y) < 2.5) g.position.y = home.y;
      nav.returning = false; c.pvpAngry = false; c.pvpWeapon = null; c.navReturning = false;
      if (typeof npcOnReturnedHome === 'function') npcOnReturnedHome(c);
      out.returned = true;
      return out;
    }
    out.returning = true;
    c.navReturning = true;
    // 回家路上被卡死太久（比如门被堵）：直接放回原位，避免永远回不去
    if (npcBlockedAt(g.position.x, g.position.y, g.position.z, r)) nav.returnStuckT += dt * 0.5;
    if (nav.returnStuckT > 8) {
      g.position.set(home.x, home.y, home.z);
      nav.returning = false; c.pvpAngry = false; c.pvpWeapon = null; c.navReturning = false;
      if (typeof npcOnReturnedHome === 'function') npcOnReturnedHome(c);
      out.returned = true;
      return out;
    }
  } else c.navReturning = false;

  /* ---------- 5. 水平移动：直走 → 走不动就沿墙绕行找缺口 / 洞 ---------- */
  const dx = tx - g.position.x, dz = tz - g.position.z;
  const dh = Math.hypot(dx, dz) || 1e-4;
  const ux = dx / dh, uz = dz / dh;
  // 回家时用固定的寻路速度（3.2m/s），追人时才用调用方给的 chase 速度
  const step = Math.min((out.returning ? NPC_NAV.returnSpeed : speed) * dt, 0.4);
  const prevX = g.position.x, prevZ = g.position.z;
  let res = npcMoveStep(g, g.position.x + ux * step, g.position.z + uz * step, canStep, r);
  if (res) {
    nav.side = 0; nav.detour = 0; out.moved = true;
  } else {
    // 左右各探一下，选能走的一侧，保持粘性（避免在墙角左右抖）；探不通就沿墙滑（分轴）
    if (!nav.side) {
      const lx = -uz, lz = ux, probe = 0.85;
      const y = g.position.y;
      const leftOK = !npcBlockedAt(g.position.x + lx * probe, y, g.position.z + lz * probe, r);
      const rightOK = !npcBlockedAt(g.position.x - lx * probe, y, g.position.z - lz * probe, r);
      nav.side = leftOK && !rightOK ? 1 : rightOK && !leftOK ? -1 : ((c.id || 0) % 2 ? 1 : -1);
    }
    const sx = -uz * nav.side, sz = ux * nav.side;
    res = npcMoveStep(g, g.position.x + sx * step, g.position.z + sz * step, canStep, r);
    if (res) { nav.detour += dt; out.moved = true; }
    else {
      // 两侧都走不动：尝试只沿 x 或只沿 z 滑一步（贴墙蹭过去），能滑就继续绕
      const s1 = npcMoveStep(g, g.position.x + ux * step, g.position.z, canStep, r);
      if (s1) { res = s1; out.moved = true; }
      else { const s2 = npcMoveStep(g, g.position.x, g.position.z + uz * step, canStep, r); if (s2) { res = s2; out.moved = true; } }
    }
  }
  if (res === 'climb') out.climbed = true;

  /* ---------- 6. 落地 / 下坡：脚底跟随支撑 ---------- */
  const sup = supportBelow(g.position.x, g.position.z, g.position.y + 0.55, r * 0.9);
  if (sup > -50) {
    if (sup > g.position.y + 0.02) g.position.y = sup;
    else if (sup < g.position.y - 0.02) g.position.y = Math.max(sup, g.position.y - 9 * dt);
  }

  /* ---------- 7. 卡住判定 ---------- */
  // 卡住 = 这一帧一步都没走动（或被挡着原地磨）持续 0.45 秒。
  // 注意不能只看“离目标距离有没有变近”：玩家站在 2m 高的方块上、NPC 贴在方块下面时，
  // 距离已经稳定，按“距离不变”要等 2 秒才开始找办法；按“走不动”计时会立刻反应。
  if (dh < nav.bestD - 0.25) { nav.bestD = dh; nav.bestT = now; }
  // 只有「真的往目标方向走动了」才清空卡住计时：分轴滑动 / 绕行时虽然 x 在动，但 z 一步没进，
  // 如果按 out.moved 清计时就永远不会判定为被挡住（这正是之前贴墙原地磨的原因）。
  if (res === 'move' && (ux * (g.position.x - prevX) + uz * (g.position.z - prevZ)) > step * 0.35) nav.stuckT = 0; else nav.stuckT += dt;
  if (now - nav.bestT > 6.0) { nav.bestT = now; nav.stuckT = Math.max(nav.stuckT, 1.4); }   // 一直没更近（绕路）：也算卡住
  if (nav.returnStuckT > 0 && out.moved) nav.returnStuckT = Math.max(0, nav.returnStuckT - dt);
  const stuck = nav.stuckT > 0.45;

  // 回家：被卡住太久（比如门被堵）就直接放回原位，避免永远回不去
  if (nav.returning) {
    const hd0 = Math.hypot(tx - g.position.x, tz - g.position.z);
    if (hd0 > 0.9) {
      const movedHome = Math.hypot(g.position.x - (nav._rx ?? g.position.x), g.position.z - (nav._rz ?? g.position.z));
      if (movedHome < 0.02) nav.returnStuckT += dt; else nav.returnStuckT = Math.max(0, nav.returnStuckT - dt * 2);
    }
    nav._rx = g.position.x; nav._rz = g.position.z;
    if (nav.returnStuckT > 5) {
      g.position.set(home.x, home.y, home.z);
      nav.returning = false; c.pvpAngry = false; c.pvpWeapon = null; c.navReturning = false; nav.returnStuckT = 0;
      if (typeof npcOnReturnedHome === 'function') npcOnReturnedHome(c);
      out.returned = true;
      return out;
    }
  }
  if (stuck && !out.returning) {
    // 困难模式：先看要不要搭高（玩家比自己高、或在楼上 / 墙头上），再考虑拆挡路的方块
    if (canBuild) {
      if (npcPillarUp(c, g) > 0) {
        nav.stuckT = 0; nav.bestT = now; nav.bestD = dh; nav.side = 0; nav.detour = 0;
        out.climbed = true;
        return out;
      }
      const b = npcFindBlockingPlaced(g, ux, uz);
      if (b) {
        nav.breakB = b; nav.breakT = 0; nav.breakFx = 0; nav.side = 0; nav.detour = 0; nav.stuckT = 0; nav.bestT = now;
        out.breaking = true; out.breakingBlock = b;
        return out;
      }
      // 既不能搭高也没有玩家方块可拆：换个绕行方向继续试，别在原地空转
      nav.bestT = now; nav.stuckT = 0; nav.side = -nav.side || 1; nav.detour = 0;
    } else if (canBreak) {
      const b = npcFindBlockingPlaced(g, ux, uz);
      if (b) {
        nav.breakB = b; nav.breakT = 0; nav.breakFx = 0; nav.side = 0; nav.detour = 0; nav.stuckT = 0; nav.bestT = now;
        out.breaking = true; out.breakingBlock = b;
        return out;
      }
      nav.bestT = now; nav.stuckT = 0; nav.side = -nav.side || 1; nav.detour = 0;
    } else {
      // 简单模式（不能爬墙、不搭方块、不拆方块）：放弃，原地待 5 分钟
      nav.giveUpUntil = now + NPC_NAV.giveUpSeconds;
      nav.reengageAt = now + 1.2;
      nav.returning = false; nav.side = 0; nav.detour = 0; nav.stuckT = 0; nav.bestD = Infinity; nav.bestT = now;
      out.gaveUp = true;
    }
  }
  return out;
}

/** 生物回到原位后：重置状态（参会者变回坐姿等由调用方补充） */
function npcOnReturnedHome(c) {
  c.pvpAngry = false; c.pvpWeapon = null; c.atkCd = 0; c.switchCd = 0;
  if (c.nav) { c.nav.breakB = null; c.nav.breakT = 0; c.nav.riseTo = 0; c.nav.giveUpUntil = 0; c.nav.returning = false; c.nav.side = 0; c.nav.detour = 0; c.nav.bestD = Infinity; }
  if (c.kind === 'attendee' && typeof resetAttendeeModels === 'function') resetAttendeeModels(c);
  if (c.kind === 'runner' && typeof WORLD !== 'undefined' && WORLD.shuaige) {
    WORLD.shuaige.runS = (typeof PLAYGROUND !== 'undefined') ? PLAYGROUND.straightX : 0;
    WORLD.shuaige.phase = 0;
  }
}
