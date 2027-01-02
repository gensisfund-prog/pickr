/**
 * Pickr / Fack. Klistra in HELA den här filen i Apps Script.
 * Lämna KALKYL_ID tom om du öppnat skriptet från kalkylbladet
 * (Tillägg → Apps Script). Fyll bara i id om skriptet är fristående.
 * Första admin skapas med funktionen skapaForstaAdmin i editorn.
 * Inga koder eller hemligheter ligger i den här filen.
 */
var KALKYL_ID = '';

const KOLUMNER_FACK = ['tid', 'fack', 'ordernr', 'pos', 'id', 'serienr', 'status', 'uttagen_tid', 'flagga'];
const KOLUMNER_PLOCK = ['rad', 'id', 'ordernr', 'pos', 'serienr', 'vask', 'lada', 'tid', 'plockad_av', 'plockad_tid', 'plockad_iso', 'beskrivning', 'langd', 'bredd'];
const KOLUMNER_PLOCK_V26 = ['rad', 'id', 'ordernr', 'pos', 'serienr', 'vask', 'lada', 'tid', 'plockad_av', 'plockad_tid', 'plockad_iso'];
const KOLUMNER_PLOCK_FORE = ['rad', 'id', 'ordernr', 'pos', 'serienr', 'vask', 'lada', 'tid'];
const KOLUMNER_PLOCK_GAMLA = ['rad', 'id', 'ordernr', 'pos', 'serienr', 'tid'];
const KOLUMNER_LOGG = ['tid', 'plocklistenr', 'ordernr', 'handelse', 'operator', 'fack', 'start_iso', 'sekunder', 'skivor'];
const KOLUMNER_LOGG_V26 = ['tid', 'plocklistenr', 'ordernr', 'handelse', 'operator', 'fack'];
const PICKR_BACKEND = 30;
const PICKR_REV_KEY = 'PICKR_REV';
const BATCH_TAK = 25;
const KOLUMNER_MAPP = ['serienr', 'id', 'ordernr', 'pos', 'tid'];
const KOLUMNER_ANVANDARE = ['id', 'namn', 'roll', 'typ', 'status', 'salt', 'kod_hash', 'kod_lookup', 'skapad', 'uppdaterad'];
const KOLUMNER_SESSION = ['token_hash', 'user_id', 'skapad', 'expires'];
const SESSION_MS = 10 * 60 * 60 * 1000;
var AUTH_ANVANDARE = null;

/** Medelkonfidens, 0–100, som krävs av båda OCR-passen för att spara direkt. */
const SAKER_MEDEL = 90;
/** Lägsta konfidens per tecken i den fria läsningen. */
const SAKER_TECKEN = 85;

function lasText(v) {
  let s = String(v == null ? '' : v).trim();
  if (s.startsWith("'")) s = s.slice(1).trim();
  return s;
}

function somText(v) {
  const s = lasText(v);
  if (/^[=+\-@]/.test(s)) return `'${s}`;
  return s;
}

function giltigOrdernr(s) {
  return /^\d{8}$/.test(lasText(s));
}

function giltigPos(s) {
  return /^\d{2,3}$/.test(lasText(s));
}

function byggId(ordernr, pos) {
  const o = lasText(ordernr);
  const p = lasText(pos);
  if (!giltigOrdernr(o) || !giltigPos(p)) return '';
  return `${o}-${p}`;
}

function tidNu(date = new Date()) {
  const delar = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Europe/Stockholm',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const m = {};
  for (const del of delar) m[del.type] = del.value;
  return `${m.year}-${m.month}-${m.day} ${m.hour}:${m.minute}:${m.second}`;
}

function publik(rad) {
  return {
    tid: lasText(rad.tid),
    fack: lasText(rad.fack),
    ordernr: lasText(rad.ordernr),
    pos: lasText(rad.pos),
    id: lasText(rad.id),
    serienr: lasText(rad.serienr),
    status: lasText(rad.status),
    uttagen_tid: lasText(rad.uttagen_tid),
    flagga: lasText(rad.flagga),
  };
}

function felSvar(code, message) {
  return { ok: false, code, message };
}

function endaId(text) {
  const raw = String(text || '');
  const re = /(?:^|\D)(\d{8})-(\d{2,3})(?!\d)/g;
  const found = [];
  let m;
  while ((m = re.exec(raw))) {
    found.push({ ordernr: m[1], pos: m[2], id: `${m[1]}-${m[2]}` });
  }
  const unika = [...new Map(found.map((f) => [f.id, f])).values()];
  if (unika.length !== 1) return null;
  const id = unika[0];
  const rest = raw.replace(id.id, '');
  if (/(?:^|\D)\d{8}(?!\d)/.test(rest)) return null;
  return id;
}

function teckenForId(tecken, id) {
  if (!tecken || !tecken.length || !id) return null;
  const chars = [];
  for (const t of tecken) {
    const sym = String(t.symbol ?? t.text ?? '');
    for (const ch of sym) chars.push({ symbol: ch, confidence: Number(t.confidence) });
  }
  const text = chars.map((c) => c.symbol).join('');
  const idx = text.indexOf(id);
  if (idx < 0) return null;
  return chars.slice(idx, idx + id.length);
}

function medelVarde(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : -1;
}

function exaktOrd(ord, id) {
  return (ord || []).some((o) => lasText(o.text) === id && medelVarde(o.confidence) >= SAKER_MEDEL);
}

/**
 * Autospara bara när whitelist-passet och den fria läsningen ger samma id,
 * båda med hög medelkonfidens, och varje tecken i den fria läsningen är säkert.
 * Ett felaktigt sparat nummer är värre än manuell inmatning.
 */
function bedomEtikett(vit, fri) {
  const tom = { saker: false, id: '', ordernr: '', pos: '', orsak: 'ingen' };
  const a = endaId(vit && vit.text);
  const b = endaId(fri && fri.text);
  if (!a || !b || a.id !== b.id) {
    return { ...tom, orsak: a && b && a.id !== b.id ? 'olika' : 'osaker' };
  }
  if (medelVarde(vit.confidence) < 70 || medelVarde(fri.confidence) < 70) {
    return { saker: false, id: a.id, ordernr: a.ordernr, pos: a.pos, orsak: 'osaker' };
  }
  const vitTecken = teckenForId(vit.tecken, a.id);
  const friTecken = teckenForId(fri.tecken, a.id);
  const vitHar = vitTecken && vitTecken.length === a.id.length;
  const friHar = friTecken && friTecken.length === a.id.length;
  if (vitHar && friHar) {
    const vitMedel = teckenMedel(vitTecken, a.id.length);
    const friMedel = teckenMedel(friTecken, a.id.length);
    if (vitMedel >= SAKER_MEDEL && friMedel >= SAKER_MEDEL) {
      return { saker: true, id: a.id, ordernr: a.ordernr, pos: a.pos, orsak: '' };
    }
    return { saker: false, id: a.id, ordernr: a.ordernr, pos: a.pos, orsak: 'tecken' };
  }
  if (exaktOrd(vit.ord, a.id) && exaktOrd(fri.ord, a.id)) {
    return { saker: true, id: a.id, ordernr: a.ordernr, pos: a.pos, orsak: '' };
  }
  return { saker: false, id: a.id, ordernr: a.ordernr, pos: a.pos, orsak: 'tecken' };
}

function teckenMedel(tecken, langd) {
  if (!tecken || tecken.length !== langd) return -1;
  let summa = 0;
  for (const teckenRad of tecken) {
    if (!(teckenRad.confidence >= SAKER_TECKEN)) return -1;
    summa += teckenRad.confidence;
  }
  return summa / tecken.length;
}

function dubbletter(rader, { serienr, ordernr, pos }) {
  const inne = (rader || []).filter((r) => lasText(r.status) === 'i fack');
  const traffar = [];
  const sedda = new Set();
  for (const r of inne) {
    let orsak = '';
    if (lasText(r.serienr) === serienr) orsak = 'serienr';
    else if (ordernr && pos && lasText(r.ordernr) === ordernr && lasText(r.pos) === pos) orsak = 'id';
    if (!orsak) continue;
    const nyckel = `${lasText(r.tid)}|${lasText(r.serienr)}|${lasText(r.fack)}`;
    if (sedda.has(nyckel)) continue;
    sedda.add(nyckel);
    traffar.push({ ...publik(r), orsak });
  }
  return traffar;
}

function dubblettMeddelande(traffar) {
  if (!traffar || !traffar.length) return '';
  if (traffar.length === 1) {
    const t = traffar[0];
    if (t.orsak === 'serienr') return `Serienumret ligger redan i fack ${t.fack}.`;
    return `Positionen ${t.id} ligger redan i fack ${t.fack}.`;
  }
  return traffar.map((t) => (
    t.orsak === 'serienr'
      ? `Serienumret ligger redan i fack ${t.fack}.`
      : `Positionen ${t.id} ligger redan i fack ${t.fack}.`
  )).join(' ');
}

function giltigFackKod(fack) {
  const s = lasText(fack);
  if (!s || s.length > 20) return false;
  if (/^banan$/i.test(s)) return true;
  return /^(?:W)?[A-Za-z]?\d{1,6}$/i.test(s);
}

function giltigSerie(serienr) {
  return /^\d{7}$/.test(lasText(serienr));
}

function laggIn(rader, input, nu) {
  const fack = lasText(input && input.fack);
  const ordernr = lasText(input && input.ordernr);
  const pos = lasText(input && input.pos);
  const serienr = lasText(input && input.serienr);
  if (!fack) return felSvar('validering', 'Fack saknas.');
  if (!giltigFackKod(fack)) return felSvar('validering', 'Facket måste vara ett nummer, W-kod eller Banan.');
  const utanLista = !ordernr && !pos;
  const id = utanLista ? '' : byggId(ordernr, pos);
  if (!utanLista && !id) {
    return felSvar('validering', 'Numret måste vara 8 siffror, bindestreck och position med 2 eller 3 siffror.');
  }
  if (!serienr) return felSvar('validering', 'Serienummer saknas.');
  if (!giltigSerie(serienr)) return felSvar('validering', 'Serienumret ska vara 7 siffror.');
  const inne = (rader || []).filter((r) => lasText(r.status) === 'i fack' && lasText(r.serienr) === serienr);
  if (inne.length) {
    const befintlig = inne[0];
    const samma = lasText(befintlig.fack) === fack;
    return {
      ok: false,
      code: samma ? 'redan' : 'dubblett',
      message: samma
        ? `${serienr} ligger redan i fack ${fack}.`
        : `Dubblett: ${serienr} ligger redan i fack ${lasText(befintlig.fack)} — inget ändrat`,
      fack: lasText(befintlig.fack),
      traffar: inne.map(publik),
    };
  }
  if (id && !(input && input.tvinga)) {
    const traffar = dubbletter(rader, { serienr, ordernr, pos }).filter((t) => t.orsak === 'id');
    if (traffar.length) {
      return { ok: false, code: 'dubblett', message: dubblettMeddelande(traffar), traffar };
    }
  }
  return {
    ok: true,
    rad: {
      tid: nu,
      fack,
      ordernr: id ? ordernr : '',
      pos: id ? pos : '',
      id,
      serienr,
      status: 'i fack',
      uttagen_tid: '',
      flagga: id ? '' : 'ej-lista',
    },
  };
}

function jamforTid(a, b) {
  if (a.tid === b.tid) return 0;
  return a.tid < b.tid ? 1 : -1;
}

function sok(rader, q) {
  const s = lasText(q).replace(/\s/g, '');
  let traffar;
  if (/^\d{4}$/.test(s)) {
    traffar = (rader || []).filter((r) => lasText(r.ordernr).endsWith(s));
  } else if (/^\d{8}$/.test(s)) {
    traffar = (rader || []).filter((r) => lasText(r.ordernr) === s);
  } else if (/^\d{8}-\d{2,3}$/.test(s)) {
    traffar = (rader || []).filter((r) => lasText(r.id) === s);
  } else {
    return felSvar('validering', 'Skriv de fyra sista siffrorna eller hela ordernumret (8 siffror).');
  }
  traffar = traffar.map(publik).sort((a, b) => {
    const ai = a.status === 'i fack' ? 0 : 1;
    const bi = b.status === 'i fack' ? 0 : 1;
    if (ai !== bi) return ai - bi;
    return jamforTid(a, b);
  });
  return { ok: true, traffar };
}

function taUt(rader, val, nu) {
  const serienr = lasText(val && val.serienr);
  const ordernr = lasText(val && val.ordernr);
  const pos = lasText(val && val.pos);
  const tid = lasText(val && val.tid);
  const fack = lasText(val && val.fack);
  if (!serienr && !ordernr && !tid) {
    return felSvar('validering', 'Skanna etiketten eller skriv numret.');
  }
  if (ordernr && !giltigOrdernr(ordernr)) {
    return felSvar('validering', 'Ordernumret måste vara exakt 8 siffror.');
  }
  if (pos && !giltigPos(pos)) {
    return felSvar('validering', 'Positionen måste vara 2 eller 3 siffror.');
  }
  const alla = rader || [];
  const inne = alla.filter((r) => lasText(r.status) === 'i fack');
  let traffar = inne.slice();
  if (tid) traffar = traffar.filter((r) => lasText(r.tid) === tid);
  if (fack && (tid || serienr)) traffar = traffar.filter((r) => lasText(r.fack) === fack);
  if (serienr) {
    const viaSerie = traffar.filter((r) => lasText(r.serienr) === serienr);
    if (viaSerie.length) traffar = viaSerie;
    else if (ordernr && pos) traffar = inne.filter((r) => lasText(r.ordernr) === ordernr && lasText(r.pos) === pos);
    else traffar = [];
  } else if (!tid && ordernr && pos) {
    traffar = traffar.filter((r) => lasText(r.ordernr) === ordernr && lasText(r.pos) === pos);
  } else if (!tid && ordernr) {
    traffar = traffar.filter((r) => lasText(r.ordernr) === ordernr);
  }
  if (traffar.length === 1) {
    const rad = { ...publik(traffar[0]), status: 'uttagen', uttagen_tid: nu };
    if (traffar[0].radnummer) rad.radnummer = traffar[0].radnummer;
    return { ok: true, rad };
  }
  if (traffar.length > 1) {
    return { ok: false, code: 'flera', message: 'Flera skivor matchar. Välj en.', traffar: traffar.map(publik) };
  }
  const ute = alla.filter((r) => lasText(r.status) === 'uttagen' && (
    (serienr && lasText(r.serienr) === serienr)
    || (!serienr && ordernr && pos && lasText(r.ordernr) === ordernr && lasText(r.pos) === pos)
    || (!serienr && !pos && ordernr && lasText(r.ordernr) === ordernr)
  ));
  if (ute.length) {
    const senast = ute.map(publik).sort(jamforTid)[0];
    return {
      ok: false,
      code: 'redan',
      message: 'Skivan är redan uttagen.',
      fack: senast.fack,
      ordernr: senast.ordernr,
      pos: senast.pos,
      id: senast.id,
      serienr: senast.serienr,
      uttagen_tid: senast.uttagen_tid,
    };
  }
  return felSvar('saknas', 'Ingen skiva i fack matchar.');
}

