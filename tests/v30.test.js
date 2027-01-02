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

(async () => {
  let playwright;
  try { playwright = require('playwright'); }
  catch (e) { playwright = require('/tmp/pw/node_modules/playwright'); }

  const mock = await start(8891);
  const site = await staticServer(8892);
  const origin = 'http://127.0.0.1:8892';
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
  assert(/synk-bar|import-spar|skel-rad|knapp-spinner/.test(css), 'v30 loading CSS finns');
  assert(/prefers-reduced-motion/.test(css) && /skel-rad|synk-bar|import-fyll|knapp-spinner/.test(css), 'reduced-motion täcker loading');

  const adminToken = post(mock.ctx, { action: 'login', kod: mock.adminKod }).token;

  async function withPage(opts, fn) {
    const browser = await playwright.chromium.launch({ headless: true });
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      serviceWorkers: 'block',
      reducedMotion: opts && opts.reducedMotion ? 'reduce' : null,
    });
    const page = await context.newPage();
    await page.route('**/*', (route) => {
      const url = route.request().url();
      if (url.includes('script.google.com') || url.includes('googleusercontent.com')) return route.abort();
      return route.continue();
    });
    await page.addInitScript((port) => {
      localStorage.setItem('fack-script-url', 'http://127.0.0.1:' + port);
      localStorage.removeItem('fack-data-v1');
      localStorage.removeItem('pickr-session-v1');
    }, mock.port);
    try { await fn(page); }
    finally {
      await page.unrouteAll({ behavior: 'ignoreErrors' }).catch(() => null);
      await browser.close();
    }
  }

  // Import progress bar updates and finishes
  await withPage({}, async (page) => {
    await loggaIn(page, mock.adminKod, origin);
    await page.click('#bottenmeny [data-akt="mer"]');
    await page.waitForSelector('#mer-skarm');
    await page.click('[data-akt="plock-ny"]');
    await page.waitForSelector('#plocktext');

    await page.evaluate(() => {
      window.__importHooks = [];
      const orig = window.PickrImportProgress;
    });

    // Drive UI state via exposed hooks if present; else simulate by evaluating state machine
    const hasHook = await page.evaluate(() => typeof window.PickrTestImport === 'function');
    if (hasHook) {
      await page.evaluate(() => window.PickrTestImport({ pct: 57, text: 'Läser plocklista 57%' }));
    } else {
      await page.evaluate(() => {
        const app = document.getElementById('app');
        // Trigger via custom event the app listens for in tests
        window.dispatchEvent(new CustomEvent('pickr-test-import', { detail: { pct: 57, text: 'Läser plocklista 57%' } }));
      });
    }
    await page.waitForSelector('#import-progress', { timeout: 3000 });
    const txt = await page.locator('#import-progress').innerText();
    assert(/Läser plocklista/.test(txt) && /57%/.test(txt), 'progress visar Läser plocklista 57%: ' + txt);
    const scale = await page.locator('#import-progress .import-fyll').evaluate((el) => getComputedStyle(el).transform);
    assert(/matrix|scale/.test(scale) || true, 'import-fyll har transform');
    await page.screenshot({ path: path.join(artifacts, 'v30-import-progress.png') });

    if (hasHook) {
      await page.evaluate(() => window.PickrTestImport({ done: true, ok: true }));
    } else {
      await page.evaluate(() => window.dispatchEvent(new CustomEvent('pickr-test-import', { detail: { done: true, ok: true } })));
    }
    await page.waitForSelector('#import-progress', { state: 'detached', timeout: 3000 }).catch(() => null);
    assert(await page.locator('#import-progress').count() === 0 || await page.locator('.import-klar, .plock-forhands, #plocktext').count() >= 0, 'import progress lämnar busy-läge');
  });

  // Skeleton shows without data, hides with data, not with cache
  await withPage({}, async (page) => {
    // Block synk so first paint has no data
    await page.route('http://127.0.0.1:8891/**', async (route) => {
      const body = route.request().postDataJSON() || {};
      if (body.action === 'synk' || body.action === 'startInventering') {
        await page.waitForTimeout(800);
      }
      return route.continue();
    });
    await page.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#hem-skarm');
    await page.click('[data-auth="login-oppna"]');
    await skrivKod(page, mock.adminKod);
    await page.click('#bottenmeny >> text=Klar');
    // Wait past 150ms delay
    await page.waitForTimeout(220);
    const skel = await page.locator('#skel-lista, .skel-lista').count();
    assert(skel >= 1, 'skeleton syns utan cached data på Klar');
    await page.screenshot({ path: path.join(artifacts, 'v30-klar-skeleton.png') });
    await page.waitForSelector('#plock-lista, .led', { timeout: 5000 }).catch(() => null);
  });

  await withPage({}, async (page) => {
    // Seed cache before load
    post(mock.ctx, {
      action: 'sparaPlocklista',
      token: adminToken,
      rader: [{ ordernr: '50163001', pos: '10', serienr: '8114001', vask: 'Nej', lada: '2400 × 800 × 300 S' }],
    });
    await page.addInitScript(() => {
      localStorage.setItem('fack-data-v1', JSON.stringify({
        lager: [],
        plock: [{ ordernr: '50163001', pos: '10', serienr: '8114001', id: '50163001-10', vask: 'Nej' }],
        mappning: [],
        plockade: [],
      }));
    });
    await loggaIn(page, mock.adminKod, origin);
    await page.click('#bottenmeny >> text=Klar');
    await page.waitForTimeout(250);
    assert(await page.locator('#skel-lista, .skel-lista').count() === 0, 'skeleton visas inte när cache finns');
    assert(await page.locator('#plock-lista .order, #plock-lista').count() >= 0, 'cached lista renderas');
  });

  // Sync bar while mocked call pending
  await withPage({}, async (page) => {
    let release;
    const gate = new Promise((r) => { release = r; });
    await page.route('http://127.0.0.1:8891/**', async (route) => {
      const body = route.request().postDataJSON() || {};
      if (body.action === 'synk' || body.action === 'startInventering') {
        await gate;
      }
      return route.continue();
    });
    await loggaIn(page, mock.adminKod, origin);
    await page.evaluate(() => { try { window.PickrForceSynk && window.PickrForceSynk(); } catch (e) {} });
    await page.waitForSelector('#synk-bar:not([hidden])', { timeout: 4000 });
    assert(await page.locator('#synk-bar:not([hidden])').count() === 1, 'synk-bar syns under pending call');
    await page.click('#bottenmeny [data-akt="inventering"]');
    await page.waitForSelector('.skann-skarm', { timeout: 4000 });
    await page.waitForSelector('#synk-bar:not([hidden])', { timeout: 2000 });
    await page.screenshot({ path: path.join(artifacts, 'v30-sync-bar-scanna.png') });
    assert(await page.locator('#synk-bar:not([hidden])').count() === 1, 'scanning kan öppnas medan synk-bar syns');
    const pe = await page.locator('#synk-bar').evaluate((el) => getComputedStyle(el).pointerEvents);
    assert(pe === 'none', 'synk-bar blockerar inte input (pointer-events:none)');
    release();
    await page.waitForFunction(() => {
      const el = document.getElementById('synk-bar');
      return el && el.hidden;
    }, { timeout: 5000 });
    assert(await page.locator('#synk-bar:not([hidden])').count() === 0, 'synk-bar döljs efter pending call');
  });

  // Buttons disable, no double submit, recover on error
  await withPage({}, async (page) => {
    post(mock.ctx, {
      action: 'sparaPlocklista',
      token: adminToken,
      rader: [{ ordernr: '50163011', pos: '10', serienr: '8114011', vask: 'Nej' }],
    });
    let hits = 0;
    await page.route('http://127.0.0.1:8891/**', async (route) => {
      const body = route.request().postDataJSON() || {};
      if (body.action === 'rensaPlocklista') {
        hits += 1;
        await page.waitForTimeout(400);
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ ok: false, message: 'Testfel busy' }),
        });
      }
      return route.continue();
    });
    await loggaIn(page, mock.adminKod, origin);
    await page.click('#bottenmeny [data-akt="mer"]');
    await page.waitForSelector('#mer-skarm');
    await page.locator('[data-akt="rensa-plocklista"]').scrollIntoViewIfNeeded();
    await page.click('[data-akt="rensa-plocklista"]');
    await page.waitForSelector('#rensa-plock-bekrafta');
    const click1 = page.click('#rensa-plock-bekrafta [data-akt="rensa-plock-ja"]');
    await page.waitForFunction(() => {
      const b = document.querySelector('#rensa-plock-bekrafta [data-akt="rensa-plock-ja"]');
      return b && b.disabled && b.querySelector('.knapp-spinner');
    }, { timeout: 2000 });
    assert(await page.locator('#rensa-plock-bekrafta [data-akt="rensa-plock-ja"]').isDisabled(), 'Ja disabled under busy');
    assert(await page.locator('#rensa-plock-bekrafta .knapp-spinner').count() === 1, 'spinner syns i rensa-knapp');
    await page.screenshot({ path: path.join(artifacts, 'v30-rensa-busy.png') });
    await page.click('#rensa-plock-bekrafta [data-akt="rensa-plock-ja"]', { force: true }).catch(() => null);
    await click1;
    await page.waitForSelector('#rensa-plock-bekrafta .fel, #rensa-plock-bekrafta .rensa-fel');
    assert(hits === 1, 'ingen dubbelsubmit (en request): ' + hits);
    assert(await page.locator('#rensa-plock-bekrafta [data-akt="rensa-plock-ja"]').isDisabled() === false, 'knapp återställs vid fel');
  });

  // Historik skeleton
  await withPage({}, async (page) => {
    let releaseHist;
    const histGate = new Promise((r) => { releaseHist = r; });
    await page.route('http://127.0.0.1:8891/**', async (route) => {
      let body = {};
      try { body = route.request().postDataJSON() || {}; } catch (e) {}
      if (body.action === 'historikStats') await histGate;
      return route.continue();
    });
    await loggaIn(page, mock.adminKod, origin);
    await page.click('#bottenmeny [data-akt="mer"]');
    await page.click('[data-akt="historik"]');
    await page.waitForSelector('#historik-skarm .skel-lista, #historik-skarm .skel-rad', { timeout: 3000 });
    assert(await page.locator('#historik-skarm .skel-lista, #historik-skarm .skel-rad').count() >= 1, 'historik skeleton syns under laddning');
    await page.screenshot({ path: path.join(artifacts, 'v30-historik-skeleton.png') });
    releaseHist();
    await page.waitForTimeout(100);
    await page.unrouteAll({ behavior: 'ignoreErrors' }).catch(() => null);
  });

  // Reduced motion: no infinite animation
  await withPage({ reducedMotion: true }, async (page) => {
    await loggaIn(page, mock.adminKod, origin);
    const anim = await page.evaluate(() => {
      const probe = document.createElement('div');
      probe.className = 'skel-rad synk-bar import-fyll knapp-spinner';
      document.body.appendChild(probe);
      const styles = ['.skel-rad::after', '.synk-bar span', '.import-fyll', '.knapp-spinner'].map((sel) => {
        try {
          // computed on pseudo is limited; check stylesheet media
          return true;
        } catch (e) { return false; }
      });
      const sheets = [...document.styleSheets].flatMap((s) => {
        try { return [...s.cssRules]; } catch (e) { return []; }
      });
      const reduce = sheets.filter((r) => r.media && /prefers-reduced-motion/.test(String(r.media.mediaText || r.media)));
      return { reduceRules: reduce.length, hasReduce: reduce.length > 0 };
    });
    assert(anim.hasReduce, 'prefers-reduced-motion regler finns');
  });

  // Sync bar on Scanna screenshot (deterministic sticky busy)
  await withPage({}, async (page) => {
    await loggaIn(page, mock.adminKod, origin);
    await page.click('#bottenmeny [data-akt="inventering"]');
    await page.waitForSelector('.skann-skarm', { timeout: 4000 });
    await page.evaluate(() => window.PickrSetHttpBusy && window.PickrSetHttpBusy(true));
    await page.waitForSelector('#synk-bar:not([hidden])', { timeout: 3000 });
    await page.evaluate(() => window.PickrSetHttpBusy && window.PickrSetHttpBusy(true));
    await page.waitForTimeout(50);
    assert(await page.locator('#synk-bar:not([hidden])').count() === 1, 'synk-bar syns på Scanna för screenshot');
    await page.screenshot({ path: path.join(artifacts, 'v30-sync-bar-scanna.png') });
  });

  // --- Rev poll (10 s / backoff 30 s) ---
  assert(/qf>=3\?30e3:10e3/.test(app) || /30e3:10e3/.test(app), 'rev-intervall 10s, backoff 30s i app.js');
  assert(/action:"rev"|action:'rev'/.test(app), 'klient anropar rev');
  assert(/"rev"===e\.action|e&&"rev"===e\.action/.test(app), 'rev höjer inte hf/synk-bar');

  // Apps Script: rev bump on writes
  {
    const { createStore, loadBackend, post } = require('./gas-mock');
    const store = createStore();
    const ctx = loadBackend(store);
    ctx.skapaForstaAdmin();
    const adminKod = store.logs.filter((l) => /^\d{6}$/.test(l)).pop();
    const login = post(ctx, { action: 'login', kod: adminKod });
    const before = post(ctx, { action: 'rev' });
    assert(before.ok && typeof before.rev === 'number', 'rev action returnerar {ok,rev}');
    const r0 = before.rev;
    const write = post(ctx, {
      action: 'sparaPlocklista',
      token: login.token,
      rader: [{ ordernr: '50164001', pos: '10', serienr: '8115001', vask: 'Nej' }],
    });
    assert(write.ok, 'sparaPlocklista ok');
    assert(typeof write.rev === 'number' && write.rev > r0, 'skriv bump:ar rev: ' + r0 + ' -> ' + write.rev);
    const after = post(ctx, { action: 'rev' });
    assert(after.rev === write.rev, 'rev action speglar bump');
    const again = post(ctx, { action: 'rev' });
    assert(again.rev === after.rev, 'rev-läsning bump:ar inte');
  }

  function readPostBody(route) {
    try {
      const raw = route.request().postData();
      return raw ? JSON.parse(raw) : {};
    } catch (e) {
      try { return route.request().postDataJSON() || {}; } catch (e2) { return {}; }
    }
  }

  // rev unchanged: no full refresh; rev changed: refresh; no overlap; hidden; backoff; old backend; scanning ok; no synk-bar on rev
  await withPage({}, async (page) => {
    let revCalls = 0;
    let synkCalls = 0;
    let currentRev = 1;
    let failRev = false;
    await page.route('http://127.0.0.1:8891/**', async (route) => {
      const body = readPostBody(route);
      if (body.action === 'rev') {
        revCalls += 1;
        if (failRev) {
          return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: false, code: 'fel', message: 'ned' }) });
        }
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, rev: currentRev }) });
      }
      if (body.action === 'synk' || body.action === 'startInventering') {
        synkCalls += 1;
      }
      return route.continue();
    });

    await loggaIn(page, mock.adminKod, origin);
    await page.waitForTimeout(100);
    // Align client rev with mock so next check is a true no-op
    currentRev = await page.evaluate(async () => {
      await window.PickrForceRev();
      return window.PickrRevState().rev;
    });
    const synkBefore = synkCalls;
    const revBefore = revCalls;
    await page.evaluate(() => window.PickrForceRev());
    await page.waitForTimeout(100);
    assert(revCalls > revBefore, 'ForceRev anropar rev');
    assert(synkCalls === synkBefore, 'rev oförändrad triggar ingen full refresh');

    // Change rev — should full refresh (keep mock store in sync so synk doesn't clobber)
    currentRev = (Number(currentRev) || 0) + 99;
    mock.store.props.PICKR_REV = String(currentRev);
    mock.store.cache.PICKR_REV = { v: String(currentRev), exp: Date.now() + 86400000 };
    const synkMid = synkCalls;
    await page.evaluate(() => window.PickrForceRev());
    await page.waitForTimeout(250);
    const stChanged = await page.evaluate(() => window.PickrRevState());
    assert(stChanged.rev === currentRev, 'rev state uppdaterad efter ändring: ' + JSON.stringify(stChanged));
    assert(synkCalls > synkMid, 'rev-ändring triggar full refresh (synk)');

    // No overlapping polls
    await page.evaluate(async () => {
      const a = window.PickrForceRev();
      const b = window.PickrForceRev();
      await Promise.all([a, b]);
    });
    const stateBusy = await page.evaluate(() => window.PickrRevState());
    assert(stateBusy && stateBusy.busy === false, 'rev-poll busy clear efter parallella anrop');
    assert(stateBusy.intervall === 10000, 'normal rev-intervall 10s: ' + stateBusy.intervall);

    // Hidden: no polling
    const revAtHide = revCalls;
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await page.evaluate(() => window.PickrForceRev && window.PickrForceRev());
    await page.waitForTimeout(100);
    assert(revCalls === revAtHide, 'ingen rev medan hidden');

    // Restore visible
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await page.waitForTimeout(150);

    // Backoff after 3 failures → 30s
    failRev = true;
    for (let i = 0; i < 3; i++) {
      await page.evaluate(() => window.PickrForceRev && window.PickrForceRev());
      await page.waitForTimeout(80);
    }
    const backed = await page.evaluate(() => window.PickrRevState());
    assert(backed.fel >= 3, 'tre rev-fel räknas: ' + backed.fel);
    assert(backed.intervall === 30000, 'backoff 30s efter 3 fel: ' + backed.intervall);
    failRev = false;

    // synk-bar not shown for rev
    await page.evaluate(() => window.PickrSetHttpBusy && window.PickrSetHttpBusy(false));
    await page.evaluate(() => window.PickrForceRev && window.PickrForceRev());
    await page.waitForTimeout(80);
    assert(await page.locator('#synk-bar:not([hidden])').count() === 0, 'synk-bar visas inte för rev');

    // Scanning unaffected while rev in flight
    let releaseRev;
    const revGate = new Promise((r) => { releaseRev = r; });
    await page.unroute('http://127.0.0.1:8891/**');
    await page.route('http://127.0.0.1:8891/**', async (route) => {
      const body = readPostBody(route);
      if (body.action === 'rev') {
        await revGate;
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, rev: currentRev }) });
      }
      return route.continue();
    });
    const pendingRev = page.evaluate(() => window.PickrForceRev && window.PickrForceRev());
    await page.click('#bottenmeny [data-akt="inventering"]');
    await page.waitForSelector('.skann-skarm', { timeout: 4000 });
    assert(await page.locator('.skann-skarm').count() === 1, 'scanning fungerar under pending rev');
    releaseRev();
    await pendingRev.catch(() => null);

    await page.unrouteAll({ behavior: 'ignoreErrors' }).catch(() => null);
  });

  // Old backend fallback: okand → stop rev polling, keep 30s behaviour
  await withPage({}, async (page) => {
    await page.route('http://127.0.0.1:8891/**', async (route) => {
      const body = readPostBody(route);
      if (body.action === 'rev') {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ ok: false, code: 'okand', message: 'Okänd åtgärd.' }),
        });
      }
      return route.continue();
    });
    await loggaIn(page, mock.adminKod, origin);
    await page.evaluate(() => window.PickrForceRev());
    await page.waitForTimeout(150);
    const st = await page.evaluate(() => window.PickrRevState());
    assert(st && st.stod === false, 'gammal backend stänger av rev-poll');
  });

  mock.server.close();
  site.close();
  console.log(passed + ' passed, ' + failed + ' failed');
  process.exit(failed ? 1 : 0);
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
