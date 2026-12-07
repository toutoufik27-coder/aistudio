// node render.cjs <look> <out.mp4> [stills t,t]: serves this folder, opens out/demo.html?look=..., renders 10 s at 30 fps
const http = require('http'), fs = require('fs'), path = require('path'), { spawn } = require('child_process'), { chromium } = require('playwright');
const [look = 'twt', OUT = `out/${look}.mp4`, stills] = process.argv.slice(2), ROOT = __dirname;
const T = { '.html': 'text/html', '.js': 'text/javascript' };
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(ROOT) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0);
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const pg = await b.newPage({ viewport: { width: 1080, height: 1920 } }); const errs = [];
  pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await pg.goto(`http://127.0.0.1:${srv.address().port}/index.html?render`); await pg.waitForFunction('window.READY===true', null, { timeout: 60000 });
  if (errs.length) { console.error(errs); process.exit(1); }
  if (stills) { for (const t of stills.split(',')) { await pg.evaluate(t => window.seek(t), +t); await pg.screenshot({ path: `out/${look}_${t}.jpg`, type: 'jpeg' }); } }
  else { const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-r', '30', '-c:v', 'mjpeg', '-i', '-', '-vf', 'scale=720:1280', '-c:v', 'libx264', '-crf', '20', '-pix_fmt', 'yuv420p', OUT]);
    for (let i = 0; i < 300; i++) { await pg.evaluate(t => window.seek(t), i / 30); ff.stdin.write(await pg.screenshot({ type: 'jpeg', quality: 92 })); }
    ff.stdin.end(); await new Promise(r => ff.on('close', r)); }
  await b.close(); srv.close(); console.log('done', look);
})();