function giltigScriptUrl(url) {
  try {
    const u = new URL(lasText(url));
    return u.protocol === 'https:'
      && /\/exec$/.test(u.pathname)
      && (u.hostname === 'script.google.com' || u.hostname.endsWith('.googleusercontent.com'));
  } catch {
    return false;
  }
}

function normNamn(s) {
  return lasText(s)
    .toLowerCase()
    .replace(/[åä]/g, 'a')
    .replace(/ö/g, 'o')
    .replace(/[\s._\-]/g, '');
}

const ORDER_NAMN = new Set(['ordernr', 'ordernummer', 'order']);
const POS_NAMN = new Set(['pos', 'position', 'positionsnr', 'posnr']);
const ID_NAMN = new Set(['id', 'etikett', 'etikettid', 'nummer', 'ordernrpos']);
const SERIE_NAMN = new Set(['serienr', 'serienummer', 'serial', 'serie', 'streckkod']);

function delaCsv(line, delim) {
  const out = [];
  let cur = '';
  let quote = false;
  const rad = String(line);
  for (let i = 0; i < rad.length; i += 1) {
    const ch = rad[i];
    if (quote) {
      if (ch === '"') {
        if (rad[i + 1] === '"') {
          cur += '"';
          i += 1;
        } else quote = false;
      } else cur += ch;
    } else if (ch === '"') quote = true;
    else if (ch === delim) {
      out.push(cur.trim());
      cur = '';
    } else cur += ch;
  }
  out.push(cur.trim());
  return out;
}

function tomt() {
  return { ok: false, rader: [], varningar: ['Ingen text att läsa.'], ofullstandiga: 0 };
}

function valjDelim(lines) {
  const kandidater = [';', '\t', ','];
  let bast = '';
  let bastPoang = 0;
  for (const d of kandidater) {
    const poang = lines.filter((l) => delaCsv(l, d).length > 1).length;
    if (poang > bastPoang) {
      bastPoang = poang;
      bast = d;
    }
  }
  if (!bast) return '';
  if (lines.length === 1) return bastPoang === 1 ? bast : '';
  if (bastPoang >= Math.ceil(lines.length * 0.6)) return bast;
  return '';
}

function arHeader(cells) {
  return cells.some((c) => /[A-Za-zÅÄÖåäö]{2,}/.test(c));
}

function fullIdIText(s) {
  const m = /(?:^|\D)(\d{8})-(\d{2,3})(?!\d)/.exec(lasText(s));
  if (!m) return null;
  return { ordernr: m[1], pos: m[2], id: `${m[1]}-${m[2]}` };
}

function baraOrder(s) {
  const t = lasText(s);
  return /^\d{8}$/.test(t) ? t : '';
}

function baraPos(s) {
  const t = lasText(s);
  return /^\d{2,3}$/.test(t) ? t : '';
}

function giltigSerie(s) {
  const t = lasText(s);
  if (!t || t.length < 2 || t.length > 80) return '';
  if (fullIdIText(t) || baraOrder(t) || baraPos(t)) return '';
  if (!/^[A-Za-z0-9][A-Za-z0-9._+/-]*$/.test(t)) return '';
  return t;
}

function serieICeller(cells, rad) {
  for (const cell of cells) {
    if (!cell || cell === rad.id || cell === rad.ordernr || cell === rad.pos) continue;
    const serie = giltigSerie(cell);
    if (serie) return serie;
  }
  return '';
}

function medSerie(rad, cells, serieKol) {
  const franKol = serieKol >= 0 ? giltigSerie(cells[serieKol]) : '';
  return { ...rad, serienr: franKol || (cells ? serieICeller(cells, rad) : '') };
}

function laggUnik(rader, varningar, sedda, rad) {
  const nyckel = rad.pos ? rad.id : `order:${rad.ordernr}`;
  const post = { serienr: '', ...rad };
  if (sedda.has(nyckel)) {
    varningar.push(`Dubblett i listan: ${post.id}`);
    return;
  }
  if (post.serienr && sedda.has(`s:${post.serienr}`)) {
    varningar.push(`Serienumret ${post.serienr} finns på flera rader.`);
  }
  sedda.add(nyckel);
  if (post.serienr) sedda.add(`s:${post.serienr}`);
  rader.push(post);
}

function avsluta(rader, varningar, meta) {
  const ofullstandiga = rader.filter((r) => !r.pos).length;
  return {
    ok: rader.length > 0,
    rader,
    varningar,
    ofullstandiga,
    meta: meta || {},
  };
}

function arVaskJa(v) {
  return /^ja$/i.test(lasText(v));
}

function kortLada(lada) {
  const t = lasText(lada);
  const m = /^(\d+)\s*(?:[×xX]\s*\d+\s*[×xX]\s*\d+\s*)?([A-Za-z])?/.exec(t);
  if (!m) return t;
  return m[2] ? `${m[1]} ${m[2].toUpperCase()}` : m[1];
}

function lasLada(text) {
  const rad = lasText(text);
  let m = /(?:L[åa]da\s*\([^)]*\)\s*:|Sammanfattning l[åa]dval:)\s*(\d+)\s*(?:[×xX]\s*|\s+)(\d+)\s*(?:[×xX]\s*|\s+)(\d+)(?:\s*mm)?\s*(?:[—–-]\s*h[öo]jdklass\s*)?([A-Za-z])?/i.exec(rad);
  if (!m) return null;
  const klass = (m[4] || '').toUpperCase();
  return {
    lada: klass ? `${m[1]} × ${m[2]} × ${m[3]} ${klass}` : `${m[1]} × ${m[2]} × ${m[3]}`,
    ladaKort: klass ? `${m[1]} ${klass}` : m[1],
  };
}

function lasFabrikRad(line) {
  const m = /^(\d{8})\s+(\d{2,3})\s+(\d{7})\s+(\d{10})\s+(.+?)\s+(Ja|Nej)\s*$/i.exec(lasText(line));
  if (!m) return null;
  const mitt = m[5].trim();
  const dim = /^(.*\S)\s+(\d+(?:[.,]\d+)?)\s+(\d+(?:[.,]\d+)?)$/.exec(mitt);
  return {
    ordernr: m[1],
    pos: m[2],
    id: `${m[1]}-${m[2]}`,
    serienr: m[3],
    beskrivning: dim ? dim[1] : mitt,
    langd: dim ? dim[2].replace(',', '.') : '',
    bredd: dim ? dim[3].replace(',', '.') : '',
    vask: /^ja$/i.test(m[6]) ? 'Ja' : 'Nej',
    lada: '',
    ladaKort: '',
  };
}

function slaIhopFabrik(lines) {
  const ut = [];
  for (let i = 0; i < lines.length; i += 1) {
    let line = lines[i];
    const nasta = lines[i + 1] || '';
    if (/^\d{8}\s+\d{2,3}\s+\d{7}\s+\d{10}\s+/.test(line) && !/\s(Ja|Nej)$/i.test(line) && /^(Ja|Nej)$/i.test(nasta)) {
      line = `${line} ${nasta}`;
      i += 1;
    }
    ut.push(line);
  }
  return ut;
}

function tolkaFabrik(lines) {
  const ihop = slaIhopFabrik(lines);
  if (!ihop.some((line) => lasFabrikRad(line))) return null;
  const varningar = [];
  const rader = [];
  const sedda = new Set();
  const meta = { plocklistenummer: '', leveransdatum: '' };
  let orderNu = '';
  const lador = new Map();
  for (const line of ihop) {
    const nummer = /Plocklistenummer\s+(\d+)/i.exec(line);
    if (nummer) meta.plocklistenummer = nummer[1];
    const datum = /Leveransdatum\s+(\d{4}-\d{2}-\d{2})/i.exec(line);
    if (datum) meta.leveransdatum = datum[1];
    const huvud = /^Order\s+(\d{8})\b/i.exec(line);
    if (huvud) orderNu = huvud[1];
    const rad = lasFabrikRad(line);
    if (rad) {
      orderNu = rad.ordernr;
      laggUnik(rader, varningar, sedda, rad);
      continue;
    }
    const lada = lasLada(line);
    if (lada && orderNu) lador.set(orderNu, lada);
  }
  for (const rad of rader) {
    const lada = lador.get(rad.ordernr);
    if (!lada) continue;
    rad.lada = lada.lada;
    rad.ladaKort = lada.ladaKort;
  }
  if (!rader.length) varningar.push('Inga ordernummer hittades.');
  return avsluta(rader, varningar, meta);
}

function tolkaPlocktabell(rows) {
  const varningar = [];
  const rader = [];
  const sedda = new Set();
  const alla = (rows || []).map((rad) => (rad || []).map((c) => lasText(c)));
  const medInnehall = alla.filter((rad) => rad.some((c) => c));
  if (!medInnehall.length) return tomt();
  let start = 0;
  let orderKol = -1;
  let posKol = -1;
  let idKol = -1;
  let serieKol = -1;
  let vaskKol = -1;
  let ladaKol = -1;
  let beskrivningKol = -1;
  if (arHeader(medInnehall[0])) {
    start = 1;
    medInnehall[0].forEach((cell, i) => {
      const n = normNamn(cell);
      if (SERIE_NAMN.has(n) && serieKol < 0) serieKol = i;
      else if (ID_NAMN.has(n) && idKol < 0) idKol = i;
      else if (ORDER_NAMN.has(n) && orderKol < 0) orderKol = i;
      else if (POS_NAMN.has(n) && posKol < 0) posKol = i;
      else if ((n === 'vask' || n === 'vaska') && vaskKol < 0) vaskKol = i;
      else if ((n === 'lada' || n === 'ladstorlek') && ladaKol < 0) ladaKol = i;
      else if ((n === 'beskrivning' || n === 'text') && beskrivningKol < 0) beskrivningKol = i;
    });
  }
  for (let i = start; i < medInnehall.length; i += 1) {
    const cells = medInnehall[i];
    const hittade = [];
    if (idKol >= 0 && cells[idKol]) {
      const id = fullIdIText(cells[idKol]);
      if (id) hittade.push(id);
      else if (baraOrder(cells[idKol])) {
        hittade.push({ ordernr: cells[idKol], pos: '', id: cells[idKol] });
      }
    } else if (orderKol >= 0 && baraOrder(cells[orderKol])) {
      const pos = posKol >= 0 ? baraPos(cells[posKol]) : '';
      const ordernr = cells[orderKol];
      hittade.push(pos
        ? { ordernr, pos, id: `${ordernr}-${pos}` }
        : { ordernr, pos: '', id: ordernr });
    } else {
      const ids = [];
      cells.forEach((cell) => {
        const id = fullIdIText(cell);
        if (id) ids.push(id);
      });
      if (ids.length) {
        hittade.push(...ids);
      } else {
        let ordern = '';
        let orderIndex = -1;
        cells.forEach((cell, idx) => {
          if (!ordern && baraOrder(cell)) {
            ordern = cell;
            orderIndex = idx;
          }
        });
        if (ordern) {
          let pos = '';
          for (let k = orderIndex + 1; k < cells.length; k += 1) {
            if (baraPos(cells[k])) {
              pos = cells[k];
              break;
            }
          }
          if (!pos) {
            const annan = cells.find((cell, idx) => idx !== orderIndex && baraPos(cell));
            if (annan) pos = annan;
          }
          hittade.push(pos
            ? { ordernr: ordern, pos, id: `${ordern}-${pos}` }
            : { ordernr: ordern, pos: '', id: ordern });
        } else if (cells.some((c) => /\d/.test(c))) {
          varningar.push(`Hoppar över rad: ${cells.filter(Boolean).join(' ')}`);
        }
      }
    }
    for (const rad of hittade) {
      const post = medSerie(rad, cells, serieKol);
      if (vaskKol >= 0 && cells[vaskKol]) post.vask = arVaskJa(cells[vaskKol]) ? 'Ja' : (/^nej$/i.test(cells[vaskKol]) ? 'Nej' : lasText(cells[vaskKol]));
      if (beskrivningKol >= 0 && cells[beskrivningKol]) post.beskrivning = cells[beskrivningKol];
      if (ladaKol >= 0 && cells[ladaKol]) {
        post.lada = cells[ladaKol];
        post.ladaKort = kortLada(cells[ladaKol]);
      }
      laggUnik(rader, varningar, sedda, post);
    }
  }
  if (!rader.length && !varningar.length) varningar.push('Inga ordernummer hittades.');
  return avsluta(rader, varningar);
}

function normaliseraRader(text) {
  return String(text || '').split(/\r?\n/).map((line) => {
    const m = lasText(line).match(/^(\d{8})\s+(\d{2,3})$/);
    if (m) return `${m[1]}-${m[2]}`;
    return line;
  }).join('\n');
}

function hittaIText(text) {
  const raw = normaliseraRader(text);
  const re = /(?:^|\D)(\d{8})-(\d{2,3})(?!\d)|(?:^|\D)(\d{8})(?!\d)/g;
  const traffar = [];
  let m;
  while ((m = re.exec(raw))) {
    if (m[1]) traffar.push({ index: m.index, ordernr: m[1], pos: m[2], id: `${m[1]}-${m[2]}` });
    else traffar.push({ index: m.index, ordernr: m[3], pos: '', id: m[3] });
  }
  return traffar;
}

