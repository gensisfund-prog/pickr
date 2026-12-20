'use strict';

const { createStore, loadBackend, post, get } = require('./gas-mock');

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

function setup() {
  const store = createStore();
  const ctx = loadBackend(store);
  ctx.skapaForstaAdmin();
  const kod = store.logs.filter((l) => /^\d{6}$/.test(l)).pop();
  store.logs = [];
  return { store, ctx, adminKod: kod };
}

function login(ctx, kod) {
  return post(ctx, { action: 'login', kod });
}

(function run() {
  {
    const { ctx } = setup();
    const ping = post(ctx, { action: 'ping' });
    assert(!ping.ok && ping.code === 'auth', 'POST utan session nekas');
    const g = get(ctx, { action: 'plockstatus' });
    assert(!g.ok && g.code === 'auth', 'GET utan session nekas');
    const write = post(ctx, { action: 'plockaOrder', ordernr: '50162205', operator: 'Hack' });
    assert(!write.ok && write.code === 'auth', 'skrivning utan session nekas');
  }

  {
    const { ctx, adminKod } = setup();
    assert(/^\d{6}$/.test(adminKod), 'första admin får 6-siffrig kod i mockloggen');
    const svar = login(ctx, adminKod);
    assert(svar.ok && svar.token && svar.anvandare.roll === 'admin', 'admin kan logga in');
    const ping = post(ctx, { action: 'ping', token: svar.token });
    assert(ping.ok, 'inloggad ping fungerar');
    const start = post(ctx, { action: 'startInventering', token: svar.token });
    assert(start.ok && Array.isArray(start.plock), 'startInventering fungerar för inloggad');
  }

  {
    const { ctx, adminKod, store } = setup();
    const admin = login(ctx, adminKod);
    const skapad = post(ctx, { action: 'skapaAnvandare', token: admin.token, namn: 'Kim', roll: 'user' });
    assert(skapad.ok && /^\d{6}$/.test(skapad.kod), 'admin kan skapa användare');
    const user = login(ctx, skapad.kod);
    assert(user.ok && user.anvandare.namn === 'Kim', 'ny användare kan logga in');
    const lista = post(ctx, { action: 'listaAnvandare', token: user.token });
    assert(!lista.ok && lista.code === 'admin', 'vanlig användare kan inte lista användare');
    const skapa = post(ctx, { action: 'skapaAnvandare', token: user.token, namn: 'X' });
    assert(!skapa.ok && skapa.code === 'admin', 'vanlig användare kan inte skapa konton');
    const namn = post(ctx, { action: 'bytNamn', token: user.token, namn: 'Kimmo' });
    assert(namn.ok && namn.anvandare.namn === 'Kimmo', 'användare kan byta eget namn');

    const lagerTid = '2026-01-01 10:00:00';
    const fack = ctx;
    post(fack, { action: 'sparaPlocklista', token: admin.token, rader: [{ ordernr: '50162205', pos: '10', serienr: '1234567' }] });
    post(fack, { action: 'laggIn', token: user.token, fack: 'A1', ordernr: '50162205', pos: '10', serienr: '1234567' });
    const plock = post(fack, {
      action: 'plockaOrder',
      token: user.token,
      ordernr: '50162205',
      operator: 'Big Boss',
    });
    assert(plock.ok, 'inloggad användare kan plocka');
    const loggBlad = store.sheets.Plocklogg;
    const sista = loggBlad && loggBlad.rows[loggBlad.rows.length - 1];
    assert(sista && sista[4] === 'Kimmo', 'loggen använder inloggat namn, inte klientens operator');

    const annan = post(ctx, { action: 'skapaAnvandare', token: admin.token, namn: 'Alex', roll: 'user' });
    const alex = login(ctx, annan.kod);
    assert(alex.ok && alex.anvandare.namn === 'Alex', 'annan kod på samma klient blir den personen');
    const sessionKim = post(ctx, { action: 'session', token: user.token });
    const sessionAlex = post(ctx, { action: 'session', token: alex.token });
    assert(sessionKim.anvandare.namn === 'Kimmo' && sessionAlex.anvandare.namn === 'Alex', 'sessioner är knutna till person');
  }

  {
    const { ctx, adminKod, store } = setup();
    const admin = login(ctx, adminKod);
    store.now += 10 * 60 * 60 * 1000 + 1000;
    const efter = post(ctx, { action: 'ping', token: admin.token });
    assert(!efter.ok && efter.code === 'auth', 'session dör efter 10 timmar');
  }

  {
    const { ctx, adminKod } = setup();
    const admin = login(ctx, adminKod);
    const skapad = post(ctx, { action: 'skapaAnvandare', token: admin.token, namn: 'Kim' });
    const user = login(ctx, skapad.kod);
    const av = post(ctx, { action: 'sattAnvandareStatus', token: admin.token, userId: skapad.anvandare.id, status: 'inaktiv' });
    assert(av.ok, 'admin kan stänga av användare');
    const efter = post(ctx, { action: 'ping', token: user.token });
    assert(!efter.ok && efter.code === 'auth', 'avstängd användares session nekas');
    const igen = login(ctx, skapad.kod);
    assert(!igen.ok, 'avstängd användare kan inte logga in');
  }

  {
    const { ctx } = setup();
    let last = null;
    for (let i = 0; i < 8; i++) last = login(ctx, '000000');
    const las = login(ctx, '000000');
    assert(last && !last.ok, 'fel kod nekas');
    assert(las && las.code === 'last', 'upprepade fel låser inloggning');
  }

  {
    const { ctx, adminKod } = setup();
    const getLogin = get(ctx, { action: 'login', kod: adminKod });
    assert(!getLogin.ok, 'login via GET nekas');
    const getToken = get(ctx, { action: 'ping', token: 'abc' });
    assert(!getToken.ok, 'GET med token i adress nekas');
  }

  {
    const store = createStore();
    const ctx = loadBackend(store);
    let threw = false;
    try { ctx.skapaForstaAdmin(); } catch (e) { threw = false; }
    const kod = store.logs.filter((l) => /^\d{6}$/.test(l)).pop();
    let andra = false;
    try { ctx.skapaForstaAdmin(); } catch (e) { andra = true; }
    assert(!!kod && andra, 'första admin kan bara skapas en gång');
  }

  console.log(passed + ' passed, ' + failed + ' failed');
  if (failed) process.exit(1);
})();
