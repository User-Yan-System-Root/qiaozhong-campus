/* ==========================================================================
   39 — PVP 生物寻路（简单 / 困难）
   目标（用户要求）：
   · 生物在 PVP 里不再直接“飘”上墙。简单模式不能爬墙，只能走、踩上 1m 方块、矮台（花坛 / 路缘 / 长椅）
     和钻炸开的洞；被墙 / 方块封死时不能原地发愣 —— 要走到「离玩家最近、再往前一步都走不了」的位置，
     玩家移动后继续跟到新的最近可达点；真正贴死了才站住；
     5 分钟后带碰撞地走回原位、重置状态；玩家再靠近（或再打它）会重新开始追。
   · 困难模式不乱放方块：只有贴在最近可达点、够不着玩家时才在自己脚下垫方块一级一级上去
     （玩家搭高时也跟着搭高）；实在垫不上去就拆掉挡路的那一块 —— 拆任何方块都要 20 秒。
   · 做法：平时直接朝目标走；走不动时才在 1m 网格上做一次广度优先（npcPathPlan），
     路径终点就是「可达范围内离目标最近的格子」。追人 / 放弃后贴点 / 回家共用这一套。
   · 台阶规则必须和 npcMoveStep 完全一致：0.15m 以上的矮台都能踩上去（以前下限 0.55m，
     0.5m 的花坛算“走不上去”，但寻路又把它当成能走的格子，NPC 就会一直顶在花坛边不动）。
   ========================================================================== */
const NPC_NAV = {
  breakSeconds: 20, giveUpSeconds: 300, returnSpeed: 3.2, riseSpeed: 5.5,
  replanSec: 0.55, maxNodes: 420, stepUp: 1.06, maxDrop: 2.2, stepMin: 0.15
};

function npcNavOf(c) {
  if (!c.nav) {
    c.nav = {
      path: null, pathT: 0, planGoal: null, planEnd: null, planDone: false, planBlocked: false,
      stuckT: 0, breakB: null, breakT: 0, breakFx: 0, riseTo: 0,
      pillarCd: 0, pillarCount: 0, pillarD0: 0,
      giveUpUntil: 0, reengageAt: 0, returning: false, returnStuckT: 0,
      rtx: 0, rtz: 0, rtt: 0
    };
  }
  return c.nav;
}
function npcNavClear(c) { if (c) { c.nav = null; c.navGiveUp = false; c.navReturning = false; } }

/** 把 NPC 朝 (nx,nz) 挪一步：分轴碰撞滑动 + 自动踩上 1m 台阶（玩家搭的方块、路缘、矮台）。
 *  allowStep=false 时不抬脚（衰割的 y 由操场跑道逻辑控制）。
 *  返回 'move'（平地走）| 'climb'（踩上台阶）| ''（走不动） */