function tolkaPlocktext(text) {
  const raw = String(text || '').replace(/^\uFEFF/, '').replace(/\u00a0/g, ' ');
  const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
  if (!lines.length) return tomt();
  const fabrik = tolkaFabrik(lines);
  if (fabrik) return fabrik;
  const delim = valjDelim(lines);
  if (delim) return tolkaPlocktabell(lines.map((l) => delaCsv(l, delim)));
  const varningar = [];
  const rader = [];
  const sedda = new Set();
  for (const line of lines) {
    const traffar = hittaIText(line);
    for (const traff of traffar) {
      const serienr = traffar.length === 1 ? serieICeller(line.split(/[\s,;|\t]+/), traff) : '';
      laggUnik(rader, varningar, sedda, {
        ordernr: traff.ordernr,
        pos: traff.pos,
        id: traff.id,
        serienr,
      });
    }
  }
  if (!rader.length) varningar.push('Inga ordernummer hittades.');
  return avsluta(rader, varningar);
}

function grupperaFack(positioner) {
  const grupper = [];
  const index = new Map();
  for (const p of positioner || []) {
    if (!p.iFack) continue;
    for (const fack of p.fack || []) {
      let grupp = index.get(fack);
      if (!grupp) {
        grupp = { fack, positioner: [] };
        index.set(fack, grupp);
        grupper.push(grupp);
      }
      if (!grupp.positioner.includes(p.pos)) grupp.positioner.push(p.pos);
    }
  }
  return grupper;
}

function sammanfattning(order) {
  const inne = (order.positioner || []).filter((p) => p.iFack).map((p) => {
    const fack = (p.fack || []).join(' och ');
    return `-${p.pos}: fack ${fack}`;
  });
  const saknas = (order.positioner || []).filter((p) => !p.iFack).map((p) => `-${p.pos}`);
  let s = order.ordernr;
  if (inne.length) s += ` – ${inne.join(', ')}`;
  if (order.klass === 'ej') {
    if (saknas.length) s += `${inne.length ? '. ' : ' – '}inte skannade: ${saknas.join(', ')}`;
    else if (order.okand) s += ' – inga positioner på listan';
    return s;
  }
  if (saknas.length) s += `${inne.length ? '. ' : ' – '}Saknas: ${saknas.join(', ')}`;
  if (order.okand && order.klass === 'delvis') s += '. Okänt vad som fattas';
  if (order.okand && !inne.length && !saknas.length) s += ' – inga positioner på listan';
  return s;
}

function fackFor(lager, ordernr, pos, statusar, serienr) {
  const tillatna = statusar || ['i fack'];
  const fack = [];
  const serie = lasText(serienr);
  for (const r of lager) {
    if (!tillatna.includes(lasText(r.status))) continue;
    const sammaPlats = lasText(r.ordernr) === ordernr && lasText(r.pos) === pos;
    const sammaSerie = serie && lasText(r.serienr) === serie;
    if (!sammaPlats && !sammaSerie) continue;
    const namn = lasText(r.fack);
    if (namn && !fack.includes(namn)) fack.push(namn);
  }
  return fack;
}

function arUttagen(lager, ordernr, pos) {
  return (lager || []).some((r) => (
    lasText(r.status) === 'uttagen'
    && lasText(r.ordernr) === ordernr
    && lasText(r.pos) === pos
  ));
}

function fyllOrder(order, lager) {
  const plockad = !!order.plockadAv;
  const positioner = order.rader.map((rad) => {
    const fack = fackFor(lager, order.ordernr, rad.pos, plockad ? ['i fack', 'plockad'] : ['i fack'], rad.serienr);
    const iFack = fack.length > 0;
    return {
      pos: rad.pos,
      id: rad.id || byggId(order.ordernr, rad.pos),
      serienr: rad.serienr || '',
      beskrivning: rad.beskrivning || '',
      langd: rad.langd || '',
      bredd: rad.bredd || '',
      vask: arVaskJa(rad.vask),
      iFack,
      fack,
      uttagen: !iFack && arUttagen(lager, order.ordernr, rad.pos),
    };
  });
  let okand = false;
  if (!positioner.length) {
    okand = true;
    const sedda = new Map();
    for (const r of lager || []) {
      if (lasText(r.status) !== 'i fack' || lasText(r.ordernr) !== order.ordernr) continue;
      const pos = lasText(r.pos);
      if (!giltigPos(pos)) continue;
      if (!sedda.has(pos)) sedda.set(pos, []);
      const namn = lasText(r.fack);
      if (namn && !sedda.get(pos).includes(namn)) sedda.get(pos).push(namn);
    }
    for (const [pos, fack] of sedda) {
      positioner.push({
        pos,
        id: `${order.ordernr}-${pos}`,
        iFack: true,
        fack,
        uttagen: false,
      });
    }
  }
  const inne = positioner.filter((p) => p.iFack).length;
  const vaskPos = positioner.filter((p) => p.vask);
  const krav = positioner.filter((p) => !p.vask);
  const endastVask = !okand && positioner.length > 0 && krav.length === 0;
  let klass = 'ej';
  if (plockad) klass = 'klar';
  else if (!okand && endastVask) {
    klass = 'klar';
  } else if (!okand && krav.length > 0 && krav.every((p) => p.iFack)) klass = 'klar';
  else if (inne > 0) klass = 'delvis';
  const lada = order.lada || '';
  const resultat = {
    ordernr: order.ordernr,
    klass,
    okand,
    positioner,
    grupper: grupperaFack(positioner),
    saknade: krav.filter((p) => !p.iFack).map((p) => ({ pos: p.pos, uttagen: p.uttagen })),
    harVask: vaskPos.length > 0,
    vaskPos: vaskPos.map((p) => p.pos),
    endastVask,
    lada,
    ladaKort: order.ladaKort || kortLada(lada),
    plockad,
    plockadAv: order.plockadAv || '',
    plockadTid: order.plockadTid || '',
    plockadIso: order.plockadIso || '',
  };
  resultat.sammanfattning = sammanfattning(resultat);
  return resultat;
}

function bannerFor(order) {
  if (!order || order.klass !== 'klar') return null;
  const fack = [];
  for (const p of order.positioner || []) {
    if (!p.iFack) continue;
    for (const namn of p.fack || []) if (namn && !fack.includes(namn)) fack.push(namn);
  }
  return {
    ordernr: order.ordernr,
    fack,
    lada: order.ladaKort || order.lada || '',
    ladaFull: order.lada || '',
    harVask: !!order.harVask,
    vaskPos: order.vaskPos || [],
    vaskIFack: (order.positioner || []).filter((p) => p.vask && p.iFack).map((p) => ({ pos: p.pos, fack: p.fack })),
  };
}

function plockstatus(plock, lager) {
  const ordning = [];
  const index = new Map();
  let tid = '';
  for (const rad of plock || []) {
    const ordernr = lasText(rad.ordernr);
    if (!giltigOrdernr(ordernr)) continue;
    if (!tid && lasText(rad.tid)) tid = lasText(rad.tid);
    let order = index.get(ordernr);
    if (!order) {
      order = { ordernr, rader: [], lada: '', ladaKort: '', plockadAv: '', plockadTid: '', plockadIso: '' };
      index.set(ordernr, order);
      ordning.push(order);
    }
    if (!order.plockadAv && lasText(rad.plockad_av)) {
      order.plockadAv = lasText(rad.plockad_av);
      order.plockadTid = lasText(rad.plockad_tid);
      order.plockadIso = lasText(rad.plockad_iso);
    }
    if (!order.lada && lasText(rad.lada)) {
      order.lada = lasText(rad.lada);
      order.ladaKort = lasText(rad.ladaKort) || kortLada(rad.lada);
    }
    const pos = lasText(rad.pos);
    if (pos && giltigPos(pos)) {
      if (!order.rader.some((p) => p.pos === pos)) {
        order.rader.push({
          pos,
          id: byggId(ordernr, pos),
          serienr: lasText(rad.serienr),
          beskrivning: lasText(rad.beskrivning),
          langd: lasText(rad.langd),
          bredd: lasText(rad.bredd),
          vask: lasText(rad.vask),
        });
      }
    }
  }
  const ordrar = ordning.map((order) => fyllOrder(order, lager || []));
  return {
    tid,
    antal: ordrar.length,
    klara: ordrar.filter((o) => o.klass === 'klar').length,
    klaraKvar: ordrar.filter((o) => o.klass === 'klar' && !o.plockad).length,
    plockade: ordrar.filter((o) => o.plockad).length,
    delvis: ordrar.filter((o) => o.klass === 'delvis').length,
    ej: ordrar.filter((o) => o.klass === 'ej').length,
    ordrar,
  };
}

function raknareText(status) {
  const antal = (status && status.antal) || 0;
  const plockade = (status && status.plockade) || 0;
  const klara = (status && status.klaraKvar) || 0;
  return `${plockade}/${antal} plockade · ${klara} klara`;
}

function klockslag(nu) {
  const m = /(\d{2}):(\d{2})/.exec(lasText(nu));
  return m ? `${m[1]}:${m[2]}` : lasText(nu);
}

function fackLista(lager, ordernr, status) {
  const fack = [];
  for (const rad of lager || []) {
    if (lasText(rad.status) !== status || lasText(rad.ordernr) !== ordernr) continue;
    const namn = lasText(rad.fack);
    if (namn && !fack.includes(namn)) fack.push(namn);
  }
  return fack;
}

function plockaOrder(lager, plock, input) {
  const ordernr = lasText(input && input.ordernr);
  const operator = lasText(input && input.operator);
  if (!operator) return { ok: false, code: 'operator', message: 'Skriv namn eller initialer först.' };
  const status = plockstatus(plock, lager);
  const order = (status.ordrar || []).find((o) => o.ordernr === ordernr);
  if (!order) return { ok: false, code: 'saknas', message: 'Ordern finns inte på listan.' };
  if (order.plockad) return { ok: false, code: 'redan', message: 'Ordern är redan plockad.' };
  if (order.klass !== 'klar') return { ok: false, code: 'inte-klar', message: 'Ordern är inte klar att plocka.' };
  const nu = lasText(input && input.nu) || '';
  const iso = lasText(input && input.iso) || '';
  const tid = klockslag(nu);
  const fack = fackLista(lager, ordernr, 'i fack');
  for (const rad of lager || []) {
    if (lasText(rad.status) !== 'i fack' || lasText(rad.ordernr) !== ordernr) continue;
    rad.status = 'plockad';
    rad.uttagen_tid = nu;
  }
  for (const rad of plock || []) {
    if (lasText(rad.ordernr) !== ordernr) continue;
    rad.plockad_av = operator;
    rad.plockad_tid = tid;
    rad.plockad_iso = iso;
  }
  const startIso = lasText(input && (input.startIso || input.start_iso));
  let sekunder = '';
  if (startIso && iso) {
    const a = Date.parse(startIso);
    const b = Date.parse(iso);
    if (!isNaN(a) && !isNaN(b) && b >= a) sekunder = String(Math.round((b - a) / 1000));
  }
  const skivor = (order.positioner || []).filter((p) => !p.vask).length;
  return {
    ok: true,
    logg: {
      tid: nu,
      plocklistenr: lasText(input && input.plocklistenr),
      ordernr,
      handelse: 'PLOCKAD',
      operator,
      fack: fack.join(', '),
      start_iso: startIso,
      sekunder: sekunder,
      skivor: String(skivor),
    },
  };
}

function angraPlock(lager, plock, input) {
  const ordernr = lasText(input && input.ordernr);
  const operator = lasText(input && input.operator);
  if (!operator) return { ok: false, code: 'operator', message: 'Skriv namn eller initialer först.' };
  const status = plockstatus(plock, lager);
  const order = (status.ordrar || []).find((o) => o.ordernr === ordernr);
  if (!order || !order.plockad) return { ok: false, code: 'saknas', message: 'Ordern är inte plockad.' };
  const nu = lasText(input && input.nu) || '';
  const fack = fackLista(lager, ordernr, 'plockad');
  for (const rad of lager || []) {
    if (lasText(rad.status) !== 'plockad' || lasText(rad.ordernr) !== ordernr) continue;
    rad.status = 'i fack';
    rad.uttagen_tid = '';
  }
  for (const rad of plock || []) {
    if (lasText(rad.ordernr) !== ordernr) continue;
    rad.plockad_av = '';
    rad.plockad_tid = '';
    rad.plockad_iso = '';
  }
  return {
    ok: true,
    logg: {
      tid: nu,
      plocklistenr: lasText(input && input.plocklistenr),
      ordernr,
      handelse: 'ÅNGRAD',
      operator,
      fack: fack.join(', '),
    },
  };
}

function listaAv(status, klass) {
  return (status.ordrar || []).filter((o) => o.klass === klass);
}

function giltigaPlockrader(rader) {
  const ut = [];
  for (const rad of rader || []) {
    const ordernr = lasText(rad.ordernr);
    const pos = lasText(rad.pos);
    if (pos) {
      const id = byggId(ordernr, pos);
      if (!id) return { ok: false, message: 'Ogiltig rad i plocklistan.' };
      ut.push({
        id,
        ordernr,
        pos,
        serienr: lasText(rad.serienr),
        vask: arVaskJa(rad.vask) ? 'Ja' : (lasText(rad.vask) ? 'Nej' : ''),
        lada: lasText(rad.lada),
        beskrivning: lasText(rad.beskrivning),
        langd: lasText(rad.langd),
        bredd: lasText(rad.bredd),
      });
    } else if (giltigOrdernr(ordernr)) {
      ut.push({
        id: ordernr,
        ordernr,
        pos: '',
        serienr: lasText(rad.serienr),
        vask: '',
        lada: lasText(rad.lada),
        beskrivning: lasText(rad.beskrivning),
        langd: lasText(rad.langd),
        bredd: lasText(rad.bredd),
      });
    } else {
      return { ok: false, message: 'Ogiltig rad i plocklistan.' };
    }
  }
  if (!ut.length) return { ok: false, message: 'Listan är tom.' };
  if (ut.length > 2000) return { ok: false, message: 'Listan har fler än 2000 rader.' };
  return { ok: true, rader: ut };
}

