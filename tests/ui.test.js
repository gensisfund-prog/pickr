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

async function skrivKod(page, kod, { tryckOk = false } = {}) {
  for (const siffra of String(kod)) {
    await page.click('#auth-overlay [data-siffra="' + siffra + '"]');
  }
  if (tryckOk) {
    await page.click('#auth-overlay [data-auth="login"]');
    return;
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
}

async function skrivSiffror(page, kod) {
  for (const siffra of String(kod)) {
    await page.click('#auth-overlay [data-siffra="' + siffra + '"]');
  }
}

async function triggaSynk(page) {
  await page.evaluate(() => {
    document.dispatchEvent(new Event('visibilitychange'));
  });
}

async function vantaPaSynkprick(page) {
  await page.waitForSelector('.synk-prick', { timeout: 8000 });
}

async function oppnaInstallningar(page) {
  if (await page.locator('#auto-lampa-val').count() === 0) {
    const hem = page.locator('[data-akt="hem"]');
    if (await hem.count()) await hem.first().click();
    else {
      await page.goto('http://127.0.0.1:8788/', { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('#app h1');
    }
    await page.click('text=Inställningar');
  }
  await page.waitForSelector('#auto-lampa-val');
}

async function loggaInFranHem(page, kod) {
  if (await page.locator('#hem-skarm').count() === 0) {
    await page.goto('http://127.0.0.1:8788/', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#app h1');
  }
  if (await page.locator('#hem-skarm [data-auth="login-oppna"]').count()) {
    await page.click('#hem-skarm [data-auth="login-oppna"]');
  } else if (await page.locator('#hem-konto [data-auth="byt-person"]').count()) {
    await page.click('#hem-konto [data-auth="byt-person"]');
    await page.waitForSelector('#hem-skarm [data-auth="login-oppna"]');
    await page.click('#hem-skarm [data-auth="login-oppna"]');
  }
  await page.waitForSelector('#auth-overlay:not([hidden]) h1');
  await skrivKod(page, kod);
  await page.waitForFunction(() => {
    const o = document.getElementById('auth-overlay');
    return o && o.hidden;
  });
  await page.waitForSelector('#hem-skarm');
}

async function autoLampaLage(page) {
  return page.locator('#auto-lampa-val').evaluate((el) => {
    const ruta = el.querySelector('.auto-lampa-ruta');
    const lage = el.querySelector('.auto-lampa-lage');
    const stil = ruta ? getComputedStyle(ruta) : null;
    return {
      pressed: el.getAttribute('aria-pressed'),
      lage: lage ? lage.textContent : '',
      checked: !!(ruta && ruta.classList.contains('checked')),
      bg: stil ? stil.backgroundColor : '',
    };
  });
}

async function kryssLage(page, selector) {
  return page.locator(selector).evaluate((el) => {
    const s = getComputedStyle(el);
    return {
      checked: el.checked,
      bg: s.backgroundColor,
      image: s.backgroundImage,
      w: parseFloat(s.width),
      h: parseFloat(s.height),
    };
  });
}

async function hemKnappar(page) {
  return page.locator('#hem-skarm button').evaluateAll((els) => els.map((el) => el.textContent.trim()));
}

async function bottenKnappar(page) {
  return page.locator('#bottenmeny button').evaluateAll((els) => els.map((el) => el.textContent.replace(/\s+/g, ' ').trim()));
}

(async () => {
  let playwright;
  try { playwright = require('playwright'); }
  catch (e) { playwright = require('/tmp/pw/node_modules/playwright'); }
  const mock = await start(8787);
  const site = await staticServer(8788);
  const browser = await playwright.chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    serviceWorkers: 'block',
  });
  const page = await context.newPage();
  const googleCalls = [];
  const rensaCalls = [];
  const backendPosts = [];
  const pageErrors = [];
  let blockeraStartInventering = false;
  await page.route('**/*', (route) => {
    const url = route.request().url();
    if (url.includes('script.google.com') || url.includes('googleusercontent.com')) {
      googleCalls.push(url);
      return route.abort();
    }
    if (blockeraStartInventering && route.request().method() === 'POST') {
      try {
        const data = JSON.parse(route.request().postData() || '{}');
        if (data.action === 'startInventering') return route.abort();
      } catch (e) {}
    }
    return route.continue();
  });
  page.on('pageerror', (err) => {
    pageErrors.push(String(err && err.message ? err.message : err));
  });
  page.on('request', (req) => {
    if (req.method() !== 'POST') return;
    try {
      const data = JSON.parse(req.postData() || '{}');
      if (data.action === 'rensaSenasteTimmen') rensaCalls.push(data);
      if (req.url().includes('127.0.0.1:8787')) backendPosts.push(data);
    } catch (e) {}
  });
  await page.addInitScript(() => {
    localStorage.setItem('fack-script-url', 'http://127.0.0.1:8787');
    localStorage.setItem('fack-mock', '1');
    if (!sessionStorage.getItem('pickr-ui-init')) {
      localStorage.removeItem('pickr-session-v1');
      localStorage.removeItem('pickr-auto-lampa');
      sessionStorage.setItem('pickr-ui-init', '1');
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
    const cssSrc = fs.readFileSync(path.join(ROOT, 'app.css'), 'utf8');
    assert(html.includes('app.css?v=22') && html.includes('app.js?v=22') && html.includes('torch-auto.js?v=22'), 'index använder ?v=22');
    assert(!html.includes('auth.js'), 'index laddar inte separat auth.js');
    assert(!html.includes('testlage'), 'index har ingen testlägesbanner');
    assert(sw.includes('fack-skal-v22') && sw.includes('./app.css?v=22') && sw.includes('./app.js?v=22') && sw.includes('./torch-auto.js?v=22'), 'sw precache matchar index');
    assert(appSrc.includes('async function Yn('), 'app.js har Yn POST-hjälparen');
    assert(!appSrc.includes('MutationObserver'), 'app.js använder inte MutationObserver');
    assert(!/Testläge|Rensa testläge|Testläge på den här telefonen|Stäng av Testläge/.test(appSrc + cssSrc + html), 'inga Testläge-texter i app, css eller html');
    assert((await page.locator('body').innerText()).indexOf('Testläge') === -1, 'inga Testläge-element syns i appen');
    assert(await page.evaluate(() => localStorage.getItem('fack-mock') == null), 'legacy testläge-nyckel rensas vid start');
    assert(await page.locator('#testlage').count() === 0, 'ingen testlägesbanner i DOM');
    const artifacts = process.env.PICKR_ARTIFACTS_DIR || os.tmpdir();
    fs.mkdirSync(artifacts, { recursive: true });
    await page.screenshot({ path: path.join(artifacts, 'defcon3-home.png') });

    const utloggadHem = await hemKnappar(page);
    assert(JSON.stringify(utloggadHem) === JSON.stringify(['Scanna', 'Logga in', 'Inställningar']), 'utloggad hem visar bara Scanna, Logga in och Inställningar');
    const utloggadBotten = await bottenKnappar(page);
    assert(utloggadBotten.length === 2 && utloggadBotten[0] === 'Scanna' && utloggadBotten[1] === 'Hem', 'utloggad bottenrad visar bara Scanna och Hem');
    assert(await page.locator('.operator-pill').count() === 0, 'utloggad vy saknar operator-pill');
    assert(await page.locator('[data-akt="oppna-meny"]').count() === 0, 'utloggad vy saknar meny');
    assert(await page.locator('text=Inventering').count() === 0, 'utloggad hem döljer Inventering');
    assert(await page.locator('text=Plocklista').count() === 0, 'utloggad hem döljer Plocklista');
    assert(await page.locator('text=Ta ut').count() === 0, 'utloggad hem döljer Ta ut');
    assert(await page.locator('#hem-skarm >> text=Sök').count() === 0, 'utloggad hem döljer Sök');

    await page.click('#hem-skarm >> text=Scanna');
    await page.waitForSelector('.skann-skarm', { timeout: 8000 });
    assert(true, 'Scanna öppnas utan inloggning');
    await page.click('#bottenmeny >> text=Hem');
    await page.waitForSelector('#hem-skarm');

    await page.click('#bottenmeny >> text=Scanna');
    await page.waitForSelector('.skann-skarm', { timeout: 8000 });
    await page.click('#bottenmeny >> text=Hem');
    await page.waitForSelector('#hem-skarm');

    await oppnaInstallningar(page);
    assert(await page.locator('#install-konto').count() === 0, 'Inställningar saknar inloggningskonto');
    assert(await page.locator('[data-auth="login-oppna"]').count() === 0, 'Inställningar saknar Logga in');
    assert(await page.locator('text=Testläge').count() === 0, 'Inställningar saknar Testläge');
    let lampa = await autoLampaLage(page);
    assert(lampa.pressed === 'true' && lampa.lage === 'PÅ' && lampa.checked, 'automatisk ficklampa är på som standard');
    assert(lampa.bg === 'rgb(34, 197, 94)', 'påslagen auto-lampa syns som grön ruta');
    await page.click('#auto-lampa-val');
    lampa = await autoLampaLage(page);
    assert(lampa.pressed === 'false' && lampa.lage === 'AV' && !lampa.checked, 'ett tryck stänger av auto-lampan');
    assert(await page.evaluate(() => localStorage.getItem('pickr-auto-lampa') === '0'), 'avstängd auto-lampa sparas');
    await page.click('#auto-lampa-val');
    lampa = await autoLampaLage(page);
    assert(lampa.pressed === 'true' && lampa.lage === 'PÅ' && lampa.checked, 'andra trycket slår på auto-lampan');
    await page.click('#auto-lampa-val');
    await page.reload({ waitUntil: 'domcontentloaded' });
    await oppnaInstallningar(page);
    lampa = await autoLampaLage(page);
    assert(lampa.pressed === 'false' && lampa.lage === 'AV' && !lampa.checked, 'auto-lampa förblir av efter omladdning');
    await page.click('#auto-lampa-val');
    lampa = await autoLampaLage(page);
    assert(lampa.pressed === 'true' && lampa.checked, 'auto-lampa kan slås på igen efter omladdning');
    assert(await page.locator('#auto-lampa-val').isVisible(), 'utloggad: automatisk ficklampa syns i Inställningar');
    assert(await page.locator('.install-avancerat').count() === 0, 'utloggad: Avancerat (server) finns inte i DOM');
    assert(await page.locator('#script-url').count() === 0, 'utloggad: server-URL finns inte i DOM');
    assert(await page.locator('[data-akt="testa-url"]').count() === 0, 'utloggad: Testa koppling finns inte');
    assert(await page.locator('[data-akt="spara-url"]').count() === 0, 'utloggad: Spara adressen finns inte');

    await page.goto('http://127.0.0.1:8788/', { waitUntil: 'domcontentloaded' });
    await page.click('#hem-skarm [data-auth="login-oppna"]');
    await page.waitForSelector('#auth-overlay:not([hidden]) h1');
    assert(await page.locator('#auth-overlay .auth-knappar').count() === 1, 'Logga in öppnar knappsatsen');
    await skrivSiffror(page, '000000');
    await page.waitForSelector('#auth-overlay .fel');
    assert((await page.locator('#auth-overlay .fel').textContent()).length > 0, 'fel kod visas');
    const kodEfterFel = await page.locator('#auth-kod').textContent();
    assert(!/[•]/.test(String(kodEfterFel)), 'fel kod rensar alla 6 siffror direkt');

    await skrivSiffror(page, mock.adminKod);
    await page.waitForFunction(() => {
      const o = document.getElementById('auth-overlay');
      return o && o.hidden;
    });
    await page.waitForSelector('#hem-skarm');
    const adminHem = await hemKnappar(page);
    assert(adminHem[0] === 'Scanna', 'inloggad hem börjar med Scanna');
    assert(adminHem[1] === 'Inventering', 'inloggad hem har Inventering efter Scanna');
    assert(String(adminHem[2]).includes('Inloggad som Big Boss') && String(adminHem[2]).includes('Logga ut'), 'inloggad hem visar konto och Logga ut');
    assert(adminHem[3] === 'Admin', 'admin ser Admin bredvid kontot');
    assert(adminHem[4] === 'Plocklista' && adminHem[5] === 'Ta ut' && adminHem[6] === 'Sök' && adminHem[7] === 'Inställningar', 'inloggad hem har Plocklista, Ta ut, Sök och Inställningar i ordning');
    const adminBotten = await bottenKnappar(page);
    assert(adminBotten.some((t) => t.startsWith('Scanna')) && adminBotten.some((t) => t.startsWith('Klar')) && adminBotten.includes('Hela listan') && adminBotten.includes('Fack'), 'inloggad bottenrad visar full navigation');
    assert(await page.locator('.operator-pill').count() === 1, 'inloggad vy visar operator-pill');
    assert(await page.locator('[data-akt="oppna-meny"]').count() === 1, 'inloggad vy visar menyn');

    await vantaPaSynkprick(page);
    await triggaSynk(page);
    await page.waitForFunction(() => true);
    const startKall = Date.now();
    while (Date.now() - startKall < 8000) {
      if (backendPosts.some((p) => p.action === 'startInventering' && p.token)) break;
      await page.waitForTimeout(150);
    }
    const startPost = backendPosts.find((p) => p.action === 'startInventering' && p.token);
    assert(!!startPost, 'inloggad startInventering skickas med POST och token');
    await page.waitForTimeout(400);
    assert(await page.locator('.synk-prick.varning').count() === 0, 'synk-prick är grön efter lyckad startInventering');

    await page.click('[data-akt="oppna-meny"]');
    await page.waitForSelector('#meny-sheet');
    const menyKnappar = await page.locator('#meny-sheet button').evaluateAll((els) => els.map((el) => ({
      text: el.textContent.trim(),
      akt: el.getAttribute('data-akt'),
      klass: el.className,
    })));
    assert(menyKnappar[0] && menyKnappar[0].text === 'Hem' && menyKnappar[0].akt === 'hem' && String(menyKnappar[0].klass).includes('pappers'), 'Hem är första knappen i menyn');
    assert(menyKnappar.some((k) => k.text === 'Ny lista' && k.akt === 'plock-ny'), 'Ny lista finns kvar i menyn');
    await page.click('#meny-sheet [data-akt="stang-meny"]');
    await page.click('#hem-skarm >> text=Inventering');
    await page.waitForSelector('[data-akt="ficklampa"]', { timeout: 8000 });
    await page.click('[data-akt="oppna-meny"]');
    await page.waitForSelector('#meny-sheet [data-akt="hem"]');
    await page.click('#meny-sheet [data-akt="hem"]');
    await page.waitForSelector('#hem-skarm');
    assert(await page.locator('#meny-sheet').count() === 0, 'Hem stänger menyn');
    assert(await page.locator('#hem-skarm').count() === 1, 'Hem navigerar till startsidan');

    await page.click('.synk-prick');
    await page.waitForSelector('#synk-ruta');
    assert(await page.locator('#flash').evaluate((el) => el.hidden), 'synkstatus öppnar inte helskärmsflash');
    assert((await page.locator('#synk-ruta').textContent()).includes('Synkad'), 'synkrutan visar Synkad');
    assert(await page.locator('#synk-ruta >> text=Synka nu').count() === 1, 'synkrutan har Synka nu');
    await page.click('#synk-ruta >> text=Stäng');
    await page.waitForFunction(() => !document.getElementById('synk-ruta'));

    blockeraStartInventering = true;
    await triggaSynk(page);
    await page.waitForTimeout(400);
    assert(await page.locator('.synk-prick.varning').count() === 0, 'en misslyckad synk gör inte pricken röd');
    await triggaSynk(page);
    await page.waitForTimeout(400);
    assert(await page.locator('.synk-prick.varning').count() === 0, 'två misslyckade synkar gör inte pricken röd');
    await triggaSynk(page);
    await page.waitForTimeout(400);
    assert(await page.locator('.synk-prick.varning').count() === 1, 'tre misslyckade synkar gör pricken röd');
    await page.click('.synk-prick');
    await page.waitForSelector('#synk-ruta');
    assert((await page.locator('#synk-ruta').textContent()).includes('Servern svarade inte'), 'synkrutan visar att servern inte svarade');
    assert(await page.locator('#flash').evaluate((el) => el.hidden), 'tre synkfel visar inte helskärmsflash');
    blockeraStartInventering = false;
    await page.click('#synk-ruta >> text=Synka nu');
    await page.waitForTimeout(600);
    assert((await page.locator('#synk-ruta').textContent()).includes('Synkad'), 'Synka nu uppdaterar status i rutan');
    await page.click('#synk-ruta >> text=Stäng');

    await context.setOffline(true);
    await page.waitForTimeout(200);
    assert(await page.locator('.synk-prick.varning').count() === 1, 'offline gör synk-pricken röd');
    await page.click('.synk-prick');
    await page.waitForSelector('#synk-ruta');
    assert((await page.locator('#synk-ruta').textContent()).includes('Ingen täckning'), 'synkrutan visar Ingen täckning offline');
    await page.click('.synk-bak', { position: { x: 8, y: 8 } });
    await page.waitForFunction(() => !document.getElementById('synk-ruta'));
    await context.setOffline(false);
    await page.waitForTimeout(400);
    await triggaSynk(page);
    await page.waitForTimeout(400);

    await page.click('#bottenmeny >> text=Fack');
    await page.waitForTimeout(400);
    await triggaSynk(page);
    await page.waitForTimeout(500);
    await page.evaluate(() => {
      const app = document.getElementById('app');
      if (app.firstElementChild) app.firstElementChild.setAttribute('data-synk-mark', '1');
    });
    await triggaSynk(page);
    await page.waitForTimeout(500);
    assert(await page.locator('#app [data-synk-mark="1"]').count() === 1, 'bakgrundssynk med oförändrad data bygger inte om #app');
    post(mock.ctx, { action: 'laggIn', fack: 'Z9', ordernr: '50162205', pos: '10', serienr: '7654321' });
    await triggaSynk(page);
    await page.waitForTimeout(600);
    assert(await page.locator('#app [data-synk-mark="1"]').count() === 0, 'bakgrundssynk med ändrad data bygger om #app');
    assert((await page.locator('#app').innerText()).includes('7654321') || (await page.locator('#app').innerText()).includes('Z9'), 'ändrad synkdata syns i UI');

    await page.click('.synk-prick');
    await page.waitForSelector('#synk-ruta');
    await page.evaluate(() => {
      const app = document.getElementById('app');
      if (app.firstElementChild) app.firstElementChild.setAttribute('data-synk-mark', 'manuell');
    });
    await page.click('#synk-ruta >> text=Synka nu');
    await page.waitForTimeout(600);
    assert((await page.locator('#synk-ruta').textContent()).includes('Synkad'), 'Synka nu fungerar fortfarande');
    assert(await page.locator('#app [data-synk-mark="manuell"]').count() === 0, 'Synka nu ritar om UI');
    await page.click('#synk-ruta >> text=Stäng');

    assert(await page.evaluate(() => window.PickrLampa.timerAktiv() === false), 'auto-lampa har ingen idle-timer när kameran är av');

    await oppnaInstallningar(page);
    assert(await page.locator('#auto-lampa-val').isVisible(), 'admin: automatisk ficklampa syns i Inställningar');
    const avancerat = page.locator('details.install-avancerat');
    assert(await avancerat.count() === 1, 'admin: Inställningar har Avancerat (server)');
    assert((await avancerat.locator('summary').textContent()) === 'Avancerat (server)', 'admin: avancerat-sammanfattningen heter Avancerat (server)');
    assert(await avancerat.evaluate((el) => el.open === false), 'admin: Avancerat (server) är hopfällt som standard');
    assert(await page.locator('#script-url').isVisible() === false, 'admin: server-URL syns inte när Avancerat är hopfällt');
    const lampaBox = await page.locator('#auto-lampa-val').boundingBox();
    const avanceratBox = await avancerat.boundingBox();
    assert(lampaBox && avanceratBox && lampaBox.y < avanceratBox.y, 'admin: fyllAutoLampa lägger lampan ovanför Avancerat');
    await avancerat.locator('summary').click();
    assert(await avancerat.evaluate((el) => el.open === true), 'admin: Avancerat kan öppnas');
    assert(await page.locator('#script-url').isVisible(), 'admin: server-URL syns inne i Avancerat');
    assert(await page.locator('[data-akt="testa-url"]').count() === 1, 'admin: Testa koppling finns i Avancerat');
    assert(await page.locator('[data-akt="spara-url"]').count() === 1, 'admin: Spara finns i Avancerat');
    await page.fill('#script-url', 'https://script.google.com/macros/s/pickr-test/exec');
    await page.route('https://script.google.com/**', async (route) => {
      googleCalls.push(route.request().url());
      let data = {};
      try { data = JSON.parse(route.request().postData() || '{}'); } catch (e) {}
      if (data.action === 'ping') {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ ok: true, namn: 'Pickr', rader: 3 }),
        });
      }
      return route.abort();
    });
    await page.click('[data-akt="testa-url"]');
    await page.waitForFunction(() => {
      const el = document.getElementById('installningar-svar');
      return el && /Svarar\./.test(el.textContent || '');
    });
    assert((await page.locator('#installningar-svar').textContent()).includes('Svarar.'), 'Testa koppling anropar ping via Yn');
    await page.unroute('https://script.google.com/**');
    await page.click('.tillbaka[data-akt="hem"]');
    await page.waitForSelector('#hem-skarm [data-auth="admin"]');

    await page.click('#hem-skarm [data-auth="admin"]');
    await page.waitForSelector('#auth-nytt-namn');
    assert(await page.locator('#rensa-plocklogg').count() === 1, 'admin ser kryssruta Plocklogg');
    assert(await page.locator('#rensa-plockstatus').count() === 1, 'admin ser kryssruta Återställ plockstatus');
    assert(await page.locator('#rensa-fack').count() === 1, 'admin ser kryssruta Fack-inläggningar');
    assert((await page.locator('#admin-rensa').textContent()).includes('Rensa senaste timmen'), 'admin ser Rensa senaste timmen');
    let adminKryss = await kryssLage(page, '#auth-ny-admin');
    let gemensamKryss = await kryssLage(page, '#auth-ny-gemensam');
    assert(!adminKryss.checked && adminKryss.bg === 'rgb(11, 32, 22)', 'Admin-rutan syns tom när den är av');
    assert(!gemensamKryss.checked && gemensamKryss.w >= 24 && gemensamKryss.h >= 24, 'Gemensamt konto-rutan har synlig storlek');
    await page.locator('#auth-ny-admin').click();
    await page.locator('#auth-ny-gemensam').click();
    adminKryss = await kryssLage(page, '#auth-ny-admin');
    gemensamKryss = await kryssLage(page, '#auth-ny-gemensam');
    assert(adminKryss.checked && adminKryss.bg === 'rgb(34, 197, 94)' && adminKryss.image.includes('svg'), 'Admin-rutan syns ikryssad');
    assert(gemensamKryss.checked && gemensamKryss.bg === 'rgb(34, 197, 94)' && gemensamKryss.image.includes('svg'), 'Gemensamt konto-rutan syns ikryssad');
    await page.locator('#auth-ny-admin').click();
    await page.locator('#auth-ny-gemensam').click();
    await page.locator('#rensa-plocklogg').click();
    await page.locator('#rensa-fack').click();
    const rensaKryss = await kryssLage(page, '#rensa-plocklogg');
    assert(rensaKryss.checked && rensaKryss.bg === 'rgb(34, 197, 94)' && rensaKryss.image.includes('svg'), 'rensa-kryssruta syns ikryssad');
    await page.click('[data-auth="rensa-timme"]');
    await page.waitForSelector('#rensa-bekrafta');
    await page.click('[data-auth="rensa-ja"]');
    await page.waitForSelector('#rensa-resultat');
    assert(rensaCalls.length === 1, 'admin skickar rensaSenasteTimmen');
    assert(rensaCalls[0].plocklogg === true && rensaCalls[0].plockstatus === false && rensaCalls[0].fack === true, 'rensaSenasteTimmen får valda kryss');
    assert((await page.locator('#rensa-resultat').textContent()).includes('Rensat:'), 'admin ser antal rensade poster');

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
    await loggaInFranHem(page, nyKod);
    const userHem = await hemKnappar(page);
    assert(userHem[0] === 'Scanna' && userHem[1] === 'Inventering', 'vanlig användare ser Scanna och Inventering');
    assert(String(userHem[2]).includes('Inloggad som Kim A') && String(userHem[2]).includes('Logga ut'), 'vanlig användare ser konto på hem');
    assert(!userHem.includes('Admin'), 'vanlig användare ser inte Admin');
    await oppnaInstallningar(page);
    assert(await page.locator('#auto-lampa-val').isVisible(), 'vanlig användare: automatisk ficklampa syns i Inställningar');
    assert(await page.locator('.install-avancerat').count() === 0, 'vanlig användare: Avancerat (server) finns inte i DOM');
    assert(await page.locator('#script-url').count() === 0, 'vanlig användare: server-URL finns inte i DOM');
    await page.click('.tillbaka[data-akt="hem"]');
    await page.waitForSelector('#hem-skarm');
    await page.click('[data-akt="oppna-meny"]');
    await page.waitForTimeout(700);
    const menySvar = await Promise.race([
      page.locator('#meny-sheet').textContent(),
      new Promise((_, reject) => setTimeout(() => reject(new Error('menyn frös')), 2000))
    ]);
    assert(!String(menySvar).includes('Logga in'), 'inloggad meny saknar Logga in');
    assert(await page.locator('#meny-sheet [data-auth="admin"]').count() === 0, 'vanlig användare ser inte admin i menyn');
    await page.click('#meny-sheet [data-akt="stang-meny"]');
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

    await page.goto('http://127.0.0.1:8788/', { waitUntil: 'domcontentloaded' });
    await loggaInFranHem(page, mock.adminKod);
    await page.click('#hem-skarm [data-auth="admin"]');
    await page.waitForSelector('#auth-nytt-namn');
    await page.fill('#auth-nytt-namn', 'Lag 1');
    await page.check('#auth-ny-gemensam');
    gemensamKryss = await kryssLage(page, '#auth-ny-gemensam');
    assert(gemensamKryss.checked && gemensamKryss.bg === 'rgb(34, 197, 94)', 'Gemensamt konto kan kryssas i');
    await page.click('[data-auth="skapa"]');
    await page.waitForSelector('.auth-visad-kod strong');
    const sharedKod = await page.locator('.auth-visad-kod strong').textContent();
    await page.click('[data-auth="stang-admin"]');
    await loggaInFranHem(page, sharedKod);
    await page.click('[data-akt="byt-operator"]');
    await page.waitForSelector('#operator-namn');
    await page.fill('#operator-namn', 'Kimmo');
    await page.click('[data-akt="spara-operator"]');
    await page.waitForTimeout(400);
    const efterNamn = await page.locator('[data-akt="byt-operator"]').first().textContent();
    assert(String(efterNamn).includes('Kimmo'), 'gemensamt konto kan byta namn');

    await page.goto('http://127.0.0.1:8788/', { waitUntil: 'domcontentloaded' });
    await page.click('#hem-skarm >> text=Sök');
    await page.waitForSelector('#historik-q');
    assert(await page.locator('#historik-q').getAttribute('inputmode') !== 'numeric', 'historiksök tillåter namn');
    await page.fill('#historik-q', 'Lag 1');
    await page.press('#historik-q', 'Enter');
    await page.waitForTimeout(400);

    await page.goto('http://127.0.0.1:8788/', { waitUntil: 'domcontentloaded' });
    await page.click('#hem-skarm >> text=Inventering');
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
      window.PickrLampa.kameraStart();
      await window.PickrLampa.satt(true);
    });
    assert(await page.evaluate(() => window.PickrLampa.timerAktiv() === true), 'auto-lampa startar timer när kameran är aktiv');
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
      window.PickrLampa.kameraStop();
      await window.PickrLampa.aterstall();
    });
    assert(await page.evaluate(() => window.PickrLampa.timerAktiv() === false), 'auto-lampa stoppar timer när kameran stängs');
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
      window.PickrLampa.kameraStart();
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
    await page.evaluate(() => {
      window.PickrLampa.kameraStop();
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
      window.PickrTorchAuto.lumaFranVideo = () => 10;
      window.PickrLampa.kameraStart();
    });
    await page.waitForTimeout(3200);
    assert(await page.evaluate(() => window.PickrLampa.arPa() === true), 'auto-lampa tänder när kameran är aktiv och det är mörkt');
    await page.evaluate(() => {
      document.getElementById('kamera').hidden = true;
      document.getElementById('video').srcObject = null;
      window.PickrLampa.kameraStop();
    });
    assert(await page.evaluate(() => window.PickrLampa.timerAktiv() === false), 'auto-lampa lämnar ingen idle-timer efter kamerastopp');
    assert(await page.evaluate(() => window.PickrLampa.arPa() === false), 'auto-lampa släcks när kameran stoppas');
    assert(pageErrors.length === 0, 'inga uncaught pageerror under UI-körningen' + (pageErrors.length ? ': ' + pageErrors.join(' | ') : ''));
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
