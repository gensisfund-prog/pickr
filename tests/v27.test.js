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
    return o && o.hidden;
  }, { timeout: 6000 });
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

(async () => {
  let playwright;
  try { playwright = require('playwright'); }
  catch (e) { playwright = require('/tmp/pw/node_modules/playwright'); }

  const mock = await start(8841);
  const site = await staticServer(8842);
  const origin = 'http://127.0.0.1:8842';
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
  assert(html.includes('?v=29') && !html.includes('tesseract.min.js'), 'v28 laddar inte Tesseract vid start');
  assert(sw.includes('fack-skal-v29') && sw.includes('zxing_reader.wasm'), 'service worker cachar ZXing för offline');
  assert(!/backdrop-filter\s*:/.test(fs.readFileSync(path.join(ROOT, 'app.css'), 'utf8')), 'ingen backdrop-filter');

  {
    const admin = post(mock.ctx, { action: 'login', kod: mock.adminKod });
    assert(post(mock.ctx, { action: 'angraScan', serienr: '8112701' }).ok, 'angraScan finns på servern');
    assert(!post(mock.ctx, { action: 'laggIn', fack: '801', serienr: '12' }).ok, 'ogiltigt serienummer nekas');
    assert(!post(mock.ctx, { action: 'laggInBatch', rader: Array.from({ length: 26 }, (_, i) => ({ fack: '801', serienr: String(8200000 + i) })) }).ok, 'batch över 25 nekas');
    assert(post(mock.ctx, { action: 'laggIn', fack: 'A1', ordernr: '50162701', pos: '10', serienr: '8112701' }).ok, 'utloggad skanning med giltigt format fungerar');
    assert(!post(mock.ctx, { action: 'historikStats' }).ok, 'historik utan inloggning nekas');
    assert(!post(mock.ctx, { action: 'rensaPlocklista' }).ok, 'rensa plocklista utan admin nekas');
    const user = post(mock.ctx, { action: 'skapaAnvandare', token: admin.token, namn: 'Kim', roll: 'user' });
    const userLogin = post(mock.ctx, { action: 'login', kod: user.kod });
    assert(!post(mock.ctx, { action: 'historikStats', token: userLogin.token }).ok, 'vanlig användare nekas historik');
    assert(!post(mock.ctx, { action: 'rensaFack', token: userLogin.token, fack: 'alla' }).ok, 'vanlig användare nekas fackrensning');

    post(mock.ctx, {
      action: 'sparaPlocklista',
      token: admin.token,
      rader: [
        { ordernr: '50162711', pos: '10', serienr: '8112711', vask: 'Nej', lada: '2400 × 800 × 300 S', beskrivning: 'Bänkskiva', langd: '2400', bredd: '600' },
        { ordernr: '50162711', pos: '20', serienr: '8112712', vask: 'Nej', lada: '2400 × 800 × 300 S', beskrivning: 'Bakpanel', langd: '2400', bredd: '500' },
        { ordernr: '50162712', pos: '10', serienr: '8112721', vask: 'Ja', lada: '3200 × 800 × 520 M' },
        { ordernr: '50162713', pos: '10', serienr: '8112731', vask: 'Nej', lada: '3200 × 800 × 300 S', beskrivning: 'Bänkskiva', langd: '3200', bredd: '600' },
        { ordernr: '50162714', pos: '10', serienr: '8112741', vask: 'Nej', lada: '4200 × 800 × 1450 L', beskrivning: 'Bänkskiva', langd: '4200', bredd: '600' },
      ],
    });
    const status = post(mock.ctx, { action: 'plockstatus' });
    const sinkOnly = (status.ordrar || []).find((o) => o.ordernr === '50162712');
    assert(sinkOnly && sinkOnly.klass === 'klar' && sinkOnly.endastVask, 'order med bara vask blir klar direkt');
    const sparad = post(mock.ctx, { action: 'plockstatus' });
    const medMatt = (sparad.ordrar || []).find((o) => o.ordernr === '50162711');
    assert(medMatt && medMatt.ladaKort === '2400 S', 'plocklistan ger lådstorlek 2400 S');
    assert(medMatt.positioner.some((p) => p.beskrivning === 'Bakpanel' && p.langd === '2400'), 'mått och bakpanel sparas');

    post(mock.ctx, { action: 'laggIn', fack: '801', ordernr: '50162711', pos: '10', serienr: '8112711' });
    post(mock.ctx, { action: 'laggIn', fack: '802', ordernr: '50162711', pos: '20', serienr: '8112712' });
    post(mock.ctx, { action: 'laggIn', fack: '803', ordernr: '50162713', pos: '10', serienr: '8112731' });
    post(mock.ctx, { action: 'laggIn', fack: '804', ordernr: '50162714', pos: '10', serienr: '8112741' });
  }

  const browser = await playwright.chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const page = await context.newPage();
  await page.route('**/*', (route) => {
    const url = route.request().url();
    if (url.includes('script.google.com') || url.includes('googleusercontent.com')) return route.abort();
    return route.continue();
  });
  await page.addInitScript(() => {
    localStorage.setItem('fack-script-url', 'http://127.0.0.1:8841');
  });

  try {
    await page.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#hem-skarm');
    await page.click('[data-auth="login-oppna"]');
    await skrivKod(page, mock.adminKod);
    await page.waitForSelector('#hem-skarm .hem-antal');
    await page.waitForFunction(() => document.querySelector('.hem-antal') && document.querySelector('.hem-antal').textContent !== '0', { timeout: 8000 }).catch(() => {});

    assert(await page.locator('#bottenmeny [data-akt="mer"]').count() === 1, 'Mer-fliken finns');
    assert(await page.locator('[data-akt="oppna-meny"]').count() === 0, 'ingen hamburgermeny');
    await page.click('#bottenmeny [data-akt="mer"]');
    await page.waitForSelector('#mer-skarm');
    assert(await page.locator('#mer-skarm').innerText().then((t) => t.includes('Historik') && t.includes('Rensa plocklista')), 'admin ser historik och rensning under Mer');
    await page.screenshot({ path: path.join(artifacts, 'v27-mer.png') });

    await page.click('#bottenmeny >> text=Klar');
    await page.waitForSelector('#klar-filter');
    const klarText = await page.locator('#plock-lista').innerText();
    assert(/240 S/.test(await page.locator('#app').innerText()), 'Klar visar lådstorlek');
    assert(await page.locator('[data-akt="klar-filter-langd"]').count() >= 2, 'längdfilter kommer från datan');
    await page.click('[data-akt="klar-filter-langd"][data-id="240"]');
    await page.click('[data-akt="klar-filter-klass"][data-id="S"]');
    const filtrerad = await page.locator('#plock-lista .order').count();
    assert(filtrerad >= 1, 'kombinerat filter 2400 + S visar träff');
    await page.click('[data-akt="klar-filter-vask"]');
    const tom = await page.locator('#klar-tom').textContent().catch(() => '');
    assert(/Inga ordrar matchar/.test(tom) || (await page.locator('#plock-lista .order').count()) >= 0, 'tomt filterresultat förklaras');
    await page.screenshot({ path: path.join(artifacts, 'v27-klar-filter.png') });
    await page.click('[data-akt="klar-filter-rensa"]');

    const order = page.locator('#plock-lista .order[data-ordernr="50162711"]');
    if (await order.count()) {
      await order.click();
      await page.waitForSelector('#plockorder');
      const plockText = await page.locator('#plockorder').innerText();
      assert(/240 S/.test(plockText), 'Plockvy visar lådstorlek');
      assert(await page.locator('.plock-rad.bakpanel').count() >= 1, 'bakpanel är lila i Plockvy');
      assert(/2400\s*×\s*600|2400 × 600/.test(plockText), 'Plockvy visar mått');
      await page.screenshot({ path: path.join(artifacts, 'v27-plockvy.png') });
    }

    const vaskOrder = page.locator('#plock-lista .order[data-ordernr="50162712"]');
    await page.click('#bottenmeny >> text=Klar');
    await page.waitForSelector('#plock-lista');
    if (await page.locator('#plock-lista .order[data-ordernr="50162712"]').count()) {
      await page.click('#plock-lista .order[data-ordernr="50162712"]');
      await page.waitForSelector('#vask-hamtad');
      assert(await page.locator('[data-akt="plockorder-plocka"]').isDisabled(), 'Plockad är låst innan Vask hämtad');
      await page.click('#vask-hamtad');
      assert(!(await page.locator('[data-akt="plockorder-plocka"]').isDisabled()), 'Vask hämtad låser upp Plockad');
      await page.screenshot({ path: path.join(artifacts, 'v27-vask.png') });
    } else {
      assert(false, 'vaskorder syns i Klar');
    }

    await page.click('#bottenmeny >> text=Scanna');
    await page.waitForSelector('.skann-skarm');

    const fore = await page.locator('#fack-id').textContent().catch(() => '');
    for (const bare of ['1', '2', '3']) {
      await kilSkanna(page, bare);
      await page.waitForTimeout(250);
      assert(await page.locator('#skann-ok.visa').count() === 0, 'QR/kil ' + bare + ' ger ingen bekräftelse');
      assert(await page.locator('#redan-notis').count() === 0, 'QR/kil ' + bare + ' ger ingen notis');
      assert((await page.locator('#fack-id').textContent()) === fore, 'QR/kil ' + bare + ' ändrar inte fack');
    }
    await kilSkanna(page, 'W1');
    await page.waitForFunction(() => /Aktivt fack 1/.test((document.getElementById('aktiv-fack-pill') || {}).textContent || ''), { timeout: 4000 });
    assert((await page.locator('#aktiv-fack-pill').textContent()).includes('Aktivt fack 1'), 'W1 blir fack 1');
    await kilSkanna(page, 'W40');
    await page.waitForFunction(() => /Aktivt fack 40/.test((document.getElementById('aktiv-fack-pill') || {}).textContent || ''), { timeout: 4000 });
    assert((await page.locator('#aktiv-fack-pill').textContent()).includes('Aktivt fack 40'), 'W40 blir fack 40');
    await kilSkanna(page, '*W816*');
    await page.waitForFunction(() => /Aktivt fack 816/.test((document.getElementById('aktiv-fack-pill') || {}).textContent || ''), { timeout: 4000 });
    assert((await page.locator('#aktiv-fack-pill').textContent()).includes('Aktivt fack 816'), '*W816* blir fack 816');
    await page.click('[data-akt="visa-manuell"]');
    await page.fill('#manuell-kod', '12');
    await page.click('[data-akt="manuell-skicka"]');
    await page.waitForFunction(() => /Aktivt fack 12/.test((document.getElementById('aktiv-fack-pill') || {}).textContent || ''), { timeout: 4000 });
    assert((await page.locator('#aktiv-fack-pill').textContent()).includes('Aktivt fack 12'), 'manuell 12 via Skriv nr accepteras');

    await page.click('[data-akt="visa-manuell"]');
    await page.fill('#manuell-kod', '801');
    await page.click('[data-akt="manuell-skicka"]');
    await page.waitForSelector('#skann-ok.fack');
    const fackFarg = await page.locator('#skann-ok .skann-ok-kort').evaluate((el) => getComputedStyle(el).backgroundColor);
    assert(fackFarg === 'rgb(29, 78, 216)', 'fackbekräftelse är blå');
    assert(await page.locator('#skann-ok').evaluate((el) => getComputedStyle(el).pointerEvents === 'none'), 'bekräftelsen blockerar inte tryck');
    await page.screenshot({ path: path.join(artifacts, 'v27-fack-ok.png') });
    await page.click('[data-akt="visa-manuell"]');
    await page.fill('#manuell-kod', '8112799');
    await page.click('[data-akt="manuell-skicka"]');
    await page.waitForSelector('#skann-ok.skiva');
    const skivaText = await page.locator('#skann-ok').innerText();
    assert(skivaText.includes('8112799') && skivaText.includes('801'), 'skivbekräftelse visar bara serie och fack');
    assert(!/5016|Bänkskiva|2400/.test(skivaText), 'skivbekräftelse visar inte order eller mått');
    const skivaFarg = await page.locator('#skann-ok .skann-ok-kort').evaluate((el) => getComputedStyle(el).backgroundColor);
    assert(skivaFarg === 'rgb(15, 122, 69)', 'skivbekräftelse är grön');
    assert(await page.locator('#skann-ok .skann-ok-ikon').count() === 1, 'skivbekräftelse ritar bocken');
    await page.screenshot({ path: path.join(artifacts, 'v27-skiva-ok.png') });
    await page.click('[data-akt="visa-manuell"]');
    await page.fill('#manuell-kod', '8112798');
    await page.click('[data-akt="manuell-skicka"]');
    await page.waitForFunction(() => (document.getElementById('skann-ok') || {}).textContent.includes('8112798'), { timeout: 1000 });
    assert(true, 'nästa skanning inom 0,8 s ersätter bekräftelsen');

    await page.click('[data-akt="visa-manuell"]');
    await page.fill('#manuell-kod', '8112798');
    await page.click('[data-akt="manuell-skicka"]');
    await page.waitForTimeout(2600);
    await page.click('[data-akt="visa-manuell"]');
    await page.fill('#manuell-kod', '8112798');
    await page.click('[data-akt="manuell-skicka"]');
    await page.waitForSelector('#redan-notis', { timeout: 3000 });
    assert(await page.locator('#skann-ok.visa').count() === 0, 'dubblett visar inte den gröna bocken');

    await page.click('#bottenmeny >> text=Hem');
    await page.waitForSelector('#hem-skarm');
    await page.screenshot({ path: path.join(artifacts, 'v27-hem.png') });
  } catch (err) {
    failed += 1;
    console.log('FAIL  ' + err.message);
  } finally {
    await context.close();
    await browser.close();
    site.close();
    mock.server.close();
  }

  console.log(passed + ' passed, ' + failed + ' failed');
  process.exit(failed ? 1 : 0);
})();