function tillampaInventering(lager, besokta, nu) {
  const karta = besokta instanceof Map ? besokta : new Map(Object.entries(besokta || {}).map(([fack, serier]) => [fack, new Set(serier || [])]));
  let rensade = 0;
  for (const rad of lager || []) {
    if (lasText(rad.status) !== 'i fack') continue;
    const fack = lasText(rad.fack);
    if (!karta.has(fack)) continue;
    const sedda = karta.get(fack) || new Set();
    if (sedda.has(lasText(rad.serienr))) continue;
    rad.status = 'rensad';
    rad.uttagen_tid = nu || '';
    rensade += 1;
  }
  return { ok: true, rensade };
}

function inventeringSammanfattning(lager, plock, skannade, fackAntal) {
  const status = plockstatus(plock, lager);
  const serier = [...new Set((skannade || []).map((s) => lasText(s)).filter(Boolean))];
  const paListan = new Set((plock || []).map((r) => lasText(r.serienr)).filter(Boolean));
  const sparade = serier.filter((s) => !paListan.has(s)).length;
  const klara = (status.ordrar || []).filter((o) => o.klass === 'klar' && !o.plockad);
  return {
    skivor: serier.length,
    fack: fackAntal || 0,
    klara: klara.length,
    sparade,
    klaraOrdrar: klara,
    text: `${serier.length} skivor i ${fackAntal || 0} fack · ${klara.length} ordrar klara`,
  };
}

function lasRev() {
  try {
    var cached = CacheService.getScriptCache().get(PICKR_REV_KEY);
    if (cached != null && cached !== '') {
      var n = Number(cached);
      if (isFinite(n) && n >= 0) return Math.floor(n);
    }
  } catch (errCache) {}
  var props = PropertiesService.getScriptProperties();
  var raw = props.getProperty(PICKR_REV_KEY);
  var rev = Math.max(0, Math.floor(Number(raw) || 0));
  try { CacheService.getScriptCache().put(PICKR_REV_KEY, String(rev), 21600); } catch (errPut) {}
  return rev;
}

function bumpRev() {
  var props = PropertiesService.getScriptProperties();
  var rev = Math.max(0, Math.floor(Number(props.getProperty(PICKR_REV_KEY) || '0') || 0)) + 1;
  props.setProperty(PICKR_REV_KEY, String(rev));
  try { CacheService.getScriptCache().put(PICKR_REV_KEY, String(rev), 21600); } catch (errPut) {}
  return rev;
}

function arSkrivAction(action) {
  return action === 'laggIn'
    || action === 'laggInBatch'
    || action === 'taUt'
    || action === 'sparaPlocklista'
    || action === 'sparaMappning'
    || action === 'flaggaSaknas'
    || action === 'plockaOrder'
    || action === 'angraPlock'
    || action === 'angraScan'
    || action === 'sparaInventering'
    || action === 'rensaSenasteTimmen'
    || action === 'rensaPlocklista'
    || action === 'angraRensaPlocklista'
    || action === 'rensaFack';
}

function medEventuellRev(action, resultat) {
  if (!resultat || !resultat.ok) return resultat;
  if (arSkrivAction(action)) {
    resultat.rev = bumpRev();
  } else if (action === 'synk' || action === 'startInventering' || action === 'plockstatus' || action === 'rev') {
    if (resultat.rev == null) resultat.rev = lasRev();
  }
  return resultat;
}

function doGet(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
    try {
      var dataGet = lasData(e);
      return svar(medEventuellRev(dataGet && dataGet.action, hanteraBegaran(dataGet, 'GET')));
    } finally {
      lock.releaseLock();
    }
  } catch (err) {
    return svar({ ok: false, code: 'fel', message: err && err.message ? err.message : 'Okänt fel' });
  }
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
    try {
      var dataPost = lasData(e);
      return svar(medEventuellRev(dataPost && dataPost.action, hanteraBegaran(dataPost, 'POST')));
    } finally {
      lock.releaseLock();
    }
  } catch (err) {
    return svar({ ok: false, code: 'fel', message: err && err.message ? err.message : 'Okänt fel' });
  }
}

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Fack')
    .addItem('Skriv rubriker', 'skrivRubriker')
    .addItem('Skapa första admin', 'skapaForstaAdmin')
    .addItem('Ny kod till första admin', 'nyKodForstaAdmin')
    .addItem('Arkivera plocklogg', 'arkiveraPlocklogg')
    .addToUi();
}

function skrivRubriker() {
  var ss = hamtaKalkyl();
  sakerstallRubriker(hamtaFackBlad(ss), KOLUMNER_FACK);
  sakerstallRubriker(hamtaPlockBlad(ss), KOLUMNER_PLOCK);
  sakerstallRubriker(hamtaMappBlad(ss), KOLUMNER_MAPP);
  sakerstallRubriker(hamtaLoggBlad(ss), KOLUMNER_LOGG);
  sakerstallRubriker(hamtaAnvandarBlad(ss), KOLUMNER_ANVANDARE);
  sakerstallRubriker(hamtaSessionsBlad(ss), KOLUMNER_SESSION);
  try { hamtaAnvandarBlad(ss).hideSheet(); } catch (err) {}
  try { hamtaSessionsBlad(ss).hideSheet(); } catch (err2) {}
}

function lasData(e) {
  var data = {};
  if (e && e.postData && e.postData.contents) {
    try {
      data = JSON.parse(e.postData.contents);
    } catch (err) {
      data = {};
    }
  }
  if (e && e.parameter) {
    var nycklar = ['action', 'fack', 'ordernr', 'pos', 'serienr', 'tid', 'q', 'tvinga'];
    for (var i = 0; i < nycklar.length; i++) {
      var k = nycklar[i];
      if ((data[k] == null || data[k] === '') && e.parameter[k] != null && e.parameter[k] !== '') {
        data[k] = e.parameter[k];
      }
    }
  }
  if (data) {
    delete data.token;
    delete data.kod;
    if (e && e.postData && e.postData.contents) {
      try {
        var postData = JSON.parse(e.postData.contents);
        if (postData && postData.token) data.token = postData.token;
        if (postData && postData.kod) data.kod = postData.kod;
      } catch (err2) {}
    }
  }
  if (data.tvinga === 'true' || data.tvinga === '1') data.tvinga = true;
  return data || {};
}

function svar(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function kravInloggning(action) {
  return action === 'plockaOrder'
    || action === 'angraPlock'
    || action === 'session'
    || action === 'logout'
    || action === 'bytNamn'
    || action === 'listaAnvandare'
    || action === 'skapaAnvandare'
    || action === 'sattAnvandareStatus'
    || action === 'sparaPlocklista'
    || action === 'sokHistorik'
    || action === 'nyKodAnvandare'
    || action === 'bytNamnAdmin'
    || action === 'arkiveraPlocklogg'
    || action === 'startInventering'
    || action === 'sparaInventering'
    || action === 'taUt'
    || action === 'rensaSenasteTimmen'
    || action === 'rensaPlocklista'
    || action === 'angraRensaPlocklista'
    || action === 'rensaFack'
    || action === 'historikStats'
    || action === 'synk';
}

function hanteraBegaran(data, metod) {
  AUTH_ANVANDARE = null;
  var action = String((data && data.action) || '');
  if (action === 'login') {
    if (metod !== 'POST') return { ok: false, code: 'auth', message: 'Logga in med appen.' };
    return goraLogin(data);
  }
  if (!kravInloggning(action)) return hantera(data);
  if (metod !== 'POST') return authFel('Logga in med appen.');
  var session = kravSession(data);
  if (!session.ok) return session;
  AUTH_ANVANDARE = session.anvandare;
  if (action === 'session') return publikSession(session);
  if (action === 'logout') return goraLogout(data);
  if (action === 'bytNamn') return goraBytNamn(data);
  if (action === 'listaAnvandare') return kravAdmin() || goraListaAnvandare();
  if (action === 'skapaAnvandare') return kravAdmin() || goraSkapaAnvandare(data);
  if (action === 'sattAnvandareStatus') return kravAdmin() || goraSattStatus(data);
  if (action === 'sparaPlocklista') return kravAdmin() || goraSparaPlock(data);
  if (action === 'sokHistorik') return goraSokHistorik(data);
  if (action === 'nyKodAnvandare') return kravAdmin() || goraNyKodAnvandare(data);
  if (action === 'bytNamnAdmin') return kravAdmin() || goraBytNamnAdmin(data);
  if (action === 'arkiveraPlocklogg') return kravAdmin() || goraArkiveraPlocklogg();
  if (action === 'rensaSenasteTimmen') return kravAdmin() || goraRensaSenasteTimmen(data);
  if (action === 'rensaPlocklista') return kravAdmin() || goraRensaPlocklista(data);
  if (action === 'angraRensaPlocklista') return kravAdmin() || goraAngraRensaPlocklista();
  if (action === 'rensaFack') return kravAdmin() || goraRensaFack(data);
  if (action === 'historikStats') return kravAdmin() || goraHistorikStats(data);
  return hantera(data);
}

function hantera(data) {
  var action = String((data && data.action) || '');
  if (!action || action === 'ping') return ping();
  if (action === 'rev') return { ok: true, rev: lasRev() };
  if (action === 'laggIn') return goraLaggIn(data);
  if (action === 'taUt') return goraTaUt(data);
  if (action === 'sok') return goraSok(data);
  if (action === 'plockstatus') return goraPlockstatus();
  if (action === 'sparaPlocklista') return goraSparaPlock(data);
  if (action === 'laggInBatch') return goraLaggInBatch(data);
  if (action === 'sparaMappning') return goraSparaMappning(data);
  if (action === 'flaggaSaknas') return goraFlaggaSaknas(data);
  if (action === 'startInventering') return goraStart();
  if (action === 'plockaOrder') return goraPlocka(data);
  if (action === 'sparaInventering') return goraInventering(data);
  if (action === 'angraPlock') return goraAngra(data);
  if (action === 'angraScan') return goraAngraScan(data);
  if (action === 'synk') return goraSynk(data);
  return { ok: false, code: 'okand', message: 'Okänd åtgärd.' };
}

function ping() {
  var ss = hamtaKalkyl();
  var fack = hamtaFackBlad(ss);
  var plock = hamtaPlockBlad(ss);
  return {
    ok: true,
    namn: ss.getName(),
    blad: fack.getName(),
    rader: Math.max(0, fack.getLastRow() - 1),
    plockrader: Math.max(0, plock.getLastRow() - 1),
    backend: typeof PICKR_BACKEND !== 'undefined' ? PICKR_BACKEND : 26
  };
}

function nuTid() {
  return Utilities.formatDate(new Date(), 'Europe/Stockholm', 'yyyy-MM-dd HH:mm:ss');
}

function textAv(v) {
  if (Object.prototype.toString.call(v) === '[object Date]' && !isNaN(v.getTime())) {
    return Utilities.formatDate(v, 'Europe/Stockholm', 'yyyy-MM-dd HH:mm:ss');
  }
  return lasText(v);
}

function hamtaKalkyl() {
  var ss = KALKYL_ID
    ? SpreadsheetApp.openById(KALKYL_ID)
    : SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    throw new Error('Inget kalkylblad. Öppna skriptet via Tillägg → Apps Script i bladet, eller fyll i KALKYL_ID.');
  }
  return ss;
}

function sakerstallRubriker(blad, kolumner) {
  var last = blad.getLastRow();
  if (last === 0 || String(blad.getRange(1, 1).getValue()) === '') {
    blad.getRange(1, 1, 1, kolumner.length).setValues([kolumner]);
    blad.setFrozenRows(1);
    blad.getRange(1, 1, 1, kolumner.length).setFontWeight('bold');
    blad.getRange(1, 1, blad.getMaxRows(), kolumner.length).setNumberFormat('@');
  }
  var bredd = Math.max(kolumner.length, blad.getLastColumn() || kolumner.length);
  var headers = blad.getRange(1, 1, 1, bredd).getValues()[0].map(function (c) {
    return String(c).trim();
  });
  var gamla = typeof KOLUMNER_PLOCK_GAMLA !== 'undefined' ? KOLUMNER_PLOCK_GAMLA : [];
  var fore = typeof KOLUMNER_PLOCK_FORE !== 'undefined' ? KOLUMNER_PLOCK_FORE : [];
  var arGamla = kolumner === KOLUMNER_PLOCK && gamla.length && gamla.every(function (namn, i) {
    return headers[i] === namn;
  }) && headers[gamla.length] !== 'vask';
  if (arGamla) {
    if (last > 1) {
      var gamlaVarden = blad.getRange(2, 1, last - 1, gamla.length).getValues();
      var nya = gamlaVarden.map(function (rad) {
        return [rad[0], rad[1], rad[2], rad[3], rad[4], '', '', rad[5], '', '', ''];
      });
      blad.getRange(2, 1, nya.length, kolumner.length).setNumberFormat('@').setValues(nya);
    }
    blad.getRange(1, 1, 1, kolumner.length).setValues([kolumner]);
    headers = kolumner.slice();
  }
  var arFore = kolumner === KOLUMNER_PLOCK && fore.length && fore.every(function (namn, i) {
    return headers[i] === namn;
  }) && headers[fore.length] !== 'plockad_av';
  if (arFore) {
    blad.getRange(1, 1, 1, kolumner.length).setValues([kolumner]);
    headers = kolumner.slice();
  }
  var v26 = typeof KOLUMNER_PLOCK_V26 !== 'undefined' ? KOLUMNER_PLOCK_V26 : [];
  var arV26 = kolumner === KOLUMNER_PLOCK && v26.length && v26.every(function (namn, i) {
    return headers[i] === namn;
  }) && headers[v26.length] !== 'beskrivning';
  if (arV26) {
    blad.getRange(1, 1, 1, kolumner.length).setValues([kolumner]);
    headers = kolumner.slice();
  }
  var loggV26 = typeof KOLUMNER_LOGG_V26 !== 'undefined' ? KOLUMNER_LOGG_V26 : [];
  var arLoggV26 = kolumner === KOLUMNER_LOGG && loggV26.length && loggV26.every(function (namn, i) {
    return headers[i] === namn;
  }) && headers[loggV26.length] !== 'start_iso';
  if (arLoggV26) {
    blad.getRange(1, 1, 1, kolumner.length).setValues([kolumner]);
    headers = kolumner.slice();
  }
  for (var i = 0; i < kolumner.length; i++) {
    if (headers[i] !== kolumner[i]) {
      throw new Error('Rubrikerna ska vara: ' + kolumner.join(', ') + '. Nu står det: ' + headers.join(', '));
    }
  }
}

