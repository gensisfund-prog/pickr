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

async function manuell(page, kod) {
  if (await page.locator('#manuell-kod').count() === 0) {
    await page.click('[data-akt="visa-manuell"]');
    await page.waitForSelector('#manuell-kod');
  }
  await page.fill('#manuell-kod', kod);
  await page.click('[data-akt="manuell-skicka"]');
}

function kameraMockScript({ zoom }) {
  return ({ zoom }) => {
    const canvas = document.createElement('canvas');
    canvas.width = 1280;
    canvas.height = 720;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const stream = canvas.captureStream(8);
    const track = stream.getVideoTracks()[0];
    const state = { zoom: 1, focusMode: 'continuous', calls: [] };
    const origCaps = track.getCapabilities ? track.getCapabilities.bind(track) : null;
    track.getCapabilities = () => {
      const caps = origCaps ? Object.assign({}, origCaps()) : {};
      if (zoom) caps.zoom = { min: 1, max: 4, step: 0.1 };
      caps.focusMode = ['continuous', 'manual'];
      caps.torch = true;
      return caps;
    };
    track.getSettings = () => ({ width: 1280, height: 720, zoom: state.zoom, focusMode: state.focusMode });
    track.applyConstraints = async (c) => {
      const adv = (c && c.advanced && c.advanced[0]) || c || {};
      state.calls.push(adv);
      if (adv.zoom != null) state.zoom = Number(adv.zoom);
      if (adv.focusMode) state.focusMode = adv.focusMode;
      window.__pickrCam = { zoom: state.zoom, focusMode: state.focusMode, calls: state.calls.slice() };
      return undefined;
    };
    navigator.mediaDevices.getUserMedia = async () => stream;
  };
}

function intersects(a, b) {
  if (!a || !b || a.width <= 0 || a.height <= 0 || b.width <= 0 || b.height <= 0) return false;
  return !(a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y);
}

async function box(page, sel) {
  const loc = page.locator(sel).first();
  if (await loc.count() === 0) return null;
  if (!(await loc.isVisible().catch(() => false))) return null;
  return loc.boundingBox();
}

async function assertNoOverlaps(page, assert, label, { expectHint = false, expectAktiv = false, expectToast = false } = {}) {
  const viewport = page.viewportSize();
  const landscape = viewport && viewport.width > viewport.height;
  const header = await box(page, '.skann-krom');
  const hint = await box(page, '#skann-varning, .skann-hint');
  const aktiv = await box(page, '#aktiv-fack-pill');
  const zoom = await box(page, '#zoom-pill');
  const dock = await box(page, '.docka');
  const toast = await box(page, '#senaste-scan.visa, .skann-toast.visa');

  if (!landscape) assert(!!header, label + ': header syns');
  assert(!!dock, label + ': docka syns');
  if (expectHint) assert(!!hint, label + ': hint syns');
  if (expectAktiv) assert(!!aktiv, label + ': aktivt fack syns');
  if (expectToast) assert(!!toast, label + ': toast syns');

  assert(!(hint && aktiv), label + ': hint och aktivt fack delar slot (aldrig båda)');

  const named = [
    ['header', header],
    ['hint', hint],
    ['aktiv', aktiv],
    ['zoom', zoom],
    ['dock', dock],
    ['toast', toast],
  ].filter(([, b]) => b);

  for (let i = 0; i < named.length; i += 1) {
    for (let j = i + 1; j < named.length; j += 1) {
      const [na, ba] = named[i];
      const [nb, bb] = named[j];
      assert(!intersects(ba, bb), label + ': ' + na + ' overlapping ' + nb);
    }
  }

  if (zoom && dock) {
    if (landscape) {
      const gapX = dock.x - (zoom.x + zoom.width);
      assert(gapX >= 12 || !intersects(zoom, dock), label + ': zoom fri från sidodock (≥12px eller ingen overlap)');
      assert(viewport.height - (zoom.y + zoom.height) >= 8, label + ': zoom har bottenmarginal i landskap');
    } else {
      const gap = dock.y - (zoom.y + zoom.height);
      assert(gap >= 12, label + ': zoom-gap ovanför dock ≥12px (var ' + Math.round(gap) + ')');
    }
  }

  if (hint && header) {
    assert(hint.y >= header.y + header.height - 2, label + ': hint under header');
  }
  if (aktiv && header) {
    assert(aktiv.y >= header.y + header.height - 2, label + ': aktivt fack under header');
  }
}

