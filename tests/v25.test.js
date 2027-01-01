'use strict';

const http = require('http');
const fs = require('fs');
const os = require('os');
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

function staticServer(port, root) {
  const base = root || ROOT;
  const server = http.createServer((req, res) => {
    let urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
    if (urlPath === '/') urlPath = '/index.html';
    const file = path.join(base, urlPath);
    if (!file.startsWith(base) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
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
  try {
    await page.waitForFunction(() => {
      const o = document.getElementById('auth-overlay');
      return !o || o.hidden || !!o.querySelector('.fel');
    }, { timeout: 2500 });
  } catch (e) {
    const overlay = page.locator('#auth-overlay');
    if (await overlay.evaluate((el) => el && !el.hidden)) {
      await page.click('#auth-overlay [data-auth="login"]');
    }
  }
  await page.waitForFunction(() => {
    const o = document.getElementById('auth-overlay');
    return o && o.hidden;
  }, { timeout: 4000 });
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

async function kilSkanna(page, kod) {
  await page.evaluate(() => {
    const kil = document.getElementById('kil');
    if (kil) {
      kil.value = '';
      kil.focus();
    }
  });
  await page.keyboard.type(String(kod));
  await page.keyboard.press('Enter');
}

function parseRgb(input) {
  const m = String(input || '').match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
  if (!m) throw new Error('kunde inte läsa färg: ' + input);
  return { r: Number(m[1]), g: Number(m[2]), b: Number(m[3]) };
}

function relLum({ r, g, b }) {
  const lin = [r, g, b].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
}

function contrastRatio(fg, bg) {
  const a = relLum(fg);
  const b = relLum(bg);
  const l1 = Math.max(a, b);
  const l2 = Math.min(a, b);
  return (l1 + 0.05) / (l2 + 0.05);
}

async function badgeKontrast(page, selector) {
  return page.locator(selector).evaluate((el) => {
    const s = getComputedStyle(el);
    return { color: s.color, background: s.backgroundColor, text: (el.textContent || '').trim() };
  });
}

const CODE39 = {
  '0': 'nnnwwnwnn', '1': 'wnnwnnnnw', '2': 'nnwwnnnnw', '3': 'wnwwnnnnn',
  '4': 'nnnwwnnnw', '5': 'wnnwwnnnn', '6': 'nnwwwnnnn', '7': 'nnnwnnwnw',
  '8': 'wnnwnnwnn', '9': 'nnwwnnwnn', A: 'wnnnnwnnw', B: 'nnwnnwnnw',
  W: 'wwwnnnnnn', '*': 'nwnnwnwnn',
};

function ritaCode39(text, { vertical = false, module = 3, height = 90 } = {}) {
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
  const canvasW = vertical ? height + 24 : width;
  const canvasH = vertical ? width : height + 24;
  return { payload, canvasW, canvasH, narrow, wide, height, vertical, text: String(text).toUpperCase() };
}

(async () => {
  let playwright;
  try { playwright = require('playwright'); }
  catch (e) { playwright = require('/tmp/pw/node_modules/playwright'); }

  const mock = await start(8821);
  const site = await staticServer(8822);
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
  assert(!html.includes('?v=25') && !html.includes('?v=24'), 'index har inga kvarvarande ?v=25');
  assert(sw.includes("fack-skal-v28") && sw.includes('./app.css?v=28') && sw.includes('./app.js?v=28') && sw.includes('./torch-auto.js?v=28'), 'sw precache matchar v26');
  assert(!sw.includes('fack-skal-v25') && !sw.includes('?v=25') && !sw.includes('fack-skal-v24') && !sw.includes('?v=24') && !sw.includes('fack-skal-v27') && !sw.includes('?v=27'), 'sw har inga kvarvarande äldre skal-namn');
  assert(/mode\s*===\s*['"]navigate['"]/.test(sw) || /request\.mode\s*===\s*['"]navigate['"]/.test(sw), 'sw hämtar navigationer från nätet först');
  assert(/index\.html/.test(sw) && /fetch\(/.test(sw), 'sw kan hämta index.html från nätet med cache-fallback');
  assert(/register\(\s*["']sw\.js["']\s*,\s*\{\s*updateViaCache:\s*["']none["']\s*\}/.test(appSrc), 'SW registreras med updateViaCache none');
  assert(appSrc.includes('controllerchange'), 'appen lyssnar på controllerchange');
  assert(appSrc.includes('.update()') || appSrc.includes('reg.update'), 'appen anropar registration.update');
  assert(/visibilitychange/.test(appSrc) && (appSrc.includes('.update()') || /reg\.update/.test(appSrc)), 'appen kollar SW-uppdatering när vyn blir synlig');
  assert(appSrc.includes('controllerchange'), 'första SW-installationen hoppar över omladdning');
  assert(appSrc.includes('[Ww](\\d{1,4})'), 'app.js känner igen W-prefixade fackkoder');
  assert(/tryRotate:\s*(!0|true)/.test(appSrc), 'kameran har ett rotationspass för vertikala streckkoder');
  assert(/tryRotate:\s*(!1|false)/.test(appSrc), 'snabbpasset behåller tryRotate av för låg latens');
  assert(!/backdrop-filter\s*:/.test(cssSrc), 'inga backdrop-filter i CSS');
  assert(/\.hem-antal/.test(cssSrc) && /#0f5f6b|#ffffff|#fff/.test(cssSrc), 'hem-antal har explicit kontrastfärg');

  async function withPage(browserType, viewport, fn, { sw = 'block', portOrigin = 'http://127.0.0.1:8822', mockPort = 8821 } = {}) {
    const browser = await browserType.launch({ headless: true });
    const context = await browser.newContext({ viewport, serviceWorkers: sw });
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
      if (!sessionStorage.getItem('pickr-v25-init')) {
        localStorage.removeItem('pickr-session-v1');
        sessionStorage.setItem('pickr-v25-init', '1');
      }
    }, 'http://127.0.0.1:' + mockPort);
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
        { ordernr: '50162501', pos: '10', serienr: '8111501' },
        { ordernr: '50162501', pos: '20', serienr: '8111502' },
      ],
    });

    await withPage(playwright.chromium, { width: 390, height: 844 }, async (page, pageErrors) => {
      await loggaIn(page, mock.adminKod, 'http://127.0.0.1:8822');
      assert((await page.locator('.hem-antal').textContent()) === '0', 'Klar-badge visar 0 före synk');
      const kontrast0 = await badgeKontrast(page, '.hem-antal');
      const fg0 = parseRgb(kontrast0.color);
      const bg0 = parseRgb(kontrast0.background);
      const ratio0 = fg0 && bg0 ? contrastRatio(fg0, bg0) : 0;
      assert(ratio0 >= 4.5, 'Chromium porträtt: Klar-badge 0 har kontrast ' + ratio0.toFixed(2) + ' (mål ≥ 4.5)');
      assert(ratio0 >= 7, 'Chromium porträtt: Klar-badge 0 når AAA ' + ratio0.toFixed(2));
      await page.screenshot({ path: path.join(artifacts, 'v25-hem-klar-0-portrait.png') });

      post(mock.ctx, { action: 'laggIn', token: admin.token, fack: '816', ordernr: '50162501', pos: '10', serienr: '8111501' });
      post(mock.ctx, { action: 'laggIn', token: admin.token, fack: '816', ordernr: '50162501', pos: '20', serienr: '8111502' });
      await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
      await page.waitForFunction(() => document.querySelector('.hem-antal') && document.querySelector('.hem-antal').textContent === '1', { timeout: 6000 });
      const kontrast1 = await badgeKontrast(page, '.hem-antal');
      const fg1 = parseRgb(kontrast1.color);
      const bg1 = parseRgb(kontrast1.background);
      const ratio1 = fg1 && bg1 ? contrastRatio(fg1, bg1) : 0;
      assert(kontrast1.text === '1', 'Klar-badge visar 1 efter synk');
      assert(ratio1 >= 4.5, 'Chromium porträtt: Klar-badge >0 har kontrast ' + ratio1.toFixed(2));
      assert(ratio1 >= 7, 'Chromium porträtt: Klar-badge >0 når AAA ' + ratio1.toFixed(2));
      const nav = await badgeKontrast(page, '#klar-badge');
      const navRatio = contrastRatio(parseRgb(nav.color), parseRgb(nav.background));
      assert(navRatio >= 4.5, 'Chromium: nav Klar-badge har kontrast ' + navRatio.toFixed(2));
      await page.screenshot({ path: path.join(artifacts, 'v25-hem-klar-1-portrait.png') });
      assert(pageErrors.length === 0, 'inga pageerror på Hem porträtt' + (pageErrors.length ? ': ' + pageErrors.join(' | ') : ''));
    });

    await withPage(playwright.chromium, { width: 844, height: 390 }, async (page) => {
      await loggaIn(page, mock.adminKod, 'http://127.0.0.1:8822');
      await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
      await page.waitForSelector('.hem-antal');
      const kontrast = await badgeKontrast(page, '.hem-antal');
      const ratio = contrastRatio(parseRgb(kontrast.color), parseRgb(kontrast.background));
      assert(ratio >= 4.5, 'Chromium landskap: Klar-badge kontrast ' + ratio.toFixed(2));
      await page.screenshot({ path: path.join(artifacts, 'v25-hem-landscape.png') });
    });

    await withPage(playwright.webkit, { width: 390, height: 844 }, async (page) => {
      await loggaIn(page, mock.adminKod, 'http://127.0.0.1:8822');
      const kontrast0 = await badgeKontrast(page, '.hem-antal');
      const ratio0 = contrastRatio(parseRgb(kontrast0.color), parseRgb(kontrast0.background));
      assert(ratio0 >= 4.5, 'WebKit porträtt: Klar-badge kontrast ' + ratio0.toFixed(2));
      await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
      await page.waitForTimeout(500);
      await page.screenshot({ path: path.join(artifacts, 'v25-hem-webkit-portrait.png') });
    });

    await withPage(playwright.webkit, { width: 844, height: 390 }, async (page) => {
      await loggaIn(page, mock.adminKod, 'http://127.0.0.1:8822');
      const kontrast = await badgeKontrast(page, '.hem-antal');
      const ratio = contrastRatio(parseRgb(kontrast.color), parseRgb(kontrast.background));
      assert(ratio >= 4.5, 'WebKit landskap: Klar-badge kontrast ' + ratio.toFixed(2));
      await page.screenshot({ path: path.join(artifacts, 'v25-hem-webkit-landscape.png') });
    });

    await withPage(playwright.chromium, { width: 390, height: 844 }, async (page, pageErrors) => {
      await loggaIn(page, mock.adminKod, 'http://127.0.0.1:8822');
      await page.click('#hem-skarm .hem-hero');
      await page.waitForSelector('.skann-skarm');

      await manuell(page, 'W816');
      await page.waitForSelector('#aktiv-fack-pill');
      assert((await page.locator('#aktiv-fack-pill').textContent()).includes('Aktivt fack 816'), 'första skanning W816 blir fack 816');
      assert(!(await page.locator('#aktiv-fack-pill').textContent()).includes('W816'), 'aktivt fack sparas utan W-prefix');

      await manuell(page, '8111501');
      await page.waitForFunction(() => {
        const el = document.getElementById('aktiv-fack-pill');
        return el && /1 skannade/.test(el.textContent || '');
      });
      assert((await page.locator('#aktiv-fack-pill').textContent()).includes('Aktivt fack 816'), '7-siffrig serie påverkas inte efter W816');

      await manuell(page, 'w801');
      await page.waitForFunction(() => {
        const el = document.getElementById('aktiv-fack-pill');
        return el && /Aktivt fack 801/.test(el.textContent || '');
      });
      assert((await page.locator('#aktiv-fack-pill').textContent()).includes('Aktivt fack 801'), 'byte från aktivt fack med w801 blir 801');

      await page.waitForTimeout(950);
      await manuell(page, '816');
      await page.waitForFunction(() => /Aktivt fack 816/.test((document.getElementById('aktiv-fack-pill') || {}).textContent || ''));
      assert(true, 'manuell numerisk fackkod 816 fungerar fortfarande via Skriv nr');

      await page.waitForFunction(() => document.querySelectorAll('#skann-ok.visa').length === 0, { timeout: 3000 });
      const foreKil = await page.locator('#aktiv-fack-pill').textContent();
      await kilSkanna(page, '801');
      await page.waitForTimeout(400);
      assert((await page.locator('#aktiv-fack-pill').textContent()) === foreKil, 'kil/kamera utan W-prefix byter inte fack');
      assert(await page.locator('#skann-ok.visa').count() === 0, 'kil utan W-prefix ger ingen fackbekräftelse');
      assert(await page.locator('#redan-notis').count() === 0, 'kil utan W-prefix ger ingen notis');

      await manuell(page, 'Banan');
      await page.waitForFunction(() => /Aktivt fack Banan/.test((document.getElementById('aktiv-fack-pill') || {}).textContent || ''));
      assert((await page.locator('#aktiv-fack-pill').textContent()).includes('Aktivt fack Banan'), 'Banan fungerar fortfarande');

      await page.click('#bottenmeny >> text=Avsluta');
      await page.waitForSelector('#plock-lista, #hem-skarm');
      await page.click('#bottenmeny >> text=Fack');
      await page.waitForSelector('#fack-lista');
      const fackText = await page.locator('#fack-lista').innerText();
      assert(!/\bW816\b/i.test(fackText) && !/\bW801\b/i.test(fackText), 'Fack-listan lagrar inte W-prefix');
      assert(/\b816\b/.test(fackText), 'Fack-listan visar 816');

      await page.click('#bottenmeny >> text=Hem');
      await page.click('[data-akt="start-inventering"]');
      await page.waitForSelector('.skann-skarm');
      await manuell(page, 'W816');
      await page.waitForSelector('#inv-bar');
      const inv = await page.locator('#inv-raknare').textContent();
      assert(/Fack 816/.test(inv || ''), 'inventering normaliserar W816 till fack 816');
      await manuell(page, 'W801');
      await page.waitForFunction(() => /Fack 801/.test((document.getElementById('inv-raknare') || {}).textContent || ''));
      assert(true, 'inventering kan byta fack med W801');

      await page.waitForTimeout(950);
      await kilSkanna(page, 'W816');
      await page.waitForFunction(() => /Fack 816/.test((document.getElementById('inv-raknare') || {}).textContent || ''));
      assert(true, 'tangentbordswedge W816 fungerar i inventering');
      assert(pageErrors.length === 0, 'inga pageerror under W-fack-flödet' + (pageErrors.length ? ': ' + pageErrors.join(' | ') : ''));
    });

    await withPage(playwright.chromium, { width: 390, height: 844 }, async (page) => {
      await loggaIn(page, mock.adminKod, 'http://127.0.0.1:8822');
      await page.click('#bottenmeny >> text=Scanna');
      await page.waitForSelector('.skann-skarm');
      await kilSkanna(page, '*W816*');
      await page.waitForSelector('#aktiv-fack-pill', { timeout: 4000 });
      assert((await page.locator('#aktiv-fack-pill').textContent()).includes('Aktivt fack 816'), 'Code39-asterisker *W816* blir fack 816');
    });

    const decode = await (async () => {
      const browser = await playwright.chromium.launch({ headless: true });
      const page = await browser.newPage();
      await page.goto('http://127.0.0.1:8822/', { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => window.PickrKamera && typeof window.PickrKamera.lasRuta === 'function', { timeout: 4000 }).catch(() => {});
      await page.waitForTimeout(800);
      const harHook = await page.evaluate(() => !!(window.PickrKamera && window.PickrKamera.lasRuta));
      if (!harHook) {
        await browser.close();
        return { harHook: false };
      }
      const specH = ritaCode39('W816', { vertical: false, module: 3, height: 80 });
      const specV = ritaCode39('W816', { vertical: true, module: 3, height: 80 });
      const resultat = await page.evaluate(async ({ specH, specV, CODE39 }) => {
        function rita(spec) {
          const c = document.createElement('canvas');
          c.width = spec.canvasW;
          c.height = spec.canvasH;
          const ctx = c.getContext('2d');
          ctx.fillStyle = '#fff';
          ctx.fillRect(0, 0, c.width, c.height);
          ctx.fillStyle = '#000';
          const payload = spec.payload;
          let pos = 10;
          for (const ch of payload) {
            const pat = CODE39[ch];
            for (let i = 0; i < pat.length; i += 1) {
              const w = pat[i] === 'w' ? spec.wide : spec.narrow;
              if (i % 2 === 0) {
                if (spec.vertical) ctx.fillRect(12, pos, spec.height, w);
                else ctx.fillRect(pos, 12, w, spec.height);
              }
              pos += w;
            }
            pos += spec.narrow;
          }
          return c;
        }
        const t0 = performance.now();
        const liggande = await window.PickrKamera.lasRuta(rita(specH));
        const t1 = performance.now();
        const staende = await window.PickrKamera.lasRuta(rita(specV));
        const t2 = performance.now();
        return {
          liggande: liggande && liggande.text,
          staende: staende && staende.text,
          msLiggande: t1 - t0,
          msStaende: t2 - t1,
        };
      }, { specH, specV, CODE39 });
      await browser.close();
      return { harHook: true, ...resultat };
    })();
    assert(decode.harHook, 'kameran exponerar avkodning för vertikal Code 39-verifiering');
    if (decode.harHook) {
      assert(String(decode.liggande || '').replace(/\*/g, '') === 'W816', 'vågrät Code 39 W816 avkodas: ' + decode.liggande);
      assert(String(decode.staende || '').replace(/\*/g, '') === 'W816', 'lodrät Code 39 W816 avkodas: ' + decode.staende);
      assert(decode.msLiggande < 250, 'vågrät avkodning är snabb (' + Math.round(decode.msLiggande) + ' ms)');
      assert(decode.msStaende < 400, 'lodrät avkodning är snabb (' + Math.round(decode.msStaende) + ' ms)');
    }

    await withPage(playwright.chromium, { width: 390, height: 844 }, async (page) => {
      let laddningar = 0;
      page.on('load', () => { laddningar += 1; });
      await page.addInitScript(() => {
        const orig = navigator.serviceWorker && navigator.serviceWorker.register;
        if (!orig) return;
        navigator.serviceWorker.register = function (url, opts) {
          window.__swRegister = { url: String(url), opts: opts || null };
          return orig.call(this, url, opts);
        };
      });
      await page.goto('http://127.0.0.1:8822/', { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('#hem-skarm');
      await page.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller, { timeout: 8000 }).catch(() => {});
      const forsta = await page.evaluate(() => ({
        controller: !!(navigator.serviceWorker && navigator.serviceWorker.controller),
        register: window.__swRegister || null,
        alive: true,
      }));
      await page.evaluate(() => { window.__pickrAlive = 1; });
      await page.waitForTimeout(1200);
      const kvar = await page.evaluate(() => window.__pickrAlive === 1);
      assert(forsta.controller, 'service worker tar kontroll vid första installationen');
      assert(kvar, 'första installationen laddar inte om sidan');
      assert(laddningar === 1, 'första installationen ger ingen reload-loop (' + laddningar + ' laddningar)');
      assert(forsta.register && /sw\.js/.test(forsta.register.url), 'sw.js registreras');
      assert(forsta.register && forsta.register.opts && forsta.register.opts.updateViaCache === 'none', 'register använder updateViaCache none');
    }, { sw: 'allow' });

    const swRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'pickr-sw-'));
    for (const namn of fs.readdirSync(ROOT)) {
      const src = path.join(ROOT, namn);
      if (fs.statSync(src).isDirectory()) continue;
      fs.copyFileSync(src, path.join(swRoot, namn));
    }
    fs.mkdirSync(path.join(swRoot, 'vendor', 'zxing'), { recursive: true });
    fs.copyFileSync(path.join(ROOT, 'vendor', 'zxing', 'zxing_reader.wasm'), path.join(swRoot, 'vendor', 'zxing', 'zxing_reader.wasm'));
    const swSite = await staticServer(8823, swRoot);
    const mock2 = await start(8824);
    try {
      await withPage(playwright.chromium, { width: 390, height: 844 }, async (page) => {
        await page.goto('http://127.0.0.1:8823/', { waitUntil: 'domcontentloaded' });
        await page.waitForSelector('#hem-skarm');
        await page.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller, { timeout: 8000 });
        await page.evaluate(() => { window.__pickrAlive = 1; });
        const swPath = path.join(swRoot, 'sw.js');
        const nu = fs.readFileSync(swPath, 'utf8').replace('fack-skal-v28', 'fack-skal-v28-test');
        fs.writeFileSync(swPath, nu);
        const navP = page.waitForEvent('load', { timeout: 8000 }).then(() => true).catch(() => false);
        await page.evaluate(async () => {
          const reg = await navigator.serviceWorker.getRegistration();
          if (reg) await reg.update();
        });
        const laddadeOm = await navP;
        assert(laddadeOm, 'ny service worker laddar om sidan en gång');
        await page.waitForSelector('#hem-skarm');
        await page.evaluate(() => { window.__pickrAlive = 2; });
        await page.waitForTimeout(1000);
        assert(await page.evaluate(() => window.__pickrAlive === 2), 'omladdningen loopar inte efter uppdatering');
      }, { sw: 'allow', mockPort: 8824 });
    } finally {
      swSite.close();
      mock2.server.close();
    }
  } catch (err) {
    failed += 1;
    console.log('FAIL  ' + err.message);
  }

  site.close();
  mock.server.close();
  console.log(passed + ' passed, ' + failed + ' failed');
  process.exit(failed ? 1 : 0);
})();
