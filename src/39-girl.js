/* ==========================================================================
   39g — 教学楼里的女生：SVG 立体头像、80% 概率遇见、跟随、浏览器语音
   - 头像是用户给的 face_no_hair.svg 转成贴图后做的立体头（有厚度的头骨+凸起脸板+后发）。
   - 在启明楼里走动时每次进入有 80% 概率遇见；遇到后一直跟在玩家旁边。
   - 用浏览器 SpeechSynthesis 一直问"弱智问题"；被攻击时哭着说
     "你们为什么针对我"，即使被打死也绝不取消这句朗读。
   ========================================================================== */
const GIRL_FACE_URI = '{{GIRL_FACE}}';
const GIRL_ENCOUNTER_CHANCE = 0.8;
const GIRL_QUESTIONS = [
  '你说，如果把校服反过来穿，是不是就变成校服反了？',
  '为什么学校的大门不叫门校？',
  '如果我把篮球吃掉，我会不会变成篮球？',
  '太阳每天晚上都去哪儿了？它不用睡觉吗？',
  '如果我闭着眼睛走路，是不是就能隐身？',
  '为什么铅笔叫铅笔，它不是木头做的吗？',
  '校训说要像树一样成长，那树要不要写作业？',
  '为什么课间十分钟过得那么快，是不是钟坏了？',
  '你说，鱼会口渴吗？',
  '如果我把闹钟关掉，时间是不是就停了？',
  '为什么一加一等于二，不能等于三呢？',
  '老师说要举手发言，那我不举手是不是在省力气？',
  '天为什么会下雨？是云在哭吗？',
  '如果我每天走一万步，是不是可以走出学校？',
  '为什么我们的钟比隔壁班慢？它是不是没吃饭？',
  '如果黑板是绿色的，那它为什么叫黑板？',
  '你说，椅子坐久了会不会累？',
  '为什么我们要叫"上课"，不叫"下课"？'
];

const GIRL = {
  built: false, group: null, creature: null, parts: null,
  met: false, active: false, armed: true, pendingRoll: false, rollAt: 0,
  spawnedAt: 0, lastQuestionAt: 0, nextQuestionAt: 0, questionOrder: [], questionPos: 0,
  speaking: false, crying: false, lastCryAt: -99, speechToken: 0, fallbackTimer: 0, hideTimer: 0,
  voiceLog: [], lastLine: '', faceTex: null, synth: null, Utter: null, home: { x: -7.2, y: 0.03, z: 14.1 }
};

function girlMat(color, opts = {}) {
  const m = new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.82, metalness: 0.0 }, opts));
  m.userData = Object.assign({}, m.userData || {});
  return m;
}

