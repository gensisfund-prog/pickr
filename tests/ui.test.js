'use strict';

const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { start } = require('./mock-server');

const ROOT = path.join(__dirname, '..');
const MIME = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.wasm': 'application/wasm',
  '.woff2': 'font/woff2',
};

function staticServer(port) {
  const server = http.createServer((req, res) => {
    let urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
    if (urlPath === '/') urlPath = '/index.html';
    const file = path.join(ROOT, urlPath);
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404);
      res.end('missing');
      return;
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
    res.end(fs.readFileSync(file));
  });
  return new Promise((resolve) => server.listen(port, '127.0.0.1', () => resolve(server)));
}

async function skrivKod(page, kod) {
  for (const siffra of String(kod)) {
    await page.click('#auth-overlay [data-siffra="' + siffra + '"]');
  }
  await page.click('#auth-overlay [data-auth="login"]');
}

(async () => {
  let playwright;
  try { playwright = require('playwright'); }
  catch (e) { playwright = require('/tmp/pw/node_modules/playwright'); }
  const mock = await start(8787);
  const site = await staticServer(8788);
  const browser = await playwright.chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const googleCalls = [];
  await page.route('**/*', (route) => {
    const url = route.request().url();
    if (url.includes('script.google.com') || url.includes('googleusercontent.com')) {
      googleCalls.push(url);
      return route.abort();
    }
    return route.continue();
  });
  await page.addInitScript(() => {
    localStorage.setItem('fack-script-url', 'http://127.0.0.1:8787');
    localStorage.removeItem('fack-mock');
    if (!sessionStorage.getItem('pickr-ui-init')) {
      localStorage.removeItem('pickr-session-v1');
      sessionStorage.setItem('pickr-ui-init', '1');
    }
  });

  let failed = 0;
  function assert(cond, msg) {
    if (cond) console.log('ok  ' + msg);
    else {
      failed += 1;
      console.log('FAIL  ' + msg);
    }
  }

  try {
    await page.goto('http://127.0.0.1:8788/', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#app h1');
    const overlayHidden = await page.locator('#auth-overlay').evaluate((el) => !el || el.hidden);
    assert(overlayHidden, 'appen öppnas utan inloggning');
    assert(await page.locator('#app h1').first().textContent() === 'Pickr', 'startsidan syns utan kod');
    assert(googleCalls.length === 0, 'inga anrop till live Apps Script');
    const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
    const appSrc = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
    assert(html.includes('app.css?v=18') && html.includes('app.js?v=18') && html.includes('torch-auto.js?v=18'), 'index använder ?v=18');
    assert(!html.includes('auth.js'), 'index laddar inte separat auth.js');
    assert(sw.includes("fack-skal-v18") && sw.includes('./app.css?v=18') && sw.includes('./app.js?v=18') && sw.includes('./torch-auto.js?v=18'), 'sw precache matchar index');
    assert(!appSrc.includes('MutationObserver'), 'app.js använder inte MutationObserver');
    const artifacts = process.env.PICKR_ARTIFACTS_DIR || os.tmpdir();
    fs.mkdirSync(artifacts, { recursive: true });
    await page.screenshot({ path: path.join(artifacts, 'defcon3-home.png') });

    await page.click('text=Plocklista');
    await page.waitForSelector('text=Klar');
    assert(true, 'plocklista kan öppnas utan inloggning');
    await page.goto('http://127.0.0.1:8788/', { waitUntil: 'domcontentloaded' });
    await page.click('text=Sök');
    await page.waitForSelector('#plock-historik');
    assert((await page.locator('#plock-historik').textContent()).includes('Logga in'), 'historik kräver inloggning');
    await page.goto('http://127.0.0.1:8788/', { waitUntil: 'domcontentloaded' });
    await page.click('text=Inställningar');
    await page.waitForSelector('#auto-lampa-val');
    assert(await page.locator('#auto-lampa-val input').isChecked(), 'automatisk ficklampa är på som standard');
    await page.goto('http://127.0.0.1:8788/', { waitUntil: 'domcontentloaded' });

    await page.click('[data-akt="oppna-meny"]');
    await page.waitForSelector('[data-auth="login-oppna"]');
    await page.click('[data-auth="login-oppna"]');
    await page.waitForSelector('#auth-overlay:not([hidden]) h1');
    await skrivKod(page, '000000');
    await page.waitForSelector('#auth-overlay .fel');
    assert((await page.locator('#auth-overlay .fel').textContent()).length > 0, 'fel kod visas');

    await skrivKod(page, mock.adminKod);
    await page.waitForFunction(() => {
      const o = document.getElementById('auth-overlay');
      return o && o.hidden;
    });
    await page.click('[data-akt="oppna-meny"]');
    await page.waitForSelector('[data-auth="admin"]');
    assert(await page.locator('[data-auth="admin"]').count() === 1, 'admin ser Användare i menyn');
    await page.click('[data-auth="admin"]');
    await page.waitForSelector('#auth-nytt-namn');
    await page.fill('#auth-nytt-namn', 'Kim');
    await page.click('[data-auth="skapa"]');
    await page.waitForSelector('.auth-visad-kod strong');
    const userKod = await page.locator('.auth-visad-kod strong').textContent();
    assert(/^\d{6}$/.test(userKod), 'skapad kod är 6 siffror');
    const kimRad = page.locator('.auth-anvandare', { hasText: 'Kim' });
    await kimRad.locator('[data-auth="byt-namn"]').click();
    await page.waitForSelector('#auth-byt-namn');
    await page.fill('#auth-byt-namn', 'Kim A');
    await page.click('[data-auth="spara-namn"]');
    await page.waitForFunction(() => document.body.innerText.includes('Kim A'));
    assert((await page.locator('.auth-lista').textContent()).includes('Kim A'), 'admin kan byta namn på personligt konto');
    await page.locator('.auth-anvandare', { hasText: 'Kim A' }).locator('[data-auth="ny-kod"]').click();
    await page.waitForSelector('.auth-visad-kod strong');
    const nyKod = await page.locator('.auth-visad-kod strong').textContent();
    assert(/^\d{6}$/.test(nyKod) && nyKod !== userKod, 'admin kan skapa ny kod');

    await page.click('[data-auth="stang-admin"]');
    if (await page.locator('[data-auth="byt-person"]').count() === 0) {
      await page.click('[data-akt="oppna-meny"]');
    }
    await page.click('[data-auth="byt-person"]');
    await page.waitForSelector('#auth-overlay:not([hidden]) h1');
    await skrivKod(page, nyKod);
    await page.waitForFunction(() => document.getElementById('auth-overlay').hidden);
    await page.click('[data-akt="oppna-meny"]');
    await page.waitForTimeout(700);
    const menySvar = await Promise.race([
      page.locator('#meny-sheet').textContent(),
      new Promise((_, reject) => setTimeout(() => reject(new Error('menyn frös')), 2000))
    ]);
    assert(String(menySvar).includes('Byt person'), 'inloggad meny öppnas utan att frysa');
    assert(await page.locator('[data-auth="admin"]').count() === 0, 'vanlig användare ser inte admin');
    const namnKnapp = await page.locator('[data-akt="byt-operator"]').first().textContent();
    assert(String(namnKnapp).includes('Kim A'), 'delad telefon byter till den nya personens namn');

    page.once('dialog', (d) => d.accept());
    await page.click('[data-akt="byt-operator"]');
    await page.waitForSelector('#operator-namn');
    await page.fill('#operator-namn', 'Kimmo');
    await page.click('[data-akt="spara-operator"]');
    await page.waitForTimeout(300);
    const efterPersonligt = await page.locator('[data-akt="byt-operator"]').first().textContent();
    assert(String(efterPersonligt).includes('Kim') && !String(efterPersonligt).includes('Kimmo'), 'personligt konto kan inte byta namn');

    await page.click('[data-akt="hem"]');
    await page.click('[data-akt="oppna-meny"]');
    await page.click('[data-auth="byt-person"]');
    await skrivKod(page, mock.adminKod);
    await page.waitForFunction(() => document.getElementById('auth-overlay').hidden);
    await page.click('[data-akt="oppna-meny"]');
    await page.click('[data-auth="admin"]');
    await page.waitForSelector('#auth-nytt-namn');
    await page.fill('#auth-nytt-namn', 'Lag 1');
    await page.check('#auth-ny-gemensam');
    await page.click('[data-auth="skapa"]');
    await page.waitForSelector('.auth-visad-kod strong');
    const sharedKod = await page.locator('.auth-visad-kod strong').textContent();
    await page.click('[data-auth="stang-admin"]');
    if (await page.locator('[data-auth="byt-person"]').count() === 0) {
      await page.click('[data-akt="oppna-meny"]');
    }
    await page.click('[data-auth="byt-person"]');
    await skrivKod(page, sharedKod);
    await page.waitForFunction(() => document.getElementById('auth-overlay').hidden);
    await page.click('[data-akt="byt-operator"]');
    await page.waitForSelector('#operator-namn');
    await page.fill('#operator-namn', 'Kimmo');
    await page.click('[data-akt="spara-operator"]');
    await page.waitForTimeout(400);
    const efterNamn = await page.locator('[data-akt="byt-operator"]').first().textContent();
    assert(String(efterNamn).includes('Kimmo'), 'gemensamt konto kan byta namn');

    await page.goto('http://127.0.0.1:8788/', { waitUntil: 'domcontentloaded' });
    await page.click('text=Sök');
    await page.waitForSelector('#historik-q');
    assert(await page.locator('#historik-q').getAttribute('inputmode') !== 'numeric', 'historiksök tillåter namn');
    await page.fill('#historik-q', 'Lag 1');
    await page.press('#historik-q', 'Enter');
    await page.waitForTimeout(400);

    await page.goto('http://127.0.0.1:8788/', { waitUntil: 'domcontentloaded' });
    await page.click('text=Inventering');
    await page.waitForSelector('[data-akt="ficklampa"]', { timeout: 8000 });
    await page.evaluate(async () => {
      const video = document.getElementById('video');
      const track = {
        applyConstraints: async () => {},
        getCapabilities: () => ({ torch: true }),
        stop() {}
      };
      Object.defineProperty(video, 'srcObject', {
        configurable: true,
        get() { return { getVideoTracks: () => [track] }; }
      });
      document.getElementById('kamera').hidden = false;
      await window.PickrLampa.satt(true);
    });
    assert(await page.locator('[data-akt="ficklampa"]').evaluate((el) => el.classList.contains('pa')), 'auto-lampa markerar Lampa');
    await page.evaluate(() => {
      const knapp = document.querySelector('[data-akt="ficklampa"]');
      knapp.disabled = false;
      knapp.click();
    });
    await page.waitForTimeout(200);
    assert(await page.locator('[data-akt="ficklampa"]').evaluate((el) => !el.classList.contains('pa')), 'ett tryck släcker auto-lampan');
    assert(await page.evaluate(() => window.PickrLampa.arPa() === false), 'lampan är släckt efter ett tryck');
    await page.evaluate(async () => {
      document.getElementById('kamera').hidden = true;
      const video = document.getElementById('video');
      video.srcObject = null;
      await window.PickrLampa.aterstall();
    });
    await page.waitForTimeout(500);
    await page.evaluate(() => {
      const video = document.getElementById('video');
      const track = {
        applyConstraints: async () => {},
        getCapabilities: () => ({ torch: true }),
        stop() {}
      };
      Object.defineProperty(video, 'srcObject', {
        configurable: true,
        get() { return { getVideoTracks: () => [track] }; }
      });
      document.getElementById('kamera').hidden = false;
    });
    await page.waitForTimeout(500);
    await page.evaluate(() => {
      const knapp = document.querySelector('[data-akt="ficklampa"]');
      knapp.disabled = false;
      knapp.click();
    });
    await page.waitForTimeout(250);
    assert(await page.locator('[data-akt="ficklampa"]').evaluate((el) => el.classList.contains('pa')), 'första lamptrycket efter kameraomstart fungerar');
    await page.evaluate(async () => {
      const video = document.getElementById('video');
      const track = {
        applyConstraints: async () => { throw new Error('torch'); },
        getCapabilities: () => ({ torch: true }),
        stop() {}
      };
      Object.defineProperty(video, 'srcObject', {
        configurable: true,
        get() { return { getVideoTracks: () => [track] }; }
      });
      await window.PickrLampa.satt(true);
    });
    assert(await page.evaluate(() => window.PickrLampa.felTill() > Date.now()), 'misslyckad ficklampa backar undan');

    const testPage = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await testPage.addInitScript(() => {
      localStorage.setItem('fack-mock', '1');
    });
    await testPage.goto('http://127.0.0.1:8788/', { waitUntil: 'domcontentloaded' });
    await testPage.waitForSelector('#app h1');
    assert(await testPage.locator('#app h1').first().textContent() === 'Pickr', 'testläge visar samma startsida');
    await testPage.close();
  } catch (err) {
    failed += 1;
    console.log('FAIL  ' + err.message);
  }

  await browser.close();
  site.close();
  mock.server.close();
  console.log(failed ? failed + ' failed' : 'ui passed');
  process.exit(failed ? 1 : 0);
})();
