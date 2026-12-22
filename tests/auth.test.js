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
    assert(!start.ok && start.code === 'auth', 'startInventering utan session nekas');
    const sparaInv = post(ctx, { action: 'sparaInventering', besokta: {}, rader: [] });
    assert(!sparaInv.ok && sparaInv.code === 'auth', 'sparaInventering utan session nekas');
    const taUt = post(ctx, { action: 'taUt', serienr: '1234567' });
    assert(!taUt.ok && taUt.code === 'auth', 'taUt utan session nekas');
    const lista = post(ctx, { action: 'sparaPlocklista', rader: [{ ordernr: '50162205', pos: '10', serienr: '1234567' }] });
    assert(!lista.ok && (lista.code === 'auth' || lista.code === 'admin'), 'sparaPlocklista utan admin nekas');
    const hist = post(ctx, { action: 'sokHistorik', q: '50162205' });
    assert(!hist.ok && hist.code === 'auth', 'sokHistorik utan session nekas');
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

    const userSave = post(ctx, { action: 'sparaPlocklista', token: user.token, rader: [{ ordernr: '50162205', pos: '10', serienr: '1234567' }] });
    assert(!userSave.ok && userSave.code === 'admin', 'vanlig användare kan inte spara plocklista');
    post(ctx, { action: 'sparaPlocklista', token: admin.token, rader: [{ ordernr: '50162205', pos: '10', serienr: '1234567' }] });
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

  {
    const { ctx, adminKod, store } = setup();
    const admin = login(ctx, adminKod);
    post(ctx, { action: 'sparaPlocklista', token: admin.token, rader: [{ ordernr: '50162205', pos: '10', serienr: '1234567' }] });
    post(ctx, { action: 'laggIn', fack: 'A1', ordernr: '50162205', pos: '10', serienr: '1234567' });
    post(ctx, { action: 'plockaOrder', token: admin.token, ordernr: '50162205', operator: 'X' });
    const igen = post(ctx, {
      action: 'sparaPlocklista',
      token: admin.token,
      rader: [
        { ordernr: '50162205', pos: '10', serienr: '1234567' },
        { ordernr: '50162206', pos: '11', serienr: '1234568' }
      ]
    });
    assert(igen.ok, 'admin kan ladda om plocklistan');
    const blad = store.sheets.Plocklista;
    const rad = blad.rows.find((r) => r[2] === '50162205');
    assert(rad && rad[8] === 'Big Boss' && rad[9] && rad[10], 'omladdad lista behåller plockad-status');
    const ny = blad.rows.find((r) => r[2] === '50162206');
    assert(ny && !ny[8], 'ny order på listan är inte plockad');
  }

  {
    const { ctx, adminKod } = setup();
    const admin = login(ctx, adminKod);
    const userSkapad = post(ctx, { action: 'skapaAnvandare', token: admin.token, namn: 'Kim' });
    const user = login(ctx, userSkapad.kod);
    post(ctx, { action: 'sparaPlocklista', token: admin.token, rader: [{ ordernr: '50162205', pos: '10', serienr: '1234567' }] });
    post(ctx, { action: 'laggIn', fack: 'B2', ordernr: '50162205', pos: '10', serienr: '1234567' });
    post(ctx, { action: 'plockaOrder', token: user.token, ordernr: '50162205', operator: 'Hack' });
    post(ctx, { action: 'angraPlock', token: user.token, ordernr: '50162205', operator: 'Hack' });
    const getHist = get(ctx, { action: 'sokHistorik', q: '50162205', token: user.token });
    assert(!getHist.ok, 'sokHistorik via GET nekas');
    const hist = post(ctx, { action: 'sokHistorik', token: user.token, q: '50162205' });
    assert(hist.ok && hist.traffar.length >= 2, 'inloggad användare kan söka historik');
    assert(hist.traffar[0].handelse === 'ÅNGRAD' && hist.traffar[1].handelse === 'PLOCKAD', 'historik är nyast först');
    assert(hist.traffar[0].operator === 'Kim' && hist.traffar[1].operator === 'Kim', 'historik visar kontots namn');
    const medMellanrum = post(ctx, { action: 'sokHistorik', token: user.token, q: '5016 2205' });
    assert(medMellanrum.ok && medMellanrum.traffar.length >= 2, 'ordernummer med mellanslag matchar');
    const gemensam = post(ctx, { action: 'skapaAnvandare', token: admin.token, namn: 'Lag 1', typ: 'gemensam' });
    const lag = login(ctx, gemensam.kod);
    post(ctx, { action: 'laggIn', fack: 'B2', ordernr: '50162205', pos: '10', serienr: '1234567' });
    post(ctx, { action: 'plockaOrder', token: lag.token, ordernr: '50162205', operator: 'Hack' });
    const namnSok = post(ctx, { action: 'sokHistorik', token: user.token, q: 'Lag 1' });
    assert(namnSok.ok && namnSok.traffar.some((r) => r.operator === 'Lag 1'), 'operatörsnamn med mellanslag matchar');
  }

  {
    const { ctx, adminKod, store } = setup();
    const a = 'device-aaa-111';
    const b = 'device-bbb-222';
    post(ctx, { action: 'login', kod: '000000', deviceId: a });
    post(ctx, { action: 'login', kod: '000000', deviceId: a });
    const tredje = post(ctx, { action: 'login', kod: '000000', deviceId: a });
    assert(tredje.code === 'vanta' && tredje.retryAfterSec === 5, 'efter 3 fel blir det 5 sekunders väntan');
    const annan = post(ctx, { action: 'login', kod: adminKod, deviceId: b });
    assert(annan.ok, 'annan enhet låses inte av fel på första enheten');
    store.now += 5000;
    const efter = post(ctx, { action: 'login', kod: adminKod, deviceId: a });
    assert(efter.ok, 'lyckad inloggning fungerar efter väntan');
    const igenFel = post(ctx, { action: 'login', kod: '000000', deviceId: a });
    assert(igenFel.code === 'kod', 'räknaren nollställs efter lyckad inloggning');
  }

  {
    const { ctx, adminKod, store } = setup();
    const admin = login(ctx, adminKod);
    post(ctx, { action: 'sparaPlocklista', token: admin.token, rader: [
      { ordernr: '50162205', pos: '10', serienr: '1234567' },
      { ordernr: '50162206', pos: '11', serienr: '1234568' }
    ] });
    post(ctx, { action: 'laggIn', fack: 'A1', ordernr: '50162205', pos: '10', serienr: '1234567' });
    post(ctx, { action: 'laggIn', fack: 'A2', ordernr: '50162206', pos: '11', serienr: '1234568' });
    const ett = post(ctx, { action: 'plockaOrder', token: admin.token, ordernr: '50162205' });
    const tva = post(ctx, { action: 'plockaOrder', token: admin.token, ordernr: '50162206' });
    assert(ett.ok && tva.ok, 'två plock sparas');
    const blad = store.sheets.Plocklista;
    const a = blad.rows.find((r) => r[2] === '50162205');
    const b = blad.rows.find((r) => r[2] === '50162206');
    assert(a && a[8] === 'Big Boss' && b && b[8] === 'Big Boss', 'batchskrivning uppdaterar båda plockraderna');
  }

  {
    const { ctx, adminKod, store } = setup();
    const admin = login(ctx, adminKod);
    post(ctx, { action: 'sparaPlocklista', token: admin.token, rader: [{ ordernr: '50162205', pos: '10', serienr: '1234567' }] });
    post(ctx, { action: 'laggIn', fack: 'A1', ordernr: '50162205', pos: '10', serienr: '1234567' });
    post(ctx, { action: 'plockaOrder', token: admin.token, ordernr: '50162205' });
    const inv = post(ctx, {
      action: 'sparaInventering',
      token: admin.token,
      besokta: { B2: ['1234567'] },
      rader: [{ fack: 'B2', ordernr: '50162205', pos: '10', id: '50162205-10', serienr: '1234567' }]
    });
    assert(inv.ok && inv.redanPlockade && inv.redanPlockade.indexOf('1234567') !== -1, 'inventering hoppar över redan plockad skiva');
    const fackRader = (store.sheets.Fack.rows || []).filter((r) => r[5] === '1234567');
    assert(fackRader.length === 1 && fackRader[0][6] === 'plockad', 'plockad skiva blir inte i fack igen');
    assert(!(inv.iFack || []).some((r) => r.serienr === '1234567'), 'startsvaret visar inte den plockade skivan som i fack');
  }

  {
    const { ctx, adminKod } = setup();
    const admin = login(ctx, adminKod);
    const skapad = post(ctx, { action: 'skapaAnvandare', token: admin.token, namn: 'Kim' });
    const user = login(ctx, skapad.kod);
    const getNy = get(ctx, { action: 'nyKodAnvandare', token: admin.token, userId: skapad.anvandare.id });
    assert(!getNy.ok, 'nyKodAnvandare via GET nekas');
    const userNy = post(ctx, { action: 'nyKodAnvandare', token: user.token, userId: skapad.anvandare.id });
    assert(!userNy.ok && userNy.code === 'admin', 'vanlig användare kan inte skapa ny kod');
    const ny = post(ctx, { action: 'nyKodAnvandare', token: admin.token, userId: skapad.anvandare.id });
    assert(ny.ok && /^\d{6}$/.test(ny.kod) && ny.kod !== skapad.kod, 'admin får en ny 6-siffrig kod en gång');
    const gammalSession = post(ctx, { action: 'session', token: user.token });
    assert(!gammalSession.ok && gammalSession.code === 'auth', 'gammal session dör när koden byts');
    const gammalKod = login(ctx, skapad.kod);
    assert(!gammalKod.ok, 'gammal kod slutar fungera');
    const nyLogin = login(ctx, ny.kod);
    assert(nyLogin.ok && nyLogin.anvandare.namn === 'Kim', 'nya koden loggar in samma konto');
    const getNamn = get(ctx, { action: 'bytNamnAdmin', token: admin.token, userId: skapad.anvandare.id, namn: 'Kimmo' });
    assert(!getNamn.ok, 'bytNamnAdmin via GET nekas');
    const userNamn = post(ctx, { action: 'bytNamnAdmin', token: nyLogin.token, userId: skapad.anvandare.id, namn: 'Kimmo' });
    assert(!userNamn.ok && userNamn.code === 'admin', 'vanlig användare kan inte byta namn som admin');
    const namn = post(ctx, { action: 'bytNamnAdmin', token: admin.token, userId: skapad.anvandare.id, namn: 'Kimmo' });
    assert(namn.ok && namn.anvandare.namn === 'Kimmo', 'admin kan byta namn på personligt konto');
    const efter = post(ctx, { action: 'session', token: nyLogin.token });
    assert(efter.ok && efter.anvandare.namn === 'Kimmo', 'sessionen visar det nya namnet');
  }

  {
    const { ctx, adminKod, store } = setup();
    const admin = login(ctx, adminKod);
    const userSkapad = post(ctx, { action: 'skapaAnvandare', token: admin.token, namn: 'Kim' });
    const user = login(ctx, userSkapad.kod);
    post(ctx, { action: 'sparaPlocklista', token: admin.token, rader: [{ ordernr: '50162205', pos: '10', serienr: '1234567' }] });
    post(ctx, { action: 'laggIn', fack: 'C3', ordernr: '50162205', pos: '10', serienr: '1234567' });
    post(ctx, { action: 'plockaOrder', token: user.token, ordernr: '50162205' });
    if (!store.sheets.Plocklogg) store.sheets.Plocklogg = { name: 'Plocklogg', rows: [], hidden: false, frozen: 0 };
    store.sheets.Plocklogg.rows.push(['2024-03-02 10:00:00', '7', '50999999', 'PLOCKAD', 'Kim', 'C3']);
    const getArkiv = get(ctx, { action: 'arkiveraPlocklogg', token: admin.token });
    assert(!getArkiv.ok, 'arkiveraPlocklogg via GET nekas');
    const userArkiv = post(ctx, { action: 'arkiveraPlocklogg', token: user.token });
    assert(!userArkiv.ok && userArkiv.code === 'admin', 'vanlig användare kan inte arkivera');
    const arkiv = post(ctx, { action: 'arkiveraPlocklogg', token: admin.token });
    assert(arkiv.ok && arkiv.arkiverade >= 1, 'admin kan arkivera äldre år');
    assert(store.sheets.Plocklogg_2024 && store.sheets.Plocklogg_2024.rows.some((r) => r[2] === '50999999'), 'äldre rad hamnar i Plocklogg_2024');
    const kvar = (store.sheets.Plocklogg.rows || []).some((r) => r[2] === '50999999');
    assert(!kvar, 'äldre rad lämnar aktuell Plocklogg');
    const hist = post(ctx, { action: 'sokHistorik', token: user.token, q: '50999999' });
    assert(hist.ok && hist.traffar.some((r) => r.ordernr === '50999999' && r.operator === 'Kim'), 'historik hittar arkiverad order');
    const utan = post(ctx, { action: 'sokHistorik', token: user.token, q: '50999999', inklArkiv: false });
    assert(utan.ok && !utan.traffar.some((r) => r.ordernr === '50999999'), 'sökning utan arkiv hoppar över äldre år');
    const sida = post(ctx, { action: 'sokHistorik', token: user.token, q: 'Kim', limit: 1, offset: 0 });
    assert(sida.ok && sida.traffar.length === 1 && sida.fler === true, 'historik kan sidindelas');
  }

  {
    const { ctx, adminKod } = setup();
    const admin = login(ctx, adminKod);
    const skyddade = ['plockaOrder', 'angraPlock', 'sparaPlocklista', 'sokHistorik', 'listaAnvandare', 'skapaAnvandare', 'sattAnvandareStatus', 'nyKodAnvandare', 'bytNamnAdmin', 'arkiveraPlocklogg', 'session', 'logout', 'bytNamn', 'startInventering', 'sparaInventering', 'taUt', 'rensaSenasteTimmen'];
    skyddade.forEach((action) => {
      const svar = get(ctx, { action, token: admin.token, kod: adminKod });
      assert(!svar.ok, action + ' via GET nekas');
    });
    const urlToken = get(ctx, { action: 'session', token: admin.token });
    assert(!urlToken.ok && !urlToken.token, 'GET-svar läcker inte token');
  }

  {
    const { ctx, adminKod, store } = setup();
    const admin = login(ctx, adminKod);
    const userSkapad = post(ctx, { action: 'skapaAnvandare', token: admin.token, namn: 'Kim' });
    const user = login(ctx, userSkapad.kod);
    const getRensa = get(ctx, { action: 'rensaSenasteTimmen', token: admin.token, plocklogg: true });
    assert(!getRensa.ok, 'rensaSenasteTimmen via GET nekas');
    const userRensa = post(ctx, { action: 'rensaSenasteTimmen', token: user.token, plocklogg: true });
    assert(!userRensa.ok && userRensa.code === 'admin', 'vanlig användare kan inte rensa senaste timmen');
    const tom = post(ctx, { action: 'rensaSenasteTimmen', token: admin.token });
    assert(!tom.ok, 'rensaSenasteTimmen utan val nekas');
    const ingen = post(ctx, { action: 'rensaSenasteTimmen', token: admin.token, plocklogg: false, plockstatus: false, fack: false });
    assert(!ingen.ok, 'rensaSenasteTimmen med alla val av nekas');

    post(ctx, { action: 'sparaPlocklista', token: admin.token, rader: [
      { ordernr: '50162205', pos: '10', serienr: '1234567' },
      { ordernr: '50162206', pos: '11', serienr: '1234568' }
    ] });
    post(ctx, { action: 'laggIn', fack: 'A1', ordernr: '50162205', pos: '10', serienr: '1234567' });
    post(ctx, { action: 'laggIn', fack: 'A2', ordernr: '50162206', pos: '11', serienr: '1234568' });
    post(ctx, { action: 'plockaOrder', token: admin.token, ordernr: '50162205' });
    post(ctx, { action: 'plockaOrder', token: admin.token, ordernr: '50162206' });

    if (!store.sheets.Plocklogg) store.sheets.Plocklogg = { name: 'Plocklogg', rows: [], hidden: false, frozen: 0 };
    if (!store.sheets.Plocklogg.rows.length) store.sheets.Plocklogg.rows.push(['tid', 'plocklistenr', 'ordernr', 'handelse', 'operator', 'fack']);
    store.sheets.Plocklogg.rows.push(['2020-01-01 10:00:00', '1', '50999991', 'PLOCKAD', 'Kim', 'Z9']);
    const gammalIso = '2020-01-01T10:00:00.000Z';
    store.sheets.Fack.rows.push(['2020-01-01 10:00:00', 'Z9', '50999993', '10', '50999993-10', '1111111', 'i fack', '', '']);

    store.now += 61 * 60 * 1000;
    post(ctx, { action: 'laggIn', fack: 'B2', ordernr: '50162207', pos: '12', serienr: '1234569' });
    post(ctx, { action: 'sparaPlocklista', token: admin.token, rader: [
      { ordernr: '50162205', pos: '10', serienr: '1234567' },
      { ordernr: '50162206', pos: '11', serienr: '1234568' },
      { ordernr: '50162207', pos: '12', serienr: '1234569' }
    ] });
    post(ctx, { action: 'plockaOrder', token: admin.token, ordernr: '50162207' });

    const baraLogg = post(ctx, { action: 'rensaSenasteTimmen', token: admin.token, plocklogg: true });
    assert(baraLogg.ok && baraLogg.rensat && baraLogg.rensat.plocklogg >= 1 && baraLogg.rensat.plockstatus === 0 && baraLogg.rensat.fack === 0, 'rensar bara Plocklogg när bara den är vald');
    assert((store.sheets.Plocklogg.rows || []).some((r) => r[2] === '50999991'), 'plocklogg äldre än 60 minuter lämnas orörd');
    assert(!(store.sheets.Plocklogg.rows || []).some((r) => r[2] === '50162207'), 'ny plocklogg från senaste timmen tas bort');
    const kvarPlock = (store.sheets.Plocklista.rows || []).find((r) => r[2] === '50162207');
    assert(kvarPlock && kvarPlock[8], 'plockstatus lämnas när bara Plocklogg rensas');
    assert((store.sheets.Fack.rows || []).some((r) => r[5] === '1234569'), 'Fack lämnas när bara Plocklogg rensas');

    store.sheets.Plocklista.rows.push(['99', '50999992-10', '50999992', '10', '7654321', '', '', '2020-01-01 10:00:00', 'Kim', '10:00', gammalIso]);
    const baraStatus = post(ctx, { action: 'rensaSenasteTimmen', token: admin.token, plockstatus: true });
    assert(baraStatus.ok && baraStatus.rensat.plockstatus >= 1 && baraStatus.rensat.plocklogg === 0 && baraStatus.rensat.fack === 0, 'återställer bara plockstatus när bara den är vald');
    const nyStatus = (store.sheets.Plocklista.rows || []).find((r) => r[2] === '50162207');
    assert(nyStatus && !nyStatus[8] && !nyStatus[9] && !nyStatus[10], 'plockstatus från senaste timmen nollställs');
    const gammalStatus = (store.sheets.Plocklista.rows || []).find((r) => r[2] === '50999992');
    assert(gammalStatus && gammalStatus[8] === 'Kim' && gammalStatus[10] === gammalIso, 'plockstatus äldre än 60 minuter lämnas orörd');

    const baraFack = post(ctx, { action: 'rensaSenasteTimmen', token: admin.token, fack: true });
    assert(baraFack.ok && baraFack.rensat.fack >= 1 && baraFack.rensat.plocklogg === 0 && baraFack.rensat.plockstatus === 0, 'rensar bara Fack när bara den är vald');
    assert(!(store.sheets.Fack.rows || []).some((r) => r[5] === '1234569'), 'fackrad från senaste timmen tas bort');
    assert((store.sheets.Fack.rows || []).some((r) => r[5] === '1111111'), 'fackrad äldre än 60 minuter lämnas orörd');

    post(ctx, { action: 'laggIn', fack: 'C3', ordernr: '50162208', pos: '13', serienr: '1234570' });
    post(ctx, { action: 'sparaPlocklista', token: admin.token, rader: [
      { ordernr: '50162205', pos: '10', serienr: '1234567' },
      { ordernr: '50162208', pos: '13', serienr: '1234570' }
    ] });
    post(ctx, { action: 'plockaOrder', token: admin.token, ordernr: '50162208' });
    store.sheets.Plocklista.rows.push(['99', '50999992-10', '50999992', '10', '7654321', '', '', '2020-01-01 10:00:00', 'Kim', '10:00', gammalIso]);
    const alla = post(ctx, { action: 'rensaSenasteTimmen', token: admin.token, plocklogg: true, plockstatus: true, fack: true });
    assert(alla.ok && alla.rensat.plocklogg >= 1 && alla.rensat.plockstatus >= 1 && alla.rensat.fack >= 1, 'rensar alla tre valen');
    assert((store.sheets.Plocklogg.rows || []).some((r) => r[2] === '50999991'), 'äldre plocklogg finns kvar efter full rensning');
    assert((store.sheets.Fack.rows || []).some((r) => r[5] === '1111111'), 'äldre fackrad finns kvar efter full rensning');
    const gammalKvar = (store.sheets.Plocklista.rows || []).find((r) => r[2] === '50999992');
    assert(gammalKvar && gammalKvar[8] === 'Kim', 'äldre plockstatus finns kvar efter full rensning');
  }

  {
    const { ctx, adminKod } = setup();
    const admin = login(ctx, adminKod);
    const start = post(ctx, { action: 'startInventering', token: admin.token });
    assert(start.ok, 'startInventering med session fungerar');
    const sparaInv = post(ctx, { action: 'sparaInventering', token: admin.token, besokta: {}, rader: [] });
    assert(sparaInv.ok, 'sparaInventering med session fungerar');
  }

  {
    const { ctx, adminKod, store } = setup();
    const admin = login(ctx, adminKod);
    post(ctx, { action: 'sparaPlocklista', token: admin.token, rader: [{ ordernr: '50162205', pos: '10', serienr: '1234567' }] });
    post(ctx, { action: 'laggIn', fack: 'A1', ordernr: '50162205', pos: '10', serienr: '1234567' });
    store.now += 61 * 60 * 1000;
    const gammalTid = '2020-01-01 10:00:00';
    const nyss = ctx.nuTid();
    store.sheets.Fack.rows.push([gammalTid, 'Z8', '50999994', '10', '50999994-10', '2222222', 'plockad', nyss, '']);
    const rensaFack = post(ctx, { action: 'rensaSenasteTimmen', token: admin.token, fack: true });
    assert(rensaFack.ok, 'fackrensning med gammal rad och ny uttagstid lyckas');
    const gammalUttagen = (store.sheets.Fack.rows || []).find((r) => r[5] === '2222222');
    assert(gammalUttagen && gammalUttagen[0] === gammalTid && gammalUttagen[7] === nyss, 'gammal Fack-rad med ny uttagen_tid raderas inte');
  }

  {
    const { ctx, adminKod, store } = setup();
    const admin = login(ctx, adminKod);
    post(ctx, { action: 'sparaPlocklista', token: admin.token, rader: [{ ordernr: '50162205', pos: '10', serienr: '1234567' }] });
    post(ctx, { action: 'laggIn', fack: 'A1', ordernr: '50162205', pos: '10', serienr: '1234567' });
    const plock = post(ctx, { action: 'plockaOrder', token: admin.token, ordernr: '50162205' });
    assert(plock.ok, 'order kan plockas före plockstatusrensning');
    const fore = (store.sheets.Fack.rows || []).find((r) => r[5] === '1234567');
    assert(fore && fore[6] === 'plockad' && fore[7], 'plockning markerar Fack-raden som plockad');
    const ater = post(ctx, { action: 'rensaSenasteTimmen', token: admin.token, plockstatus: true });
    assert(ater.ok && ater.rensat.plockstatus >= 1, 'plockstatusrensning återställer senaste plocket');
    const efter = (store.sheets.Fack.rows || []).find((r) => r[5] === '1234567');
    assert(efter && efter[6] === 'i fack' && !efter[7], 'plockstatusrensning lägger tillbaka Fack-raden i facket');
    const lista = (store.sheets.Plocklista.rows || []).find((r) => r[2] === '50162205');
    assert(lista && !lista[8] && !lista[9] && !lista[10], 'plockstatusrensning nollställer Plocklista');
    const start = post(ctx, { action: 'startInventering', token: admin.token });
    assert(start.ok && (start.iFack || []).some((r) => r.serienr === '1234567'), 'återställd skiva syns som i fack');
    const igen = post(ctx, { action: 'plockaOrder', token: admin.token, ordernr: '50162205' });
    assert(igen.ok, 'återställd order går att plocka igen');
  }

  {
    const { ctx } = setup();
    assert(ctx.tidTillMs('9999') === 0, 'bogus tidssträng 9999 ger 0');
    assert(ctx.inomSenasteTimmen('9999', Date.now() - 60 * 60 * 1000) === false, '9999 räknas aldrig som senaste timmen');
    const framtid = String(Date.now() + 10 * 60 * 1000);
    assert(ctx.inomSenasteTimmen(framtid, Date.now() - 60 * 60 * 1000) === false, 'framtida epoch mer än 60 s framåt räknas inte');
  }

  console.log(passed + ' passed, ' + failed + ' failed');
  if (failed) process.exit(1);
})();