/** 让脸板有弧度：中间鼓起、四周收进去，配合后面的头骨形成"加厚"的立体头 */
function makeGirlFaceGeometry(w, h, dome = 0.03) {
  const nx = 18, ny = 22, pos = [], uv = [], idx = [];
  for (let iy = 0; iy <= ny; iy++) {
    const v = iy / ny;
    for (let ix = 0; ix <= nx; ix++) {
      const u = ix / nx;
      const x = (u - 0.5) * w, y = (v - 0.5) * h;
      const z = dome * (1 - Math.pow((u - 0.5) * 2, 2) * 0.55 - Math.pow((v - 0.5) * 2, 2) * 0.45);
      pos.push(x, y, z); uv.push(u, v);
    }
  }
  const row = nx + 1;
  // 正面朝 +Z：贴图从正面看不会左右镜像
  for (let iy = 0; iy < ny; iy++) for (let ix = 0; ix < nx; ix++) {
    const a = iy * row + ix, b = a + 1, c = a + row, d = c + 1;
    idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

function buildGirlHead(skin, hair, bowMat) {
  const head = new THREE.Group();
  // 头骨：不是纸片，而是一个前后有厚度的椭球，侧后方能看到脸颊的体积
  const skull = new THREE.Mesh(new THREE.SphereGeometry(1, 22, 16), skin);
  skull.scale.set(0.15, 0.172, 0.158); skull.castShadow = true; head.add(skull);
  // 脸板：SVG 贴图做成中间鼓起的曲面，贴在头骨前面
  if (GIRL_FACE_URI) {
    const tex = new THREE.TextureLoader().load(GIRL_FACE_URI);
    tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
    GIRL.faceTex = tex;
    const face = new THREE.Mesh(makeGirlFaceGeometry(0.292, 0.368, 0.034), new THREE.MeshBasicMaterial({
      map: tex, transparent: true, alphaTest: 0.04, side: THREE.DoubleSide, depthWrite: true,
      toneMapped: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
    }));
    face.position.set(0, 0, 0.143); face.renderOrder = 4; face.name = 'girl-face'; head.add(face);
  } else {
    // 没拿到贴图时的兜底：简单五官
    const eyeMat = girlMat(0x1b1715);
    for (const s of [-1, 1]) { const eye = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), eyeMat); eye.position.set(s * 0.05, 0.03, 0.15); head.add(eye); }
  }
  // 后发与两侧长发：不遮挡 SVG 的额头/头顶，却让正面看起来有头发、有女生的轮廓
  const backHair = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), hair);
  backHair.position.set(0, -0.025, -0.07); backHair.scale.set(0.162, 0.155, 0.12); backHair.castShadow = true; head.add(backHair);
  for (const s of [-1, 1]) {
    const lock = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.30, 3, 6), hair);
    lock.position.set(s * 0.145, -0.11, -0.03); lock.rotation.z = s * 0.06; lock.castShadow = true; head.add(lock);
    const lower = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.12, 3, 6), hair);
    lower.position.set(s * 0.155, -0.30, -0.05); lower.rotation.z = s * 0.15; head.add(lower);
  }
  // 头顶偏侧的小蝴蝶结
  for (const s of [-1, 1]) {
    const loop = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 8), bowMat);
    loop.position.set(0.105 + s * 0.038, 0.118, 0.005); loop.scale.set(1, 0.7, 0.55); loop.rotation.z = s * 0.4; head.add(loop);
  }
  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.016, 10, 8), bowMat); knot.position.set(0.105, 0.118, 0.012); head.add(knot);
  return head;
}

