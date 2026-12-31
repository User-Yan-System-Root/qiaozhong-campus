#!/usr/bin/env node
/**
 * 侨中 · 云端漫游 — 单文件构建脚本
 * 用法: node build.mjs [--version v1.0.0] [--no-backup]
 * 产物: index.html（自包含：Three.js、CSS、JS、角色头像贴图全部内联；不含任何真实校园照片）
 * 每次构建都会把源码快照与 HTML 备份到 backups/vX.Y.Z/ 下。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import crypto from 'node:crypto';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const getArg = (name, fallback) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : fallback; };
const slim = args.includes('--slim');
const outdir = getArg('--outdir', '');
const outName = getArg('--out-name', 'index.html');
const version = getArg('--version', fs.existsSync(path.join(ROOT, 'VERSION')) ? fs.readFileSync(path.join(ROOT, 'VERSION'), 'utf8').trim() : 'v1.0.0');
const noBackup = args.includes('--no-backup');

const read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const css = read('src/style.css');
const tpl = read('src/index.template.html');
const three = read('vendor/three.min.js');
let jsFiles = fs.readdirSync(path.join(ROOT, 'src')).filter(f => /^\d\d-.*\.js$/.test(f)).sort();
if (slim) jsFiles = jsFiles.filter(f => f !== '39-girl.js');
if (!jsFiles.length) throw new Error('src/ 下没有找到 00-*.js 等源码文件');
const girlFacePath = path.join(ROOT, 'assets/girl_face.webp');
const girlFaceUri = fs.existsSync(girlFacePath) ? 'data:image/webp;base64,' + fs.readFileSync(girlFacePath).toString('base64') : '';
let app = jsFiles.map(f => `\n/* ===== ${f} ===== */\n` + read('src/' + f)).join('\n')
  .replace('{{GIRL_FACE}}', slim ? '' : girlFaceUri);
if (slim) app = app.replace(/\/\* @SHUAIGE \*\/[\s\S]*?\/\* @\/SHUAIGE \*\//g, '').replace(/\/\* @GIRLONLY \*\/[\s\S]*?\/\* @\/GIRLONLY \*\//g, '');
let html = tpl
  .replace('{{CSS}}', () => css)
  .replace('{{THREE}}', () => three)
  .replace('{{APP}}', () => app);
if (slim) {
  html = html.replace(/<!--GIRLONLY-->[\s\S]*?<!--\/GIRLONLY-->/g, '');
  html = html.replace(/<!--SHUAIGE-->[\s\S]*?<!--\/SHUAIGE-->/g, '');
  // 残留的姓名/代号（只保留在阉割版之外）
  html = html.replace(/螺舔脚|螺添焦|衰割/g, '');
  // 去掉只属于她的 CSS 规则
  html = html.replace(/\.girl-speech[^{}]*\{[^{}]*\}\n?/g, '').replace(/\.tut-card\.tut-girl[^{}]*\{[^{}]*\}\n?/g, '');
  // 学校名 / 地址 / 英文校名全部替换成测试学校
  html = html.replace(/深圳市南山外国语学校（集团）华侨城中学/g, '测试学校')
    .replace(/深圳市南山外国语学校（集团）/g, '测试学校')
    .replace(/华侨城中学/g, '测试学校')
    .replace(/深圳市南山区侨城东街 4 号/g, '测试路 1 号')
    .replace(/侨城东街 4 号 · 深圳南山/g, '测试路 1 号')
    .replace(/侨城东街/g, '测试路')
    .replace(/侨中/g, '测中')
    .replace(/深圳南山/g, '测试')
    .replace(/南山外国语学校（集团）/g, '')
    .replace(/SHENZHEN NANSHAN FOREIGN LANGUAGE SCHOOL \(GROUP\) · OCT MIDDLE SCHOOL/g, 'TEST SCHOOL')
    .replace(/SHENZHEN · NANSHAN · OCT/g, 'TEST SCHOOL');
  // 阉割版：开始界面、标签页、图标/场景标签都不再写学校名
  html = html.replace(/测中<span style="color:var\(--gold\)">·<\/span>云端漫游/g, '云端漫游')
    .replace(/测中/g, '测试学校')
    .replace(/测试学校 · 云端漫游/g, '云端漫游')
    .replace(/测试学校 · 第一人称实时校园/g, '第一人称实时校园')
    .replace(/测试学校 · 第一人称实时三维校园漫游/g, '第一人称实时三维校园漫游')
    .replace(/测试学校实时校园/g, '实时校园')
    .replace(/测中 · 云端漫游/g, '云端漫游')
    .replace(/<h1 class="loader-title">测试学校<\/h1>/g, '<h1 class="loader-title">云端漫游</h1>')
    .replace(/aria-label="测试学校三维校园场景"/g, 'aria-label="三维校园场景"')
    .replace(/测试学校 · 测试/g, '校园');
  // 体验版启动弹窗（只在阉割版注入，不影响完整版）
  const slimNotice = `
