'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const { start } = require('./mock-server');
const { post } = require('./gas-mock');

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
  await page.waitForFunction(() => {
    const o = document.getElementById('auth-overlay');
    return !o || o.hidden || !!o.querySelector('.fel');
  }, { timeout: 3000 });
}

(async () => {
  let playwright;
  try { playwright = require('playwright'); }
  catch (e) { playwright = require('/tmp/pw/node_modules/playwright'); }

  const mock = await start(8795);
  const site = await staticServer(8796);
  const browser = await playwright.chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    serviceWorkers: 'block',
  });
  const page = await context.newPage();
  const pageErrors = [];
  const consoleErrors = [];
  const clicked = [];

  page.on('pageerror', (err) => pageErrors.push(String(err && err.message ? err.message : err)));
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return;
    const text = msg.text();
    if (/Failed to load resource: net::ERR_FAILED/.test(text)) return;
    consoleErrors.push(text);
  });
  page.on('dialog', (dialog) => dialog.accept());
  page.on('filechooser', (chooser) => chooser.setFiles([]).catch(() => {}));

  await page.route('**/*', (route) => {
    const url = route.request().url();
    if (url.includes('script.google.com') || url.includes('googleusercontent.com')) return route.abort();
    return route.continue();
  });
  await page.addInitScript(() => {
    localStorage.setItem('fack-script-url', 'http://127.0.0.1:8795');
    if (!sessionStorage.getItem('pickr-buttons-init')) {
      localStorage.removeItem('pickr-session-v1');
      sessionStorage.setItem('pickr-buttons-init', '1');
    }
  });

  let failed = 0;
  let passed = 0;
  function assert(cond, msg) {
    if (cond) {
      passed += 1;
      console.log('ok  ' + msg);
    } else {
      failed += 1;
      console.log('FAIL  ' + msg);
    }
  }

  async function click(selector, label) {
    const loc = page.locator(selector).first();
    await loc.waitFor({ state: 'visible', timeout: 8000 });
    if (await loc.isDisabled()) {
      clicked.push(label + ' (disabled)');
      return false;
    }
    await loc.click();
    clicked.push(label);
    return true;
  }

  async function vantaPaInventeringSlut() {
    await page.waitForFunction(() => {
      return !!document.getElementById('inv-klar')
        || !!document.getElementById('hem-skarm')
        || !document.querySelector('.skann-skarm');
    }, { timeout: 8000 });
  }

  async function hem() {
    if (await page.locator('#meny-sheet').count()) {
      await page.click('#meny-sheet [data-akt="stang-meny"]');
      await page.waitForFunction(() => !document.getElementById('meny-sheet'));
    }
    if (await page.locator('#hem-skarm').count()) return;
    if (await page.locator('#inv-klar').count()) {
      await page.click('#bottenmeny >> text=Hem');
      await page.waitForSelector('#hem-skarm');
      return;
    }

    if (await page.locator('.skann-skarm').count()) {
      const avsluta = page.locator('#bottenmeny >> text=Avsluta');
      if (await avsluta.count()) {
        try {
          await avsluta.click({ timeout: 1500 });
        } catch (e) {
          // Inventering can leave the camera view while this click is in flight.
        }
      }
      await vantaPaInventeringSlut();
    }

    if (await page.locator('#hem-skarm').count()) return;

    if (await page.locator('#bottenmeny >> text=Hem').count()) {
      await page.click('#bottenmeny >> text=Hem');
    } else if (await page.locator('[data-akt="hem"]').count()) {
      await page.locator('[data-akt="hem"]').first().click();
    } else if (await page.locator('[data-akt="nav-klar"]').count()) {
      await page.click('[data-akt="nav-klar"]');
      await page.waitForSelector('#plock-lista, #app h1');
      await page.click('#bottenmeny >> text=Hem');
    }
    await page.waitForSelector('#hem-skarm', { timeout: 8000 });
  }

  try {
    await page.goto('http://127.0.0.1:8796/', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#hem-skarm');

    assert(await page.locator('#hem-skarm .hem-hero').count() === 1, 'utloggad hem har Scanna-kort');
    await click('#hem-skarm .hem-hero', 'utloggad Scanna');
    await page.waitForSelector('.skann-skarm');
    await click('#bottenmeny >> text=Hem', 'utloggad nav Hem');
    await page.waitForSelector('#hem-skarm');
    await click('#bottenmeny >> text=Scanna', 'utloggad nav Scanna');
    await page.waitForSelector('.skann-skarm');
    await click('#bottenmeny >> text=Avsluta', 'utloggad Avsluta');
    await page.waitForSelector('#hem-skarm');
    await click('#hem-skarm >> text=Inställningar', 'utloggad Inställningar');
    await page.waitForSelector('#auto-lampa-val');
    assert(await page.locator('.install-avancerat').count() === 0, 'utloggad Inställningar saknar Avancerat');
    await click('#auto-lampa-val', 'utloggad auto-lampa');
    await click('.tillbaka[data-akt="hem"]', 'utloggad tillbaka från Inställningar');
    await page.waitForSelector('#hem-skarm');

    await click('#hem-skarm [data-auth="login-oppna"]', 'Logga in');
    await page.waitForSelector('#auth-overlay:not([hidden]) .auth-knappar');
    await click('#auth-overlay [data-auth="stang-login"]', 'Tillbaka från Logga in');
    await page.waitForSelector('#hem-skarm');
    await click('#hem-skarm [data-auth="login-oppna"]', 'Logga in igen');
    await page.waitForSelector('#auth-overlay .auth-knappar');
    for (const siffra of ['1', '2', '3', '4', '5']) {
      await click('#auth-overlay [data-siffra="' + siffra + '"]', 'PIN ' + siffra);
    }
    await click('#auth-overlay [data-auth="radera"]', 'PIN Sudda');
    await click('#auth-overlay [data-siffra="0"]', 'PIN 0');
    await click('#auth-overlay [data-siffra="0"]', 'PIN 0 igen');
    await page.waitForSelector('#auth-overlay .fel');
    assert(true, 'fel PIN från knappsatsen visar fel');
    await skrivKod(page, mock.adminKod);
    await page.waitForFunction(() => document.getElementById('auth-overlay').hidden);
    await page.waitForSelector('#hem-skarm');
    assert(await page.locator('#hem-skarm .hem-hero').count() === 1, 'inloggad hem har Scanna-kort');

    const adminLogin = post(mock.ctx, { action: 'login', kod: mock.adminKod });
    post(mock.ctx, {
      action: 'sparaPlocklista',
      token: adminLogin.token,
      rader: [
        { ordernr: '50162301', pos: '10', serienr: '8111001' },
        { ordernr: '50162301', pos: '20', serienr: '8111002' },
        { ordernr: '50162302', pos: '10', serienr: '8112001' },
        { ordernr: '50162302', pos: '20', serienr: '8112002' },
      ],
    });
    for (const rad of [
      { fack: '801', ordernr: '50162301', pos: '10', serienr: '8111001' },
      { fack: '801', ordernr: '50162301', pos: '20', serienr: '8111002' },
      { fack: '802', ordernr: '50162302', pos: '10', serienr: '8112001' },
      { fack: '802', ordernr: '50162302', pos: '20', serienr: '8112002' },
    ]) {
      post(mock.ctx, { action: 'laggIn', token: adminLogin.token, ...rad });
    }
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await page.waitForTimeout(500);

    await click('#hem-skarm .hem-hero', 'inloggad Scanna-kort');
    await page.waitForSelector('.skann-skarm');
    await click('[data-akt="banan"]', 'Scanna Banan');
    await click('[data-akt="banan"]', 'Scanna Banan av');
    if (await page.locator('[data-akt="ficklampa"]').isEnabled()) {
      await click('[data-akt="ficklampa"]', 'Scanna Lampa');
    } else {
      clicked.push('Scanna Lampa (disabled)');
      assert(true, 'Scanna Lampa finns även när ficklampa saknas');
    }
    await click('[data-akt="vaxla-ljud"]', 'Scanna Ljud');
    await click('[data-akt="vaxla-ljud"]', 'Scanna Ljud igen');
    await click('.skann-ikoner [data-akt="visa-manuell"]', 'Scanna 123');
    await page.waitForSelector('#manuell-kod');
    await page.fill('#manuell-kod', '801');
    await click('[data-akt="manuell-skicka"]', 'Manuell Använd');
    await page.waitForSelector('#aktiv-fack-pill');
    await click('.skann-ikoner [data-akt="visa-manuell"]', 'Scanna 123 igen');
    await click('.skann-ikoner [data-akt="visa-manuell"]', 'Manuell Stäng');
    await click('#bottenmeny [data-akt="mer"]', 'Scanna Mer');
    await page.waitForSelector('#mer-skarm');
    await click('#bottenmeny [data-akt="hem"]', 'Mer till Hem');
    await hem();
    await hem();

    await click('.synk-prick', 'sync pill');
    await page.waitForSelector('#synk-ruta');
    await click('[data-akt="synk-nu"]', 'Synka nu');
    await page.waitForTimeout(400);
    await click('#synk-ruta [data-akt="synk-stang"]', 'Synk Stäng');

    await click('#bottenmeny [data-akt="mer"]', 'hem Mer');
    await page.waitForSelector('#mer-skarm');
    const meny = [
      ['ta-ut', 'meny Ta ut'],
      ['sok', 'meny Sök'],
      ['start-inventering', 'meny Inventering'],
      ['plock-ny', 'meny Ny lista'],
      ['installningar', 'meny Inställningar'],
      ['installera', 'meny Installera'],
      ['byt-operator', 'meny Operatör'],
    ];
    for (const [akt, label] of meny) {
      await hem();
      await click('#bottenmeny [data-akt="mer"]', 'öppna Mer för ' + label);
      await page.waitForSelector('#mer-skarm');
      await click('#mer-skarm [data-akt="' + akt + '"]', label);
      await page.waitForTimeout(250);
      if (akt === 'start-inventering') {
        await page.waitForSelector('.skann-skarm');
        await click('#bottenmeny >> text=Avsluta', 'Inventering Avsluta');
        await vantaPaInventeringSlut();
      }
    }
    await hem();

    await click('#hem-skarm [data-akt="nav-klar"]', 'hem Klar-ruta');
    await page.waitForSelector('#plock-lista');
    await page.fill('#lista-sok', '50162301');
    await page.waitForTimeout(120);
    assert(await page.locator('#plock-lista .order[data-ordernr="50162301"]').count() === 1, 'Klar-sök filtrerar order');
    await page.fill('#lista-sok', '');
    await page.waitForTimeout(120);
    const filter = page.locator('[data-akt="klar-filter-rensa"]').first();
    if (await filter.count()) await click('[data-akt="klar-filter-rensa"]', 'Klar filterpill');
    await click('#plock-lista .order[data-ordernr="50162301"]', 'Klar orderkort');
    await page.waitForSelector('#plockorder');
    await click('#plockorder .plock-rad', 'Plockvy checkbox');
    assert(await page.locator('[data-akt="plockorder-plocka"]').isDisabled(), 'Plockad är låst efter en bock');
    const rader = page.locator('#plockorder .plock-rad');
    const antal = await rader.count();
    for (let i = 0; i < antal; i++) {
      if (!(await rader.nth(i).locator('.plock-kryss.checked').count())) await rader.nth(i).click();
    }
    clicked.push('Plockvy alla checkboxar');
    await click('[data-akt="plockorder-plocka"]', 'Plockad');
    await page.waitForSelector('#plock-svep');
    await click('[data-akt="plockorder-nej"]', 'Avbryt svep');
    await page.waitForSelector('[data-akt="plockorder-plocka"]');
    await click('[data-akt="plockorder-plocka"]', 'Plockad igen');
    await page.waitForSelector('#plock-svep');
    const svep = await page.locator('#plock-svep').boundingBox();
    const tumme = await page.locator('#plock-svep-tumme').boundingBox();
    await page.mouse.move(tumme.x + tumme.width / 2, tumme.y + tumme.height / 2);
    await page.mouse.down();
    await page.mouse.move(svep.x + svep.width * 0.92, tumme.y + tumme.height / 2, { steps: 10 });
    await page.mouse.up();
    clicked.push('Plockvy svep');
    await page.waitForSelector('#plock-klar-banner');
    await page.waitForSelector('#plock-lista', { timeout: 3000 });
    await click('#plock-lista .order[data-ordernr="50162301"] [data-akt="angra"]', 'Ångra');
    await click('[data-akt="angra-nej"]', 'Avbryt ångra');
    await click('#plock-lista .order[data-ordernr="50162301"] [data-akt="angra"]', 'Ångra igen');
    await click('[data-akt="angra-ja"]', 'Bekräfta ångra');
    await page.waitForTimeout(300);

    await click('#bottenmeny >> text=Hela', 'nav Hela');
    await page.waitForSelector('#plock-lista');
    for (const namn of ['Alla', 'Klar', 'Delvis', 'Väntar', 'Plockade']) {
      await click('.chiprad >> text=' + namn, 'Hela filter ' + namn);
    }
    await click('#bottenmeny >> text=Fack', 'nav Fack');
    await page.waitForSelector('#fack-lista');
    await click('#fack-lista .fackrad', 'Fack-rad');
    await click('#bottenmeny >> text=Klar', 'nav Klar');
    await click('#bottenmeny >> text=Hem', 'nav Hem');

    await click('#hem-skarm [data-akt="start-inventering"]', 'hem Inventering');
    await page.waitForSelector('.skann-skarm');
    await click('#bottenmeny >> text=Avsluta', 'Inventering Avsluta från nav');
    await vantaPaInventeringSlut();
    await hem();

    await click('#hem-skarm [data-akt="plock"]', 'hem Plocklista');
    await page.waitForSelector('#plock-lista, #app h1');
    await hem();

    await click('#hem-skarm [data-akt="ta-ut"]', 'hem Ta ut');
    await page.waitForSelector('.taut-vy');
    await click('.taut-vy [data-siffra="8"]', 'Ta ut siffra');
    await click('.taut-vy [data-akt="radera"]', 'Ta ut Sudda');
    await click('[data-akt="hem"]', 'Ta ut tillbaka');
    await hem();

    await click('#hem-skarm [data-akt="sok"]', 'hem Sök');
    await page.waitForSelector('#sok-siffror');
    for (const siffra of ['2', '3', '0', '1']) await click('[data-akt="siffra"][data-siffra="' + siffra + '"]', 'Sök ' + siffra);
    await click('[data-akt="sok-kor"]', 'Sök kör');
    await page.waitForTimeout(200);
    await click('[data-akt="hem"]', 'Sök tillbaka');
    await hem();

    await click('#bottenmeny [data-akt="mer"]', 'Mer för Admin');
    await page.waitForSelector('#mer-skarm [data-auth="admin"]');
    await click('#mer-skarm [data-auth="admin"]', 'hem Admin');
    await page.waitForSelector('#admin-rensa');
    await click('#rensa-plocklogg', 'Admin rensa-kryss');
    await click('[data-auth="rensa-timme"]', 'Rensa senaste timmen');
    await page.waitForSelector('#rensa-bekrafta');
    await click('[data-auth="rensa-nej"]', 'Rensa Avbryt');
    await click('[data-auth="stang-admin"]', 'Admin Tillbaka');
    if (await page.locator('#bottenmeny >> text=Hem').count()) await page.click('#bottenmeny >> text=Hem');
    await page.waitForSelector('#hem-skarm');

    await click('#hem-skarm >> text=Inställningar', 'hem Inställningar');
    await page.waitForSelector('#auto-lampa-val');
    await click('#auto-lampa-val', 'Inställningar auto-lampa');
    assert(await page.locator('.install-avancerat').count() === 1, 'admin ser Avancerat');
    await click('.install-avancerat summary', 'Avancerat');
    await page.fill('#script-url', 'http://127.0.0.1:8795');
    await click('[data-akt="testa-url"]', 'Testa koppling');
    await page.waitForTimeout(400);
    await click('.tillbaka[data-akt="hem"]', 'Inställningar tillbaka');
    await hem();

    await click('#bottenmeny [data-akt="mer"]', 'Mer för operatör');
    await page.waitForSelector('#mer-skarm [data-akt="byt-operator"]');
    await click('#mer-skarm [data-akt="byt-operator"]', 'hem användarpill');
    await page.waitForTimeout(200);
    if (await page.locator('#operator-namn').count()) {
      await click('[data-akt="hem"], .tillbaka', 'operatör tillbaka');
    }
    await hem();

    await click('#hem-skarm [data-auth="byt-person"]', 'Logga ut');
    await page.waitForSelector('#hem-skarm [data-auth="login-oppna"]');
    assert(await page.locator('#bottenmeny button').count() === 2, 'efter Logga ut syns bara två nav-piller');
    await click('#hem-skarm >> text=Inställningar', 'utloggad Inställningar efter logout');
    assert(await page.locator('.install-avancerat').count() === 0, 'Avancerat är låst efter Logga ut');

    assert(clicked.length >= 40, 'knapp-passet klickade många kontroller (' + clicked.length + ')');
    assert(pageErrors.length === 0, 'inga pageerror under knapp-passet' + (pageErrors.length ? ': ' + pageErrors.join(' | ') : ''));
    assert(consoleErrors.length === 0, 'inga console.error under knapp-passet' + (consoleErrors.length ? ': ' + consoleErrors.join(' | ') : ''));
  } catch (err) {
    failed += 1;
    console.log('FAIL  ' + err.message);
  }

  await context.close();
  await browser.close();
  site.close();
  mock.server.close();
  console.log(passed + ' passed, ' + failed + ' failed');
  process.exit(failed ? 1 : 0);
})();