function buildGirlBody() {
  const skin = girlMat(0xf0c7a5, { roughness: 0.76 });
  const hair = girlMat(0x2a1b17, { roughness: 0.9 });
  const blouse = girlMat(0xf4f2ea, { roughness: 0.88 });
  const navy = girlMat(0x274166, { roughness: 0.86 });
  const skirtMat = girlMat(0x263c5a, { roughness: 0.88, side: THREE.DoubleSide });
  const sockMat = girlMat(0xf5f4ef, { roughness: 0.92 });
  const shoeMat = girlMat(0x3a2b22, { roughness: 0.7 });
  const bowMat = girlMat(0xe0708f, { roughness: 0.75 });
  const bagMat = girlMat(0xe89ab2, { roughness: 0.8 });

  const root = new THREE.Group();
  const parts = {};

  // 腿（带白色短袜）
  for (const s of [-1, 1]) {
    const leg = new THREE.Group();
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.30, 3, 6), skin); upper.position.y = -0.18; leg.add(upper);
    const sock = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.16, 3, 6), sockMat); sock.position.y = -0.34; leg.add(sock);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.075, 0.22), shoeMat); shoe.position.set(0, -0.455, 0.03); leg.add(shoe);
    leg.position.set(s * 0.078, 0.72, 0); leg.userData.side = s;
    root.add(leg); parts['leg' + (s < 0 ? 'L' : 'R')] = leg;
  }
  // 百褶裙（近似圆锥台）+ 腰线
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.265, 0.32, 16, 1, true), skirtMat);
  skirt.position.y = 0.81; skirt.castShadow = true; root.add(skirt);
  const hem = new THREE.Mesh(new THREE.CylinderGeometry(0.267, 0.267, 0.025, 16, 1, true), blouse);
  hem.position.y = 0.655; root.add(hem);
  // 上衣
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.18, 0.40, 12), blouse);
  torso.position.y = 1.06; torso.castShadow = true; root.add(torso);
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.092, 0.024, 8, 18), navy);
  collar.position.y = 1.265; collar.rotation.x = Math.PI / 2; root.add(collar);
  // 水手服领巾
  const scarf = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.15, 4), navy);
  scarf.position.set(0, 1.17, 0.15); scarf.rotation.y = Math.PI / 4; scarf.rotation.x = -0.1; root.add(scarf);
  const scarfKnot = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), bowMat); scarfKnot.position.set(0, 1.22, 0.17); root.add(scarfKnot);
  // 手臂
  for (const s of [-1, 1]) {
    const arm = new THREE.Group();
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.043, 0.24, 3, 6), blouse); upper.position.y = -0.15; upper.castShadow = true; arm.add(upper);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.043, 10, 8), skin); hand.position.y = -0.30; arm.add(hand);
    arm.position.set(s * 0.195, 1.22, 0);
    root.add(arm); parts['arm' + (s < 0 ? 'L' : 'R')] = arm;
  }
  // 粉色双肩包
  const bag = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.30, 0.15), bagMat); bag.position.set(0, 1.05, -0.165); bag.castShadow = true; root.add(bag);
  for (const s of [-1, 1]) { const strap = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.32, 0.03), bagMat); strap.position.set(s * 0.115, 1.12, 0.02); root.add(strap); }
  // 脖子
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.055, 0.13, 10), skin); neck.position.y = 1.32; root.add(neck);
  // 头
  const head = buildGirlHead(skin, hair, bowMat);
  head.position.y = 1.49; root.add(head); parts.head = head;

  // 名字直接印在衣服上：胸口正面 + 后背（让玩家一眼就知道她叫"螺舔脚"）
  {
    const mkNameTex = (fill, outline) => {
      const { c, x } = makeCanvas(640, 200);
      x.clearRect(0, 0, 640, 200);
      x.font = '900 128px "PingFang SC", "Microsoft YaHei", "Noto Sans SC", sans-serif';
      x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
      x.lineWidth = 18; x.strokeStyle = outline; x.strokeText('螺舔脚', 320, 104);
      x.fillStyle = fill; x.fillText('螺舔脚', 320, 104);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
      return t;
    };
    const nameFrontMat = new THREE.MeshBasicMaterial({ map: mkNameTex('#1d2f5a', '#ffffff'), transparent: true, alphaTest: 0.05, depthWrite: false, toneMapped: true });
    const nameFront = new THREE.Mesh(new THREE.PlaneGeometry(0.30, 0.094), nameFrontMat);
    nameFront.position.set(0, 0.995, 0.186); nameFront.renderOrder = 5; nameFront.name = 'girl-name-front'; root.add(nameFront);
    // 后背：印在裙子上（双肩包挡住了上衣后背，裙子上的名字从后面看更醒目）
    const nameBackMat = new THREE.MeshBasicMaterial({ map: mkNameTex('#ffffff', '#16264a'), transparent: true, alphaTest: 0.05, depthWrite: false, toneMapped: true, side: THREE.DoubleSide });
    const nameBack = new THREE.Mesh(new THREE.PlaneGeometry(0.30, 0.094), nameBackMat);
    nameBack.position.set(0, 0.84, -0.248); nameBack.rotation.y = Math.PI; nameBack.renderOrder = 5; nameBack.name = 'girl-name-back'; root.add(nameBack);
  }
  root.scale.setScalar(0.96);
  return { root, parts };
}

function buildGirl() {
  if (GIRL.built) return;
  const { root, parts } = buildGirlBody();
  root.name = 'girl';
  root.visible = false;
  root.position.set(GIRL.home.x, GIRL.home.y, GIRL.home.z);
  scene.add(root);
  GIRL.group = root; GIRL.parts = parts;
  // 注册为生物（20 点生命，可被球棒 / 球 / TNT 攻击）。没遇见前 alive=false，不能锁定/炸到。
  GIRL.creature = registerCreature({
    group: root, kind: 'girl', name: '螺舔脚', hp: 20, maxHp: 20, height: 1.62, radius: 0.32,
    hideTarget: root, home: { x: GIRL.home.x, y: GIRL.home.y, z: GIRL.home.z }, alive: false,
    onAttacked: (c, dmg, source) => girlOnAttacked(c, dmg, source)
  });
  GIRL.built = true;
}

function inTeachingBuilding() {
  if (typeof FRONT === 'undefined') return false;
  return PLAYER.x > FRONT.x0 + 0.25 && PLAYER.x < FRONT.x1 - 0.25 && PLAYER.z > FRONT.z0 + 0.35 && PLAYER.z < FRONT.z1 + 0.1 && PLAYER.y > -0.4 && PLAYER.y < 3.6;
}