<style id="slim-notice-style">
#slim-notice{position:fixed;inset:0;z-index:99999;display:none;align-items:center;justify-content:center;padding:24px;background:rgba(4,10,8,.74);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);font-family:"Noto Sans SC","PingFang SC","Microsoft YaHei",sans-serif}
#slim-notice.show{display:flex;animation:slimNoticeIn .28s cubic-bezier(.2,.9,.2,1) both}
#slim-notice .slim-card{width:min(460px,100%);border-radius:22px;padding:28px 26px 24px;background:linear-gradient(165deg,#1b332a,#0e1d17);border:1px solid rgba(255,255,255,.16);box-shadow:0 30px 80px rgba(0,0,0,.55);color:#f5eddc;text-align:center}
#slim-notice .slim-eyebrow{font-size:11px;letter-spacing:.28em;color:#f3d18a;margin-bottom:8px}
#slim-notice h2{margin:0 0 14px;font-size:24px;letter-spacing:.06em;color:#fff4dd}
#slim-notice p{margin:0;color:#c6d6cd;font-size:15px;line-height:1.9}
#slim-notice p b{color:#ffe3a6;font-weight:700}
#slim-notice .slim-warn{margin-top:10px;color:#ffb4a8;font-weight:700;letter-spacing:.08em}
#slim-notice button{margin-top:22px;border:0;border-radius:999px;padding:12px 34px;background:linear-gradient(135deg,#ffe5ad,#e8b96d 55%,#f6d28f);color:#1b2314;font-size:15px;font-weight:700;letter-spacing:.12em;cursor:pointer;box-shadow:0 10px 28px rgba(233,185,114,.3)}
#slim-notice button:active{transform:scale(.97)}
@keyframes slimNoticeIn{from{opacity:0;transform:translateY(14px) scale(.97)}to{opacity:1;transform:none}}
</style>
<div id="slim-notice" role="dialog" aria-modal="true" aria-labelledby="slim-notice-title">
  <div class="slim-card">
    <div class="slim-eyebrow">体验版</div>
    <h2 id="slim-notice-title">体验版说明</h2>
    <p>这个版本是体验版，功能对比完整版有阉割，<b>请私信阎家辉体验完整版</b>。</p>
    <p class="slim-warn">请勿截图发到群里！！！</p>
    <button id="slim-notice-close" type="button">我知道了</button>
  </div>
</div>
<script>
(function(){
  function bind(){
    var n=document.getElementById('slim-notice'); if(!n) return;
    var b=document.getElementById('slim-notice-close');
    function hide(){ n.classList.remove('show'); }
    if(b) b.addEventListener('click',hide);
    n.addEventListener('click',function(e){ if(e.target===n) hide(); });
    setTimeout(function(){ n.classList.add('show'); }, 650);
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',bind);
  else bind();
})();
</script>`;
  html = html.replace('</body>', slimNotice + '\n</body>');
}

// 载入画面「正在从GitHub获取资源 xMB/yMB」：把最终文档总字符数写进早期脚本（下载进度 = 已解析长度 / 总长度）。
// 用 8 位补零占位 __TOT8__（8 个字符），替换后长度不变，所以 TOTAL 仍然等于最终文件长度。
{
  const pad8 = (n) => String(Math.max(0, Math.round(n))).padStart(8, '0');
  html = html.replace('__TOT8__', pad8(html.length));
  console.log(`loader download meter: totalChars=${html.length} (${(html.length / 1048576).toFixed(2)}MB)`);
}

const stamp = new Date();
const iso = stamp.toISOString();
const out = path.join(ROOT, 'index.html');
// 专门生成阉割版时不要覆盖工作目录里的正式 index.html
const writeMain = !(slim && outdir);
if (writeMain) fs.writeFileSync(out, html, 'utf8');
if (outdir) {
  fs.mkdirSync(outdir, { recursive: true });
  fs.writeFileSync(path.join(outdir, outName), html, 'utf8');
  console.log('slim ->', path.join(outdir, outName));
}

const hash = crypto.createHash('sha256').update(html).digest('hex').slice(0, 12);
console.log(`built index.html  ${(Buffer.byteLength(html) / 1024).toFixed(0)} KB  sha256:${hash}  version:${version}`);

if (!noBackup && writeMain) {
  const safeVersion = version.replace(/[^a-zA-Z0-9._-]/g, '_');
  let dir = path.join(ROOT, 'backups', safeVersion);
  if (fs.existsSync(dir)) {
    // 同一版本号再次构建：用时间戳后缀保留历史，绝不覆盖旧备份
    dir = path.join(ROOT, 'backups', `${safeVersion}_${iso.replace(/[:.]/g, '-')}`);
  }
  fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'vendor'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'assets'), { recursive: true });
  fs.copyFileSync(out, path.join(dir, 'index.html'));
  for (const f of fs.readdirSync(path.join(ROOT, 'src'))) fs.copyFileSync(path.join(ROOT, 'src', f), path.join(dir, 'src', f));
  for (const f of ['build.mjs', 'package.json', 'README.md', 'VERSION']) {
    if (fs.existsSync(path.join(ROOT, f))) fs.copyFileSync(path.join(ROOT, f), path.join(dir, f));
  }
  fs.copyFileSync(path.join(ROOT, 'vendor/three.min.js'), path.join(dir, 'vendor/three.min.js'));
  for (const f of fs.readdirSync(path.join(ROOT, 'assets'))) fs.copyFileSync(path.join(ROOT, 'assets', f), path.join(dir, 'assets', f));
  fs.writeFileSync(path.join(dir, 'BUILD_INFO.json'), JSON.stringify({
    version, builtAt: iso, sha256: hash, bytes: Buffer.byteLength(html),
    note: '备份由 build.mjs 自动生成；index.html 为可独立运行的单文件版本。'
  }, null, 2));
  fs.writeFileSync(path.join(ROOT, 'VERSION'), version + '\n');
  console.log('backup ->', path.relative(ROOT, dir));
}