function npcMoveStep(g, nx, nz, allowStep = true, r = 0.3) {
  const y = g.position.y, x0 = g.position.x, z0 = g.position.z;
  const blocked = (xx, zz, yy) => npcBlockedAt(xx, yy, zz, r);
  if (blocked(x0, z0, y)) { g.position.x = nx; g.position.z = nz; return 'move'; }   // 本来就被卡在碰撞盒里：允许先走出来
  const startBlocked = blocked(nx, nz, y);
  if (!startBlocked) { g.position.x = nx; g.position.z = nz; return 'move'; }
  let x = x0, z = z0;
  if (!blocked(nx, z, y)) x = nx;
  if (!blocked(x, nz, y)) z = nz;
  if (Math.abs(x - x0) > 1e-3 || Math.abs(z - z0) > 1e-3) { g.position.x = x; g.position.z = z; return 'move'; }
  if (!allowStep) return '';
  // 1m 台阶：脚底抬到 y+1 左右（最多 1.2m），有支撑且上方不卡。
  // 探测点要落在台阶顶面内侧一点（不能停在碰撞盒边缘之外），否则探不到台阶顶面；
  // 终点刚好贴在台阶面上时再多探 0.25m 进到顶面里（处理 1m 方块整格贴脸的情况）。
  const probes = [[nx, nz]];
  const ux = nx - x0, uz = nz - z0, ul = Math.hypot(ux, uz);
  if (ul > 1e-6) {
    const ux1 = ux / ul, uz1 = uz / ul;
    for (const d of [0.42, 0.62, 0.86]) probes.push([x0 + ux1 * d, z0 + uz1 * d]);
    probes.push([nx + ux1 * 0.3, nz + uz1 * 0.3]);
  }
  const stepR = Math.min(0.28, r * 0.93);
  for (const [cx, cz] of probes) {
    const sup = supportBelow(cx, cz, y + NPC_NAV.stepUp, stepR);
    // 台阶高度范围：从 0.15m（花坛/路缘这类矮台）到 1.2m（1 个方块）。之前下限是 0.55m，
    // 0.5m 高的花坛一直踩不上去，只能绕路（绕不过去就卡死在花坛边）。矮台同样允许踩上去。
    if (sup > y + NPC_NAV.stepMin && sup <= y + 1.2 && !blocked(cx, cz, sup)) {
      g.position.x = cx; g.position.z = cz; g.position.y = sup; return 'climb';
    }
  }
  return '';
}

/* ------------------------------ 1m 网格寻路 ------------------------------ */
/** 按需广度优先（4 邻，每次最多 maxNodes 格）：
 *  · 能踩 1m 台阶（allowStep），相邻格地面比当前高 ≤1m 且身体不卡；下落 ≤2.2m。
 *  · 终点按「到目标点的距离 + 高度差」取最小，所以最后一个路点就是可达范围内离目标最近的位置。
 *  · reached=true 表示某个可达格子已经够得着目标（水平 ≤1.4m、高差 ≤2.2m）。
 *  · done=true 表示整片可达区域都搜完了（没有更多可走的地方）—— 也就是「再往前一步都走不了」。
 *  返回 { path:[{x,z,y}], end:{x,z,y}, reached, done }；起点就是最近点时 path 为 []。 */
