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
  }, { timeout: 5000 });
  await page.waitForSelector('#hem-skarm .hem-antal', { timeout: 6000 });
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

const CODE39 = {
  '0': 'nnnwwnwnn', '1': 'wnnwnnnnw', '2': 'nnwwnnnnw', '3': 'wnwwnnnnn',
  '4': 'nnnwwnnnw', '5': 'wnnwwnnnn', '6': 'nnwwwnnnn', '7': 'nnnwnnwnw',
  '8': 'wnnwnnwnn', '9': 'nnwwnnwnn', A: 'wnnnnwnnw', B: 'nnwnnwnnw',
  W: 'wwwnnnnnn', '*': 'nwnnwnwnn',
};

function ritaCode39Spec(text, { module = 3, height = 80 } = {}) {
  const payload = '*' + String(text).toUpperCase() + '*';
  const narrow = module;
  const wide = module * 3;
  let width = 20;
  for (const ch of payload) {
    const pat = CODE39[ch];
    if (!pat) throw new Error('ogiltigt Code39-tecken ' + ch);
    for (const bit of pat) width += bit === 'w' ? wide : narrow;
    width += narrow;
  }
  return { payload, canvasW: width, canvasH: height + 24, narrow, wide, height, text: String(text).toUpperCase() };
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
    window.__pickrCam = state;
    track.getCapabilities = () => {
      const caps = { facingMode: ['environment'] };
      if (zoom) caps.zoom = { min: 1, max: 4, step: 0.1 };
      caps.focusMode = ['continuous', 'single-shot'];
      caps.pointsOfInterest = true;
      return caps;
    };
    track.getSettings = () => ({ width: 1280, height: 720, zoom: state.zoom, focusMode: state.focusMode });
    track.applyConstraints = async (c) => {
      state.calls.push(c);
      const adv = c && c.advanced && c.advanced[0] ? c.advanced[0] : c || {};
      if (adv.zoom != null) state.zoom = Number(adv.zoom);
      if (adv.focusMode) state.focusMode = adv.focusMode;
    };
    navigator.mediaDevices.getUserMedia = async () => stream;
  };
}

