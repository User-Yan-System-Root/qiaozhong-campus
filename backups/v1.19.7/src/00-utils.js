/* ==========================================================================
   00 — 基础工具：随机数、噪声、Canvas 纹理、几何辅助
   ========================================================================== */
'use strict';

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const damp = (cur, target, rate, dt) => cur + (target - cur) * (1 - Math.exp(-rate * dt));
const TAU = Math.PI * 2;
const nextFrame = () => new Promise(r => requestAnimationFrame(() => r()));

/** 可复现的伪随机数（mulberry32） */
function makeRNG(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rng = makeRNG(1981);
const rand = (a = 1, b) => b === undefined ? rng() * a : a + rng() * (b - a);
const randInt = (a, b) => Math.floor(rand(a, b + 1));
const pick = arr => arr[Math.floor(rng() * arr.length)];

/** 2D 值噪声（用于地形、纹理） */
function makeNoise2D(seed = 7) {
  const r = makeRNG(seed);
  const perm = new Uint8Array(512);
  const p = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
  const grad = (h, x, y) => {
    switch (h & 3) { case 0: return x + y; case 1: return x - y; case 2: return -x + y; default: return -x - y; }
  };
  const fade = t => t * t * t * (t * (t * 6 - 15) + 10);
  return function noise(x, y) {
    const X = Math.floor(x) & 255, Y = Math.floor(y) & 255;
    const xf = x - Math.floor(x), yf = y - Math.floor(y);
    const u = fade(xf), v = fade(yf);
    const aa = perm[perm[X] + Y], ab = perm[perm[X] + Y + 1], ba = perm[perm[X + 1] + Y], bb = perm[perm[X + 1] + Y + 1];
    const x1 = lerp(grad(aa, xf, yf), grad(ba, xf - 1, yf), u);
    const x2 = lerp(grad(ab, xf, yf - 1), grad(bb, xf - 1, yf - 1), u);
    return lerp(x1, x2, v) * 0.7;
  };
}
const noise2 = makeNoise2D(2025);
function fbm(x, y, oct = 4, lac = 2, gain = 0.5) {
  let amp = 0.5, freq = 1, sum = 0, norm = 0;
  for (let i = 0; i < oct; i++) { sum += noise2(x * freq, y * freq) * amp; norm += amp; amp *= gain; freq *= lac; }
  return sum / norm;
}

/** 创建 Canvas 并绘制 */
function makeCanvas(w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  return { c, x: c.getContext('2d') };
}
function canvasTexture(canvas, { repeat = [1, 1], srgb = true, anisotropy = 8 } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(anisotropy, renderer ? renderer.capabilities.getMaxAnisotropy() : 8);
  tex.needsUpdate = true;
  return tex;
}
function addGrain(ctx, w, h, amount = 12, alpha = 0.06, seed = 1) {
  const r = makeRNG(seed);
  const img = ctx.getImageData(0, 0, w, h), d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (r() - 0.5) * amount * 2;
    d[i] += n; d[i + 1] += n; d[i + 2] += n;
    if (alpha < 1) d[i + 3] = Math.min(255, d[i + 3] * alpha + 255 * (1 - alpha));
  }
  ctx.putImageData(img, 0, 0);
}

/** 颜色工具 */
const C = hex => new THREE.Color(hex);
function lerpColor(out, a, b, t) { out.copy(a).lerp(b, t); return out; }

/** 圆角矩形路径 */
function roundRect(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

/** 极坐标圆弧点 */
function arcPoints(cx, cz, r, a0, a1, n) {
  const pts = [];
  for (let i = 0; i <= n; i++) { const a = lerp(a0, a1, i / n); pts.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]); }
  return pts;
}

/** 简易中文字体检测回退 */
const CJK_SERIF = '"Noto Serif SC","Noto Serif CJK SC","Songti SC","STSong","SimSun","AR PL UMing CN",serif';
const CJK_SANS = '"Noto Sans SC","Noto Sans CJK SC","PingFang SC","Microsoft YaHei","WenQuanYi Micro Hei",sans-serif';
const CJK_KAI = '"AR PL UKai CN","KaiTi","STKaiti","Kaiti SC","Noto Serif CJK SC",serif';