function hamtaFackBlad(ss) {
  var blad = ss.getSheetByName('Fack') || ss.getSheets()[0];
  var tom = blad.getLastRow() === 0 || String(blad.getRange(1, 1).getValue()) === '';
  if (tom && (blad.getName() === 'Sheet1' || blad.getName() === 'Blad1')) blad.setName('Fack');
  sakerstallRubriker(blad, KOLUMNER_FACK);
  return blad;
}

function hamtaPlockBlad(ss) {
  var blad = ss.getSheetByName('Plocklista');
  if (!blad) blad = ss.insertSheet('Plocklista');
  sakerstallRubriker(blad, KOLUMNER_PLOCK);
  return blad;
}

function hamtaMappBlad(ss) {
  var blad = ss.getSheetByName('Mappning');
  if (!blad) blad = ss.insertSheet('Mappning');
  sakerstallRubriker(blad, KOLUMNER_MAPP);
  return blad;
}

function hamtaLoggBlad(ss) {
  var blad = ss.getSheetByName('Plocklogg');
  if (!blad) blad = ss.insertSheet('Plocklogg');
  sakerstallRubriker(blad, KOLUMNER_LOGG);
  return blad;
}

function skrivLogg(ss, logg) {
  var blad = hamtaLoggBlad(ss);
  var row = blad.getLastRow() + 1;
  blad.getRange(row, 1, 1, KOLUMNER_LOGG.length).setNumberFormat('@').setValues([[
    logg.tid, logg.plocklistenr || '', logg.ordernr, logg.handelse, logg.operator, logg.fack || '',
    logg.start_iso || '', logg.sekunder || '', logg.skivor || ''
  ]]);
}

function skrivAndradeFack(blad, fore, efter) {
  var last = blad.getLastRow();
  if (last < 2) return;
  var values = blad.getRange(2, 7, last - 1, 2).getValues();
  var andrad = false;
  for (var i = 0; i < efter.length; i++) {
    if (!efter[i].radnummer) continue;
    if (fore[i] && fore[i].status === efter[i].status && fore[i].uttagen_tid === efter[i].uttagen_tid) continue;
    var idx = efter[i].radnummer - 2;
    if (idx < 0 || idx >= values.length) continue;
    values[idx][0] = efter[i].status;
    values[idx][1] = efter[i].uttagen_tid || '';
    andrad = true;
  }
  if (andrad) blad.getRange(2, 7, values.length, 2).setNumberFormat('@').setValues(values);
}

function skrivPlocklage(blad, plock) {
  var last = blad.getLastRow();
  if (last < 2) return;
  var values = blad.getRange(2, 9, last - 1, 3).getValues();
  for (var i = 0; i < plock.length; i++) {
    if (!plock[i].radnummer) continue;
    var idx = plock[i].radnummer - 2;
    if (idx < 0 || idx >= values.length) continue;
    values[idx][0] = plock[i].plockad_av || '';
    values[idx][1] = plock[i].plockad_tid || '';
    values[idx][2] = plock[i].plockad_iso || '';
  }
  blad.getRange(2, 9, values.length, 3).setNumberFormat('@').setValues(values);
}

function fackRadVarden(rad) {
  return [
    rad.tid,
    somText(rad.fack),
    rad.ordernr,
    rad.pos,
    rad.id,
    somText(rad.serienr),
    rad.status,
    rad.uttagen_tid,
    rad.flagga || ''
  ];
}

function skrivFackLager(blad, lager, nya) {
  var last = blad.getLastRow();
  if (last >= 2) {
    var values = blad.getRange(2, 1, last - 1, KOLUMNER_FACK.length).getValues();
    for (var i = 0; i < lager.length; i++) {
      if (!lager[i].radnummer) continue;
      var idx = lager[i].radnummer - 2;
      if (idx < 0 || idx >= values.length) continue;
      values[idx] = fackRadVarden(lager[i]);
    }
    blad.getRange(2, 1, values.length, KOLUMNER_FACK.length).setNumberFormat('@').setValues(values);
  }
  if (nya && nya.length) {
    var start = blad.getLastRow() + 1;
    var tillagg = nya.map(fackRadVarden);
    blad.getRange(start, 1, tillagg.length, KOLUMNER_FACK.length).setNumberFormat('@').setValues(tillagg);
  }
}

function redanPlockadSerie(lager, serienr) {
  var serie = lasText(serienr);
  if (!serie) return false;
  var iFack = false;
  var plockad = false;
  for (var i = 0; i < lager.length; i++) {
    if (lasText(lager[i].serienr) !== serie) continue;
    if (lager[i].status === 'i fack') iFack = true;
    if (lager[i].status === 'plockad') plockad = true;
  }
  return plockad && !iFack;
}

function lasRader(blad, kolumner) {
  var last = blad.getLastRow();
  if (last < 2) return [];
  var values = blad.getRange(2, 1, last - 1, kolumner.length).getValues();
  var rader = [];
  for (var i = 0; i < values.length; i++) {
    var obj = { radnummer: i + 2 };
    var tom = true;
    for (var c = 0; c < kolumner.length; c++) {
      obj[kolumner[c]] = textAv(values[i][c]);
      if (obj[kolumner[c]]) tom = false;
    }
    if (!tom) rader.push(obj);
  }
  return rader;
}

function skrivFackRad(blad, rad) {
  var row = blad.getLastRow() + 1;
  blad.getRange(row, 1, 1, KOLUMNER_FACK.length).setNumberFormat('@').setValues([fackRadVarden(rad)]);
}

function goraLaggIn(data) {
  var blad = hamtaFackBlad(hamtaKalkyl());
  var resultat = laggIn(lasRader(blad, KOLUMNER_FACK), data, nuTid());
  if (!resultat.ok) return resultat;
  skrivFackRad(blad, resultat.rad);
  return { ok: true, rad: publik(resultat.rad) };
}

function goraTaUt(data) {
  var blad = hamtaFackBlad(hamtaKalkyl());
  var rader = lasRader(blad, KOLUMNER_FACK);
  var resultat = taUt(rader, data, nuTid());
  if (!resultat.ok) return resultat;
  if (!resultat.rad.radnummer) throw new Error('Hittade inte raden att uppdatera.');
  blad.getRange(resultat.rad.radnummer, 7).setValue('uttagen');
  blad.getRange(resultat.rad.radnummer, 8).setNumberFormat('@').setValue(resultat.rad.uttagen_tid);
  return { ok: true, rad: publik(resultat.rad) };
}

function goraSok(data) {
  var blad = hamtaFackBlad(hamtaKalkyl());
  return sok(lasRader(blad, KOLUMNER_FACK), data.q || data.ordernr || '');
}

function goraPlockstatus() {
  var ss = hamtaKalkyl();
  var lager = lasRader(hamtaFackBlad(ss), KOLUMNER_FACK);
  var plock = lasRader(hamtaPlockBlad(ss), KOLUMNER_PLOCK);
  var status = plockstatus(plock, lager);
  status.ok = true;
  return status;
}

function goraSparaPlock(data) {
  if (!AUTH_ANVANDARE || AUTH_ANVANDARE.roll !== 'admin') {
    return { ok: false, code: 'admin', message: 'Bara admin kan spara plocklistan.' };
  }
  var koll = giltigaPlockrader(data.rader || []);
  if (!koll.ok) return koll;
  var blad = hamtaPlockBlad(hamtaKalkyl());
  var gamla = lasRader(blad, KOLUMNER_PLOCK);
  var plockade = {};
  for (var g = 0; g < gamla.length; g++) {
    var ordernr = lasText(gamla[g].ordernr);
    if (!ordernr || !lasText(gamla[g].plockad_av) || plockade[ordernr]) continue;
    plockade[ordernr] = {
      av: lasText(gamla[g].plockad_av),
      tid: lasText(gamla[g].plockad_tid),
      iso: lasText(gamla[g].plockad_iso)
    };
  }
  var tid = nuTid();
  var bredd = KOLUMNER_PLOCK.length;
  if (blad.getLastRow() > 1) {
    blad.getRange(2, 1, blad.getLastRow() - 1, bredd).clearContent();
  }
  var varden = koll.rader.map(function (rad, i) {
    var sparad = plockade[rad.ordernr] || { av: '', tid: '', iso: '' };
    return [String(i + 1), rad.id, rad.ordernr, rad.pos, rad.serienr || '', rad.vask || '', rad.lada || '', tid, sparad.av, sparad.tid, sparad.iso, rad.beskrivning || '', rad.langd || '', rad.bredd || ''];
  });
  blad.getRange(2, 1, varden.length, bredd).setNumberFormat('@').setValues(varden);
  return goraPlockstatus();
}

function loggArFranTid(tid) {
  var text = lasText(tid);
  var ar = Number(text.slice(0, 4));
  return ar >= 2000 && ar <= 2100 ? ar : 0;
}

function hamtaArkivBlad(ss, ar) {
  var namn = 'Plocklogg_' + ar;
  var blad = ss.getSheetByName(namn);
  if (!blad) blad = ss.insertSheet(namn);
  sakerstallRubriker(blad, KOLUMNER_LOGG);
  return blad;
}

function loggKallor(ss, inklArkiv) {
  var blad = [hamtaLoggBlad(ss)];
  if (inklArkiv === false) return blad;
  var arkiv = [];
  var alla = ss.getSheets();
  for (var i = 0; i < alla.length; i++) {
    var namn = alla[i].getName();
    if (/^Plocklogg_\d{4}$/.test(namn)) arkiv.push(alla[i]);
  }
  arkiv.sort(function (a, b) {
    return Number(b.getName().slice(-4)) - Number(a.getName().slice(-4));
  });
  return blad.concat(arkiv);
}

function publikLogg(rad) {
  return {
    tid: lasText(rad.tid),
    plocklistenr: lasText(rad.plocklistenr),
    ordernr: lasText(rad.ordernr),
    handelse: lasText(rad.handelse),
    operator: lasText(rad.operator),
    fack: lasText(rad.fack),
    start_iso: lasText(rad.start_iso),
    sekunder: lasText(rad.sekunder),
    skivor: lasText(rad.skivor)
  };
}

function goraSokHistorik(data) {
  var q = lasText(data && (data.q || data.ordernr || '')).replace(/\s+/g, ' ').trim();
  if (!q) return { ok: false, code: 'validering', message: 'Skriv ordernummer eller namn.' };
  var qOrder = q.replace(/\s/g, '');
  var qNamn = q.toLowerCase();
  var limit = Number(data && data.limit);
  if (!limit || limit < 1) limit = 50;
  if (limit > 200) limit = 200;
  var offset = Number(data && data.offset);
  if (!offset || offset < 0) offset = 0;
  var inklArkiv = !(data && (data.inklArkiv === false || data.inklArkiv === 'false' || data.inklArkiv === 0));
  var kallor = loggKallor(hamtaKalkyl(), inklArkiv);
  var traffar = [];
  var hoppade = 0;
  var fler = false;
  for (var k = 0; k < kallor.length; k++) {
    var rader = lasRader(kallor[k], KOLUMNER_LOGG);
    for (var i = rader.length - 1; i >= 0; i--) {
      var rad = rader[i];
      var order = lasText(rad.ordernr);
      var operator = lasText(rad.operator);
      var orderTraff = qOrder && order.replace(/\s/g, '').indexOf(qOrder) !== -1;
      var namnTraff = operator.toLowerCase().indexOf(qNamn) !== -1;
      if (!orderTraff && !namnTraff) continue;
      if (hoppade < offset) {
        hoppade += 1;
        continue;
      }
      if (traffar.length >= limit) {
        fler = true;
        break;
      }
      traffar.push(publikLogg(rad));
    }
    if (fler) break;
  }
  return { ok: true, traffar: traffar, offset: offset, limit: limit, fler: fler };
}

function skrivLoggRader(blad, rader) {
  if (!rader.length) return;
  var start = blad.getLastRow() + 1;
  var varden = rader.map(function (rad) {
    return [rad.tid, rad.plocklistenr || '', rad.ordernr, rad.handelse, rad.operator, rad.fack || '', rad.start_iso || '', rad.sekunder || '', rad.skivor || ''];
  });
  blad.getRange(start, 1, varden.length, KOLUMNER_LOGG.length).setNumberFormat('@').setValues(varden);
}

function goraArkiveraPlocklogg() {
  var ss = hamtaKalkyl();
  var blad = hamtaLoggBlad(ss);
  var rader = lasRader(blad, KOLUMNER_LOGG);
  var nuAr = Number(nuTid().slice(0, 4));
  var behall = [];
  var perAr = {};
  var arkiverade = 0;
  for (var i = 0; i < rader.length; i++) {
    var ar = loggArFranTid(rader[i].tid);
    if (!ar || ar >= nuAr) {
      behall.push(rader[i]);
      continue;
    }
    if (!perAr[ar]) perAr[ar] = [];
    perAr[ar].push(rader[i]);
    arkiverade += 1;
  }
  var aren = Object.keys(perAr).map(Number).sort(function (a, b) { return a - b; });
  for (var a = 0; a < aren.length; a++) {
    skrivLoggRader(hamtaArkivBlad(ss, aren[a]), perAr[aren[a]]);
  }
  if (blad.getLastRow() > 1) {
    blad.getRange(2, 1, blad.getLastRow() - 1, KOLUMNER_LOGG.length).clearContent();
  }
  if (behall.length) {
    var kvar = behall.map(function (rad) {
      return [rad.tid, rad.plocklistenr || '', rad.ordernr, rad.handelse, rad.operator, rad.fack || '', rad.start_iso || '', rad.sekunder || '', rad.skivor || ''];
    });
    blad.getRange(2, 1, kvar.length, KOLUMNER_LOGG.length).setNumberFormat('@').setValues(kvar);
  }
  return { ok: true, arkiverade: arkiverade, kvar: behall.length, ar: aren };
}

