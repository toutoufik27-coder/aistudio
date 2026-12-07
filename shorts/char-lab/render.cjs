// node render.cjs [out.mp4] [stills t,t,...]: renders index.html, 10 s at 60 fps, 1080x1920
const fs = require('fs'), path = require('path'), { spawn } = require('child_process'), { chromium } = require('playwright');
const [OUT = 'out/test.mp4', stills] = process.argv.slice(2), FPS = 60;
(async () => {
  const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 540, height: 960 } }); const errs = [];
  pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await pg.goto('file://' + path.join(__dirname, 'index.html') + '?render'); await pg.waitForFunction('window.READY===true', null, { timeout: 60000 });
  const grab = async t => Buffer.from((await pg.evaluate(t => { window.seek(t); return document.getElementById('c').toDataURL('image/jpeg', 0.93); }, t)).split(',')[1], 'base64');
  if (stills) { for (const t of stills.split(',')) fs.writeFileSync(`out/s_${t}.jpg`, await grab(+t)); }
  else { const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-r', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-crf', '19', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', OUT]);
    for (let i = 0; i < 10 * FPS; i++) { const buf = await grab(i / FPS); if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r)); }
    ff.stdin.end(); await new Promise(r => ff.on('close', r)); }
  if (errs.length) console.error('PAGE ERRORS', errs);
  await b.close(); console.log('done');
})();