(async () => {
  let playwright;
  try { playwright = require('playwright'); }
  catch (e) { playwright = require('/tmp/pw/node_modules/playwright'); }

  const mock = await start(8851);
  const site = await staticServer(8852);
  const origin = 'http://127.0.0.1:8852';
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

  assert(html.includes('?v=29') && sw.includes('fack-skal-v29'), 'cache bump till v29');
  assert(!sw.includes('fack-skal-v28') && !sw.includes('?v=28') && !sw.includes('fack-skal-v27') && !sw.includes('?v=27'), 'inga kvarvarande äldre skal i sw');
  assert(/Pickr v29/.test(app), 'Inställningar visar Pickr v29');
  assert(!/Lechner/i.test(app) && !/Lechner/i.test(html) && !/Lechner/i.test(css), 'källkod utan synlig Lechner-text');
  assert(/\.skann-hint\{[^}]*top:calc\(58px/.test(css.replace(/\s+/g, '')), 'hint-pill ligger i toppen');
  assert(!/\.skann-hint\{[^}]*bottom:calc\(248px/.test(css.replace(/\s+/g, '')), 'hint-pill har lämnat zoom-bandet');

  post(mock.ctx, {
    action: 'sparaPlocklista',
    token: post(mock.ctx, { action: 'login', kod: mock.adminKod }).token,
    rader: [
      { ordernr: '50162801', pos: '10', serienr: '8112801', vask: 'Nej', lada: '2400 × 800 × 300 S' },
    ],
  });

  const viewports = [
    { name: '390x844', width: 390, height: 844 },
    { name: '375x667', width: 375, height: 667 },
    { name: '430x932', width: 430, height: 932 },
    { name: '844x390', width: 844, height: 390 },
  ];

  async function withPage(engine, viewport, fn) {
    const browser = await engine.launch({ headless: true });
    const context = await browser.newContext({ viewport, serviceWorkers: 'block' });
    const page = await context.newPage();
    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(String(err && err.message || err)));
    await page.route('**/*', (route) => {
      const url = route.request().url();
      if (url.includes('script.google.com') || url.includes('googleusercontent.com')) return route.abort();
      return route.continue();
    });
    await page.addInitScript(() => {
      localStorage.setItem('fack-script-url', 'http://127.0.0.1:8851');
    });
    try {
      await fn(page, pageErrors);
    } finally {
      await context.close();
      await browser.close();
    }
  }

  await withPage(playwright.chromium, { width: 390, height: 844 }, async (page) => {
    await loggaIn(page, mock.adminKod, origin);
    await page.waitForSelector('#hem-skarm');
    const hemText = await page.locator('#hem-skarm').innerText();
    assert(!/Lechner/i.test(hemText), 'Hem-UI innehåller inte Lechner');
    assert(/Utlastning/.test(hemText), 'Hem visar Utlastning');
    assert(await page.locator('.hem-rubrik span').count() === 0, 'Hem-rubrik har ingen högertext');
    await page.screenshot({ path: path.join(artifacts, 'v28-hem.png') });

    await page.click('#bottenmeny >> text=Mer');
    await page.waitForSelector('#mer-skarm');
    await page.click('#mer-skarm >> text=Inställningar');
    await page.waitForSelector('#app-version');
    const installText = await page.locator('section.skarm').innerText();
    assert(!/Lechner/i.test(installText), 'Inställningar-UI innehåller inte Lechner');
    assert(/Pickr v29/.test(installText), 'Inställningar visar v29');
    await page.click('[data-akt="hem"]');
    await page.waitForSelector('#hem-skarm');
  });

  for (const vp of viewports) {
    await withPage(playwright.chromium, { width: vp.width, height: vp.height }, async (page) => {
      await page.addInitScript(kameraMockScript({ zoom: true }), { zoom: true });
      await loggaIn(page, mock.adminKod, origin);
      await page.click('#hem-skarm .hem-hero');
      await page.waitForSelector('.skann-skarm');
      await page.waitForSelector('#zoom-pill', { timeout: 5000 });
      await page.waitForSelector('#skann-varning, .skann-hint', { timeout: 4000 });
      assert((await page.locator('#skann-varning, .skann-hint').innerText()).includes('Skanna fackets'), 'hinttext i ' + vp.name);
      assert(await page.locator('#aktiv-fack-pill').count() === 0, 'ingen aktiv-fack samtidigt med hint i ' + vp.name);
      assert(!/Lechner/i.test(await page.locator('.skann-skarm').innerText()), 'Scanna-UI utan Lechner i ' + vp.name);
      await assertNoOverlaps(page, assert, 'scanna tom ' + vp.name, { expectHint: true });
      await page.screenshot({ path: path.join(artifacts, 'v28-scanna-' + vp.name + '.png') });

      await manuell(page, 'W801');
      await page.waitForSelector('#aktiv-fack-pill', { timeout: 4000 });
      assert(await page.locator('#skann-varning, .skann-hint').count() === 0, 'hint borta när aktivt fack syns i ' + vp.name);
      await assertNoOverlaps(page, assert, 'scanna fack ' + vp.name, { expectAktiv: true });

      await manuell(page, '8112801');
      await page.waitForSelector('#skann-ok.visa, #senaste-scan.visa', { timeout: 4000 });
      // Full-screen skann-ok kort is a modal overlay by design; assert toast/pills/dock/header only.
      await page.waitForTimeout(900);
      await assertNoOverlaps(page, assert, 'scanna efter ok ' + vp.name, {
        expectAktiv: true,
        expectToast: await page.locator('#senaste-scan.visa').count() > 0,
      });
      await page.screenshot({ path: path.join(artifacts, 'v28-scanna-ok-' + vp.name + '.png') });
    });

    await withPage(playwright.chromium, { width: vp.width, height: vp.height }, async (page) => {
      await page.addInitScript(kameraMockScript({ zoom: true }), { zoom: true });
      await loggaIn(page, mock.adminKod, origin);
      await page.click('[data-akt="start-inventering"]');
      await page.waitForSelector('.skann-skarm.har-inv, #inv-bar', { timeout: 5000 });
      await page.waitForSelector('#zoom-pill', { timeout: 5000 });
      if (await page.locator('#skann-varning, .skann-hint').count()) {
        await assertNoOverlaps(page, assert, 'inventering hint ' + vp.name, { expectHint: true });
      }
      await manuell(page, 'W801');
      await page.waitForFunction(() => {
        const pill = document.getElementById('aktiv-fack-pill');
        const fack = document.getElementById('fack-id');
        return (pill && /801/.test(pill.textContent || '')) || (fack && /801/.test(fack.textContent || ''));
      }, { timeout: 5000 });
      assert(!/Lechner/i.test(await page.locator('body').innerText()), 'Inventering-UI utan Lechner i ' + vp.name);
      await assertNoOverlaps(page, assert, 'inventering fack ' + vp.name, {
        expectAktiv: await page.locator('#aktiv-fack-pill').count() > 0,
        expectHint: await page.locator('#skann-varning, .skann-hint').count() > 0,
      });
      await page.screenshot({ path: path.join(artifacts, 'v28-inv-' + vp.name + '.png') });
    });
  }

  await withPage(playwright.webkit, { width: 390, height: 844 }, async (page, pageErrors) => {
    await loggaIn(page, mock.adminKod, origin);
    assert(!/Lechner/i.test(await page.locator('#hem-skarm').innerText()), 'WebKit Hem utan Lechner');
    await page.click('#hem-skarm .hem-hero');
    await page.waitForSelector('.skann-skarm');
    await page.waitForSelector('#skann-varning, .skann-hint', { timeout: 4000 });
    await assertNoOverlaps(page, assert, 'webkit scanna hint', { expectHint: true });
    const riktiga = pageErrors.filter((m) => !/audio device/i.test(m));
    assert(riktiga.length === 0, 'inga pageerror i WebKit' + (riktiga.length ? ': ' + riktiga.join(' | ') : ''));
  });

  mock.server.close();
  site.close();
  console.log(passed + ' passed, ' + failed + ' failed');
  process.exit(failed ? 1 : 0);
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
