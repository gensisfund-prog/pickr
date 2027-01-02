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
    const headers = { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' };
    if (urlPath === '/sw.js' || urlPath === '/index.html' || urlPath.endsWith('.js') || urlPath.endsWith('.css')) {
      headers['Cache-Control'] = 'no-cache';
    }
    res.writeHead(200, headers);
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
    return o && o.hidden;
  }, { timeout: 6000 });
}

async function loggaIn(page, kod, origin) {
  await page.goto(origin + '/', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#hem-skarm');
  if (await page.locator('#hem-skarm [data-auth="login-oppna"]').count()) {
    await page.click('#hem-skarm [data-auth="login-oppna"]');
    await skrivKod(page, kod);
  }
  await page.waitForSelector('#hem-skarm');
}

function fullyInViewport(box, viewport) {
  if (!box || !viewport) return false;
  return box.x >= -1
    && box.y >= -1
    && box.x + box.width <= viewport.width + 1
    && box.y + box.height <= viewport.height + 1;
}

async function openMerRensa(page, akt) {
  await page.click('#bottenmeny [data-akt="mer"]');
  await page.waitForSelector('#mer-skarm');
  const row = page.locator('[data-akt="' + akt + '"]');
  await row.scrollIntoViewIfNeeded();
  await row.click();
}

(async () => {
  let playwright;
  try { playwright = require('playwright'); }
  catch (e) { playwright = require('/tmp/pw/node_modules/playwright'); }

  const mock = await start(8861);
  const site = await staticServer(8862);
  const origin = 'http://127.0.0.1:8862';
  const artifacts = process.env.PICKR_ARTIFACTS_DIR || '/opt/cursor/artifacts';
  fs.mkdirSync(artifacts, { recursive: true });

  let failed = 0;
  let passed = 0;
  function assert(cond, msg) {
    if (cond) { passed += 1; console.log('ok  ' + msg); }
    else { failed += 1; console.log('FAIL  ' + msg); }
  }

  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  const app = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
  const css = fs.readFileSync(path.join(ROOT, 'app.css'), 'utf8');

  assert(html.includes('?v=30') && sw.includes('fack-skal-v30'), 'cache bump till v30');
  assert(!sw.includes('fack-skal-v29') && !sw.includes('?v=29'), 'inga kvarvarande v29 i sw');
  assert(/Pickr v30/.test(app), 'Inställningar visar Pickr v30');
  assert(/rensa-sheet|rensa-dim/.test(css) && /rensa-sheet|rensa-dim/.test(app), 'rensa bottom sheet finns i källkod');
  assert(/--larm|#b42318/.test(css), 'design B danger-färg finns');

  const adminToken = post(mock.ctx, { action: 'login', kod: mock.adminKod }).token;
  post(mock.ctx, {
    action: 'sparaPlocklista',
    token: adminToken,
    rader: [
      { ordernr: '50162901', pos: '10', serienr: '8112901', vask: 'Nej', lada: '2400 × 800 × 300 S' },
      { ordernr: '50162902', pos: '10', serienr: '8112902', vask: 'Nej', lada: '2400 × 800 × 300 S' },
    ],
  });
  post(mock.ctx, { action: 'laggIn', token: adminToken, fack: '801', ordernr: '50162901', pos: '10', serienr: '8112901' });
  post(mock.ctx, { action: 'laggIn', token: adminToken, fack: '802', ordernr: '50162902', pos: '10', serienr: '8112902' });

  const viewports = [
    { name: '390x844', width: 390, height: 844 },
    { name: '375x667', width: 375, height: 667 },
    { name: '430x932', width: 430, height: 932 },
    { name: '844x390', width: 844, height: 390 },
  ];

  async function withPage(browserType, viewport, fn) {
    const browser = await browserType.launch({ headless: true });
    const context = await browser.newContext({ viewport, serviceWorkers: 'block' });
    const page = await context.newPage();
    await page.route('**/*', (route) => {
      const url = route.request().url();
      if (url.includes('script.google.com') || url.includes('googleusercontent.com')) return route.abort();
      return route.continue();
    });
    await page.addInitScript((mockPort) => {
      localStorage.setItem('fack-script-url', 'http://127.0.0.1:' + mockPort);
    }, mock.port);
    try {
      await fn(page);
    } finally {
      await browser.close();
    }
  }

  // Non-admin: no rensa rows
  await withPage(playwright.chromium, { width: 390, height: 844 }, async (page) => {
    const userLogin = post(mock.ctx, { action: 'skapaAnvandare', token: adminToken, namn: 'Kalle', admin: false, gemensam: false });
    assert(userLogin.ok && userLogin.kod, 'testanvändare skapas');
    await loggaIn(page, userLogin.kod, origin);
    await page.click('#bottenmeny [data-akt="mer"]');
    await page.waitForSelector('#mer-skarm');
    assert(await page.locator('[data-akt="rensa-plocklista"]').count() === 0, 'icke-admin ser inte Rensa plocklista');
    assert(await page.locator('[data-akt="rensa-fack"]').count() === 0, 'icke-admin ser inte Rensa skivor i fack');
    // Handler no-op even if forced: no sheet appears via DOM injection click path
    await page.evaluate(() => {
      const b = document.createElement('button');
      b.setAttribute('data-akt', 'rensa-plocklista');
      document.body.appendChild(b);
      b.click();
    });
    await page.waitForTimeout(200);
    assert(await page.locator('#rensa-plock-bekrafta, .rensa-sheet').count() === 0, 'icke-admin handler öppnar inte sheet');
  });

  for (const vp of viewports) {
    await withPage(playwright.chromium, { width: vp.width, height: vp.height }, async (page) => {
      await loggaIn(page, mock.adminKod, origin);
      await openMerRensa(page, 'rensa-plocklista');
      await page.waitForSelector('#rensa-plock-bekrafta');
      const sheet = await page.locator('#rensa-plock-bekrafta').boundingBox();
      const dim = page.locator('#rensa-dim, .rensa-dim');
      assert(await dim.count() === 1, 'plocklista backdrop syns i ' + vp.name);
      assert(fullyInViewport(sheet, vp), 'plocklista-sheet syns i viewport efter scroll i ' + vp.name);
      const text = await page.locator('#rensa-plock-bekrafta').innerText();
      assert(/ordrar|order/i.test(text), 'plocklista-sheet visar orderantal i ' + vp.name);
      assert(await page.locator('#rensa-plock-bekrafta [data-akt="rensa-plock-ja"]').count() === 1, 'Ja, rensa plocklistan finns i ' + vp.name);
      assert(await page.locator('#rensa-plock-bekrafta [data-akt="rensa-nej"]').count() === 1, 'Avbryt finns i plocklista-sheet ' + vp.name);
      const jaBg = await page.locator('#rensa-plock-bekrafta [data-akt="rensa-plock-ja"]').evaluate((el) => getComputedStyle(el).backgroundColor);
      assert(jaBg === 'rgb(180, 35, 24)' || jaBg === 'rgb(220, 38, 38)', 'plocklista Ja är röd danger i ' + vp.name + ' (' + jaBg + ')');

      await page.click('#rensa-plock-bekrafta [data-akt="rensa-nej"]');
      await page.waitForSelector('#rensa-plock-bekrafta', { state: 'detached' });
      assert(await page.locator('#rensa-dim, .rensa-dim').count() === 0, 'Avbryt stänger plocklista-sheet i ' + vp.name);

      await openMerRensa(page, 'rensa-fack');
      await page.waitForSelector('#rensa-fack-bekrafta');
      const fackSheet = await page.locator('#rensa-fack-bekrafta').boundingBox();
      assert(fullyInViewport(fackSheet, vp), 'fack-sheet syns i viewport efter scroll i ' + vp.name);
      assert(await page.locator('#rensa-fack-val').count() === 1, 'fack-select finns i ' + vp.name);
      const opts = await page.locator('#rensa-fack-val option').allTextContents();
      assert(opts.some((o) => /Alla fack/i.test(o)), 'Alla fack i select ' + vp.name);
      assert(opts.some((o) => o.includes('801')) && opts.some((o) => o.includes('802')), 'fack med skivor i select ' + vp.name);

      await page.locator('#rensa-dim, .rensa-dim').click({ position: { x: 8, y: 8 } });
      await page.waitForSelector('#rensa-fack-bekrafta', { state: 'detached' });
      assert(await page.locator('#rensa-fack-bekrafta').count() === 0, 'backdrop stänger fack-sheet i ' + vp.name);

      if (vp.name === '390x844') {
        await openMerRensa(page, 'rensa-plocklista');
        await page.waitForSelector('#rensa-plock-bekrafta');
        await page.screenshot({ path: path.join(artifacts, 'v29-rensa-plocklista.png') });
        await page.click('#rensa-plock-bekrafta [data-akt="rensa-nej"]');
        await openMerRensa(page, 'rensa-fack');
        await page.waitForSelector('#rensa-fack-bekrafta');
        await page.screenshot({ path: path.join(artifacts, 'v29-rensa-fack.png') });
        await page.click('#rensa-fack-bekrafta [data-akt="rensa-nej"]');
      }
    });
  }

  // Ok -> toast + network action; Ångra still available for plocklista
  await withPage(playwright.chromium, { width: 390, height: 844 }, async (page) => {
    const calls = [];
    page.on('request', (req) => {
      if (!req.url().includes('127.0.0.1:' + mock.port)) return;
      try {
        const body = req.postDataJSON() || {};
        if (body.action === 'rensaPlocklista' || body.action === 'rensaFack' || body.action === 'angraRensaPlocklista') {
          calls.push(body);
        }
      } catch (e) {}
    });

    await loggaIn(page, mock.adminKod, origin);
    await openMerRensa(page, 'rensa-plocklista');
    await page.waitForSelector('#rensa-plock-bekrafta');
    await page.click('#rensa-plock-bekrafta [data-akt="rensa-plock-ja"]');
    await page.waitForSelector('#rensa-toast.visa, .app-toast.visa', { timeout: 5000 });
    const toastText = await page.locator('#rensa-toast, .app-toast').first().innerText();
    assert(/Plocklistan rensad/i.test(toastText), 'toast säger Plocklistan rensad');
    assert(calls.some((c) => c.action === 'rensaPlocklista'), 'anrop rensaPlocklista gjordes');
    assert(await page.locator('#rensa-plock-bekrafta').count() === 0, 'sheet stängs efter ok plocklista');
    assert(await page.locator('[data-akt="rensa-plock-angra"]').count() === 1, 'Ångra rensning syns efter plocklista');
    await page.screenshot({ path: path.join(artifacts, 'v29-toast-plocklista.png') });
  });

  await withPage(playwright.chromium, { width: 390, height: 844 }, async (page) => {
    const calls = [];
    // Ensure boards exist for the fack select after earlier plocklista-rensning left client lager empty.
    post(mock.ctx, { action: 'laggIn', token: adminToken, fack: '801', ordernr: '50162901', pos: '10', serienr: '8112981' });
    post(mock.ctx, { action: 'laggIn', token: adminToken, fack: '802', ordernr: '50162902', pos: '10', serienr: '8112982' });
    page.on('request', (req) => {
      if (!req.url().includes('127.0.0.1:' + mock.port)) return;
      try {
        const body = req.postDataJSON() || {};
        if (body.action === 'rensaFack') calls.push(body);
      } catch (e) {}
    });

    await loggaIn(page, mock.adminKod, origin);
    await openMerRensa(page, 'rensa-fack');
    await page.waitForSelector('#rensa-fack-bekrafta');
    await page.waitForFunction(() => {
      const sel = document.getElementById('rensa-fack-val');
      return sel && [...sel.options].some((o) => o.value === '801');
    }, { timeout: 5000 });
    await page.selectOption('#rensa-fack-val', '801');
    await page.click('#rensa-fack-bekrafta [data-akt="rensa-fack-ja"]');
    await page.waitForSelector('#rensa-toast.visa, .app-toast.visa', { timeout: 5000 });
    const toast2 = await page.locator('#rensa-toast, .app-toast').first().innerText();
    assert(/Skivor rensade/i.test(toast2), 'toast säger Skivor rensade');
    const fackCall = calls.find((c) => c.action === 'rensaFack');
    assert(fackCall && fackCall.fack === '801', 'anrop rensaFack med valt fack 801');
    assert(await page.locator('#rensa-fack-bekrafta').count() === 0, 'sheet stängs efter ok fack');
  });

  // Mocked error stays inside sheet; busy disables Ja
  await withPage(playwright.chromium, { width: 390, height: 844 }, async (page) => {
    await page.route('http://127.0.0.1:8861/**', async (route) => {
      let body = {};
      try { body = route.request().postDataJSON() || {}; } catch (e) { body = {}; }
      if (body.action === 'rensaPlocklista') {
        await page.waitForTimeout(250);
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ ok: false, message: 'Testfel rensa' }),
        });
      }
      return route.continue();
    });

    await loggaIn(page, mock.adminKod, origin);
    await openMerRensa(page, 'rensa-plocklista');
    await page.waitForSelector('#rensa-plock-bekrafta');
    const clickPromise = page.click('#rensa-plock-bekrafta [data-akt="rensa-plock-ja"]');
    await page.waitForFunction(() => {
      const b = document.querySelector('#rensa-plock-bekrafta [data-akt="rensa-plock-ja"]');
      return b && b.disabled;
    }, { timeout: 2000 }).catch(() => null);
    const busy = await page.locator('#rensa-plock-bekrafta [data-akt="rensa-plock-ja"]').isDisabled();
    assert(busy, 'Ja är disabled under busy');
    await clickPromise;
    await page.waitForSelector('#rensa-plock-bekrafta .fel, #rensa-plock-bekrafta .rensa-fel', { timeout: 5000 });
    const fel = await page.locator('#rensa-plock-bekrafta .fel, #rensa-plock-bekrafta .rensa-fel').innerText();
    assert(/Testfel rensa/.test(fel), 'fel visas inne i sheet');
    assert(await page.locator('#rensa-plock-bekrafta').count() === 1, 'sheet förblir öppen vid fel');
    const topFel = await page.locator('#mer-skarm > .fel').count();
    assert(topFel === 0, 'fel ligger inte gömt högst upp på Mer');
  });

  // Fackvy: order rows, dims, ej i lista, header, search, re-match after import
  await withPage(playwright.chromium, { width: 390, height: 844 }, async (page) => {
    post(mock.ctx, {
      action: 'sparaPlocklista',
      token: adminToken,
      rader: [
        { ordernr: '24681357', pos: '10', serienr: '8113011', vask: 'Nej', beskrivning: 'Bänkskiva', langd: '2400', bredd: '600' },
        { ordernr: '24681357', pos: '20', serienr: '8113012', vask: 'Nej', beskrivning: 'Bänkskiva', langd: '2400', bredd: '600' },
        { ordernr: '24681357', pos: '30', serienr: '8113013', vask: 'Nej', beskrivning: 'Bänkskiva', langd: '1800', bredd: '600' },
        { ordernr: '24681390', pos: '10', serienr: '8113021', vask: 'Nej', beskrivning: 'Bänkskiva', langd: '3200', bredd: '900' },
        { ordernr: '24681402', pos: '10', serienr: '8113031', vask: 'Nej', beskrivning: 'Bänkskiva', langd: '2400', bredd: '650' },
        { ordernr: '24681402', pos: '20', serienr: '8113032', vask: 'Nej', beskrivning: 'Bakpanel', langd: '2400', bredd: '300' },
        { ordernr: '24681601', pos: '10', serienr: '8113051', vask: 'Nej', beskrivning: 'Bänkskiva', langd: '2000', bredd: '600' },
        { ordernr: '24681601', pos: '20', serienr: '8113052', vask: 'Nej', beskrivning: 'Bänkskiva', langd: '2000', bredd: '600' },
        { ordernr: '24681602', pos: '10', serienr: '8113053', vask: 'Nej', beskrivning: 'Bänkskiva', langd: '2100', bredd: '600' },
        { ordernr: '24681602', pos: '20', serienr: '8113054', vask: 'Nej', beskrivning: 'Bänkskiva', langd: '2100', bredd: '600' },
        { ordernr: '24681603', pos: '10', serienr: '8113061', vask: 'Nej', beskrivning: 'Bänkskiva', langd: '2200', bredd: '600' },
        { ordernr: '24681603', pos: '20', serienr: '8113062', vask: 'Nej', beskrivning: 'Bänkskiva', langd: '2200', bredd: '600' },
      ],
    });
    for (const row of [
      { fack: 'W1', ordernr: '24681601', pos: '10', serienr: '8113051' },
      { fack: 'W1', ordernr: '24681601', pos: '20', serienr: '8113052' },
      { fack: 'W1', ordernr: '24681602', pos: '10', serienr: '8113053' },
      { fack: 'W1', ordernr: '24681602', pos: '20', serienr: '8113054' },
      { fack: 'W2', ordernr: '24681357', pos: '10', serienr: '8113011' },
      { fack: 'W2', ordernr: '24681357', pos: '20', serienr: '8113012' },
      { fack: 'W2', ordernr: '24681357', pos: '30', serienr: '8113013' },
      { fack: 'W2', ordernr: '24681390', pos: '10', serienr: '8113021' },
      { fack: 'W2', ordernr: '24681402', pos: '10', serienr: '8113031' },
      { fack: 'W2', ordernr: '24681402', pos: '20', serienr: '8113032' },
      { fack: 'W2', ordernr: '', pos: '', serienr: '7731045' },
      { fack: 'W3', ordernr: '24681603', pos: '10', serienr: '8113061' },
      { fack: 'W3', ordernr: '24681603', pos: '20', serienr: '8113062' },
    ]) {
      const svar = post(mock.ctx, Object.assign({ action: 'laggIn', token: adminToken }, row));
      assert(svar.ok, 'seed ' + row.fack + '/' + row.serienr + (svar.message ? ': ' + svar.message : ''));
    }

    await loggaIn(page, mock.adminKod, origin);
    await page.click('#bottenmeny >> text=Fack');
    await page.waitForSelector('#fack-lista');
    await page.click('#fack-lista .fackrad[data-fack="W2"]');
    await page.waitForSelector('#fack-lista .fack-kort.oppen .fack-skivor');

    const header = await page.locator('#fack-lista .fackrad[data-fack="W2"] .fack-meta').innerText();
    assert(/7 skivor · 3 ordrar/.test(header), 'öppen fackrubrik visar skivor och ordrar: ' + header);

    const orderRows = page.locator('#fack-lista .fack-order');
    assert(await orderRows.count() === 3, 'tre orderrader i öppet fack');
    assert(await page.locator('#fack-lista .fack-order-nr', { hasText: '24681357' }).count() === 1, 'ordernr 24681357 syns');
    const dims357 = await page.locator('#fack-lista .fack-order', { hasText: '24681357' }).locator('.fack-order-dims').innerText();
    assert(/2400\s*×\s*600\s*×2/.test(dims357) && /1800\s*×\s*600/.test(dims357), 'dims grupperas med ×2: ' + dims357);
    assert(await page.locator('#fack-lista .fack-order', { hasText: '24681357' }).locator('.fack-antal-badge').innerText() === '×3', '×3-badge när N>1');
    assert(await page.locator('#fack-lista .fack-order', { hasText: '24681390' }).locator('.fack-antal-badge').count() === 0, 'ingen badge när N=1');

    const bak = page.locator('#fack-lista .fack-order.har-bakpanel');
    assert(await bak.count() === 1, 'bakpanel-order har lila kant');
    assert(/bakpanel/.test(await bak.locator('.fack-bak-dim').innerText()), 'bakpanel-dims i lila text');

    const ej = page.locator('#fack-lista .fack-ej-lista');
    assert(await ej.count() === 1, 'en ej-i-lista-rad');
    assert(/7731045/.test(await ej.innerText()) && /ej i lista/.test(await ej.innerText()), 'ej i lista visar serie + pill');

    const orderY = await page.locator('#fack-lista .fack-order').first().boundingBox();
    const ejY = await ej.boundingBox();
    assert(orderY && ejY && orderY.y < ejY.y, 'orderrader sorteras före ej i lista');
    await page.screenshot({ path: path.join(artifacts, 'v29-fackvy-ordernr.png') });

    await page.fill('#fack-sok', '24681390');
    await page.waitForTimeout(80);
    assert(await page.locator('#fack-lista .fackrad[data-fack="W2"]').count() === 1, 'sök på order behåller facket');
    await page.fill('#fack-sok', '');
    await page.waitForTimeout(80);

    // New import relabels unmatched serial already in fack
    post(mock.ctx, {
      action: 'sparaPlocklista',
      token: adminToken,
      rader: [
        { ordernr: '24681357', pos: '10', serienr: '8113011', vask: 'Nej', beskrivning: 'Bänkskiva', langd: '2400', bredd: '600' },
        { ordernr: '24681357', pos: '20', serienr: '8113012', vask: 'Nej', beskrivning: 'Bänkskiva', langd: '2400', bredd: '600' },
        { ordernr: '24681357', pos: '30', serienr: '8113013', vask: 'Nej', beskrivning: 'Bänkskiva', langd: '1800', bredd: '600' },
        { ordernr: '24681390', pos: '10', serienr: '8113021', vask: 'Nej', beskrivning: 'Bänkskiva', langd: '3200', bredd: '900' },
        { ordernr: '24681402', pos: '10', serienr: '8113031', vask: 'Nej', beskrivning: 'Bänkskiva', langd: '2400', bredd: '650' },
        { ordernr: '24681402', pos: '20', serienr: '8113032', vask: 'Nej', beskrivning: 'Bakpanel', langd: '2400', bredd: '300' },
        { ordernr: '24681555', pos: '10', serienr: '7731045', vask: 'Nej', beskrivning: 'Bänkskiva', langd: '2000', bredd: '600' },
      ],
    });
    await page.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#hem-skarm');
    if (await page.locator('#hem-skarm [data-auth="login-oppna"]').count()) {
      await page.click('#hem-skarm [data-auth="login-oppna"]');
      await skrivKod(page, mock.adminKod);
    }
    await page.click('#bottenmeny >> text=Fack');
    await page.waitForSelector('#fack-lista');
    await page.click('#fack-lista .fackrad[data-fack="W2"]');
    await page.waitForFunction(() => {
      const open = document.querySelector('#fack-lista .fack-kort.oppen');
      return open && /24681555/.test(open.innerText) && !/ej i lista/.test(open.innerText);
    }, { timeout: 5000 });
    assert(await page.locator('#fack-lista .fack-ej-lista').count() === 0, 'ny import matchar tidigare ej-i-lista via serienr');
    assert(/7 skivor · 4 ordrar/.test(await page.locator('#fack-lista .fackrad[data-fack="W2"] .fack-meta').innerText()), 'rubrik uppdateras efter match');
  });

  mock.server.close();
  site.close();
  console.log(passed + ' passed, ' + failed + ' failed');
  process.exit(failed ? 1 : 0);
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
