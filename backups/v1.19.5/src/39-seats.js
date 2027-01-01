/* ==========================================================================
   39 — 座椅：右键坐上去，按跳跃站起来
   ========================================================================== */
const SEATS = [];
const SEAT_EYE = 0.72;        // 坐着时眼睛离座面的高度（镜头高度 = 座面 + 0.72）
const SEAT_REACH = 3.2;       // 右键够到椅子的距离

/** 登记一个座位：x / z 座位中心，y 座面高度，yaw 坐下后面朝的方向，fy 椅子所在的地面高度 */
function addSeat(x, y, z, yaw, fy = 0, tag = 'seat') {
  SEATS.push({ x, y, z, yaw, fy, tag });
}

/** 准星对着的最近一把椅子（在座位附近的小方盒里做射线检测）；返回 { seat, t } 或 null */
function findAimSeat(maxDist = SEAT_REACH) {
  if (!SEATS.length) return null;
  const o = viewOrigin(), d = viewDirVec();
  let best = null, bestT = maxDist;
  for (const s of SEATS) {
    const h = rayAabb(o, d, s.x - 0.36, s.x + 0.36, s.y - 0.25, s.y + 0.66, s.z - 0.36, s.z + 0.36, bestT);
    if (h && h.t < bestT) { bestT = h.t; best = s; }
  }
  return best ? { seat: best, t: bestT } : null;
}

/** 视线方向上最近的实体表面距离（用来判断准星是先对着椅子，还是先对着椅子前面的墙 / 方块） */
function nearestSolidDist(o, d, maxDist) {
  let best = maxDist;
  for (const c of COLLIDERS) {
    if (c.blastGone) continue;
    const h = rayAabb(o, d, c.x0, c.x1, c.y0, c.y1, c.z0, c.z1, best);
    if (h && h.t < best) best = h.t;
  }
  if (d.y < -1e-6) { const tg = (0 - o.y) / d.y; if (tg > 0 && tg < best) best = tg; }
  return best;
}

/** 站起来时要站的位置：先在正前方 / 正后方 / 两侧找，再绕一圈找空地（必须站在椅子同一层地面上、且不卡在碰撞盒里） */
function seatStandSpot(s) {
  if (s._stand !== undefined) return s._stand;
  const fx = -Math.sin(s.yaw), fz = -Math.cos(s.yaw);
  const dirs = [[fx, fz], [-fx, -fz], [fz, -fx], [-fz, fx]];
  for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; dirs.push([Math.cos(a), Math.sin(a)]); }
  s._stand = null;
  for (const r of [0.62, 0.9, 1.2, 1.5]) {
    for (const [dx, dz] of dirs) {
      const px = s.x + dx * r, pz = s.z + dz * r;
      const g = supportBelow(px, pz, s.fy + 0.9);
      if (g < -50 || Math.abs(g - s.fy) > 0.32) continue;
      if (bodyBlockedAt(px, g + 0.02, pz)) continue;
      s._stand = { x: px, z: pz, y: g };
      return s._stand;
    }
  }
  return null;
}

/** 坐到椅子上 */
function sitOnSeat(seat) {
  if (!seat || !PLAYER.started || PLAYER.paused || GAME.over) return false;
  if (PLAYER.seated || PLAYER.state === 'climb') return false;
  if (!seatStandSpot(seat)) return false;      // 周围没有能站起来的地方就不让坐（免得站不起来）
  if (PLAYER.fly && typeof setFlight === 'function') setFlight(false, true);
  PLAYER.seated = true; PLAYER.seat = seat;
  PLAYER.x = seat.x; PLAYER.y = seat.y; PLAYER.z = seat.z;
  PLAYER.vx = 0; PLAYER.vz = 0; PLAYER.vy = 0; PLAYER.onGround = true;
  PLAYER.yaw = seat.yaw; PLAYER.pitch = 0;
  PLAYER.crouching = false; PLAYER.crouchToggle = false; PLAYER.crouchHold = false;
  PLAYER.camY = seat.y + SEAT_EYE;
  const cb = $('#btn-crouch'); if (cb) cb.classList.remove('on');
  document.body.classList.add('seated');
  return true;
}

/** 坐着时点鼠标右键（手机「放置」键）：
 *  · 手里有方块类物品（橡木木板 / 白色羊毛 / TNT）→ 就坐着直接放到准星指着的地方；
 *  · 手里是球 / 球棒 / 药水等 → 就坐着把球扔出去（走 doAttack 的投掷逻辑）；
 *  · 空手或什么都没对准 → 站起来。
 *  返回 true 表示「已经处理掉了」（这次右键不要再去走 放置 / 坐下 / 长按连放）。 */
function seatedRightClick() {
  if (!PLAYER.seated) return false;
  const s = INV.hotbar[INV.sel];
  const def = s ? ITEM_DEFS[s.kind] : null;
  if (def && def.block) { tryPlace(); return true; }          // 放方块（放不了就是放不了，不会因此站起来）
  if (def) { doAttack(); return true; }                       // 扔球 / 用球棒击球 / 喝药水
  standUpFromSeat();                                           // 空手 → 站起来
  return true;
}

/** 站起来：回到椅子旁边的空地 */
function standUpFromSeat() {
  if (!PLAYER.seated) return false;
  const s = PLAYER.seat || { x: PLAYER.x, y: PLAYER.y, z: PLAYER.z, yaw: PLAYER.yaw, fy: 0 };
  const spot = seatStandSpot(s);
  PLAYER.seated = false; PLAYER.seat = null;
  document.body.classList.remove('seated');
  if (spot) {
    PLAYER.x = spot.x; PLAYER.z = spot.z; PLAYER.y = spot.y;
    PLAYER.camY = spot.y + PLAYER.eye;
  }
  PLAYER.vx = 0; PLAYER.vz = 0; PLAYER.vy = 0; PLAYER.onGround = true;
  return true;
}
