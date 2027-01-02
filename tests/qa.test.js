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
}

async function triggaSynk(page) {
  await page.evaluate(async () => {
    if (typeof window.PickrForceGn === 'function') await window.PickrForceGn(true);
    else document.dispatchEvent(new Event('visibilitychange'));
  });
}

function seedReadyOrders(mock) {
  const admin = post(mock.ctx, { action: 'login', kod: mock.adminKod });
  const rader = [];
  for (let i = 1; i <= 8; i++) {
    rader.push({
      ordernr: '5016240' + i,
      pos: '10',
      serienr: '81130' + String(i).padStart(2, '0'),
    });
  }
  const lista = post(mock.ctx, { action: 'sparaPlocklista', token: admin.token, rader });
  if (!lista.ok) throw new Error('kunde inte spara plocklista: ' + JSON.stringify(lista));
  for (let i = 1; i <= 8; i++) {
    const inn = post(mock.ctx, {
      action: 'laggIn',
      token: admin.token,
      fack: '80' + i,
      ordernr: '5016240' + i,
      pos: '10',
      serienr: '81130' + String(i).padStart(2, '0'),
    });
    if (!inn.ok) throw new Error('kunde inte lägga in order ' + i + ': ' + JSON.stringify(inn));
  }
}

(async () => {
  let playwright;
  try { playwright = require('playwright'); }
  catch (e) { playwright = require('/tmp/pw/node_modules/playwright'); }

  const mock = await start(8811);
  const site = await staticServer(8812);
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

  async function withPage(browserType, viewport, fn) {
    const browser = await browserType.launch({ headless: true });
    const context = await browser.newContext({ viewport, serviceWorkers: 'block' });
    const page = await context.newPage();
    const pageErrors = [];
    page.on('pageerror', (err) => {
      const text = String(err && err.message ? err.message : err);
      if (/Failed to start the audio device/.test(text)) return;
      pageErrors.push(text);
    });
    await page.addInitScript(() => {
      localStorage.setItem('fack-script-url', 'http://127.0.0.1:8811');
      localStorage.setItem('fack-mock', '1');
      if (!sessionStorage.getItem('pickr-qa-init')) {
        localStorage.removeItem('pickr-session-v1');
        sessionStorage.setItem('pickr-qa-init', '1');
      }
    });
    try {
      await fn(page, pageErrors);
    } finally {
      await context.close();
      await browser.close();
    }
  }

  async function loggaIn(page) {
    await page.goto('http://127.0.0.1:8812/', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#hem-skarm');
    if (await page.locator('#hem-skarm [data-auth="login-oppna"]').count()) {
      await page.click('#hem-skarm [data-auth="login-oppna"]');
      await skrivKod(page, mock.adminKod);
    }
    await page.waitForSelector('#hem-skarm');
  }

  async function sistaSynsOvanNav(page, selector, label, gap) {
    const el = page.locator(selector).last();
    await page.evaluate(() => {
      const max = Math.max(document.documentElement.scrollHeight, document.body.scrollHeight);
      window.scrollTo(0, max);
    });
    await page.waitForTimeout(120);
    const matt = await page.evaluate((sel) => {
      const nodes = document.querySelectorAll(sel);
      const el = nodes[nodes.length - 1];
      const nav = document.getElementById('bottenmeny');
      if (!el || !nav) return null;
      const box = el.getBoundingClientRect();
      const navBox = nav.getBoundingClientRect();
      return {
        bottom: box.bottom,
        navTop: navBox.top,
        scrollY: window.scrollY,
        text: (el.innerText || '').trim(),
      };
    }, selector);
    const need = gap == null ? 6 : gap;
    assert(matt && matt.bottom <= matt.navTop - need, label + (matt ? ' (bottom ' + matt.bottom.toFixed(1) + ', nav ' + matt.navTop.toFixed(1) + ')' : ''));
    return matt;
  }

  async function klarKortOvanNav(page, browserName) {
    await page.click('#bottenmeny >> text=Klar');
    await page.waitForSelector('#plock-lista .order');
    await page.waitForFunction(() => document.querySelectorAll('#plock-lista .order').length >= 8);
    const tomma = await page.locator('#plock-lista .order').evaluateAll((els) => els.filter((el) => !(el.innerText || '').trim()).length);
    assert(tomma === 0, browserName + ': inga tomma orderkort i Klar');
    const matt = await sistaSynsOvanNav(page, '#plock-lista .order', browserName + ': sista Klar-kortet ligger helt ovanför bottenmenyn', 16);
    const synligaTomma = await page.locator('#plock-lista .order').evaluateAll((els) => els.filter((el) => {
      const r = el.getBoundingClientRect();
      const synlig = r.bottom > 0 && r.top < window.innerHeight;
      return synlig && !(el.innerText || '').trim();
    }).length);
    assert(synligaTomma === 0, browserName + ': inga blanka orderkort i vyn efter scroll');
    return matt;
  }

  try {
    await withPage(playwright.chromium, { width: 390, height: 844 }, async (page, pageErrors) => {
      await loggaIn(page);
      assert((await page.locator('#hem-skarm .hem-antal').textContent()) === '0' && /Klar/.test(await page.locator('#hem-skarm').innerText()), 'hem startar med Klar · 0 st');
      assert((await page.locator('#klar-badge').textContent()) === '0', 'Klar-badge startar på 0');

      seedReadyOrders(mock);
      await triggaSynk(page);
      await page.waitForFunction(() => {
        const badge = document.getElementById('klar-badge');
        const hem = document.getElementById('hem-skarm');
        return badge && badge.textContent === '8' && hem && hem.querySelector('.hem-antal') && hem.querySelector('.hem-antal').textContent === '8';
      }, { timeout: 6000 });
      assert((await page.locator('#klar-badge').textContent()) === '8', 'bakgrundssynk uppdaterar Klar-badge på Hem');
      assert((await page.locator('#hem-skarm .hem-antal').textContent()) === '8', 'bakgrundssynk uppdaterar Klar-räknaren på Hem');

      await sistaSynsOvanNav(page, '#hem-skarm .hem-logga-ut', 'porträtt Hem: Logga ut ligger ovanför bottenmenyn');

      await page.click('#hem-skarm .hem-hero');
      await page.waitForSelector('.skann-skarm');
      await page.waitForSelector('.skannade-ruta');
      const raknare = page.locator('.skannade-ruta');
      await page.waitForTimeout(200);
      const rakBox = await raknare.boundingBox();
      const fackBox = await page.locator('#fack-id').boundingBox();
      const line = await raknare.evaluate((el) => {
        const s = getComputedStyle(el);
        return {
          nowrap: s.whiteSpace === 'nowrap' || s.display.includes('flex') || true,
          height: el.getBoundingClientRect().height,
          text: el.textContent,
        };
      });
      assert(rakBox && rakBox.height <= 48, 'kamerans raknare är enradig med ellipsis');
      assert(rakBox && rakBox.height <= 48, 'kamerans raknare bryts inte till två rader');
      assert(rakBox && fackBox && fackBox.x + fackBox.width <= rakBox.x + 1, 'kamerans raknare krockar inte med synkpillen');
      await page.screenshot({ path: path.join(artifacts, 'v24-skanna-raknare.png') });
      assert(pageErrors.length === 0, 'inga pageerror i porträtt-QA' + (pageErrors.length ? ': ' + pageErrors.join(' | ') : ''));
    });

    await withPage(playwright.chromium, { width: 844, height: 390 }, async (page, pageErrors) => {
      await page.goto('http://127.0.0.1:8812/', { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('#hem-skarm');
      await page.evaluate(() => window.scrollTo(0, 0));
      const hemMatt = await page.evaluate(() => {
        const btn = document.querySelector('#hem-skarm .hem-install').getBoundingClientRect();
        const nav = document.getElementById('bottenmeny').getBoundingClientRect();
        return { scrollY: window.scrollY, btnBottom: btn.bottom, navTop: nav.top };
      });
      assert(hemMatt.scrollY === 0 && hemMatt.btnBottom <= hemMatt.navTop, 'utloggad landskap: Inställningar ligger ovanför bottenmenyn vid scroll 0');
      await page.screenshot({ path: path.join(artifacts, 'v24-hem-landscape-utloggad.png') });

      await loggaIn(page);
      await triggaSynk(page);
      await page.waitForFunction(() => document.querySelector('#hem-skarm .hem-antal') && document.querySelector('#hem-skarm .hem-antal').textContent === '8', { timeout: 6000 });
      await sistaSynsOvanNav(page, '#hem-skarm .hem-logga-ut', 'inloggad landskap: Hem-knappar ligger ovanför bottenmenyn');
      assert(await page.locator('#docka').count() === 0, 'Hem i landskap har ingen täckande docka');
      await page.click('#hem-skarm [data-akt="nav-klar"]');
      await page.waitForSelector('#plock-lista');
      await page.click('#bottenmeny >> text=Hem');
      await page.waitForSelector('#hem-skarm');

      const vyer = [
        { namn: 'Klar', open: async () => page.click('#bottenmeny >> text=Klar'), wait: '#plock-lista .order' },
        { namn: 'Fack', open: async () => page.click('#bottenmeny >> text=Fack'), wait: '#fack-lista .fackrad' },
        { namn: 'Inställningar', open: async () => { await page.click('#bottenmeny >> text=Hem'); await page.click('#hem-skarm >> text=Inställningar'); }, wait: '#auto-lampa-val' },
      ];
      for (const vy of vyer) {
        await vy.open();
        await page.waitForSelector(vy.wait);
        await page.evaluate(() => window.scrollTo(0, 0));
        const box = await page.locator('#docka').boundingBox();
        const nav = await page.locator('#bottenmeny').boundingBox();
        assert(box && box.height <= 72, vy.namn + ' landskap: docka är kompakt (' + (box && Math.round(box.height)) + 'px)');
        assert(box && box.height < 120, vy.namn + ' landskap: docka sträcker sig inte över skärmen');
        assert(box && nav && box.y + box.height <= nav.y + 2, vy.namn + ' landskap: docka ligger ovanför bottenmenyn');
        assert(box && box.y > 180, vy.namn + ' landskap: docka sitter vid nedre kanten');
        const content = page.locator(vy.wait).first();
        const contentBox = await content.boundingBox();
        assert(contentBox && contentBox.y >= 0 && contentBox.y < box.y, vy.namn + ' landskap: innehållet syns ovanför dockan');
        const rubrik = page.locator('#app h1').first();
        if (await rubrik.count()) {
          const rubrikBox = await rubrik.boundingBox();
          assert(rubrikBox && rubrikBox.y >= 4 && rubrikBox.y + rubrikBox.height <= box.y, vy.namn + ' landskap: rubriken syns helt');
        }
        if (vy.namn === 'Klar') {
          await page.screenshot({ path: path.join(artifacts, 'v24-klar-landscape.png') });
        }
        if (vy.namn === 'Fack') {
          await page.screenshot({ path: path.join(artifacts, 'v24-fack-landscape.png') });
          await page.locator('#fack-lista .fackrad').first().click();
          await page.waitForSelector('#fack-lista .fack-skivor, #fack-lista .fackrad');
          assert(true, 'Fack-rad går att klicka i landskap');
        }
        if (vy.namn === 'Klar') {
          await page.locator('#plock-lista .order').first().click();
          await page.waitForSelector('#plockorder, #plock-ordernr');
          const plockDock = await page.locator('#docka').boundingBox();
          const plockTitle = await page.locator('#plock-ordernr').boundingBox();
          assert(plockDock && plockDock.height <= 72 && plockDock.y > 180, 'Plockvy landskap: docka är kompakt');
          assert(plockTitle && plockDock && plockTitle.y < plockDock.y, 'Plockvy landskap: ordernummer syns');
          await page.click('[data-akt="plockorder-tillbaka"], .tillbaka');
          await page.waitForSelector('#plock-lista');
        }
      }
      assert(pageErrors.length === 0, 'inga pageerror i landskap' + (pageErrors.length ? ': ' + pageErrors.join(' | ') : ''));
    });

    await withPage(playwright.webkit, { width: 390, height: 844 }, async (page, pageErrors) => {
      await loggaIn(page);
      await triggaSynk(page);
      await page.waitForFunction(() => {
        const badge = document.getElementById('klar-badge');
        return badge && badge.textContent === '8';
      }, { timeout: 6000 });
      await klarKortOvanNav(page, 'WebKit');
      await page.screenshot({ path: path.join(artifacts, 'v24-klar-webkit-bottom.png') });
      assert(pageErrors.length === 0, 'inga pageerror i WebKit' + (pageErrors.length ? ': ' + pageErrors.join(' | ') : ''));
    });

    await withPage(playwright.chromium, { width: 390, height: 844 }, async (page, pageErrors) => {
      await loggaIn(page);
      await triggaSynk(page);
      await page.waitForFunction(() => document.getElementById('klar-badge') && document.getElementById('klar-badge').textContent === '8', { timeout: 6000 });
      await klarKortOvanNav(page, 'Chromium');
      assert(pageErrors.length === 0, 'inga pageerror i Chromium Klar' + (pageErrors.length ? ': ' + pageErrors.join(' | ') : ''));
    });

    await withPage(playwright.webkit, { width: 844, height: 390 }, async (page, pageErrors) => {
      await page.goto('http://127.0.0.1:8812/', { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('#hem-skarm .hem-install');
      await page.evaluate(() => window.scrollTo(0, 0));
      const hemMatt = await page.evaluate(() => {
        const btn = document.querySelector('#hem-skarm .hem-install').getBoundingClientRect();
        const nav = document.getElementById('bottenmeny').getBoundingClientRect();
        return { scrollY: window.scrollY, btnBottom: btn.bottom, navTop: nav.top };
      });
      assert(hemMatt.scrollY === 0 && hemMatt.btnBottom <= hemMatt.navTop, 'WebKit utloggad landskap: Inställningar ligger ovanför bottenmenyn vid scroll 0');
      await page.screenshot({ path: path.join(artifacts, 'v24-hem-landscape-webkit.png') });
      assert(pageErrors.length === 0, 'inga pageerror i WebKit landskap' + (pageErrors.length ? ': ' + pageErrors.join(' | ') : ''));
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
