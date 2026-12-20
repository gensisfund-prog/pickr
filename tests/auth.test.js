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
    assert(ping.ok, 'ping utan session fungerar');
    const g = get(ctx, { action: 'plockstatus' });
    assert(g.ok, 'GET plockstatus utan session fungerar');
    const start = post(ctx, { action: 'startInventering' });
    assert(start.ok, 'startInventering utan session fungerar');
    const lista = post(ctx, { action: 'sparaPlocklista', rader: [{ ordernr: '50162205', pos: '10', serienr: '1234567' }] });
    assert(lista.ok, 'sparaPlocklista utan session fungerar');
    const inn = post(ctx, { action: 'laggIn', fack: 'A1', ordernr: '50162205', pos: '10', serienr: '1234567' });
    assert(inn.ok, 'laggIn utan session fungerar');
    const write = post(ctx, { action: 'plockaOrder', ordernr: '50162205', operator: 'Kim' });
    assert(!write.ok && write.code === 'auth', 'plockaOrder utan session nekas');
    const getPick = get(ctx, { action: 'plockaOrder', ordernr: '50162205', operator: 'Kim' });
    assert(!getPick.ok && getPick.code === 'auth', 'GET plockaOrder nekas');
    const undo = post(ctx, { action: 'angraPlock', ordernr: '50162205', operator: 'Kim' });
    assert(!undo.ok && undo.code === 'auth', 'angraPlock utan session nekas');
  }

  {
    const { ctx, adminKod } = setup();
    assert(/^\d{6}$/.test(adminKod), 'första admin får 6-siffrig kod i mockloggen');
    const svar = login(ctx, adminKod);
    assert(svar.ok && svar.token && svar.anvandare.roll === 'admin', 'admin kan logga in');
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
    assert(skapad.anvandare.typ === 'personlig', 'nytt konto är personligt som standard');
    const namnLas = post(ctx, { action: 'bytNamn', token: user.token, namn: 'Kimmo' });
    assert(!namnLas.ok && namnLas.code === 'namn', 'personligt konto kan inte byta namn');

    post(ctx, { action: 'sparaPlocklista', rader: [{ ordernr: '50162205', pos: '10', serienr: '1234567' }] });
    post(ctx, { action: 'laggIn', fack: 'A1', ordernr: '50162205', pos: '10', serienr: '1234567' });
    const plock = post(ctx, {
      action: 'plockaOrder',
      token: user.token,
      ordernr: '50162205',
      operator: 'Big Boss',
    });
    assert(plock.ok, 'inloggad användare kan plocka');
    const loggBlad = store.sheets.Plocklogg;
    const sista = loggBlad && loggBlad.rows[loggBlad.rows.length - 1];
    assert(sista && sista[4] === 'Kim', 'loggen använder kontots namn, inte klientens operator');
    const angra = post(ctx, { action: 'angraPlock', token: user.token, ordernr: '50162205', operator: 'Big Boss' });
    assert(angra.ok, 'inloggad användare kan ångra plock');
    const angraLogg = store.sheets.Plocklogg.rows[store.sheets.Plocklogg.rows.length - 1];
    assert(angraLogg && angraLogg[4] === 'Kim', 'ångrad logg använder kontots namn');

    const gemensam = post(ctx, { action: 'skapaAnvandare', token: admin.token, namn: 'Lag 1', typ: 'gemensam' });
    assert(gemensam.ok && gemensam.anvandare.typ === 'gemensam', 'admin kan skapa gemensamt konto');
    const lag = login(ctx, gemensam.kod);
    const namnOk = post(ctx, { action: 'bytNamn', token: lag.token, namn: 'Kimmo' });
    assert(namnOk.ok && namnOk.anvandare.namn === 'Kimmo', 'gemensamt konto kan byta namn');

    const annan = post(ctx, { action: 'skapaAnvandare', token: admin.token, namn: 'Alex', roll: 'user' });
    const alex = login(ctx, annan.kod);
    assert(alex.ok && alex.anvandare.namn === 'Alex', 'annan kod blir den personen');
  }

  {
    const { ctx, adminKod, store } = setup();
    const admin = login(ctx, adminKod);
    store.now += 10 * 60 * 60 * 1000 + 1000;
    const efter = post(ctx, { action: 'session', token: admin.token });
    assert(!efter.ok && efter.code === 'auth', 'session dör efter 10 timmar');
    const pick = post(ctx, { action: 'plockaOrder', token: admin.token, ordernr: '50162205', operator: 'Big Boss' });
    assert(!pick.ok && pick.code === 'auth', 'utgången session kan inte plocka');
    const open = post(ctx, { action: 'ping' });
    assert(open.ok, 'läsning fungerar fortfarande efter utgången session');
  }

  {
    const { ctx, adminKod } = setup();
    const admin = login(ctx, adminKod);
    const skapad = post(ctx, { action: 'skapaAnvandare', token: admin.token, namn: 'Kim' });
    const user = login(ctx, skapad.kod);
    const av = post(ctx, { action: 'sattAnvandareStatus', token: admin.token, userId: skapad.anvandare.id, status: 'inaktiv' });
    assert(av.ok, 'admin kan stänga av användare');
    const efter = post(ctx, { action: 'plockaOrder', token: user.token, ordernr: '50162205', operator: 'Kim' });
    assert(!efter.ok && efter.code === 'auth', 'avstängd användares session nekas');
    const igen = login(ctx, skapad.kod);
    assert(!igen.ok, 'avstängd användare kan inte logga in');
  }

  {
    const { ctx, adminKod } = setup();
    const getLogin = get(ctx, { action: 'login', kod: adminKod });
    assert(!getLogin.ok, 'login via GET nekas');
    const admin = login(ctx, adminKod);
    const getToken = get(ctx, { action: 'session', token: admin.token });
    assert(!getToken.ok, 'session via GET med token i adress nekas');
    const getAdmin = get(ctx, { action: 'listaAnvandare', token: admin.token });
    assert(!getAdmin.ok, 'adminlista via GET nekas');
  }

  {
    const store = createStore();
    const ctx = loadBackend(store);
    ctx.skapaForstaAdmin();
    const kod = store.logs.filter((l) => /^\d{6}$/.test(l)).pop();
    let andra = false;
    try { ctx.skapaForstaAdmin(); } catch (e) { andra = true; }
    assert(!!kod && andra, 'första admin kan bara skapas en gång');
  }

  {
    const { ctx } = setup();
    const fel = login(ctx, '000000');
    assert(fel && !fel.ok, 'fel kod nekas');
  }

  console.log(passed + ' passed, ' + failed + ' failed');
  if (failed) process.exit(1);
})();