function arkiveraPlocklogg() {
  var resultat = goraArkiveraPlocklogg();
  try {
    SpreadsheetApp.getUi().alert('Arkiverade ' + resultat.arkiverade + ' rader. Kvar i Plocklogg: ' + resultat.kvar + '.');
  } catch (err) {
    Logger.log('Arkiverade ' + resultat.arkiverade + ' rader.');
  }
  return resultat;
}

function goraLaggInBatch(data) {
  var blad = hamtaFackBlad(hamtaKalkyl());
  var rader = lasRader(blad, KOLUMNER_FACK);
  var sparade = [];
  var hoppade = [];
  var nu = nuTid();
  var lista = data.rader || [];
  if (lista.length > BATCH_TAK) {
    return { ok: false, code: 'validering', message: 'Högst ' + BATCH_TAK + ' skanningar per gång.' };
  }
  var nya = [];
  for (var i = 0; i < lista.length; i++) {
    var rad = lista[i] || {};
    var resultat = laggIn(rader, rad, rad.tid || nu);
    if (resultat.ok) {
      nya.push(resultat.rad);
      rader.push(resultat.rad);
      sparade.push(publik(resultat.rad));
    } else {
      hoppade.push(lasText(rad.serienr));
    }
  }
  if (nya.length) {
    var start = blad.getLastRow() + 1;
    var varden = nya.map(fackRadVarden);
    blad.getRange(start, 1, varden.length, KOLUMNER_FACK.length).setNumberFormat('@').setValues(varden);
  }
  if (!AUTH_ANVANDARE) {
    skrivLogg(hamtaKalkyl(), {
      tid: nu,
      plocklistenr: '',
      ordernr: '',
      handelse: 'INLAGG_UTAN_LOGIN',
      operator: 'utloggad',
      fack: String(sparade.length),
      skivor: String(sparade.length)
    });
  }
  return { ok: true, sparade: sparade, hoppade: hoppade };
}

function goraSparaMappning(data) {
  var blad = hamtaMappBlad(hamtaKalkyl());
  var finns = {};
  var gamla = lasRader(blad, KOLUMNER_MAPP);
  for (var i = 0; i < gamla.length; i++) finns[gamla[i].serienr] = true;
  var tid = nuTid();
  var lista = data.rader || [];
  if (lista.length > 200) {
    return { ok: false, code: 'validering', message: 'För många mappningar i samma anrop.' };
  }
  var tillagg = [];
  for (var j = 0; j < lista.length; j++) {
    var rad = lista[j] || {};
    var serienr = lasText(rad.serienr);
    var id = byggId(rad.ordernr, rad.pos);
    if (!giltigSerie(serienr) || !id || finns[serienr]) continue;
    finns[serienr] = true;
    tillagg.push([somText(serienr), id, rad.ordernr, rad.pos, rad.tid || tid]);
  }
  if (tillagg.length) {
    var start = blad.getLastRow() + 1;
    blad.getRange(start, 1, tillagg.length, 5).setNumberFormat('@').setValues(tillagg);
  }
  return { ok: true, nya: tillagg.length };
}

function goraFlaggaSaknas(data) {
  var blad = hamtaFackBlad(hamtaKalkyl());
  var rader = lasRader(blad, KOLUMNER_FACK);
  var sedda = {};
  var lista = data.sedda || [];
  for (var i = 0; i < lista.length; i++) sedda[lasText(lista[i])] = true;
  var fack = lasText(data.fack);
  if (!giltigFackKod(fack)) return { ok: false, code: 'validering', message: 'Ogiltigt fack.' };
  if (lista.length > 200) return { ok: false, code: 'validering', message: 'För många serienummer.' };
  var antal = 0;
  var flaggor = [];
  var last = blad.getLastRow();
  if (last >= 2) flaggor = blad.getRange(2, 9, last - 1, 1).getValues();
  var andrad = false;
  for (var j = 0; j < rader.length; j++) {
    var rad = rader[j];
    if (rad.fack !== fack || rad.status !== 'i fack' || !rad.serienr) continue;
    var flagga = sedda[rad.serienr] ? '' : 'saknas?';
    if ((rad.flagga || '') !== flagga) {
      var idx = rad.radnummer - 2;
      if (idx >= 0 && idx < flaggor.length) flaggor[idx][0] = flagga;
      andrad = true;
      if (flagga) antal++;
    }
  }
  if (andrad && flaggor.length) {
    blad.getRange(2, 9, flaggor.length, 1).setNumberFormat('@').setValues(flaggor);
  }
  return { ok: true, antal: antal };
}

function goraStart() {
  var ss = hamtaKalkyl();
  var lager = lasRader(hamtaFackBlad(ss), KOLUMNER_FACK);
  var plock = lasRader(hamtaPlockBlad(ss), KOLUMNER_PLOCK);
  var mappning = lasRader(hamtaMappBlad(ss), KOLUMNER_MAPP);
  var fack = {};
  var iFack = [];
  var plockade = [];
  for (var i = 0; i < lager.length; i++) {
    if (lager[i].fack) fack[lager[i].fack] = true;
    if (lager[i].status === 'i fack') iFack.push(publik(lager[i]));
    if (lager[i].status === 'plockad') plockade.push(publik(lager[i]));
  }
  return {
    ok: true,
    plock: plock,
    mappning: mappning,
    fack: Object.keys(fack),
    iFack: iFack,
    plockade: plockade,
    backend: typeof PICKR_BACKEND !== 'undefined' ? PICKR_BACKEND : 26
  };
}

function mappHash(mappning) {
  var delar = [];
  for (var i = 0; i < (mappning || []).length; i++) {
    delar.push(lasText(mappning[i].serienr) + ':' + lasText(mappning[i].id));
  }
  delar.sort();
  return hexFranBytes(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, delar.join('|'), Utilities.Charset.UTF_8)).slice(0, 16);
}

function goraSynk(data) {
  var start = goraStart();
  var hash = mappHash(start.mappning);
  var klient = lasText(data && data.mappHash);
  if (klient && klient === hash) start.mappning = null;
  start.mappHash = hash;
  var lista = {};
  for (var i = 0; i < (start.plock || []).length; i++) {
    var serie = lasText(start.plock[i].serienr);
    if (serie) lista[serie] = true;
  }
  start.plockade = (start.plockade || []).filter(function (rad) {
    return lista[lasText(rad.serienr)];
  });
  start.latt = true;
  return start;
}

function goraPlocka(data) {
  var ss = hamtaKalkyl();
  var fackBlad = hamtaFackBlad(ss);
  var plockBlad = hamtaPlockBlad(ss);
  var lager = lasRader(fackBlad, KOLUMNER_FACK);
  var plock = lasRader(plockBlad, KOLUMNER_PLOCK);
  var fore = lager.map(function (r) { return { status: r.status, uttagen_tid: r.uttagen_tid }; });
  data.nu = data.nu || nuTid();
  data.iso = data.iso || new Date().toISOString();
  if (!AUTH_ANVANDARE || !AUTH_ANVANDARE.namn) return authFel();
  data.operator = AUTH_ANVANDARE.namn;
  var resultat = plockaOrder(lager, plock, data);
  if (!resultat.ok) return resultat;
  skrivAndradeFack(fackBlad, fore, lager);
  skrivPlocklage(plockBlad, plock);
  skrivLogg(ss, resultat.logg);
  return goraStart();
}

function goraAngra(data) {
  var ss = hamtaKalkyl();
  var fackBlad = hamtaFackBlad(ss);
  var plockBlad = hamtaPlockBlad(ss);
  var lager = lasRader(fackBlad, KOLUMNER_FACK);
  var plock = lasRader(plockBlad, KOLUMNER_PLOCK);
  var fore = lager.map(function (r) { return { status: r.status, uttagen_tid: r.uttagen_tid }; });
  data.nu = data.nu || nuTid();
  if (!AUTH_ANVANDARE || !AUTH_ANVANDARE.namn) return authFel();
  data.operator = AUTH_ANVANDARE.namn;
  var resultat = angraPlock(lager, plock, data);
  if (!resultat.ok) return resultat;
  skrivAndradeFack(fackBlad, fore, lager);
  skrivPlocklage(plockBlad, plock);
  skrivLogg(ss, resultat.logg);
  return goraStart();
}

function arSant(v) {
  return v === true || v === 'true' || v === 1 || v === '1';
}

function tidTillMs(v) {
  var s = lasText(v);
  if (!s) return 0;
  if (/^\d{12,}$/.test(s)) return Number(s);
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(s)) {
    var iso = Date.parse(s);
    return isNaN(iso) ? 0 : iso;
  }
  var m = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2})$/.exec(s);
  if (!m) return 0;
  var stamp = m[1] + '-' + m[2] + '-' + m[3] + ' ' + m[4] + ':' + m[5] + ':' + m[6];
  var utc = Date.parse(m[1] + '-' + m[2] + '-' + m[3] + 'T' + m[4] + ':' + m[5] + ':' + m[6] + 'Z');
  if (isNaN(utc)) return 0;
  if (tidNu(new Date(utc)) === stamp) return utc;
  for (var off = -14; off <= 14; off++) {
    var cand = utc - off * 3600000;
    if (tidNu(new Date(cand)) === stamp) return cand;
  }
  return 0;
}

function inomSenasteTimmen(v, grans) {
  var ms = tidTillMs(v);
  var nu = Date.now();
  return ms > 0 && ms >= grans && ms <= nu + 60000;
}

function raderaRaderBakifran(blad, radnummer) {
  radnummer.sort(function (a, b) { return b - a; });
  for (var i = 0; i < radnummer.length; i++) blad.deleteRow(radnummer[i]);
}

function goraRensaSenasteTimmen(data) {
  var plocklogg = arSant(data && data.plocklogg);
  var plockstatus = arSant(data && data.plockstatus);
  var fack = arSant(data && data.fack);
  if (!plocklogg && !plockstatus && !fack) {
    return { ok: false, code: 'validering', message: 'Välj minst en sak att rensa.' };
  }
  var ss = hamtaKalkyl();
  var grans = Date.now() - 60 * 60 * 1000;
  var rakning = { plocklogg: 0, plockstatus: 0, fack: 0 };

  if (plocklogg) {
    var loggBlad = hamtaLoggBlad(ss);
    var loggRader = lasRader(loggBlad, KOLUMNER_LOGG);
    var loggBort = [];
    for (var i = 0; i < loggRader.length; i++) {
      if (inomSenasteTimmen(loggRader[i].tid, grans)) loggBort.push(loggRader[i].radnummer);
    }
    raderaRaderBakifran(loggBlad, loggBort);
    rakning.plocklogg = loggBort.length;
  }

  if (plockstatus) {
    var plockBlad = hamtaPlockBlad(ss);
    var plockRader = lasRader(plockBlad, KOLUMNER_PLOCK);
    var aterstalldaOrder = {};
    for (var p = 0; p < plockRader.length; p++) {
      if (!inomSenasteTimmen(plockRader[p].plockad_iso, grans)) continue;
      aterstalldaOrder[lasText(plockRader[p].ordernr)] = true;
      plockRader[p].plockad_av = '';
      plockRader[p].plockad_tid = '';
      plockRader[p].plockad_iso = '';
      rakning.plockstatus += 1;
    }
    if (rakning.plockstatus) skrivPlocklage(plockBlad, plockRader);

    var aterstallBlad = hamtaFackBlad(ss);
    var aterstallLager = lasRader(aterstallBlad, KOLUMNER_FACK);
    var foreAterstall = aterstallLager.map(function (r) {
      return { status: r.status, uttagen_tid: r.uttagen_tid };
    });
    var aterstalld = false;
    for (var a = 0; a < aterstallLager.length; a++) {
      var fackRad = aterstallLager[a];
      if (lasText(fackRad.status) !== 'plockad') continue;
      if (!aterstalldaOrder[lasText(fackRad.ordernr)]) continue;
      if (!inomSenasteTimmen(fackRad.uttagen_tid, grans)) continue;
      fackRad.status = 'i fack';
      fackRad.uttagen_tid = '';
      aterstalld = true;
    }
    if (aterstalld) skrivAndradeFack(aterstallBlad, foreAterstall, aterstallLager);
  }

  if (fack) {
    var fackBlad = hamtaFackBlad(ss);
    var fackRader = lasRader(fackBlad, KOLUMNER_FACK);
    var fackBort = [];
    for (var f = 0; f < fackRader.length; f++) {
      if (inomSenasteTimmen(fackRader[f].tid, grans)) {
        fackBort.push(fackRader[f].radnummer);
      }
    }
    raderaRaderBakifran(fackBlad, fackBort);
    rakning.fack = fackBort.length;
  }

  return { ok: true, rensat: rakning };
}