function npcPathPlan(g, tx, tz, ty, allowStep = true, r = 0.3) {
  const up = allowStep ? NPC_NAV.stepUp : 0.06;
  const fr = Math.min(0.28, r * 0.93);
  const si = Math.floor(g.position.x), sj = Math.floor(g.position.z), sy = g.position.y;
  const key = (i, j, y) => i + ',' + j + ',' + Math.round(y * 4);
  const floorMemo = new Map(), blockMemo = new Map();
  const floorAt = (i, j, fromY) => {
    const k = i + ',' + j + ',' + Math.round(fromY * 4);
    if (floorMemo.has(k)) return floorMemo.get(k);
    const f = supportBelow(i + 0.5, j + 0.5, fromY + up, fr);
    let ok = null;
    if (f > -50 && f >= fromY - NPC_NAV.maxDrop && f <= fromY + up + 0.02) {
      const rise = f - fromY;
      // 和 npcMoveStep 的台阶规则保持一致：平地（≤0.08m）或者能迈上去的台阶（> stepMin）
      if (rise <= 0.08 || rise > NPC_NAV.stepMin) ok = f;
    }
    floorMemo.set(k, ok);
    return ok;
  };
  const blockedAt = (i, j, y) => {
    const k = i + ',' + j + ',' + Math.round(y * 4);
    if (blockMemo.has(k)) return blockMemo.get(k);
    const b = npcBlockedAt(i + 0.5, y, j + 0.5, r);
    blockMemo.set(k, b);
    return b;
  };
  const start = { i: si, j: sj, y: sy, from: null };
  const seen = new Set([key(si, sj, sy)]);
  const q = [start]; let head = 0, explored = 0;
  let best = start, bestScore = Math.hypot(tx - g.position.x, tz - g.position.z) + Math.abs((ty || 0) - sy) * 0.3;
  let reached = false, done = true;
  while (head < q.length) {
    if (explored >= NPC_NAV.maxNodes) { done = false; break; }
    const cur = q[head++]; explored++;
    for (let k = 0; k < 4; k++) {
      const ni = cur.i + (k === 0 ? 1 : k === 1 ? -1 : 0), nj = cur.j + (k === 2 ? 1 : k === 3 ? -1 : 0);
      const f = floorAt(ni, nj, cur.y);
      if (f === null) continue;
      const kk = key(ni, nj, f);
      if (seen.has(kk)) continue;
      if (blockedAt(ni, nj, f)) continue;
      // 两格交界处也不能卡：防止从墙拐角斜穿过去
      const mx = (cur.i + ni) * 0.5 + 0.5, mz = (cur.j + nj) * 0.5 + 0.5;
      if (npcBlockedAt(mx, Math.max(cur.y, f) + 0.1, mz, r * 0.5)) continue;
      seen.add(kk);
      const node = { i: ni, j: nj, y: f, from: cur };
      q.push(node);
      const dx = tx - (ni + 0.5), dz = tz - (nj + 0.5), dy = Math.abs((ty || 0) - f);
      if (Math.hypot(dx, dz) <= 1.4 && dy <= 2.2) { reached = true; best = node; done = true; break; }
      const sc = Math.hypot(dx, dz) + dy * 0.3;
      if (sc < bestScore - 0.01) { bestScore = sc; best = node; }
    }
    if (reached) break;
  }
  const path = [];
  for (let n = best; n && n !== start; n = n.from) path.push({ x: n.i + 0.5, z: n.j + 0.5, y: n.y });
  path.reverse();
  return { path, end: { x: best.i + 0.5, z: best.j + 0.5, y: best.y }, reached, done };
}

/** 在脚下垫一个方块（困难模式）：放好后返回新高度；
 *  返回 -1 = 冷却中（这一帧先等，不算被挡）；0 = 放不了（被墙 / 已有方块占住）。 */