/** 文本贴图（透明或指定底色） */
function makeTextTexture(text, opts = {}) {
  const {
    w = 1024, h = 256, font = '700 100px ' + CJK_SERIF, color = '#c8232c', bg = null,
    stroke = null, strokeWidth = 0, align = 'center', baseline = 'middle', padding = 16,
    letterSpacing = 0, vertical = false, lineHeight = 1.2, shadow = null, lines = null
  } = opts;
  const { c, x } = makeCanvas(w, h);
  if (bg) { x.fillStyle = bg; x.fillRect(0, 0, w, h); }
  x.textAlign = align; x.textBaseline = baseline; x.font = font;
  if (letterSpacing && 'letterSpacing' in x) x.letterSpacing = letterSpacing + 'px';
  if (shadow) { x.shadowColor = shadow.color || 'rgba(0,0,0,0.4)'; x.shadowBlur = shadow.blur || 12; x.shadowOffsetY = shadow.y || 3; }
  const rows = lines || (vertical ? String(text).split('') : [text]);
  x.fillStyle = color;
  rows.forEach((row, i) => {
    const px = align === 'center' ? w / 2 : (align === 'right' ? w - padding : padding);
    const py = vertical ? (h - rows.length * (h / rows.length)) / 2 + (i + 0.5) * (h / rows.length) : (h - (rows.length - 1) * (h / rows.length * (lineHeight - 0.2))) / 2 + i * (h / rows.length) * lineHeight + (baseline === 'middle' ? 0 : 0);
    if (stroke) { x.strokeStyle = stroke; x.lineWidth = strokeWidth; x.lineJoin = 'round'; x.strokeText(row, px, py); }
    x.fillText(row, px, py);
  });
  return c;
}

function makeTextTexture3D(text, opts) {
  const tex = canvasTexture(makeTextTexture(text, opts), { repeat: [1, 1] });
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

/** 轴向包围盒辅助 */
function makeBox(w, h, d, x, y, z, mat) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  return m;
}

/** 给 Mesh 开启投射/接收阴影（按类型） */
function shadow(m, cast = true, receive = true) { m.castShadow = cast; m.receiveShadow = receive; return m; }

/** 平面几何体（水平面） */
function groundPlane(w, d, mat, y = 0) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
  m.rotation.x = -Math.PI / 2; m.position.y = y; m.receiveShadow = true;
  return m;
}

/** 圆盘/椭圆几何 */
function ellipseMesh(rx, rz, mat, y = 0.02, seg = 48) {
  const g = new THREE.CircleGeometry(1, seg);
  const m = new THREE.Mesh(g, mat);
  m.scale.set(rx, rz, 1); m.rotation.x = -Math.PI / 2; m.position.y = y; m.receiveShadow = true;
  return m;
}

/** 将若干几何体顶点按噪声扰动（用于树冠、灌木） */
function roughenGeometry(geo, amount = 0.12, seed = 1) {
  const pos = geo.attributes.position;
  const r = makeRNG(seed);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const len = Math.hypot(x, y, z) || 1;
    const k = 1 + (fbm(x * 1.8 + 10, z * 1.8 + y * 1.1, 3) * amount * 2) + (r() - 0.5) * amount * 0.35;
    pos.setXYZ(i, x * k, y * k, z * k);
  }
  geo.computeVertexNormals();
  return geo;
}

/** 合并两个 BufferGeometry（仅 position / normal / uv / color，足够本项目使用） */
function mergeGeometries(list) {
  const attrs = ['position', 'normal', 'uv'];
  const hasColor = list.some(g => g.attributes.color);
  const out = new THREE.BufferGeometry();
  const data = {}; attrs.forEach(a => data[a] = []); if (hasColor) data.color = [];
  let offset = 0; const indices = [];
  for (const g of list) {
    const geo = g.index ? g.toNonIndexed() : g;
    for (const a of attrs) {
      if (!geo.attributes[a]) continue;
      const arr = geo.attributes[a].array;
      for (let i = 0; i < arr.length; i++) data[a].push(arr[i]);
    }
    if (hasColor) {
      if (geo.attributes.color) {
        const arr = geo.attributes.color.array;
        for (let i = 0; i < arr.length; i++) data.color.push(arr[i]);
      } else {
        const count = geo.attributes.position.count;
        for (let i = 0; i < count * 3; i++) data.color.push(1);
      }
    }
    offset += geo.attributes.position.count;
  }
  for (const a of Object.keys(data)) out.setAttribute(a, new THREE.Float32BufferAttribute(data[a], a === 'uv' ? 2 : 3));
  out.computeBoundingSphere(); out.computeBoundingBox();
  return out;
}

/** 生成小尺寸图标（用于 canvas 内绘制） */
function drawIconSun(ctx, x, y, r, color = '#ffd57a') {
  ctx.save(); ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = r * 0.16; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(x, y, r * 0.45, 0, TAU); ctx.fill();
  for (let i = 0; i < 8; i++) { const a = i * TAU / 8; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * r * 0.7, y + Math.sin(a) * r * 0.7); ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); ctx.stroke(); }
  ctx.restore();
}

/** 计算两点之间的 yaw（相机看向目标） */
function yawTo(fromX, fromZ, toX, toZ) {
  // 相机前向 = (-sin(yaw), -cos(yaw))
  return Math.atan2(-(toX - fromX), -(toZ - fromZ));
}
