// node render.cjs [design]  ->  out/<design>-sheet.png : front, 3/4, side, back, and a face close-up
const http = require('http'), fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const NAME = process.argv[2] || 'hero', ROOT = __dirname, T = { '.html': 'text/html', '.js': 'text/javascript' };
(async () => {
  fs.mkdirSync(path.join(ROOT, 'out'), { recursive: true });
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0, '127.0.0.1');
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const pg = await b.newPage({ viewport: { width: 540, height: 960 } });
  await pg.goto(`http://127.0.0.1:${srv.address().port}/index.html?design=${NAME}`);
  await pg.waitForFunction('window.READY || window.LOADERR', null, { timeout: 120000 });
  const err = await pg.evaluate('window.LOADERR'); if (err) { console.error(err); process.exit(1); }
  // one sheet: four turnaround views and a close-up, side by side (each 540x960)
  const html = []; for (const [d, c] of [[0, 0], [35, 0], [90, 0], [180, 0], [20, 1]]) html.push(await pg.evaluate(([d, c]) => window.view(d, c), [d, c]));
  const sheet = await b.newPage({ viewport: { width: 2700, height: 960 } });
  await sheet.setContent(`<body style="margin:0;display:flex">${html.map(u => `<img src="${u}" style="width:540px;height:960px">`).join('')}</body>`);
  await sheet.screenshot({ path: path.join(ROOT, `out/${NAME}-sheet.png`) });
  await b.close(); srv.close(); console.log(`out/${NAME}-sheet.png`);
})();