function npcPillarUp(c, g) {  const now = performance.now() / 1000;
  const nav = npcNavOf(c);
  if (now < (nav.pillarCd || 0)) return -1;
  const bx = Math.floor(g.position.x) + 0.5, bz = Math.floor(g.position.z) + 0.5;
  const by = Math.floor(g.position.y + 0.02) + 0.5;
  const newY = by + 0.5;
  if (newY - g.position.y < 0.55) return 0;
  if (npcBlockedAt(g.position.x, newY, g.position.z, 0.3)) return 0;   // 放好以后要能站人：头顶不卡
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

/** PVP 生物朝目标移动。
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
        nav.breakB = null; nav.breakT = 0; nav.path = null; nav.planDone = false; nav.planGoal = null; nav.pillarCount = 0;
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

  /* ---------- 3. 放弃计时（简单模式）：5 分钟到就回家 ---------- */
  // 「够得着」= 水平 2m、高差 2.2m 以内（和攻击判定一致）：够得着就继续追 / 打，够不着才谈放弃
  const canReach0 = Math.hypot(tx - g.position.x, tz - g.position.z) <= 2.0 && Math.abs((ty || 0) - g.position.y) <= 2.2;
  let givingUp = false;
  if (nav.giveUpUntil) {
    const pd = Math.hypot(tx - g.position.x, tz - g.position.z);
    if (now >= nav.giveUpUntil) {
      // 到点了：回家（带碰撞走回原位）
      nav.giveUpUntil = 0; nav.returning = true; nav.returnStuckT = 0;
      nav.path = null; nav.pathT = 0; nav.stuckT = 0; nav.planDone = false; nav.planGoal = null;
    } else if (canReach0 || (pd < 2.4 && now >= nav.reengageAt)) {
      // 玩家又进入攻击范围 / 又贴近：重新开始追
      nav.giveUpUntil = 0; nav.returning = false; nav.stuckT = 0;
      nav.path = null; nav.pathT = 0; nav.planDone = false; nav.planGoal = null;
      c.pvpAngry = true;
    } else givingUp = true;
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
    if (Math.hypot(tx - g.position.x, tz - g.position.z) < 0.45) {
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

  /* ---------- 5. 移动：沿格子路径 → 直走 → 走不动再按需找路 ---------- */
  const dx = tx - g.position.x, dz = tz - g.position.z;
  const dh = Math.hypot(dx, dz) || 1e-4;
  const ux = dx / dh, uz = dz / dh;
  // 回家时用固定的寻路速度（3.2m/s），追人时才用调用方给的 chase 速度
  const step = Math.min((out.returning ? NPC_NAV.returnSpeed : speed) * dt, 0.4);
  const prevX = g.position.x, prevZ = g.position.z;
  // 已经连续 0.25s 一步都没挪动 → 认为被挡住 / 贴死了。
  // （不用「BFS 是否搜完整片可达区域」来判断：开阔世界里搜索预算永远用不完，会被误判成「还有路」而原地发呆）
  const stuckNow = nav.stuckT > 0.25;
  let res = '';
  const followWaypoint = () => {
    if (!nav.path || !nav.path.length) return '';
    const wp = nav.path[0];
    const wx = wp.x - g.position.x, wz = wp.z - g.position.z, wd = Math.hypot(wx, wz);
    if (wd < 0.34) { nav.path.shift(); return ''; }
    const st = Math.min(step, wd);
    return npcMoveStep(g, g.position.x + wx / wd * st, g.position.z + wz / wd * st, canStep, r);
  };
  if (dh > 0.42) {
    // (a) 有路径先沿路径走（这一段到点了就立刻接着走下一段）
    if (nav.path && nav.path.length) {
      res = followWaypoint();
      if (!res && nav.path.length) res = followWaypoint();
    }
    // (b) 没有路径：直走（开阔地不跑寻路）。已经贴死时改成「只有更近才留下」，一路挤到墙角为止
    if (!res && !(nav.path && nav.path.length)) {
      const st = Math.min(step, dh - 0.35);
      if (st > 1e-3) {
        const px0 = g.position.x, pz0 = g.position.z;
        const r0 = npcMoveStep(g, g.position.x + ux * st, g.position.z + uz * st, canStep, r);
        if (stuckNow) {
          const d1 = Math.hypot(tx - g.position.x, tz - g.position.z);
          if (r0 && d1 < dh - 0.002) res = r0; else { g.position.x = px0; g.position.z = pz0; }
        } else if (r0) res = r0;
      }
    }
    // (c) 直走也不行 → 按需找路（限频 replanSec；目标挪动较多时立刻重算；路点走不通时丢弃重算）
    if (!res) {
      const goal = nav.planGoal;
      const goalMoved = !goal || Math.hypot(tx - goal.x, tz - goal.z) > 0.6 || Math.abs((ty || 0) - goal.y) > 0.9;
      const noPath = !nav.path || !nav.path.length;
      if ((noPath || stuckNow) && (goalMoved || now - nav.pathT >= NPC_NAV.replanSec)) {
        const plan = npcPathPlan(g, tx, tz, ty, canStep, r);
        nav.path = plan.path; nav.pathT = now;
        nav.planGoal = { x: tx, z: tz, y: ty || 0 };
        nav.planEnd = plan.end;
        nav.planDone = plan.done && !plan.reached;
        if (nav.path && nav.path.length) {
          res = followWaypoint();
          if (!res && nav.path.length) res = followWaypoint();
        }
      }
    }
  }
  const progressed = Math.hypot(g.position.x - prevX, g.position.z - prevZ) > 1e-3;
  if (progressed) { out.moved = true; nav.stuckT = 0; } else nav.stuckT += dt;
  if (res === 'climb') out.climbed = true;
  // 贴死了 = 已经连续卡住 0.25s、这一帧也没动、而且手上没有下一段路点
  const atNearest = stuckNow && !progressed && !(nav.path && nav.path.length);

  /* ---------- 6. 落地 / 下坡：脚底跟随支撑（只看脚底附近，不把 NPC 顶上方块） ---------- */
  const sup = supportBelow(g.position.x, g.position.z, g.position.y + 0.12, r * 0.9);
  if (sup > -50) {
    if (sup > g.position.y + 0.02) g.position.y = sup;
    else if (sup < g.position.y - 0.02) g.position.y = Math.max(sup, g.position.y - 9 * dt);
  }

  /* ---------- 7. 贴死了（走到最近可达点，再往前一步都走不了） ----------
     困难模式：够不着且玩家更高 → 脚下垫方块；再不行 / 垫不上 → 拆挡路的方块；
     简单模式：放弃追击（计时 5 分钟），期间玩家移动仍会继续跟到新的最近可达点。 */
  if (atNearest && !out.returning) {
    const dy = (ty || 0) - g.position.y;
    if (canBuild) {
      nav.pillarCount = nav.pillarCount || 0;
      if (!nav.pillarCount) nav.pillarD0 = dh;
      const wantsUp = dy > 0.45 || (nav.pillarD0 - dh < 0.6 && nav.pillarCount > 0);
      if (wantsUp && nav.pillarCount < 8) {
        const up = npcPillarUp(c, g);
        if (up > 0) { nav.pillarCount++; nav.stuckT = 0; nav.path = null; nav.planDone = false; nav.planGoal = null; out.climbed = true; return out; }
        if (up < 0) return out;                    // 冷却：下一帧再试，不算被挡死
      }
      const b = npcFindBlockingPlaced(g, ux, uz);
      if (b) {
        nav.breakB = b; nav.breakT = 0; nav.breakFx = 0; nav.stuckT = 0;
        out.breaking = true; out.breakingBlock = b;
        return out;
      }
      nav.pillarCount = 0; nav.stuckT = 0;
    } else if (canBreak) {
      const b = npcFindBlockingPlaced(g, ux, uz);
      if (b) {
        nav.breakB = b; nav.breakT = 0; nav.breakFx = 0; nav.stuckT = 0;
        out.breaking = true; out.breakingBlock = b;
        return out;
      }
      nav.stuckT = 0;
    } else if (!givingUp && !canReach0) {
      // 简单模式：真正贴死了 → 放弃（不攻击），5 分钟后回原位；玩家靠近会重新开始追
      if (!nav.giveUpUntil) { nav.giveUpUntil = now + NPC_NAV.giveUpSeconds; nav.reengageAt = now + 1.2; }
      out.gaveUp = true;
    }
  }
  if (givingUp) out.gaveUp = true;
  return out;
}

/** 生物回到原位后：重置状态（参会者变回坐姿等由调用方补充） */
function npcOnReturnedHome(c) {
  c.pvpAngry = false; c.pvpWeapon = null; c.atkCd = 0; c.switchCd = 0;
  if (c.nav) {
    c.nav.breakB = null; c.nav.breakT = 0; c.nav.riseTo = 0; c.nav.giveUpUntil = 0;
    c.nav.returning = false; c.nav.path = null; c.nav.pathT = 0; c.nav.stuckT = 0; c.nav.planDone = false;
    c.nav.planGoal = null; c.nav.planEnd = null; c.nav.pillarCount = 0; c.nav.pillarCd = 0;
  }
  if (c.kind === 'attendee' && typeof resetAttendeeModels === 'function') resetAttendeeModels(c);
  if (c.kind === 'runner' && typeof WORLD !== 'undefined' && WORLD.shuaige) {
    WORLD.shuaige.runS = (typeof PLAYGROUND !== 'undefined') ? PLAYGROUND.straightX : 0;
    WORLD.shuaige.phase = 0;
  }
}