/** 女生进场（调试/测试可强制调用）。返回是否成功出现 */
function spawnGirl(force = false) {
  if (!GIRL.built) buildGirl();
  if (!GIRL.creature) return false;
  if (GIRL.creature.alive) return true;
  if (!force && GIRL.met) return false;
  GIRL.met = true; GIRL.active = true; GIRL.pendingRoll = false; GIRL.armed = false;
  const c = GIRL.creature; c.alive = true; c.hp = c.maxHp;
  const g = GIRL.group;
  // 出现在玩家的前方一点；如果前方被墙/家具挡住，就出现在右边
  const sy = Math.sin(PLAYER.yaw), cy = Math.cos(PLAYER.yaw);
  let sx = PLAYER.x - sy * 2.6, sz = PLAYER.z - cy * 2.6;
  if (!force && (!inTeachingBuilding() || bodyBlockedAt(sx, PLAYER.y + 0.2, sz, 0.3, 1.5))) {
    sx = PLAYER.x + cy * 1.3; sz = PLAYER.z - sy * 1.3;
    if (bodyBlockedAt(sx, PLAYER.y + 0.2, sz, 0.3, 1.5)) { sx = PLAYER.x - sy * 0.9; sz = PLAYER.z - cy * 0.9; }
  }
  const gy = Math.max(PLAYER.y, craterHeightAt(sx, sz)) + 0.03;
  g.position.set(sx, gy, sz); g.visible = true;
  g.rotation.y = Math.atan2(PLAYER.x - sx, PLAYER.z - sz);
  GIRL.spawnedAt = performance.now() / 1000;
  GIRL.nextQuestionAt = GIRL.spawnedAt + 0.9;
  GIRL.lastCryAt = -99;
  return true;
}

/* ------------------------------ 浏览器朗读 ------------------------------ */
function girlSynth() { return GIRL.synth || (typeof window !== 'undefined' ? window.speechSynthesis : null); }
function girlUtter() { return GIRL.Utter || (typeof window !== 'undefined' ? window.SpeechSynthesisUtterance : null); }
function girlPickVoice() {
  try {
    const synth = girlSynth();
    if (!synth) return null;
    const vs = synth.getVoices() || [];
    let v = vs.find(x => /^zh[-_]CN/i.test(x.lang)) || vs.find(x => /^zh/i.test(x.lang)) || vs.find(x => /Chinese|中文|普通话|国语/i.test(x.name || ''));
    return v || null;
  } catch (e) { return null; }
}
function girlShowCaption(text, cry) {
  const el = $('#girl-speech'), tx = $('#girl-speech-text');
  if (!el || !tx) return;
  tx.textContent = cry ? '（哭着）' + text + '……' : text;
  el.classList.toggle('cry', !!cry);
  el.classList.add('show');
}
function girlHideCaption(token) {
  if (token !== GIRL.speechToken) return;
  const el = $('#girl-speech'); if (el) el.classList.remove('show');
}
/** 朗读一句：cry 为哭泣腔；interrupt 会打断当前句（哭诉时使用）。不负责在死亡时取消。 */
function girlSpeak(text, opts = {}) {
  if (!GIRL.built) return;
  GIRL.speechToken++;
  const token = GIRL.speechToken;
  GIRL.speaking = true; GIRL.lastLine = text;
  GIRL.voiceLog.push(text); if (GIRL.voiceLog.length > 50) GIRL.voiceLog.shift();
  girlShowCaption(text, !!opts.cry);
  clearTimeout(GIRL.fallbackTimer); clearTimeout(GIRL.hideTimer);
  let done = false;
  const finish = () => {
    if (done) return; done = true;
    if (token !== GIRL.speechToken) return;
    GIRL.speaking = false;
    if (opts.cry) GIRL.crying = false;
    if (GIRL.creature && GIRL.creature.alive && GIRL.active) {
      GIRL.nextQuestionAt = performance.now() / 1000 + (opts.cry ? 3.2 : 1.8) + Math.random() * 2.4;
    }
    clearTimeout(GIRL.hideTimer);
    GIRL.hideTimer = setTimeout(() => girlHideCaption(token), 900);
  };
  // 兜底：即使浏览器没有语音 / 事件没触发，也按句长在估算时间后恢复，不会卡住后续问题
  const est = Math.max(2800, text.length * 360 + 1600);
  GIRL.fallbackTimer = setTimeout(finish, est + 2500);

  let spoke = false;
  try {
    const synth = girlSynth();
    const Utter = girlUtter();
    if (synth && Utter) {
      if (opts.interrupt !== false) { try { synth.cancel(); } catch (e) { } }
      const say = () => {
        if (token !== GIRL.speechToken) return;
        try {
          const u = new Utter(text);
          u.lang = 'zh-CN'; u.rate = opts.cry ? 0.82 : 1.04; u.pitch = opts.cry ? 1.6 : 1.22; u.volume = 1.0;
          const v = girlPickVoice(); if (v) u.voice = v;
          u.onend = finish; u.onerror = finish;
          synth.speak(u); spoke = true;
        } catch (e) { }
      };
      // Chrome 里 cancel() 之后立刻 speak() 偶尔会被丢掉，隔一帧再说
      if (opts.interrupt !== false) setTimeout(say, 30); else say();
    }
  } catch (e) { }
  if (!spoke) { /* 没语音环境：只显示字幕，由兜底定时器收尾 */ }
}