function goraInventering(data) {
  var ss = hamtaKalkyl();
  var blad = hamtaFackBlad(ss);
  var lager = lasRader(blad, KOLUMNER_FACK);
  var nu = nuTid();
  var rader = data.rader || [];
  var nya = [];
  var redanPlockade = [];
  var redanSedda = {};
  for (var i = 0; i < rader.length; i++) {
    var inRad = rader[i] || {};
    var serienr = lasText(inRad.serienr);
    var fack = lasText(inRad.fack);
    if (!serienr || !fack) continue;
    if (redanPlockadSerie(lager, serienr)) {
      if (!redanSedda[serienr]) {
        redanSedda[serienr] = true;
        redanPlockade.push(serienr);
      }
      continue;
    }
    var hittad = null;
    for (var j = 0; j < lager.length; j++) {
      if (lager[j].status === 'i fack' && lager[j].serienr === serienr) hittad = lager[j];
    }
    if (hittad) {
      hittad.fack = fack;
      hittad.ordernr = lasText(inRad.ordernr);
      hittad.pos = lasText(inRad.pos);
      hittad.id = lasText(inRad.id);
      hittad.flagga = lasText(inRad.flagga);
    } else {
      var ny = {
        tid: inRad.tid || nu,
        fack: fack,
        ordernr: lasText(inRad.ordernr),
        pos: lasText(inRad.pos),
        id: lasText(inRad.id),
        serienr: serienr,
        status: 'i fack',
        uttagen_tid: '',
        flagga: lasText(inRad.flagga)
      };
      nya.push(ny);
      lager.push(ny);
    }
  }
  tillampaInventering(lager, data.besokta || {}, nu);
  skrivFackLager(blad, lager, nya);
  var start = goraStart();
  start.redanPlockade = redanPlockade;
  start.redanPlockadeAntal = redanPlockade.length;
  return start;
}

function authFel(message) {
  return { ok: false, code: 'auth', message: message || 'Logga in igen.' };
}

function kravAdmin() {
  if (!AUTH_ANVANDARE || AUTH_ANVANDARE.roll !== 'admin') {
    return { ok: false, code: 'admin', message: 'Bara admin kan göra det här.' };
  }
  return null;
}

function kontotyp(v) {
  return lasText(v) === 'gemensam' ? 'gemensam' : 'personlig';
}

function publikAnvandare(rad) {
  return {
    id: lasText(rad.id),
    namn: lasText(rad.namn),
    roll: lasText(rad.roll) === 'admin' ? 'admin' : 'user',
    typ: kontotyp(rad.typ),
    status: lasText(rad.status) === 'inaktiv' ? 'inaktiv' : 'aktiv',
    skapad: lasText(rad.skapad)
  };
}

function publikSession(session) {
  return {
    ok: true,
    expires: session.expires,
    anvandare: publikAnvandare(session.anvandare)
  };
}

function hamtaAnvandarBlad(ss) {
  var blad = ss.getSheetByName('Anvandare');
  if (!blad) blad = ss.insertSheet('Anvandare');
  sakerstallRubriker(blad, KOLUMNER_ANVANDARE);
  return blad;
}

function hamtaSessionsBlad(ss) {
  var blad = ss.getSheetByName('Sessioner');
  if (!blad) blad = ss.insertSheet('Sessioner');
  sakerstallRubriker(blad, KOLUMNER_SESSION);
  return blad;
}

function sakerstallPepper() {
  var props = PropertiesService.getScriptProperties();
  var pepper = props.getProperty('PICKR_PEPPER');
  if (!pepper) {
    pepper = Utilities.getUuid() + Utilities.getUuid() + Utilities.getUuid();
    props.setProperty('PICKR_PEPPER', pepper);
  }
  return pepper;
}

function hexFranBytes(bytes) {
  var hex = '';
  for (var i = 0; i < bytes.length; i++) {
    var v = bytes[i];
    if (v < 0) v += 256;
    var h = v.toString(16);
    hex += (h.length === 1 ? '0' : '') + h;
  }
  return hex;
}

function hmacHex(text) {
  return hexFranBytes(Utilities.computeHmacSha256Signature(String(text), sakerstallPepper()));
}

function hashKod(kod, salt) {
  return hmacHex(String(salt) + ':' + String(kod));
}

function lookupKod(kod) {
  return hmacHex('lookup:' + String(kod));
}

function hashToken(token) {
  return hmacHex('session:' + String(token));
}

function sakerJamfor(a, b) {
  a = String(a || '');
  b = String(b || '');
  if (a.length !== b.length) return false;
  var x = 0;
  for (var i = 0; i < a.length; i++) x |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return x === 0;
}

function slumpKod() {
  for (var forsok = 0; forsok < 40; forsok++) {
    var bytes = Utilities.computeDigest(
      Utilities.DigestAlgorithm.SHA_256,
      Utilities.getUuid() + ':' + Utilities.getUuid() + ':' + String(Date.now()) + ':' + String(forsok),
      Utilities.Charset.UTF_8
    );
    var n = 0;
    for (var i = 0; i < 4; i++) {
      var v = bytes[i];
      if (v < 0) v += 256;
      n = (n * 256) + v;
    }
    if (n >= 4294000000) continue;
    var kod = String(n % 1000000);
    while (kod.length < 6) kod = '0' + kod;
    if (!hittaAnvandareViaKod(kod)) return kod;
  }
  throw new Error('Kunde inte skapa en unik kod.');
}

function slumpToken() {
  return Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
}

function slumpSalt() {
  return Utilities.getUuid().replace(/-/g, '');
}

function slumpId() {
  return Utilities.getUuid();
}

function lasAnvandare() {
  return lasRader(hamtaAnvandarBlad(hamtaKalkyl()), KOLUMNER_ANVANDARE);
}

function lasSessioner() {
  return lasRader(hamtaSessionsBlad(hamtaKalkyl()), KOLUMNER_SESSION);
}

function hittaAnvandareViaKod(kod) {
  var lookup = lookupKod(kod);
  var rader = lasAnvandare();
  for (var i = 0; i < rader.length; i++) {
    if (sakerJamfor(rader[i].kod_lookup, lookup) && sakerJamfor(rader[i].kod_hash, hashKod(kod, rader[i].salt))) {
      return rader[i];
    }
  }
  return null;
}

function hittaAnvandareViaId(id) {
  var rader = lasAnvandare();
  for (var i = 0; i < rader.length; i++) {
    if (lasText(rader[i].id) === lasText(id)) return rader[i];
  }
  return null;
}

function skrivAnvandarRad(rad) {
  var blad = hamtaAnvandarBlad(hamtaKalkyl());
  var row = rad.radnummer || (blad.getLastRow() + 1);
  blad.getRange(row, 1, 1, KOLUMNER_ANVANDARE.length).setNumberFormat('@').setValues([[
    rad.id, rad.namn, rad.roll, kontotyp(rad.typ), rad.status, rad.salt, rad.kod_hash, rad.kod_lookup, rad.skapad, rad.uppdaterad
  ]]);
}

function skapaAnvandareInternt(namn, roll, typ) {
  namn = lasText(namn);
  if (!namn) throw new Error('Namn saknas.');
  if (namn.length > 40) throw new Error('Namnet är för långt.');
  var kod = slumpKod();
  var salt = slumpSalt();
  var nu = nuTid();
  var rad = {
    id: slumpId(),
    namn: namn,
    roll: roll === 'admin' ? 'admin' : 'user',
    typ: kontotyp(typ),
    status: 'aktiv',
    salt: salt,
    kod_hash: hashKod(kod, salt),
    kod_lookup: lookupKod(kod),
    skapad: nu,
    uppdaterad: nu
  };
  skrivAnvandarRad(rad);
  return { rad: rad, kod: kod };
}

function raknaAktivaAdmin() {
  return lasAnvandare().filter(function (r) {
    return lasText(r.roll) === 'admin' && lasText(r.status) !== 'inaktiv';
  }).length;
}

function rensaUtgangnaSessioner() {
  var blad = hamtaSessionsBlad(hamtaKalkyl());
  var rader = lasRader(blad, KOLUMNER_SESSION);
  var nu = Date.now();
  for (var i = rader.length - 1; i >= 0; i--) {
    var exp = Number(rader[i].expires) || 0;
    if (exp && exp > nu) continue;
    blad.deleteRow(rader[i].radnummer);
  }
}

function skapaSession(userId) {
  rensaUtgangnaSessioner();
  var token = slumpToken();
  var nu = Date.now();
  var expires = nu + SESSION_MS;
  var blad = hamtaSessionsBlad(hamtaKalkyl());
  var row = blad.getLastRow() + 1;
  blad.getRange(row, 1, 1, KOLUMNER_SESSION.length).setNumberFormat('@').setValues([[
    hashToken(token), userId, String(nu), String(expires)
  ]]);
  return { token: token, expires: expires };
}

function raderaSessionerFor(userId) {
  var blad = hamtaSessionsBlad(hamtaKalkyl());
  var rader = lasRader(blad, KOLUMNER_SESSION);
  for (var i = rader.length - 1; i >= 0; i--) {
    if (lasText(rader[i].user_id) === lasText(userId)) blad.deleteRow(rader[i].radnummer);
  }
}

function raderaSessionMedToken(token) {
  var hash = hashToken(token);
  var blad = hamtaSessionsBlad(hamtaKalkyl());
  var rader = lasRader(blad, KOLUMNER_SESSION);
  for (var i = rader.length - 1; i >= 0; i--) {
    if (sakerJamfor(rader[i].token_hash, hash)) blad.deleteRow(rader[i].radnummer);
  }
}

function kravSession(data) {
  var token = lasText(data && data.token);
  if (!token) return authFel('Logga in igen.');
  var hash = hashToken(token);
  var rader = lasSessioner();
  var traff = null;
  for (var i = 0; i < rader.length; i++) {
    if (sakerJamfor(rader[i].token_hash, hash)) {
      traff = rader[i];
      break;
    }
  }
  if (!traff) return authFel('Logga in igen.');
  var expires = Number(traff.expires) || 0;
  if (!expires || Date.now() >= expires) {
    raderaSessionMedToken(token);
    return authFel('Sessionen har gått ut. Logga in igen.');
  }
  var anvandare = hittaAnvandareViaId(traff.user_id);
  if (!anvandare || lasText(anvandare.status) === 'inaktiv') {
    raderaSessionerFor(traff.user_id);
    return authFel('Kontot är avstängt eller saknas.');
  }
  return { ok: true, expires: expires, anvandare: anvandare, token: token };
}

function loginNyckel(data) {
  var id = lasText(data && data.deviceId);
  if (/^[A-Za-z0-9_-]{8,80}$/.test(id)) return { nyckel: 'login:' + id, delad: false };
  return { nyckel: 'login:shared', delad: true };
}

function lasLoginForsok(nyckel) {
  var raw = CacheService.getScriptCache().get(nyckel);
  if (!raw) return { n: 0, until: 0 };
  try {
    var data = JSON.parse(raw);
    return { n: Number(data.n) || 0, until: Number(data.until) || 0 };
  } catch (err) {
    return { n: 0, until: 0 };
  }
}

function skrivLoginForsok(nyckel, data) {
  CacheService.getScriptCache().put(nyckel, JSON.stringify(data), 300);
}

function loginVantaSek(n, delad) {
  if (n < 3) return 0;
  var sek = n <= 4 ? 5 : n <= 6 ? 10 : 20;
  if (sek > 30) sek = 30;
  if (delad && sek > 5) sek = 5;
  return sek;
}

function loginForsokSvar(vantan) {
  return {
    ok: false,
    code: 'vanta',
    retryAfterSec: vantan,
    message: 'Vänta ' + vantan + ' sekunder innan du försöker igen.'
  };
}

function loginPrefixNyckel(kod) {
  return 'login:pref:' + String(kod || '').slice(0, 2);
}

function loginGlobalNyckel() {
  return 'login:global';
}

function loginSparVantan(nyckel, n, delad, golv) {
  var forsok = lasLoginForsok(nyckel);
  forsok.n = n;
  var vantan = loginVantaSek(n, delad);
  if (golv && vantan < golv) vantan = golv;
  forsok.until = vantan ? Date.now() + vantan * 1000 : 0;
  skrivLoginForsok(nyckel, forsok);
  return vantan;
}

function goraLogin(data) {
  var spar = loginNyckel(data);
  var forsok = lasLoginForsok(spar.nyckel);
  var nu = Date.now();
  var global = lasLoginForsok(loginGlobalNyckel());
  if (forsok.until && nu < forsok.until) {
    return loginForsokSvar(Math.max(1, Math.ceil((forsok.until - nu) / 1000)));
  }
  if (global.until && nu < global.until) {
    return loginForsokSvar(Math.max(1, Math.ceil((global.until - nu) / 1000)));
  }
  var kod = lasText(data && data.kod).replace(/\s/g, '');
  if (!/^\d{6}$/.test(kod)) {
    return { ok: false, code: 'kod', message: 'Koden ska vara 6 siffror.' };
  }
  var prefix = lasLoginForsok(loginPrefixNyckel(kod));
  if (prefix.until && nu < prefix.until) {
    return loginForsokSvar(Math.max(1, Math.ceil((prefix.until - nu) / 1000)));
  }
  var anvandare = hittaAnvandareViaKod(kod);
  if (!anvandare || lasText(anvandare.status) === 'inaktiv') {
    forsok.n += 1;
    prefix.n += 1;
    global.n += 1;
    var vantan = loginVantaSek(forsok.n, spar.delad);
    var prefixVanta = prefix.n >= 8 ? Math.min(30, 5 + (prefix.n - 8) * 2) : 0;
    var globalVanta = global.n >= 25 ? (global.n >= 40 ? 20 : 8) : 0;
    forsok.until = vantan ? nu + vantan * 1000 : 0;
    prefix.until = prefixVanta ? nu + prefixVanta * 1000 : 0;
    global.until = globalVanta ? nu + globalVanta * 1000 : 0;
    skrivLoginForsok(spar.nyckel, forsok);
    skrivLoginForsok(loginPrefixNyckel(kod), prefix);
    skrivLoginForsok(loginGlobalNyckel(), global);
    var visa = Math.max(vantan, prefixVanta, globalVanta);
    if (visa) return loginForsokSvar(visa);
    return { ok: false, code: 'kod', message: 'Fel kod.' };
  }
  CacheService.getScriptCache().remove(spar.nyckel);
  var session = skapaSession(anvandare.id);
  anvandare.uppdaterad = nuTid();
  skrivAnvandarRad(anvandare);
  return {
    ok: true,
    token: session.token,
    expires: session.expires,
    anvandare: publikAnvandare(anvandare)
  };
}

function goraLogout(data) {
  raderaSessionMedToken(lasText(data && data.token));
  return { ok: true };
}

