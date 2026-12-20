const puppeteer = require('puppeteer-core');
const fs = require('fs'); const path = require('path'); const { execFileSync } = require('child_process');
const BASE = 'http://localhost:4173';
const dir = '/tmp/check-out'; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
  const p = await b.newPage();
  await p.setViewport({ width: 1280, height: 900, deviceScaleFactor: 2 });
  const c = await p.createCDPSession();
  await c.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: dir });
  await p.goto(BASE + '/t/pdf-to-images', { waitUntil: 'networkidle2' });
  const input = await p.waitForSelector('input[type=file]');
  await input.uploadFile('/downloads/tools-site/testfiles/report-3p.pdf');
  await p.waitForSelector('#go:not([disabled])');
  await p.click('[data-scale="2.5"]');
  await p.click('#go');
  await p.waitForSelector('.result', { timeout: 60000 });
  await p.$eval('#dl', el => el.click());
  for (let i = 0; i < 60; i++) {
    const f = fs.readdirSync(dir).filter(x => !x.endsWith('.crdownload'));
    if (f.length) { await sleep(600); break; }
    await sleep(250);
  }
  const zip = path.join(dir, fs.readdirSync(dir)[0]);
  execFileSync('python3', ['-c', `import zipfile,sys;zipfile.ZipFile(sys.argv[1]).extractall('/tmp/check-out/png')`, zip]);
  console.log(fs.readdirSync('/tmp/check-out/png'));
  await b.close();
})();