function girlSayQuestion() {
  if (!GIRL.built || !GIRL.creature || !GIRL.creature.alive) return;
  const synth = girlSynth();
  if (synth && (synth.speaking || synth.pending)) { GIRL.nextQuestionAt = performance.now() / 1000 + 0.7; return; }
  if (!GIRL.questionOrder.length || GIRL.questionPos >= GIRL.questionOrder.length) {
    // 打乱题目顺序，避免总是同一句
    GIRL.questionOrder = GIRL_QUESTIONS.map((_, i) => i);
    for (let i = GIRL.questionOrder.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [GIRL.questionOrder[i], GIRL.questionOrder[j]] = [GIRL.questionOrder[j], GIRL.questionOrder[i]];
    }
    GIRL.questionPos = 0;
  }
  const idx = GIRL.questionOrder[GIRL.questionPos++];
  GIRL.lastQuestionAt = performance.now() / 1000;
  GIRL.crying = false;
  girlSpeak(GIRL_QUESTIONS[idx], { cry: false, interrupt: false });
}

/** 被攻击：哭着说“你们为什么针对我”。死亡不会取消这句朗读。 */
function girlOnAttacked(c, dmg, source) {
  const now = performance.now() / 1000;
  if (now - GIRL.lastCryAt < 1.25) return;
  GIRL.lastCryAt = now;
  GIRL.crying = true;
  girlSpeak('你们为什么针对我', { cry: true, interrupt: true });
}

function resetGirl() {
  if (!GIRL.built) return;
  GIRL.met = false; GIRL.active = false; GIRL.armed = true; GIRL.pendingRoll = false;
  GIRL.spawnedAt = 0; GIRL.nextQuestionAt = 0; GIRL.questionPos = 0;
  GIRL.crying = false; GIRL.speaking = false;
  const c = GIRL.creature;
  if (c) { c.alive = false; c.hp = c.maxHp; }
  const g = GIRL.group;
  if (g) { g.visible = false; g.position.set(GIRL.home.x, GIRL.home.y, GIRL.home.z); g.rotation.set(0, 0, 0); }
  GIRL.speechToken++;                 // 让旧的字幕定时器失效；正在念的语音不 cancel，按用户要求念完
  const el = $('#girl-speech'); if (el) el.classList.remove('show');
}

