/* ==========================================================================
   10 — 程序化材质：所有贴图均由 Canvas 实时生成，离线可用
   ========================================================================== */
const TEX = {};

function fitFont(ctx, text, maxWidth, startPx, family, weight = '700') {
  let px = startPx;
  do { ctx.font = `${weight} ${px}px ${family}`; px -= 2; } while (ctx.measureText(text).width > maxWidth && px > 10);
  return px;
}

function initTextures() {
  // ---------- 铺装 ----------
  {
    const { c, x } = makeCanvas(512, 512);
    x.fillStyle = '#bcb8ad'; x.fillRect(0, 0, 512, 512);
    const r = makeRNG(11);
    const tw = 128, th = 64;
    for (let row = 0; row < 8; row++) {
      const off = (row % 2) * tw / 2;
      for (let col = -1; col < 5; col++) {
        const tx = col * tw + off, ty = row * th;
        const v = 186 + Math.floor(r() * 24);
        x.fillStyle = `rgb(${v},${v - 2},${v - 8})`;
        x.fillRect(tx + 2, ty + 2, tw - 4, th - 4);
        x.fillStyle = 'rgba(255,255,255,0.10)';
        x.fillRect(tx + 2, ty + 2, tw - 4, 3);
        x.fillStyle = 'rgba(0,0,0,0.06)';
        x.fillRect(tx + 2, ty + th - 5, tw - 4, 3);
      }
    }
    // 细碎斑点
    for (let i = 0; i < 8000; i++) {
      const a = r() * 0.12; x.fillStyle = r() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(30,26,20,${a})`;
      x.fillRect(r() * 512, r() * 512, 1 + r() * 2, 1 + r() * 2);
    }
    addGrain(x, 512, 512, 7, 1, 12);
    TEX.paver = canvasTexture(c, { repeat: [1, 1], anisotropy: 16 });
    TEX.paverBump = TEX.paver;
  }

  // ---------- 沥青 ----------
  {
    const { c, x } = makeCanvas(512, 512);
    x.fillStyle = '#4a4e50'; x.fillRect(0, 0, 512, 512);
    const r = makeRNG(21);
    for (let i = 0; i < 14000; i++) {
      const g = 55 + Math.floor(r() * 60);
      x.fillStyle = `rgba(${g},${g + 1},${g + 2},${0.15 + r() * 0.4})`;
      x.fillRect(r() * 512, r() * 512, 1 + r() * 2.4, 1 + r() * 2.4);
    }
    // 细小裂纹
    x.strokeStyle = 'rgba(20,22,22,0.28)'; x.lineWidth = 1.2;
    for (let k = 0; k < 7; k++) {
      let px = r() * 512, py = r() * 512; x.beginPath(); x.moveTo(px, py);
      for (let s = 0; s < 10; s++) { px += (r() - 0.5) * 44; py += (r() - 0.5) * 44; x.lineTo(px, py); }
      x.stroke();
    }
    addGrain(x, 512, 512, 8, 1, 22);
    TEX.asphalt = canvasTexture(c, { repeat: [1, 1], anisotropy: 16 });
  }

  // ---------- 草地 ----------
  {
    const { c, x } = makeCanvas(512, 512);
    x.fillStyle = '#5c8a3d'; x.fillRect(0, 0, 512, 512);
    const r = makeRNG(31);
    for (let i = 0; i < 80; i++) {
      const px = r() * 512, py = r() * 512, rad = 30 + r() * 80;
      const g = x.createRadialGradient(px, py, 0, px, py, rad);
      const col = r() > 0.45 ? '124,166,72' : '63,112,50';
      g.addColorStop(0, `rgba(${col},0.24)`); g.addColorStop(1, `rgba(${col},0)`);
      x.fillStyle = g; x.fillRect(px - rad, py - rad, rad * 2, rad * 2);
    }
    for (let i = 0; i < 9000; i++) {
      const px = r() * 512, py = r() * 512;
      const green = 90 + r() * 90;
      x.strokeStyle = `rgba(${40 + r() * 30},${green},${35 + r() * 30},${0.35 + r() * 0.35})`;
      x.lineWidth = 1;
      x.beginPath(); x.moveTo(px, py); x.lineTo(px + (r() - 0.5) * 4, py - 3 - r() * 7); x.stroke();
    }
    addGrain(x, 512, 512, 6, 1, 32);
    TEX.grass = canvasTexture(c, { repeat: [1, 1], anisotropy: 8 });
  }

  // ---------- 白色/米色外墙 ----------
  {
    const { c, x } = makeCanvas(512, 512);
    x.fillStyle = '#ece8dc'; x.fillRect(0, 0, 512, 512);
    const r = makeRNG(41);
    for (let i = 0; i < 300; i++) {
      const px = r() * 512, py = r() * 512, rad = 20 + r() * 70;
      x.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(120,110,90,0.035)';
      x.beginPath(); x.arc(px, py, rad, 0, TAU); x.fill();
    }
    // 细微的面板分缝
    x.strokeStyle = 'rgba(110,104,90,0.16)'; x.lineWidth = 2;
    x.beginPath(); x.moveTo(0, 256); x.lineTo(512, 256); x.moveTo(256, 0); x.lineTo(256, 512); x.stroke();
    x.strokeStyle = 'rgba(255,255,255,0.22)'; x.lineWidth = 1;
    x.beginPath(); x.moveTo(0, 258); x.lineTo(512, 258); x.moveTo(258, 0); x.lineTo(258, 512); x.stroke();
    addGrain(x, 512, 512, 5, 1, 42);
    TEX.concrete = canvasTexture(c, { repeat: [1, 1], anisotropy: 8 });
  }

  // ---------- 木纹 ----------
  {
    const { c, x } = makeCanvas(512, 512);
    x.fillStyle = '#b88b57'; x.fillRect(0, 0, 512, 512);
    const r = makeRNG(51);
    for (let plank = 0; plank < 8; plank++) {
      const y0 = plank * 64, tone = 160 + Math.floor(r() * 30);
      x.fillStyle = `rgb(${tone},${tone - 38},${tone - 80})`;
      x.fillRect(0, y0 + 1, 512, 62);
      x.strokeStyle = 'rgba(62,36,18,0.28)'; x.lineWidth = 2;
      x.beginPath(); x.moveTo(0, y0); x.lineTo(512, y0); x.stroke();
      for (let g = 0; g < 26; g++) {
        const gy = y0 + 4 + r() * 56;
        x.strokeStyle = `rgba(${r() > 0.5 ? '88,54,28' : '230,190,140'},${0.08 + r() * 0.16})`;
        x.lineWidth = 1;
        x.beginPath(); x.moveTo(0, gy);
        for (let sx = 0; sx <= 512; sx += 32) x.lineTo(sx, gy + Math.sin(sx * 0.03 + g) * 1.6);
        x.stroke();
      }
    }
    addGrain(x, 512, 512, 6, 1, 52);
    TEX.wood = canvasTexture(c, { repeat: [1, 1], anisotropy: 8 });
  }

  // ---------- 室内地砖 ----------
  {
    const { c, x } = makeCanvas(512, 512);
    x.fillStyle = '#d8d1c1'; x.fillRect(0, 0, 512, 512);
    const r = makeRNG(61);
    const size = 128;
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      const v = 214 + Math.floor(r() * 18);
      x.fillStyle = `rgb(${v},${v - 5},${v - 16})`;
      x.fillRect(i * size + 2, j * size + 2, size - 4, size - 4);
      x.fillStyle = 'rgba(255,255,255,0.22)'; x.fillRect(i * size + 2, j * size + 2, size - 4, 2);
    }
    x.strokeStyle = 'rgba(110,100,84,0.24)'; x.lineWidth = 2;
    for (let i = 0; i <= 4; i++) { x.beginPath(); x.moveTo(i * size, 0); x.lineTo(i * size, 512); x.moveTo(0, i * size); x.lineTo(512, i * size); x.stroke(); }
    addGrain(x, 512, 512, 4, 1, 62);
    TEX.floorTile = canvasTexture(c, { repeat: [1, 1], anisotropy: 8 });
  }

  // ---------- 体育馆木地板 + 球场线 ----------
  {
    const { c, x } = makeCanvas(1024, 1024);
    x.fillStyle = '#cfa66b'; x.fillRect(0, 0, 1024, 1024);
    const r = makeRNG(71);
    for (let y = 0; y < 1024; y += 16) {
      x.fillStyle = `rgba(${150 + r() * 50},${110 + r() * 35},${60 + r() * 25},0.22)`;
      x.fillRect(0, y, 1024, 15);
      x.fillStyle = 'rgba(80,48,20,0.2)'; x.fillRect(0, y + 15, 1024, 1);
    }
    // 羽毛球 / 篮球综合场地线
    const line = (x1, y1, x2, y2, w = 5, col = 'rgba(250,248,240,0.92)') => { x.strokeStyle = col; x.lineWidth = w; x.lineCap = 'butt'; x.beginPath(); x.moveTo(x1, y1); x.lineTo(x2, y2); x.stroke(); };
    // 外框
    line(90, 130, 934, 130, 6, 'rgba(180,48,40,0.85)'); line(90, 894, 934, 894, 6, 'rgba(180,48,40,0.85)');
    line(90, 130, 90, 894, 6, 'rgba(180,48,40,0.85)'); line(934, 130, 934, 894, 6, 'rgba(180,48,40,0.85)');
    // 中线、中圈
    line(90, 512, 934, 512, 5); x.beginPath(); x.arc(512, 512, 84, 0, TAU); x.strokeStyle = 'rgba(250,248,240,0.9)'; x.lineWidth = 5; x.stroke();
    // 羽毛球网位置与发球线
    line(250, 130, 250, 894, 4); line(774, 130, 774, 894, 4);
    line(140, 430, 140, 594, 4); line(884, 430, 884, 594, 4);
    line(360, 130, 360, 894, 3); line(664, 130, 664, 894, 3);
    // 篮球禁区
    x.strokeStyle = 'rgba(250,248,240,0.88)'; x.lineWidth = 5;
    x.strokeRect(90, 382, 190, 260); x.strokeRect(744, 382, 190, 260);
    x.beginPath(); x.arc(90, 512, 238, -Math.PI / 2, Math.PI / 2); x.stroke();
    x.beginPath(); x.arc(934, 512, 238, Math.PI / 2, Math.PI * 1.5); x.stroke();
    addGrain(x, 1024, 1024, 5, 1, 72);
    TEX.gymFloor = canvasTexture(c, { repeat: [1, 1], anisotropy: 16 });
  }

  // ---------- 树皮 ----------
  {
    const { c, x } = makeCanvas(256, 512);
    x.fillStyle = '#5a4532'; x.fillRect(0, 0, 256, 512);
    const r = makeRNG(81);
    for (let i = 0; i < 900; i++) {
      const px = r() * 256, py = r() * 512, len = 10 + r() * 80;
      x.strokeStyle = r() > 0.5 ? `rgba(28,20,14,${0.15 + r() * 0.3})` : `rgba(140,112,82,${0.08 + r() * 0.2})`;
      x.lineWidth = 1 + r() * 2.5; x.beginPath(); x.moveTo(px, py); x.lineTo(px + (r() - 0.5) * 10, py + len); x.stroke();
    }
    TEX.bark = canvasTexture(c, { repeat: [2, 2], anisotropy: 4 });
  }

  // ---------- 雪 / 软粒子 ----------
  {
    const { c, x } = makeCanvas(256, 256);
    x.fillStyle = '#f7fafc'; x.fillRect(0, 0, 256, 256);
    const r = makeRNG(91);
    for (let i = 0; i < 3000; i++) {
      x.fillStyle = r() > 0.5 ? `rgba(255,255,255,${r() * 0.35})` : `rgba(180,200,220,${r() * 0.12})`;
      x.fillRect(r() * 256, r() * 256, 2 + r() * 5, 2 + r() * 5);
    }
    TEX.snow = canvasTexture(c, { repeat: [1, 1], anisotropy: 4 });
  }
  {
    const { c, x } = makeCanvas(64, 64);
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,0.85)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    TEX.dot = canvasTexture(c, { repeat: [1, 1], anisotropy: 1 });
    TEX.dot.wrapS = TEX.dot.wrapT = THREE.ClampToEdgeWrapping;
  }
  {
    const { c, x } = makeCanvas(128, 128);
    const g = x.createRadialGradient(64, 64, 26, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.72, 'rgba(255,255,255,0)'); g.addColorStop(0.86, 'rgba(255,255,255,0.95)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    TEX.ripple = canvasTexture(c, { repeat: [1, 1], anisotropy: 1 });
    TEX.ripple.wrapS = TEX.ripple.wrapT = THREE.ClampToEdgeWrapping;
  }

  // ---------- 脚印 alpha（白 = 可见） ----------
  {
    const { c, x } = makeCanvas(128, 256);
    x.fillStyle = '#000'; x.fillRect(0, 0, 128, 256);
    x.fillStyle = '#fff';
    // 前掌
    x.beginPath(); x.ellipse(64, 82, 39, 62, 0, 0, TAU); x.fill();
    // 脚跟
    x.beginPath(); x.ellipse(64, 200, 30, 38, 0, 0, TAU); x.fill();
    // 鞋底横向纹路
    x.globalCompositeOperation = 'destination-out';
    for (let y = 40; y < 130; y += 18) { x.fillStyle = 'rgba(0,0,0,0.55)'; roundRect(x, 28, y, 72, 5, 2); x.fill(); }
    x.globalCompositeOperation = 'source-over';
    TEX.footprint = canvasTexture(c, { repeat: [1, 1], anisotropy: 4 });
    TEX.footprint.wrapS = TEX.footprint.wrapT = THREE.ClampToEdgeWrapping;
  }

  // ---------- 校徽 ----------
  {
    const { c, x } = makeCanvas(512, 512);
    x.clearRect(0, 0, 512, 512);
    const g = x.createLinearGradient(0, 0, 512, 512); g.addColorStop(0, '#3f9466'); g.addColorStop(0.55, '#1f6a49'); g.addColorStop(1, '#124b35');
    x.fillStyle = g; x.beginPath(); x.arc(256, 256, 236, 0, TAU); x.fill();
    x.strokeStyle = '#d8b673'; x.lineWidth = 14; x.stroke();
    x.strokeStyle = 'rgba(255,255,255,0.28)'; x.lineWidth = 5; x.beginPath(); x.arc(256, 256, 204, 0, TAU); x.stroke();
    x.fillStyle = '#f7f4e8';
    // 树冠三层
    for (let k = 0; k < 3; k++) {
      const cy = 180 + k * 44, w = 150 - k * 16;
      x.beginPath(); x.moveTo(256, cy - 54); x.bezierCurveTo(256 - w * 0.55, cy - 30, 256 - w * 0.7, cy + 8, 256 - w, cy + 12);
      x.bezierCurveTo(256 - w * 0.65, cy + 32, 256 - w * 0.3, cy + 28, 256, cy + 38);
      x.bezierCurveTo(256 + w * 0.3, cy + 28, 256 + w * 0.65, cy + 32, 256 + w, cy + 12);
      x.bezierCurveTo(256 + w * 0.7, cy + 8, 256 + w * 0.55, cy - 30, 256, cy - 54); x.fill();
    }
    x.fillStyle = '#e6d0a0'; x.fillRect(246, 300, 20, 108);
    x.fillStyle = '#f7f4e8'; x.beginPath(); x.ellipse(256, 400, 150, 22, 0, 0, TAU); x.fill();
    x.fillStyle = '#1d5d42'; x.font = `700 32px ${CJK_SERIF}`; x.textAlign = 'center'; x.fillText('像树一样成长', 256, 410);
    TEX.emblem = canvasTexture(c, { repeat: [1, 1], anisotropy: 8 });
    TEX.emblem.wrapS = TEX.emblem.wrapT = THREE.ClampToEdgeWrapping;
  }

  // ---------- 黑板 ----------
  TEX.boards = {};
  const boardDefs = {
    chinese: {
      title: '春', sub: '朱自清', color: '#e9f0df',
      lines: ['盼望着，盼望着，东风来了，', '春天的脚步近了。', '一切都像刚睡醒的样子，', '欣欣然张开了眼。', '山朗润起来了，水涨起来了，', '太阳的脸红起来了。'], accent: '#f2d58a'
    },
    english: {
      title: "Unit 4  Where's my schoolbag?", sub: 'Period 1 · Listening & Speaking', color: '#eaf2f4',
      lines: ['— Where is my schoolbag?', '— It\'s under the table.', '— Are the keys on the sofa?', '— No, they aren\'t. They\'re in the drawer.', '', 'Key words: table, bed, bookcase, sofa, chair'], accent: '#8fd0f0'
    },
    math: {
      title: '全等三角形', sub: '第十二章 · 12.1', color: '#eef2e4',
      lines: ['对应边相等，对应角相等。', '△ABC ≌ △DEF', 'AB = DE, BC = EF, AC = DF', '∠A = ∠D, ∠B = ∠E, ∠C = ∠F', '', '判定：SSS · SAS · ASA · AAS · HL'], accent: '#f0cf7e'
    },
    physics: {
      title: '声音的产生与传播', sub: '第二章 · 声现象', color: '#eaf0ee',
      lines: ['声音是由物体的振动产生的。', '振动停止，发声也停止。', '声音的传播需要介质：', '固体、液体、气体都可以传声。', '真空不能传声。', '声速：v空气 ≈ 340 m/s (15℃)'], accent: '#9fd6bc'
    }
  };
  for (const [key, d] of Object.entries(boardDefs)) {
    const { c, x } = makeCanvas(1024, 512);
    // 墨绿色黑板底
    const g = x.createLinearGradient(0, 0, 1024, 512); g.addColorStop(0, '#1f3a30'); g.addColorStop(0.5, '#24443a'); g.addColorStop(1, '#1c342b');
    x.fillStyle = g; x.fillRect(0, 0, 1024, 512);
    const r = makeRNG(key.length * 97 + 5);
    for (let i = 0; i < 30; i++) {
      x.strokeStyle = `rgba(255,255,255,${0.015 + r() * 0.03})`; x.lineWidth = 10 + r() * 30;
      x.beginPath(); x.moveTo(r() * 1024, r() * 512); x.lineTo(r() * 1024, r() * 512); x.stroke();
    }
    x.strokeStyle = 'rgba(190,160,100,0.6)'; x.lineWidth = 10; x.strokeRect(14, 14, 996, 484);
    x.fillStyle = d.color; x.textBaseline = 'middle'; x.textAlign = 'center';
    x.font = `700 74px ${CJK_KAI}`; x.fillText(d.title, 512, 72);
    x.fillStyle = d.accent; x.font = `500 26px ${CJK_SANS}`; x.fillText(d.sub, 512, 126);
    x.textAlign = 'left'; x.fillStyle = d.color;
    const bodyFont = key === 'english' ? `500 31px ${CJK_SANS}` : `500 39px ${CJK_KAI}`;
    x.font = bodyFont;
    d.lines.forEach((line, i) => {
      const y = 182 + i * 56;
      x.fillText(line, 86, y);
      if (i === d.lines.length - 1 && line.includes('Key words')) { x.fillStyle = d.accent; x.fillText(line, 86, y); x.fillStyle = d.color; }
    });
    // 小粉笔涂鸦
    x.strokeStyle = 'rgba(245,225,170,0.55)'; x.lineWidth = 3; x.lineCap = 'round';
    if (key === 'math') {
      x.beginPath(); x.moveTo(690, 420); x.lineTo(800, 420); x.lineTo(730, 300); x.closePath(); x.stroke();
      x.beginPath(); x.moveTo(850, 420); x.lineTo(960, 420); x.lineTo(890, 300); x.closePath(); x.stroke();
      x.fillStyle = 'rgba(245,225,170,0.7)'; x.font = `500 22px ${CJK_SANS}`; x.fillText('A', 680, 440); x.fillText('B', 800, 440); x.fillText('C', 720, 288);
      x.fillText('D', 840, 440); x.fillText('E', 960, 440); x.fillText('F', 880, 288);
    } else if (key === 'physics') {
      for (let i = 0; i < 4; i++) {
        x.beginPath(); x.arc(840 + i * 34, 400, 14, -Math.PI / 2, Math.PI / 2); x.stroke();
        x.beginPath(); x.arc(840 + i * 34, 400, 14, Math.PI / 2, Math.PI * 1.5); x.stroke();
      }
      x.beginPath(); x.moveTo(760, 400); x.lineTo(960, 400); x.stroke();
    } else if (key === 'chinese') {
      // 柳枝
      x.strokeStyle = 'rgba(160,205,140,0.55)';
      for (let i = 0; i < 4; i++) {
        x.beginPath(); x.moveTo(760 + i * 34, 180); x.quadraticCurveTo(740 + i * 34, 260, 775 + i * 34, 330); x.stroke();
        for (let j = 0; j < 5; j++) { x.beginPath(); x.ellipse(760 + i * 34 + (j % 2 ? 12 : -8), 205 + j * 24, 7, 15, 0.6, 0, TAU); x.fillStyle = 'rgba(160,205,140,0.45)'; x.fill(); }
      }
    } else if (key === 'english') {
      x.strokeStyle = 'rgba(143,208,240,0.6)';
      x.strokeRect(760, 180, 180, 90); x.beginPath(); x.moveTo(760, 240); x.lineTo(850, 205); x.lineTo(940, 240); x.stroke();
      x.fillStyle = 'rgba(143,208,240,0.75)'; x.font = `600 22px ${CJK_SANS}`; x.fillText('under the table', 770, 300);
    }
    TEX.boards[key] = canvasTexture(c, { repeat: [1, 1], anisotropy: 16 });
    TEX.boards[key].wrapS = TEX.boards[key].wrapT = THREE.ClampToEdgeWrapping;
  }

  // ---------- 智能黑板屏幕内容 ----------
  TEX.screens = {};
  const screenDefs = {
    chinese: { bg: ['#f7efe2', '#ecd3b0'], title: '春', sub: '朱自清 · 散文', lines: ['“小草偷偷地从土里钻出来，嫩嫩的，绿绿的。”', '比喻 · 拟人 · 排比', '思考：作者从哪些角度描写春天？'], accent: '#b96832' },
    english: { bg: ['#eaf4fb', '#c9e2f3'], title: "Where's my schoolbag?", sub: 'Section A · 1a-2d', lines: ['in / on / under', 'Where is …?  It\'s …', 'Where are …?  They\'re …', 'Pair work: ask and answer'], accent: '#2f6f9f' },
    math: { bg: ['#eef5e8', '#d4e7c6'], title: '全等三角形', sub: 'Congruent Triangles', lines: ['△ABC ≌ △DEF', 'SSS · SAS · ASA · AAS · HL', '例：已知 AB=DE, BC=EF, AC=DF', '求证：△ABC ≌ △DEF'], accent: '#3c7a45' },
    physics: { bg: ['#edf2f7', '#ccdbe9'], title: '声音的产生与传播', sub: 'Sound · 声现象', lines: ['声源：正在振动的物体', '介质：固、液、气', '真空不能传声', '声速 v = 340 m/s'], accent: '#2f6488' }
  };
  for (const [key, d] of Object.entries(screenDefs)) {
    const { c, x } = makeCanvas(1024, 576);
    const g = x.createLinearGradient(0, 0, 1024, 576); g.addColorStop(0, d.bg[0]); g.addColorStop(1, d.bg[1]);
    x.fillStyle = g; x.fillRect(0, 0, 1024, 576);
    x.fillStyle = d.accent; x.fillRect(0, 0, 16, 576); x.fillRect(0, 0, 1024, 10);
    x.fillStyle = '#26322d'; x.textAlign = 'left'; x.textBaseline = 'middle';
    x.font = `700 72px ${CJK_SERIF}`; x.fillText(d.title, 58, 96);
    x.font = `500 27px ${CJK_SANS}`; x.fillStyle = d.accent; x.fillText(d.sub, 60, 156);
    x.fillStyle = '#1f2e28'; x.font = `500 37px ${CJK_SANS}`;
    d.lines.forEach((line, i) => x.fillText(line, 60, 238 + i * 62));
    x.strokeStyle = 'rgba(255,255,255,0.6)'; x.lineWidth = 3; roundRect(x, 50, 44, 924, 488, 22); x.stroke();
    x.fillStyle = 'rgba(38,50,45,0.45)'; x.font = `500 20px ${CJK_SANS}`; x.textAlign = 'right'; x.fillText('华侨城中学 · 智慧课堂', 960, 530);
    TEX.screens[key] = canvasTexture(c, { repeat: [1, 1], anisotropy: 16 });
    TEX.screens[key].wrapS = TEX.screens[key].wrapT = THREE.ClampToEdgeWrapping;
  }

  // ---------- 学习园地 / 公告栏 ----------
  {
    const { c, x } = makeCanvas(1024, 512);
    x.fillStyle = '#f2ead9'; x.fillRect(0, 0, 1024, 512);
    x.fillStyle = '#9c2f2a'; x.fillRect(0, 0, 1024, 82);
    x.fillStyle = '#fff4dc'; x.font = `700 42px ${CJK_SERIF}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('学 习 园 地', 512, 44);
    const cols = ['#f7d9a0', '#cfe7d2', '#f5c6c0', '#cfe2f1', '#f3e6a8', '#e4d4f0'];
    const r = makeRNG(121);
    for (let i = 0; i < 8; i++) {
      const cx = 70 + (i % 4) * 238 + r() * 20, cy = 120 + Math.floor(i / 4) * 180 + r() * 14;
      x.save(); x.translate(cx, cy); x.rotate((r() - 0.5) * 0.08);
      x.fillStyle = cols[i % cols.length]; x.fillRect(0, 0, 196, 144);
      x.fillStyle = 'rgba(0,0,0,0.08)'; x.fillRect(4, 4, 196, 5);
      x.fillStyle = '#2f3c35'; x.font = `700 27px ${CJK_SANS}`; x.fillText(['我的理想', '优秀作文', '数学小报', '英语角', '运动会', '读书笔记', '班级之星', '温馨提示'][i], 14, 36);
      x.fillStyle = 'rgba(55,65,58,0.52)';
      for (let l = 0; l < 4; l++) x.fillRect(14, 62 + l * 19, 100 + r() * 60, 6);
      // 小贴纸
      x.fillStyle = ['#e88e7a', '#76b78f', '#e7bd5c', '#6fa8d0'][i % 4]; x.beginPath(); x.arc(168, 122, 12, 0, TAU); x.fill();
      x.restore();
    }
    TEX.bulletin = canvasTexture(c, { repeat: [1, 1], anisotropy: 8 });
    TEX.bulletin.wrapS = TEX.bulletin.wrapT = THREE.ClampToEdgeWrapping;
  }

  // ---------- 班级牌 ----------
  TEX.classSigns = {};
  for (const name of ['七(1)班', '七(2)班', '八(1)班', '八(2)班']) {
    const { c, x } = makeCanvas(512, 160);
    x.fillStyle = '#1f5e45'; x.fillRect(0, 0, 512, 160);
    x.strokeStyle = '#e3c17e'; x.lineWidth = 6; x.strokeRect(8, 8, 496, 144);
    x.fillStyle = '#f8f0dc'; x.font = `700 86px ${CJK_SERIF}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(name, 256, 86);
    TEX.classSigns[name] = canvasTexture(c, { repeat: [1, 1], anisotropy: 8 });
    TEX.classSigns[name].wrapS = TEX.classSigns[name].wrapT = THREE.ClampToEdgeWrapping;
  }

  // ---------- 校门校名石 ----------
  {
    const { c, x } = makeCanvas(2048, 640);
    const g = x.createLinearGradient(0, 0, 0, 640); g.addColorStop(0, '#f5f1e5'); g.addColorStop(1, '#e5dfcf');
    x.fillStyle = g; x.fillRect(0, 0, 2048, 640);
    // 石材质感
    const r = makeRNG(141);
    for (let i = 0; i < 1800; i++) { x.fillStyle = r() > 0.5 ? `rgba(255,255,255,${r() * 0.12})` : `rgba(120,110,90,${r() * 0.05})`; x.fillRect(r() * 2048, r() * 640, 1 + r() * 6, 1 + r() * 6); }
    x.strokeStyle = 'rgba(80,90,72,0.28)'; x.lineWidth = 4; x.strokeRect(18, 18, 2012, 604);
    // 校徽
    x.drawImage(TEX.emblem.image, 88, 150, 330, 330);
    // 文字
    x.fillStyle = '#1e5a43'; x.textAlign = 'left'; x.textBaseline = 'middle';
    x.font = `600 74px ${CJK_SERIF}`; x.fillText('深圳市南山外国语学校（集团）', 470, 162);
    x.fillStyle = '#152a20'; x.font = `700 176px ${CJK_SERIF}`; x.fillText('华侨城中学', 464, 318);
    x.fillStyle = '#1e5a43'; x.font = `600 44px ${CJK_SANS}`; x.fillText('SHENZHEN NANSHAN FOREIGN LANGUAGE SCHOOL (GROUP) · OCT MIDDLE SCHOOL', 474, 470);
    x.fillStyle = '#5b6a60'; x.font = `500 38px ${CJK_SANS}`; x.fillText('深圳市南山区侨城东街 4 号  ·  始建于 1981 年', 474, 552);
    TEX.gateSign = canvasTexture(c, { repeat: [1, 1], anisotropy: 16 });
    TEX.gateSign.wrapS = TEX.gateSign.wrapT = THREE.ClampToEdgeWrapping;
  }

  // ---------- 屋顶校名（红字，透明底） ----------
  {
    const { c, x } = makeCanvas(2048, 320);
    x.clearRect(0, 0, 2048, 320);
    x.font = `700 210px ${CJK_SERIF}`; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.lineJoin = 'round'; x.strokeStyle = 'rgba(255,255,255,0.55)'; x.lineWidth = 10; x.strokeText('华侨城中学', 1024, 162);
    x.fillStyle = '#bf2a2c'; x.fillText('华侨城中学', 1024, 162);
    TEX.roofSign = canvasTexture(c, { repeat: [1, 1], anisotropy: 16 });
    TEX.roofSign.wrapS = TEX.roofSign.wrapT = THREE.ClampToEdgeWrapping;
  }

  // ---------- 校训墙 / 文化墙 ----------
  TEX.mottoWall = {};
  for (const [key, d] of Object.entries({
    motto: { bg: ['#f3eddd', '#e7dfcb'], main: '立志立德  求实求新', sub: '校 训', accent: '#1f5a43' },
    grow: { bg: ['#1e4a39', '#133528'], main: '像树一样成长', sub: '南外集团办学理念', accent: '#e8c78a' },
    library: { bg: ['#1e4036', '#153329'], main: '阅读 · 让成长发生', sub: '行知楼 · 阅读中心', accent: '#e8c78a' }
  })) {
    const { c, x } = makeCanvas(1536, 512);
    const g = x.createLinearGradient(0, 0, 1536, 512); g.addColorStop(0, d.bg[0]); g.addColorStop(1, d.bg[1]); x.fillStyle = g; x.fillRect(0, 0, 1536, 512);
    x.strokeStyle = 'rgba(255,255,255,0.18)'; x.lineWidth = 4; x.strokeRect(20, 20, 1496, 472);
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillStyle = d.accent; x.font = `500 34px ${CJK_SANS}`; x.fillText(d.sub, 768, 120);
    x.fillStyle = key === 'motto' ? '#173e2f' : '#f8efda'; x.font = `700 ${key === 'grow' ? 170 : 112}px ${CJK_SERIF}`; x.fillText(d.main, 768, 290);
    if (key === 'motto') { x.fillStyle = '#8a7a5f'; x.font = `500 28px ${CJK_SANS}`; x.fillText('南山外国语学校（集团）华侨城中学', 768, 410); }
    if (key === 'grow') { x.fillStyle = '#e8c78a'; x.font = `500 30px ${CJK_SERIF}`; x.fillText('—— 深圳南山外国语学校（集团）', 768, 410); }
    if (key === 'library') { x.fillStyle = '#e8c78a'; x.font = `500 28px ${CJK_SANS}`; x.fillText('行知楼 · 一层  ·  开放时间 08:00 — 18:00', 768, 400); }
    TEX.mottoWall[key] = canvasTexture(c, { repeat: [1, 1], anisotropy: 16 });
    TEX.mottoWall[key].wrapS = TEX.mottoWall[key].wrapT = THREE.ClampToEdgeWrapping;
  }

  // ---------- 走廊文化海报 ----------
  TEX.posters = [];
  const posterDefs = [
    ['星辰大海', '天文社 · 观测活动', '#10263a', '#8fc7ff', '✦'],
    ['棒球少年', '侨中棒球队 · 全国冠军', '#14301f', '#f1d48b', '⚾'],
    ['科创未来', '机器人社 · 人工智能实验室', '#1c2238', '#b7a6ff', '⚙'],
    ['诗意校园', '中华诗教 · 每周一诗', '#332016', '#f0cf95', '诗'],
    ['阅读之光', '图书馆新书上架', '#19362f', '#e6d8b4', '书'],
    ['足球小将', '全国校园足球特色学校', '#12331f', '#c7efae', '⚽']
  ];
  for (const [title, sub, bg, fg, glyph] of posterDefs) {
    const { c, x } = makeCanvas(384, 512);
    x.fillStyle = bg; x.fillRect(0, 0, 384, 512);
    const g = x.createRadialGradient(300, 80, 0, 300, 80, 320); g.addColorStop(0, 'rgba(255,255,255,0.12)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 384, 512);
    x.fillStyle = fg; x.globalAlpha = 0.85; x.font = `700 150px ${CJK_SERIF}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(glyph, 192, 190); x.globalAlpha = 1;
    x.fillStyle = fg; x.font = `700 46px ${CJK_SERIF}`; x.fillText(title, 192, 348);
    x.fillStyle = 'rgba(255,255,255,0.7)'; x.font = `400 20px ${CJK_SANS}`; x.fillText(sub, 192, 400);
    x.strokeStyle = 'rgba(255,255,255,0.22)'; x.lineWidth = 2; x.strokeRect(16, 16, 352, 480);
    x.fillStyle = 'rgba(255,255,255,0.35)'; x.font = `400 15px ${CJK_SANS}`; x.fillText('华侨城中学 · 校园文化', 192, 464);
    const t = canvasTexture(c, { repeat: [1, 1], anisotropy: 8 }); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; TEX.posters.push(t);
  }

  // ---------- 天文台科普展板 ----------
  {
    const { c, x } = makeCanvas(512, 512);
    x.fillStyle = '#0f1c2d'; x.fillRect(0, 0, 512, 512);
    x.fillStyle = '#e9f3ff'; x.font = `700 36px ${CJK_SERIF}`; x.textAlign = 'center'; x.fillText('侨中天文台', 256, 58);
    x.font = `400 20px ${CJK_SANS}`; x.fillStyle = '#9fc4e6'; x.fillText('仰望星空 · 探索宇宙', 256, 96);
    x.strokeStyle = 'rgba(160,200,240,0.35)'; x.lineWidth = 1;
    for (let i = 0; i < 6; i++) { x.beginPath(); x.ellipse(256, 290, 50 + i * 34, 22 + i * 15, -0.3, 0, TAU); x.stroke(); }
    x.fillStyle = '#ffd985'; x.beginPath(); x.arc(256, 290, 20, 0, TAU); x.fill();
    const r = makeRNG(171); x.fillStyle = 'rgba(255,255,255,0.8)';
    for (let i = 0; i < 90; i++) { x.beginPath(); x.arc(20 + r() * 472, 110 + r() * 350, r() * 1.8, 0, TAU); x.fill(); }
    x.fillStyle = '#cfe2f4'; x.font = `500 19px ${CJK_SANS}`; x.fillText('太阳系 · 四季星空 · 望远镜观测', 256, 470);
    const t = canvasTexture(c, { repeat: [1, 1], anisotropy: 8 }); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; TEX.astroPoster = t;
  }

  // ---------- 白色泛光 / 云 ----------
  {
    const { c, x } = makeCanvas(256, 256);
    const g = x.createRadialGradient(128, 128, 0, 128, 128, 128); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,250,235,0.55)'); g.addColorStop(1, 'rgba(255,240,210,0)');
    x.fillStyle = g; x.fillRect(0, 0, 256, 256);
    TEX.sunGlow = canvasTexture(c, { repeat: [1, 1], anisotropy: 1 }); TEX.sunGlow.wrapS = TEX.sunGlow.wrapT = THREE.ClampToEdgeWrapping;
  }

  // ---------- 水面法线感纹理 ----------
  {
    const { c, x } = makeCanvas(256, 256);
    x.fillStyle = '#8080ff'; x.fillRect(0, 0, 256, 256);
    const r = makeRNG(191);
    for (let i = 0; i < 800; i++) {
      const px = r() * 256, py = r() * 256, rad = 4 + r() * 20;
      const g = x.createRadialGradient(px, py, 0, px, py, rad);
      const light = r() > 0.5;
      g.addColorStop(0, light ? 'rgba(170,170,255,0.25)' : 'rgba(90,90,230,0.25)'); g.addColorStop(1, 'rgba(128,128,255,0)');
      x.fillStyle = g; x.fillRect(px - rad, py - rad, rad * 2, rad * 2);
    }
    TEX.waterNormal = canvasTexture(c, { repeat: [3, 3], srgb: false, anisotropy: 4 });
  }
}

