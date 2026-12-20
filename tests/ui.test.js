'use strict';

const http = require('http');
const fs = require('fs');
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
  const playwright = require('/tmp/pw/node_modules/playwright');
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
    await page.waitForSelector('#auth-overlay:not([hidden]) h1');
    assert(await page.locator('#auth-overlay h1').textContent() === 'Logga in', 'inloggningsskärm visas');
    assert(googleCalls.length === 0, 'inga anrop till live Apps Script');

    await skrivKod(page, '000000');
    await page.waitForSelector('#auth-overlay .fel');
    assert((await page.locator('#auth-overlay .fel').textContent()).length > 0, 'fel kod visas');

    await skrivKod(page, mock.adminKod);
    await page.waitForFunction(() => {
      const o = document.getElementById('auth-overlay');
      return o && o.hidden;
    });
    assert(await page.locator('#app h1').first().textContent() === 'Pickr', 'efter login syns startsidan');
    await page.screenshot({ path: '/opt/cursor/artifacts/pickr-login-home.png' });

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
    await page.screenshot({ path: '/tmp/pickr-admin-internal.png' });

    await page.click('[data-auth="stang-admin"]');
    if (await page.locator('[data-auth="byt-person"]').count() === 0) {
      await page.click('[data-akt="oppna-meny"]');
    }
    await page.click('[data-auth="byt-person"]');
    await page.waitForSelector('#auth-overlay:not([hidden]) h1');
    await skrivKod(page, userKod);
    await page.waitForFunction(() => document.getElementById('auth-overlay').hidden);
    await page.click('[data-akt="oppna-meny"]');
    assert(await page.locator('[data-auth="admin"]').count() === 0, 'vanlig användare ser inte admin');
    const namnKnapp = await page.locator('.operator-pill, [data-akt="byt-operator"]').first().textContent();
    assert(String(namnKnapp).includes('Kim'), 'delad telefon byter till den nya personens namn');

    await page.click('[data-akt="byt-operator"]');
    await page.waitForSelector('#operator-namn');
    await page.fill('#operator-namn', 'Kimmo');
    await page.click('[data-akt="spara-operator"]');
    await page.waitForFunction(() => document.getElementById('auth-overlay').hidden);
    await page.waitForTimeout(300);
    const efterNamn = await page.locator('[data-akt="byt-operator"]').first().textContent();
    assert(String(efterNamn).includes('Kimmo'), 'eget namn kan ändras');

    await page.evaluate(() => {
      localStorage.removeItem('pickr-session-v1');
    });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#auth-overlay:not([hidden])');
    assert(true, 'utan session krävs ny inloggning');

    const testPage = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await testPage.addInitScript(() => {
      localStorage.setItem('fack-mock', '1');
    });
    await testPage.goto('http://127.0.0.1:8788/', { waitUntil: 'domcontentloaded' });
    await testPage.waitForSelector('h1');
    const overlay = await testPage.locator('#auth-overlay').count();
    assert(overlay === 0 || await testPage.locator('#auth-overlay').isHidden(), 'testläge kräver ingen inloggning');
    assert(await testPage.locator('h1').first().textContent() === 'Pickr', 'testläge visar samma startsida');
    await testPage.screenshot({ path: '/opt/cursor/artifacts/pickr-testlage.png' });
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