/* ------------------------------ 每帧：遇见、跟随、问问题 ------------------------------ */
function updateGirl(dt, t) {
  if (!GIRL.built) return;
  const now = performance.now() / 1000;
  const inSchool = inTeachingBuilding();
  const enhanceOn = !!(typeof APP_SETTINGS !== 'undefined' && APP_SETTINGS.enhance);
  if (!inSchool) GIRL.armed = true;
  else if (enhanceOn && GIRL.armed && !GIRL.met && !GIRL.creature.alive) {
    GIRL.armed = false; GIRL.pendingRoll = true; GIRL.rollAt = now + 1.15;
  }
  if (GIRL.pendingRoll && now >= GIRL.rollAt) {
    GIRL.pendingRoll = false;
    // 用户要求：只有设置里打开「增强」后，才在 80% 概率遇见；这次没遇见就等离开教学楼、下次进来再判定
    if (enhanceOn && Math.random() < GIRL_ENCOUNTER_CHANCE) spawnGirl(true);
    else if (!enhanceOn) GIRL.armed = true;
  }
  if (!GIRL.active || !GIRL.creature || !GIRL.creature.alive) return;
  // 用户要求：遇见后必须一直跟着，不管玩家走到哪里（教学楼、操场、地下体育馆、楼顶…），
  // 直到把她打死；这里把她标记为常驻跟随，避免任何情况下被"放回原地"。
  GIRL.followAlways = true;

  const g = GIRL.group, P = PLAYER;
  // 跟在玩家右前侧一点；不参与碰撞，人群/墙挡不住她
  const sy = Math.sin(P.yaw), cy = Math.cos(P.yaw);
  const rx = cy, rz = -sy;                  // 右方
  const fx = -sy, fz = -cy;                 // 前方
  let tx = P.x + rx * 0.92 + fx * 1.15;
  let tz = P.z + rz * 0.92 + fz * 1.15;
  let ty = P.y + 0.03;
  const dx = tx - g.position.x, dz = tz - g.position.z, dist = Math.hypot(dx, dz);
  if (dist > 9) { g.position.set(tx, ty, tz); }
  else {
    // 绕玩家沿圆弧追到新的方位，别直线穿过玩家 / 镜头：
    // 以前是朝目标点直线插值，玩家把视角转 180° 时目标点跑到另一侧，她会从相机正中间穿过去，
    // 屏幕上就会突然“闪一下”（整个人贴到镜头前）。改成极坐标：角度走最短弧、半径单独收敛，
    // 这样她始终和玩家保持约 1.5m，转视角时只是绕到旁边。
    const ox = tx - P.x, oz = tz - P.z;         // 目标偏移
    const wantR = Math.hypot(ox, oz) || 1.48;
    const wantA = Math.atan2(ox, oz);           // 绕玩家的方位（x=sin, z=cos）
    let ddx = g.position.x - P.x, ddz = g.position.z - P.z;
    let r = Math.hypot(ddx, ddz), a = Math.atan2(ddx, ddz);
    if (r < 0.35) { g.position.x = tx; g.position.z = tz; }   // 已经贴在玩家身上：直接放到目标点
    else {
      let da = wantA - a; while (da > Math.PI) da -= TAU; while (da < -Math.PI) da += TAU;
      const k = 1 - Math.exp(-dt * 8.5);
      a += da * k; r += (wantR - r) * k;
      g.position.x = P.x + Math.sin(a) * r; g.position.z = P.z + Math.cos(a) * r;
    }
    g.position.y += (ty - g.position.y) * (1 - Math.exp(-dt * 8.5));
  }
  GIRL.followAlways = true;
  // 面向玩家
  const lx = P.x - g.position.x, lz = P.z - g.position.z;
  if (Math.hypot(lx, lz) > 0.05) {
    const want = Math.atan2(lx, lz);
    let diff = want - g.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    g.rotation.y += diff * Math.min(1, dt * 8);
  }
  // 走路/说话时的小动作
  const moved = Math.min(1, Math.hypot(dx, dz) * 1.7);
  const swing = Math.sin(t * 8.2) * 0.42 * moved;
  if (GIRL.parts) {
    if (GIRL.parts.legL) GIRL.parts.legL.rotation.x = swing;
    if (GIRL.parts.legR) GIRL.parts.legR.rotation.x = -swing;
    if (GIRL.parts.armL) GIRL.parts.armL.rotation.x = -swing * 0.7;
    if (GIRL.parts.armR) GIRL.parts.armR.rotation.x = swing * 0.7;
    const nod = GIRL.speaking ? (Math.sin(t * 9.5) * 0.035 + 0.035) : Math.sin(t * 1.7) * 0.02;
    if (GIRL.parts.head) { GIRL.parts.head.rotation.x = nod; GIRL.parts.head.rotation.z = Math.sin(t * 2.1) * 0.025; }
  }
  g.position.y = ty + Math.abs(Math.sin(t * 8.2)) * 0.012 * moved;

  // 一直问“弱智问题”（哭泣那句读完后再继续；死了以后就停）
  if (!GIRL.speaking && !GIRL.crying && now >= GIRL.nextQuestionAt) girlSayQuestion();
}

function girlInfo() {
  return {
    name: '螺舔脚', built: GIRL.built, met: GIRL.met, active: GIRL.active, alive: !!(GIRL.creature && GIRL.creature.alive),
    hp: GIRL.creature ? GIRL.creature.hp : 0, speaking: GIRL.speaking, crying: GIRL.crying,
    lastLine: GIRL.lastLine, voiceLog: GIRL.voiceLog.slice(-6), chance: GIRL_ENCOUNTER_CHANCE,
    x: GIRL.group ? +GIRL.group.position.x.toFixed(2) : null, y: GIRL.group ? +GIRL.group.position.y.toFixed(2) : null, z: GIRL.group ? +GIRL.group.position.z.toFixed(2) : null
  };
}