function goraBytNamn(data) {
  var namn = lasText(data && data.namn);
  if (!namn) return { ok: false, code: 'validering', message: 'Skriv namn eller initialer först.' };
  if (namn.length > 40) return { ok: false, code: 'validering', message: 'Namnet är för långt.' };
  var rad = hittaAnvandareViaId(AUTH_ANVANDARE.id);
  if (!rad) return authFel();
  if (kontotyp(rad.typ) !== 'gemensam') {
    return { ok: false, code: 'namn', message: 'Namnet på ett personligt konto kan bara admin ändra.' };
  }
  rad.namn = namn;
  rad.uppdaterad = nuTid();
  skrivAnvandarRad(rad);
  AUTH_ANVANDARE = rad;
  return { ok: true, anvandare: publikAnvandare(rad) };
}

function goraListaAnvandare() {
  return { ok: true, anvandare: lasAnvandare().map(publikAnvandare) };
}

function goraSkapaAnvandare(data) {
  try {
    var skapad = skapaAnvandareInternt(data && data.namn, data && data.roll, data && data.typ);
    return { ok: true, anvandare: publikAnvandare(skapad.rad), kod: skapad.kod };
  } catch (err) {
    return { ok: false, code: 'validering', message: err && err.message ? err.message : 'Kunde inte skapa användaren.' };
  }
}

function goraNyKodAnvandare(data) {
  var id = lasText(data && data.userId);
  var rad = hittaAnvandareViaId(id);
  if (!rad) return { ok: false, code: 'saknas', message: 'Användaren finns inte.' };
  var kod = slumpKod();
  rad.salt = slumpSalt();
  rad.kod_hash = hashKod(kod, rad.salt);
  rad.kod_lookup = lookupKod(kod);
  rad.uppdaterad = nuTid();
  skrivAnvandarRad(rad);
  raderaSessionerFor(rad.id);
  return { ok: true, anvandare: publikAnvandare(rad), kod: kod };
}

function goraBytNamnAdmin(data) {
  var id = lasText(data && data.userId);
  var namn = lasText(data && data.namn);
  if (!namn) return { ok: false, code: 'validering', message: 'Skriv ett namn.' };
  if (namn.length > 40) return { ok: false, code: 'validering', message: 'Namnet är för långt.' };
  var rad = hittaAnvandareViaId(id);
  if (!rad) return { ok: false, code: 'saknas', message: 'Användaren finns inte.' };
  rad.namn = namn;
  rad.uppdaterad = nuTid();
  skrivAnvandarRad(rad);
  return { ok: true, anvandare: publikAnvandare(rad) };
}

function goraSattStatus(data) {
  var id = lasText(data && data.userId);
  var status = lasText(data && data.status) === 'inaktiv' ? 'inaktiv' : 'aktiv';
  var rad = hittaAnvandareViaId(id);
  if (!rad) return { ok: false, code: 'saknas', message: 'Användaren finns inte.' };
  if (status === 'inaktiv' && lasText(rad.roll) === 'admin' && raknaAktivaAdmin() <= 1) {
    return { ok: false, code: 'admin', message: 'Den sista admin kan inte stängas av.' };
  }
  rad.status = status;
  rad.uppdaterad = nuTid();
  skrivAnvandarRad(rad);
  if (status === 'inaktiv') raderaSessionerFor(rad.id);
  return { ok: true, anvandare: publikAnvandare(rad) };
}

function visaKodForAgare(rubrik, kod) {
  var text = rubrik + '\n\nKoden visas bara nu. Skriv upp den och dela den inte i chatt eller i källkoden.';
  try {
    SpreadsheetApp.getUi().alert(text + '\n\n' + kod);
  } catch (err) {
    Logger.log(text);
    Logger.log(kod);
  }
}

function skapaForstaAdmin() {
  sakerstallPepper();
  skrivRubriker();
  if (raknaAktivaAdmin() > 0) {
    throw new Error('Det finns redan en admin. Använd Ny kod till första admin om koden är borta.');
  }
  var skapad = skapaAnvandareInternt('Big Boss', 'admin', 'personlig');
  visaKodForAgare('Första admin är skapad.', skapad.kod);
  return { ok: true };
}

function nyKodForstaAdmin() {
  var admin = lasAnvandare().filter(function (r) {
    return lasText(r.roll) === 'admin';
  })[0];
  if (!admin) throw new Error('Ingen admin finns. Kör Skapa första admin först.');
  var kod = slumpKod();
  admin.salt = slumpSalt();
  admin.kod_hash = hashKod(kod, admin.salt);
  admin.kod_lookup = lookupKod(kod);
  admin.status = 'aktiv';
  admin.uppdaterad = nuTid();
  skrivAnvandarRad(admin);
  raderaSessionerFor(admin.id);
  visaKodForAgare('Ny adminkod är skapad.', kod);
  return { ok: true };
}

function goraAngraScan(data) {
  var serienr = lasText(data && data.serienr);
  if (!giltigSerie(serienr)) return { ok: false, code: 'validering', message: 'Serienumret ska vara 7 siffror.' };
  var ss = hamtaKalkyl();
  var blad = hamtaFackBlad(ss);
  var lager = lasRader(blad, KOLUMNER_FACK);
  var typ = lasText(data && (data.typ || data.scanTyp));
  var fran = lasText(data && data.fran);
  var traff = null;
  for (var i = 0; i < lager.length; i++) {
    if (lasText(lager[i].serienr) === serienr && lasText(lager[i].status) === 'i fack') {
      traff = lager[i];
      break;
    }
  }
  if (!traff) return { ok: true, redan: true };
  if (typ === 'flyttad' && fran && giltigFackKod(fran)) {
    traff.fack = fran;
  } else {
    traff.status = 'angrad';
    traff.uttagen_tid = nuTid();
  }
  skrivFackLager(blad, lager, []);
  skrivLogg(ss, {
    tid: nuTid(),
    ordernr: lasText(traff.ordernr),
    handelse: 'ANGRA_SCAN',
    operator: AUTH_ANVANDARE && AUTH_ANVANDARE.namn ? AUTH_ANVANDARE.namn : 'utloggad',
    fack: lasText(traff.fack)
  });
  return { ok: true, rad: publik(traff) };
}

function hamtaBackupBlad(ss) {
  var blad = ss.getSheetByName('PlocklistaBackup');
  if (!blad) blad = ss.insertSheet('PlocklistaBackup');
  try { blad.hideSheet(); } catch (err) {}
  return blad;
}

function goraRensaPlocklista(data) {
  if (!AUTH_ANVANDARE || AUTH_ANVANDARE.roll !== 'admin') {
    return { ok: false, code: 'admin', message: 'Bara admin kan göra det här.' };
  }
  var ss = hamtaKalkyl();
  var blad = hamtaPlockBlad(ss);
  var rader = lasRader(blad, KOLUMNER_PLOCK);
  var ordrar = {};
  for (var i = 0; i < rader.length; i++) {
    if (lasText(rader[i].ordernr)) ordrar[lasText(rader[i].ordernr)] = true;
  }
  var antal = Object.keys(ordrar).length;
  var backup = hamtaBackupBlad(ss);
  backup.clear();
  if (blad.getLastRow() >= 1) {
    var bredd = Math.max(KOLUMNER_PLOCK.length, blad.getLastColumn() || KOLUMNER_PLOCK.length);
    var dump = blad.getRange(1, 1, blad.getLastRow(), bredd).getValues();
    backup.getRange(1, 1, dump.length, bredd).setValues(dump);
  }
  if (blad.getLastRow() > 1) {
    blad.getRange(2, 1, blad.getLastRow() - 1, KOLUMNER_PLOCK.length).clearContent();
  }
  skrivLogg(ss, {
    tid: nuTid(),
    ordernr: '',
    handelse: 'RENSA_PLOCKLISTA',
    operator: AUTH_ANVANDARE.namn,
    fack: String(antal),
    skivor: String(rader.length)
  });
  var status = goraPlockstatus();
  status.rensadeOrdrar = antal;
  status.kanAngra = true;
  return status;
}

function goraAngraRensaPlocklista() {
  if (!AUTH_ANVANDARE || AUTH_ANVANDARE.roll !== 'admin') {
    return { ok: false, code: 'admin', message: 'Bara admin kan göra det här.' };
  }
  var ss = hamtaKalkyl();
  var backup = ss.getSheetByName('PlocklistaBackup');
  if (!backup || backup.getLastRow() < 1) {
    return { ok: false, code: 'saknas', message: 'Det finns ingen lista att återställa.' };
  }
  var blad = hamtaPlockBlad(ss);
  var bredd = Math.max(KOLUMNER_PLOCK.length, backup.getLastColumn() || KOLUMNER_PLOCK.length);
  var dump = backup.getRange(1, 1, backup.getLastRow(), bredd).getValues();
  if (blad.getLastRow() > 1) {
    blad.getRange(2, 1, blad.getLastRow() - 1, KOLUMNER_PLOCK.length).clearContent();
  }
  if (dump.length) blad.getRange(1, 1, dump.length, bredd).setValues(dump);
  skrivLogg(ss, {
    tid: nuTid(),
    handelse: 'ANGRA_RENSA_PLOCKLISTA',
    operator: AUTH_ANVANDARE.namn,
    ordernr: '',
    fack: ''
  });
  return goraPlockstatus();
}

function goraRensaFack(data) {
  if (!AUTH_ANVANDARE || AUTH_ANVANDARE.roll !== 'admin') {
    return { ok: false, code: 'admin', message: 'Bara admin kan göra det här.' };
  }
  var mal = lasText(data && data.fack);
  var alla = !mal || mal === 'alla' || mal === '*';
  if (!alla && !giltigFackKod(mal)) return { ok: false, code: 'validering', message: 'Ogiltigt fack.' };
  var ss = hamtaKalkyl();
  var blad = hamtaFackBlad(ss);
  var lager = lasRader(blad, KOLUMNER_FACK);
  var nu = nuTid();
  var antal = 0;
  for (var i = 0; i < lager.length; i++) {
    if (lasText(lager[i].status) !== 'i fack') continue;
    if (!alla && lasText(lager[i].fack) !== mal) continue;
    lager[i].status = 'rensad';
    lager[i].uttagen_tid = nu;
    antal++;
  }
  skrivFackLager(blad, lager, []);
  skrivLogg(ss, {
    tid: nu,
    handelse: 'RENSA_FACK',
    operator: AUTH_ANVANDARE.namn,
    ordernr: '',
    fack: alla ? 'alla' : mal,
    skivor: String(antal)
  });
  var start = goraStart();
  start.rensade = antal;
  return start;
}

function loggTidMs(rad) {
  var iso = lasText(rad && rad.start_iso);
  if (iso) {
    var t = Date.parse(iso);
    if (!isNaN(t)) return t;
  }
  var s = lasText(rad && rad.tid);
  if (!s) return 0;
  var m = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2})/.exec(s);
  if (m) {
    var p = Date.parse(m[1] + 'T' + m[2]);
    return isNaN(p) ? 0 : p;
  }
  return 0;
}

function goraHistorikStats(data) {
  if (!AUTH_ANVANDARE || AUTH_ANVANDARE.roll !== 'admin') {
    return { ok: false, code: 'admin', message: 'Bara admin kan göra det här.' };
  }
  var q = lasText(data && data.q).toLowerCase();
  var fran = lasText(data && data.fran);
  var till = lasText(data && data.till);
  var franMs = fran ? Date.parse(fran + (fran.length === 10 ? 'T00:00:00' : '')) : 0;
  var tillMs = till ? Date.parse(till + (till.length === 10 ? 'T23:59:59' : '')) : 0;
  var rader = [];
  var kallor = loggKallor(hamtaKalkyl(), true);
  for (var k = 0; k < kallor.length; k++) {
    var del = lasRader(kallor[k], KOLUMNER_LOGG);
    for (var i = 0; i < del.length; i++) rader.push(del[i]);
  }
  var historik = [];
  var perUser = {};
  for (var r = 0; r < rader.length; r++) {
    var rad = rader[r];
    var handelse = lasText(rad.handelse);
    if (handelse !== 'PLOCKAD' && handelse !== 'ÅNGRAD') continue;
    var ms = loggTidMs(rad);
    if (franMs && ms && ms < franMs) continue;
    if (tillMs && ms && ms > tillMs) continue;
    var order = lasText(rad.ordernr);
    var operator = lasText(rad.operator);
    if (q) {
      var hay = (order + ' ' + operator + ' ' + lasText(rad.tid)).toLowerCase();
      if (hay.indexOf(q) === -1) continue;
    }
    historik.push(publikLogg(rad));
    if (handelse !== 'PLOCKAD') continue;
    if (!perUser[operator]) perUser[operator] = { namn: operator, ordrar: 0, skivor: 0, tider: [], dagar: {} };
    var u = perUser[operator];
    u.ordrar += 1;
    u.skivor += Number(rad.skivor) || 0;
    var sek = Number(rad.sekunder);
    if (sek > 0) u.tider.push(sek);
    var dag = lasText(rad.tid).slice(0, 10);
    if (dag) u.dagar[dag] = (u.dagar[dag] || 0) + 1;
  }
  historik.sort(function (a, b) { return lasText(b.tid).localeCompare(lasText(a.tid)); });
  if (historik.length > 300) historik = historik.slice(0, 300);
  function median(arr) {
    if (!arr.length) return null;
    var s = arr.slice().sort(function (a, b) { return a - b; });
    var mid = Math.floor(s.length / 2);
    return s.length % 2 ? s[mid] : Math.round((s[mid - 1] + s[mid]) / 2);
  }
  var anvandare = Object.keys(perUser).map(function (namn) {
    var u = perUser[namn];
    var sum = 0;
    for (var i = 0; i < u.tider.length; i++) sum += u.tider[i];
    return {
      namn: namn,
      ordrar: u.ordrar,
      skivor: u.skivor,
      medelSek: u.tider.length ? Math.round(sum / u.tider.length) : null,
      medianSek: median(u.tider),
      dagar: u.dagar
    };
  }).sort(function (a, b) { return b.ordrar - a.ordrar; });
  return { ok: true, historik: historik, anvandare: anvandare, backend: PICKR_BACKEND };
}
