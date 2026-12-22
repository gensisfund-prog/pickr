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

async function oppnaInstallningar(page) {
  if (await page.locator('#install-konto').count() === 0) {
    const hem = page.locator('[data-akt="hem"]');
    if (await hem.count()) await hem.first().click();
    await page.click('text=Inställningar');
  }
  await page.waitForSelector('#install-konto');
  await page.waitForSelector('#auto-lampa-val');
}

async function loggaInFranInstallningar(page, kod) {
  await oppnaInstallningar(page);
  if (await page.locator('#install-konto [data-auth="login-oppna"]').count()) {
    await page.click('#install-konto [data-auth="login-oppna"]');
  } else if (await page.locator('#install-konto [data-auth="byt-person"]').count()) {
    await page.click('#install-konto [data-auth="byt-person"]');
  }
  await page.waitForSelector('#auth-overlay:not([hidden]) h1');
  await skrivKod(page, kod);
  await page.waitForFunction(() => {
    const o = document.getElementById('auth-overlay');
    return o && o.hidden;
  });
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
      localStorage.removeItem('pickr-auto-lampa');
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
    assert(html.includes('app.css?v=19') && html.includes('app.js?v=19') && html.includes('torch-auto.js?v=19'), 'index använder ?v=19');
    assert(!html.includes('auth.js'), 'index laddar inte separat auth.js');
    assert(sw.includes("fack-skal-v19") && sw.includes('./app.css?v=19') && sw.includes('./app.js?v=19') && sw.includes('./torch-auto.js?v=19'), 'sw precache matchar index');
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
    const sokText = await page.locator('#plock-historik').textContent();
    assert(sokText.includes('Logga in i Inställningar för att söka plockhistorik.'), 'historik hänvisar till Inställningar');
    assert(await page.locator('#plock-historik [data-auth="login-oppna"]').count() === 0, 'Sök har ingen Logga in-knapp');
    assert(await page.locator('#app [data-auth="login-oppna"]').count() === 0, 'Sök-vyn har ingen Logga in-knapp');

    await page.click('[data-akt="oppna-meny"]');
    await page.waitForSelector('#meny-sheet');
    const menyText = await page.locator('#meny-sheet').textContent();
    assert(!String(menyText).includes('Logga in'), 'menyn har ingen Logga in-knapp');
    assert(await page.locator('#meny-sheet [data-auth="login-oppna"]').count() === 0, 'menyn saknar login-oppna');
    assert(await page.locator('#meny-sheet [data-auth="byt-person"]').count() === 0, 'menyn saknar Byt person');
    assert(await page.locator('#meny-sheet [data-auth="admin"]').count() === 0, 'menyn saknar Användare');
    await page.click('#meny-sheet [data-akt="stang-meny"]');

    await page.goto('http://127.0.0.1:8788/', { waitUntil: 'domcontentloaded' });
    await oppnaInstallningar(page);
    assert((await page.locator('#install-konto-status').textContent()) === 'Inte inloggad', 'Inställningar visar Inte inloggad');
    assert(await page.locator('#install-konto [data-auth="login-oppna"]').count() === 1, 'Inställningar har en Logga in-knapp');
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

    await page.click('#install-konto [data-auth="login-oppna"]');
    await page.waitForSelector('#auth-overlay:not([hidden]) h1');
    assert(await page.locator('#auth-overlay .auth-knappar').count() === 1, 'Logga in öppnar knappsatsen');
    await skrivKod(page, '000000');
    await page.waitForSelector('#auth-overlay .fel');
    assert((await page.locator('#auth-overlay .fel').textContent()).length > 0, 'fel kod visas');

    await skrivKod(page, mock.adminKod);
    await page.waitForFunction(() => {
      const o = document.getElementById('auth-overlay');
      return o && o.hidden;
    });
    await oppnaInstallningar(page);
    const adminStatus = await page.locator('#install-konto-status').textContent();
    assert(String(adminStatus).includes('Inloggad som') && String(adminStatus).includes('(Admin)'), 'admin syns som inloggad i Inställningar');
    assert(await page.locator('#install-konto [data-auth="byt-person"]').count() === 1, 'inloggad ser Byt person / Logga ut');
    assert(await page.locator('[data-auth="admin"]').count() === 1, 'admin ser Användare i Inställningar');
    await page.click('[data-auth="admin"]');
    await page.waitForSelector('#auth-nytt-namn');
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
    await loggaInFranInstallningar(page, nyKod);
    await page.click('[data-akt="oppna-meny"]');
    await page.waitForTimeout(700);
    const menySvar = await Promise.race([
      page.locator('#meny-sheet').textContent(),
      new Promise((_, reject) => setTimeout(() => reject(new Error('menyn frös')), 2000))
    ]);
    assert(!String(menySvar).includes('Logga in'), 'inloggad meny saknar Logga in');
    assert(await page.locator('#meny-sheet [data-auth="admin"]').count() === 0, 'vanlig användare ser inte admin i menyn');
    await page.click('#meny-sheet [data-akt="stang-meny"]');
    await oppnaInstallningar(page);
    const userStatus = await page.locator('#install-konto-status').textContent();
    assert(String(userStatus) === 'Inloggad som Kim A', 'vanlig användare syns i Inställningar');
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

    await page.goto('http://127.0.0.1:8788/', { waitUntil: 'domcontentloaded' });
    await loggaInFranInstallningar(page, mock.adminKod);
    await oppnaInstallningar(page);
    await page.click('[data-auth="admin"]');
    await page.waitForSelector('#auth-nytt-namn');
    await page.fill('#auth-nytt-namn', 'Lag 1');
    await page.check('#auth-ny-gemensam');
    gemensamKryss = await kryssLage(page, '#auth-ny-gemensam');
    assert(gemensamKryss.checked && gemensamKryss.bg === 'rgb(34, 197, 94)', 'Gemensamt konto kan kryssas i');
    await page.click('[data-auth="skapa"]');
    await page.waitForSelector('.auth-visad-kod strong');
    const sharedKod = await page.locator('.auth-visad-kod strong').textContent();
    await page.click('[data-auth="stang-admin"]');
    await loggaInFranInstallningar(page, sharedKod);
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
    await testPage.route('**/*', (route) => {
      const url = route.request().url();
      if (url.includes('script.google.com') || url.includes('googleusercontent.com')) {
        return route.abort();
      }
      return route.continue();
    });
    await testPage.addInitScript(() => {
      localStorage.setItem('fack-mock', '1');
      if (!sessionStorage.getItem('pickr-ui-testlage-init')) {
        localStorage.removeItem('pickr-auto-lampa');
        sessionStorage.setItem('pickr-ui-testlage-init', '1');
      }
    });
    await testPage.goto('http://127.0.0.1:8788/', { waitUntil: 'domcontentloaded' });
    await testPage.waitForSelector('#app h1');
    assert(await testPage.locator('#app h1').first().textContent() === 'Pickr', 'testläge visar samma startsida');
    assert(await testPage.locator('#auth-overlay').count() === 1, 'testläge skapar inloggningsrutan');
    await testPage.click('text=Sök');
    await testPage.waitForSelector('#plock-historik');
    assert(await testPage.locator('[data-auth="login-oppna"]').count() === 0, 'testläge har ingen Logga in-knapp i Sök');
    await testPage.goto('http://127.0.0.1:8788/', { waitUntil: 'domcontentloaded' });
    await oppnaInstallningar(testPage);
    lampa = await autoLampaLage(testPage);
    assert(lampa.pressed === 'true' && lampa.checked, 'testläge visar auto-lampa på');
    await testPage.click('#auto-lampa-val');
    lampa = await autoLampaLage(testPage);
    assert(lampa.pressed === 'false' && lampa.lage === 'AV' && !lampa.checked, 'testläge: ett tryck stänger av auto-lampan');
    assert(await testPage.evaluate(() => localStorage.getItem('pickr-auto-lampa') === '0'), 'testläge sparar avstängd auto-lampa');
    await testPage.click('#auto-lampa-val');
    lampa = await autoLampaLage(testPage);
    assert(lampa.pressed === 'true' && lampa.lage === 'PÅ' && lampa.checked, 'testläge: andra trycket slår på auto-lampan');
    await testPage.reload({ waitUntil: 'domcontentloaded' });
    await oppnaInstallningar(testPage);
    lampa = await autoLampaLage(testPage);
    assert(lampa.pressed === 'true' && lampa.checked, 'testläge behåller auto-lampa efter omladdning');
    await testPage.click('#install-konto [data-auth="login-oppna"]');
    await testPage.waitForSelector('#auth-overlay:not([hidden])');
    const testFel = await testPage.locator('#auth-overlay').textContent();
    assert(String(testFel).includes('Testläge'), 'testläge förklarar att inloggning kräver avstängt testläge');
    assert(await testPage.locator('#auth-overlay .auth-knappar').count() === 1, 'testläge visar knappsatsen efter Logga in');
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