(async () => {
  let playwright;
  try { playwright = require('playwright'); }
  catch (e) { playwright = require('/tmp/pw/node_modules/playwright'); }

  const mock = await start(8831);
  const site = await staticServer(8832);
  const origin = 'http://127.0.0.1:8832';
  const artifacts = process.env.PICKR_ARTIFACTS_DIR || '/opt/cursor/artifacts';
  fs.mkdirSync(artifacts, { recursive: true });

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

  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  const appSrc = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
  const cssSrc = fs.readFileSync(path.join(ROOT, 'app.css'), 'utf8');

  assert(html.includes('app.css?v=28') && html.includes('app.js?v=28') && html.includes('torch-auto.js?v=28'), 'index använder ?v=28');
  assert(!html.includes('?v=25'), 'index har inga kvarvarande ?v=25');
  assert(html.includes('rel="preconnect" href="https://script.google.com"'), 'index har preconnect mot Apps Script');
  assert(sw.includes('fack-skal-v28') && sw.includes('./app.css?v=28') && sw.includes('./app.js?v=28') && sw.includes('./torch-auto.js?v=28'), 'sw precache matchar v26');
  assert(!sw.includes('fack-skal-v25') && !sw.includes('?v=25') && !sw.includes('fack-skal-v27') && !sw.includes('?v=27'), 'sw har inga kvarvarande äldre skal-namn');
  assert(/register\(\s*["']sw\.js["']\s*,\s*\{\s*updateViaCache:\s*["']none["']\s*\}/.test(appSrc), 'SW registreras med updateViaCache none');
  assert(appSrc.includes('controllerchange'), 'v25 automatiska SW-omladdning finns kvar');
  assert(appSrc.includes('2500:900') || appSrc.includes('2500'), 'samma skiva hålls i 2500 ms');
  assert(/tryRotate:\s*(!1|false)/.test(appSrc), 'snabbpasset behåller tryRotate av');
  assert(appSrc.includes('LocalAverage') && appSrc.includes('GlobalHistogram'), 'snabbpass och glare-pass finns');
  assert(/ideal:\s*1920/.test(appSrc) && /ideal:\s*1080/.test(appSrc), 'kameran begär 1080p');
  assert(/focusMode:\s*["']continuous["']/.test(appSrc), 'kontinuerlig autofokus begärs när det stöds');
  assert(!/await of\(af\(c\)\)/.test(appSrc) && !/afHog\(c\)/.test(appSrc), 'kameran beskär inte porträttbilden till en smal ruta');
  assert(!/backdrop-filter\s*:/.test(cssSrc), 'inga backdrop-filter i CSS');
  assert(/\.siktruta\s*\{[^}]*height:\s*auto/.test(cssSrc.replace(/\n/g, ' ')), 'siktrutan är fullbild');

  async function withPage(browserType, viewport, fn, extraInit) {
    const browser = await browserType.launch({ headless: true });
    const context = await browser.newContext({ viewport, serviceWorkers: 'block' });
    const page = await context.newPage();
    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(String(err && err.message ? err.message : err)));
    await page.route('**/*', (route) => {
      const url = route.request().url();
      if (url.includes('script.google.com') || url.includes('googleusercontent.com')) return route.abort();
      return route.continue();
    });
    await page.addInitScript((backend) => {
      localStorage.setItem('fack-script-url', backend);
      if (!sessionStorage.getItem('pickr-v26-init')) {
        localStorage.removeItem('pickr-session-v1');
        sessionStorage.setItem('pickr-v26-init', '1');
      }
    }, 'http://127.0.0.1:8831');
    if (extraInit) await extraInit(page);
    try {
      await fn(page, pageErrors, context);
    } finally {
      await context.close();
      await browser.close();
    }
  }

  try {
    const admin = post(mock.ctx, { action: 'login', kod: mock.adminKod });
    post(mock.ctx, {
      action: 'sparaPlocklista',
      token: admin.token,
      rader: [
        { ordernr: '50162601', pos: '10', serienr: '8112601' },
        { ordernr: '50162601', pos: '20', serienr: '8112602' },
      ],
    });

    await withPage(playwright.chromium, { width: 390, height: 844 }, async (page, pageErrors) => {
      await page.addInitScript(kameraMockScript({ zoom: true }), { zoom: true });
      await loggaIn(page, mock.adminKod, origin);
      await page.click('#hem-skarm .hem-hero');
      await page.waitForSelector('.skann-skarm');
      await page.waitForSelector('#zoom-pill', { timeout: 4000 });
      const sikte = await page.locator('#siktruta').boundingBox();
      const viewport = page.viewportSize();
      assert(sikte && sikte.height > viewport.height * 0.4, 'porträtt: siktrutan täcker mer än 40% av höjden');
      assert(sikte && sikte.width > viewport.width * 0.8, 'porträtt: siktrutan är bred, inte en smal lodrät låda');
      const zoomText = await page.locator('#zoom-pill').innerText();
      assert(/1x/.test(zoomText) && /1,5x/.test(zoomText) && /2x/.test(zoomText), 'zoom-pill visar 1x / 1,5x / 2x');
      assert(await page.locator('#zoom-pill button.vald').innerText() === '1,5x', 'zoom startar på 1,5x när zoom stöds');
      const startZoom = await page.evaluate(() => window.__pickrCam && window.__pickrCam.zoom);
      assert(Math.abs(Number(startZoom) - 1.5) < 0.05, 'hårdvaruzoom sätts till 1,5 vid start (' + startZoom + ')');
      await page.screenshot({ path: path.join(artifacts, 'v26-skanna-portrait.png') });
      await page.click('#zoom-pill [data-zoom="2"]');
      await page.waitForFunction(() => window.__pickrCam && Math.abs(window.__pickrCam.zoom - 2) < 0.05);
      assert(await page.locator('#zoom-pill button.vald').innerText() === '2x', '2x går att välja');
      assert(pageErrors.length === 0, 'inga pageerror i porträttkameran' + (pageErrors.length ? ': ' + pageErrors.join(' | ') : ''));
    });

    await withPage(playwright.chromium, { width: 390, height: 844 }, async (page, pageErrors) => {
      await page.addInitScript(kameraMockScript({ zoom: false }), { zoom: false });
      await loggaIn(page, mock.adminKod, origin);
      await page.click('#bottenmeny >> text=Scanna');
      await page.waitForSelector('.skann-skarm');
      await page.waitForTimeout(400);
      assert(await page.locator('#zoom-pill').count() === 0, 'utan zoom-stöd visas ingen zoom-pill');
      assert(pageErrors.length === 0, 'saknad zoom ger inga fel' + (pageErrors.length ? ': ' + pageErrors.join(' | ') : ''));
    });

    await withPage(playwright.webkit, { width: 390, height: 844 }, async (page, pageErrors) => {
      await loggaIn(page, mock.adminKod, origin);
      await page.click('#hem-skarm .hem-hero');
      await page.waitForSelector('.skann-skarm');
      await page.waitForSelector('#siktruta');
      const sikte = await page.locator('#siktruta').boundingBox();
      assert(sikte && sikte.height > 300, 'WebKit porträtt: fullbildssikte');
      assert(await page.locator('#zoom-pill').count() === 0, 'WebKit utan zoom-hårdvara visar ingen zoom-pill');
      const riktigaFel = pageErrors.filter((m) => !/audio device/i.test(m));
      assert(riktigaFel.length === 0, 'inga pageerror i WebKit-kameran' + (riktigaFel.length ? ': ' + riktigaFel.join(' | ') : ''));
    });

    const decode = await (async () => {
      const browser = await playwright.chromium.launch({ headless: true });
      const page = await browser.newPage();
      await page.goto(origin + '/', { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => window.PickrKamera && typeof window.PickrKamera.lasRuta === 'function', { timeout: 5000 });
      const spec = ritaCode39Spec('W816', { module: 3, height: 70 });
      const resultat = await page.evaluate(async ({ spec, CODE39 }) => {
        function ritaKod(ctx, spec, x, y, fg, bg) {
          ctx.fillStyle = bg;
          ctx.fillRect(x, y, spec.canvasW, spec.canvasH);
          ctx.fillStyle = fg;
          let pos = x + 10;
          for (const ch of spec.payload) {
            const pat = CODE39[ch];
            for (let i = 0; i < pat.length; i += 1) {
              const w = pat[i] === 'w' ? spec.wide : spec.narrow;
              if (i % 2 === 0) ctx.fillRect(pos, y + 12, w, spec.height);
              pos += w;
            }
            pos += spec.narrow;
          }
        }
        function vrid(kalla, grader) {
          const c = document.createElement('canvas');
          const rad = grader * Math.PI / 180;
          const swap = grader % 180 !== 0;
          c.width = swap ? kalla.height : kalla.width;
          c.height = swap ? kalla.width : kalla.height;
          const ctx = c.getContext('2d');
          ctx.translate(c.width / 2, c.height / 2);
          ctx.rotate(rad);
          ctx.drawImage(kalla, -kalla.width / 2, -kalla.height / 2);
          return c;
        }
        const full = document.createElement('canvas');
        full.width = 720;
        full.height = 1280;
        const fctx = full.getContext('2d');
        fctx.fillStyle = '#ffffff';
        fctx.fillRect(0, 0, full.width, full.height);
        ritaKod(fctx, spec, Math.round((full.width - spec.canvasW) / 2), 36, '#000', '#fff');
        const t0 = performance.now();
        const kant = await window.PickrKamera.lasRuta(full);
        const t1 = performance.now();

        const glare = document.createElement('canvas');
        glare.width = spec.canvasW + 40;
        glare.height = spec.canvasH + 40;
        const gctx = glare.getContext('2d');
        gctx.fillStyle = '#d6d6d6';
        gctx.fillRect(0, 0, glare.width, glare.height);
        ritaKod(gctx, spec, 20, 20, '#9a9a9a', '#d6d6d6');
        const glareSvar = await window.PickrKamera.lasRuta(glare);

        const qrUt = {};
        for (const text of ['W801', '801']) {
          const bas = window.PickrKamera.ritaQr(text);
          qrUt[text] = {};
          for (const grader of [0, 90, 180, 270]) {
            const bild = grader ? vrid(bas, grader) : bas;
            const svar = await window.PickrKamera.lasRuta(bild);
            qrUt[text][grader] = svar && svar.text;
          }
        }
        return {
          kant: kant && kant.text,
          msKant: t1 - t0,
          glare: glareSvar && glareSvar.text,
          qr: qrUt,
          fullRam: !!window.PickrKamera.fullRam,
        };
      }, { spec, CODE39 });
      await browser.close();
      return resultat;
    })();

    assert(decode.fullRam, 'kameran markerar fullbildsskanning');
    assert(String(decode.kant || '').replace(/\*/g, '') === 'W816', 'bred kod högt i porträttbilden avkodas: ' + decode.kant);
    assert(decode.msKant < 250, 'ren kod vid kanten är snabb (' + Math.round(decode.msKant) + ' ms)');
    assert(String(decode.glare || '').replace(/\*/g, '') === 'W816', 'lågkontrast/glare-kod avkodas: ' + decode.glare);
    for (const text of ['W801', '801']) {
      for (const grader of [0, 90, 180, 270]) {
        const last = decode.qr[text][grader];
        assert(String(last || '') === text, 'QR ' + text + ' avkodas vid ' + grader + '°: ' + last);
      }
    }

    await withPage(playwright.chromium, { width: 390, height: 844 }, async (page, pageErrors) => {
      await loggaIn(page, mock.adminKod, origin);
      await page.click('#bottenmeny >> text=Scanna');
      await page.waitForSelector('.skann-skarm');
      await manuell(page, '801');
      await page.waitForSelector('#aktiv-fack-pill');
      assert((await page.locator('#aktiv-fack-pill').textContent()).includes('Aktivt fack 801'), 'manuell 801 via Skriv nr sätter fack');
      await manuell(page, '8112601');
      await page.waitForFunction(() => /1 skannade/.test((document.getElementById('aktiv-fack-pill') || {}).textContent || ''));
      await manuell(page, '8112601');
      await page.waitForTimeout(200);
      assert(await page.locator('#flash').evaluate((el) => el.hidden), 'omedelbar dubblett inom hålltiden visar ingen röd helskärm');
      assert(await page.locator('#redan-notis').count() === 0, 'hålltiden tystar omedelbar omskanning');
      await page.waitForTimeout(2600);
      await manuell(page, '8112601');
      await page.waitForSelector('#redan-notis', { timeout: 2000 });
      const notis = await page.locator('#redan-notis').innerText();
      assert(/8112601/.test(notis) && /redan skannad/.test(notis), 'efter hålltiden visas lugn dubblettnotis');
      assert(await page.locator('#flash').evaluate((el) => el.hidden), 'dubblettnotisen är inte en röd helskärm');
      const flashSyns = await page.locator('#flash.flash-fel').count();
      assert(flashSyns === 0, 'ingen flash-fel vid redan skannad skiva');
      await page.screenshot({ path: path.join(artifacts, 'v26-dubbel-notis.png') });

      await page.waitForTimeout(2600);
      await manuell(page, '802');
      await page.waitForFunction(() => /Aktivt fack 802/.test((document.getElementById('aktiv-fack-pill') || {}).textContent || ''));
      await manuell(page, '8112601');
      await page.waitForSelector('#flash:not([hidden])', { timeout: 2000 });
      const flyttText = await page.locator('#flash').innerText();
      assert(/Dubblett|ligger redan/.test(flyttText), 'skiva i annat fack ger tydligt fel');
      assert(pageErrors.length === 0, 'inga pageerror under dubblettflödet' + (pageErrors.length ? ': ' + pageErrors.join(' | ') : ''));
    });

    await withPage(playwright.chromium, { width: 390, height: 844 }, async (page) => {
      await page.goto(origin + '/', { waitUntil: 'domcontentloaded' });
      await page.click('#hem-skarm [data-auth="login-oppna"]');
      await page.waitForSelector('#auth-overlay .auth-knappar');
      await page.route('http://127.0.0.1:8831/**', async (route) => {
        const req = route.request();
        let data = {};
        try { data = JSON.parse(req.postData() || '{}'); } catch (e) { data = {}; }
        if (data.action === 'login') {
          await new Promise((r) => setTimeout(r, 1800));
        }
        if (data.action === 'startInventering') {
          await new Promise((r) => setTimeout(r, 2500));
        }
        return route.continue();
      });
      for (const siffra of String(mock.adminKod)) {
        await page.click('#auth-overlay [data-siffra="' + siffra + '"]');
      }
      await page.waitForSelector('#auth-progress', { timeout: 800 });
      const progressText = await page.locator('#auth-progress').innerText();
      assert(/Loggar in/.test(progressText), 'inloggningsprogress visar Loggar in… direkt');
      await page.screenshot({ path: path.join(artifacts, 'v26-login-progress.png') });
      await page.waitForFunction(() => {
        const o = document.getElementById('auth-overlay');
        return o && o.hidden;
      }, { timeout: 5000 });
      const t0 = Date.now();
      await page.waitForSelector('#hem-skarm .hem-antal', { timeout: 2000 });
      const hemMs = Date.now() - t0;
      assert(hemMs < 800, 'Hem öppnas utan att vänta på långsam synk (' + hemMs + ' ms)');
      assert(await page.locator('#auth-progress').count() === 0, 'progressbaren försvinner efter lyckad inloggning');
    });

    await withPage(playwright.chromium, { width: 390, height: 844 }, async (page) => {
      await page.goto(origin + '/', { waitUntil: 'domcontentloaded' });
      await page.click('#hem-skarm [data-auth="login-oppna"]');
      await page.route('http://127.0.0.1:8831/**', async (route) => {
        let data = {};
        try { data = JSON.parse(route.request().postData() || '{}'); } catch (e) { data = {}; }
        if (data.action === 'login') await new Promise((r) => setTimeout(r, 900));
        return route.continue();
      });
      for (const siffra of '000000') {
        await page.click('#auth-overlay [data-siffra="' + siffra + '"]');
      }
      await page.waitForSelector('#auth-progress', { timeout: 800 });
      await page.waitForSelector('#auth-overlay .fel', { timeout: 4000 });
      assert(await page.locator('#auth-progress').count() === 0, 'progressbaren försvinner vid fel kod');
      assert(await page.locator('#auth-overlay').evaluate((el) => !el.hidden), 'fel kod lämnar inloggningen öppen');
    });

    await withPage(playwright.webkit, { width: 390, height: 844 }, async (page) => {
      await page.goto(origin + '/', { waitUntil: 'domcontentloaded' });
      await page.click('#hem-skarm [data-auth="login-oppna"]');
      await page.route('http://127.0.0.1:8831/**', async (route) => {
        let data = {};
        try { data = JSON.parse(route.request().postData() || '{}'); } catch (e) { data = {}; }
        if (data.action === 'login') await new Promise((r) => setTimeout(r, 1200));
        return route.continue();
      });
      for (const siffra of String(mock.adminKod)) {
        await page.click('#auth-overlay [data-siffra="' + siffra + '"]');
      }
      await page.waitForSelector('#auth-progress', { timeout: 800 });
      assert(/Loggar in/.test(await page.locator('#auth-progress').innerText()), 'WebKit visar Loggar in…');
      await page.waitForFunction(() => document.getElementById('auth-overlay').hidden, { timeout: 5000 });
      await page.waitForSelector('#hem-skarm');
    });
  } catch (err) {
    failed += 1;
    console.log('FAIL  ' + err.message);
  }

  site.close();
  mock.server.close();
  console.log(passed + ' passed, ' + failed + ' failed');
  process.exit(failed ? 1 : 0);
})();
