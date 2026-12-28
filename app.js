(function () {
  var SESSION_KEY = 'pickr-session-v1';
  var overlay = null;
  var kod = '';
  var fel = '';
  var vy = 'klar';
  var adminLista = [];
  var visadKod = '';
  var upptagen = false;
  var renameId = '';
  var historikOffset = 0;
  var historikQ = '';
  var KRAVER_SESSION = {
    plockaOrder: true,
    angraPlock: true,
    session: true,
    logout: true,
    bytNamn: true,
    listaAnvandare: true,
    skapaAnvandare: true,
    sattAnvandareStatus: true,
    sparaPlocklista: true,
    sokHistorik: true,
    nyKodAnvandare: true,
    bytNamnAdmin: true,
    arkiveraPlocklogg: true,
    startInventering: true,
    sparaInventering: true,
    taUt: true,
    rensaSenasteTimmen: true
  };
  var VANTAR_KEY = 'pickr-login-vanta';
  var DEVICE_KEY = 'pickr-device-id';
  var AUTO_LAMPA_KEY = 'pickr-auto-lampa';
  var vantanTill = 0;
  var vantanTimer = 0;
  var torchAuto = null;
  var torchTimer = 0;
  var kameraVarIgång = false;
  var torchFelN = 0;
  var torchFelTill = 0;
  var lampaPa = false;
  var startad = false;
  var rensaVal = { plocklogg: false, plockstatus: false, fack: false };
  var rensaBekrafta = false;
  var rensaBusy = false;
  var rensaResultat = '';

  function rensaLegacyTestlage() {
    try {
      localStorage.removeItem('fack-mock');
      localStorage.removeItem('fack-testlage');
      localStorage.removeItem('pickr-testlage');
    } catch (e) {}
  }

  function scriptUrl() {
    return String(
      localStorage.getItem('fack-script-url')
      || (window.FACK_CONFIG && window.FACK_CONFIG.scriptUrl)
      || ''
    ).trim();
  }

  function lasSession() {
    try {
      var raw = JSON.parse(localStorage.getItem(SESSION_KEY) || '');
      if (!raw || !raw.token || !raw.expires) return null;
      if (Date.now() >= Number(raw.expires)) {
        localStorage.removeItem(SESSION_KEY);
        return null;
      }
      return raw;
    } catch (e) {
      return null;
    }
  }

  function sparaSession(data) {
    localStorage.setItem(SESSION_KEY, JSON.stringify({
      token: data.token,
      expires: data.expires,
      anvandare: data.anvandare
    }));
    if (data.anvandare && data.anvandare.namn) {
      localStorage.setItem('fack-operator', data.anvandare.namn);
    }
  }

  function rensaSession() {
    localStorage.removeItem(SESSION_KEY);
  }

  function arBackend(url) {
    var u = String(url || '');
    var cfg = scriptUrl();
    return (cfg && u.indexOf(cfg) === 0)
      || u.indexOf('script.google.com') !== -1
      || u.indexOf('googleusercontent.com') !== -1;
  }

  function jsonSvar(obj) {
    return new Response(JSON.stringify(obj), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  function visaInventeringsvarning(lista) {
    if (!lista || !lista.length) return;
    var flash = document.getElementById('flash');
    if (!flash) return;
    flash.className = 'flash-fel';
    flash.hidden = false;
    flash.replaceChildren();
    var rubrik = document.createElement('p');
    rubrik.className = 'flash-rubrik';
    rubrik.textContent = 'Redan plockade';
    var id = document.createElement('p');
    id.className = 'flash-id';
    id.textContent = lista.length + ' skiva' + (lista.length === 1 ? '' : 'or') + ' lämnades orörda.';
    flash.append(rubrik, id);
    setTimeout(function () { flash.hidden = true; }, 2200);
  }

  var originalFetch = window.fetch.bind(window);
  window.fetch = function (input, init) {
    var url = typeof input === 'string' ? input : (input && input.url) || '';
    if (!arBackend(url)) return originalFetch(input, init);
    var opts = init ? Object.assign({}, init) : {};
    var data = {};
    if (typeof opts.body === 'string' && opts.body) {
      try { data = JSON.parse(opts.body); } catch (e) { data = {}; }
    }
    var session = lasSession();
    if (data.action && data.action !== 'login' && session) {
      data.token = session.token;
      opts.body = JSON.stringify(data);
    }
    if (KRAVER_SESSION[data.action] && !session) {
      visaLogin(data.action === 'sparaPlocklista' ? 'Logga in som admin för att spara listan.' : 'Logga in igen.');
      return Promise.resolve(jsonSvar({ ok: false, code: 'auth', message: 'Logga in igen.' }));
    }
    if ((data.action === 'sparaPlocklista' || data.action === 'nyKodAnvandare' || data.action === 'bytNamnAdmin' || data.action === 'arkiveraPlocklogg' || data.action === 'listaAnvandare' || data.action === 'skapaAnvandare' || data.action === 'sattAnvandareStatus' || data.action === 'rensaSenasteTimmen') && (!session || !session.anvandare || session.anvandare.roll !== 'admin')) {
      visaLogin('Logga in som admin.');
      return Promise.resolve(jsonSvar({ ok: false, code: 'admin', message: 'Bara admin kan göra det.' }));
    }
    return originalFetch(input, opts);
  };

  function hanteraBackendSvar(svar, action) {
    if (svar && svar.code === 'auth' && KRAVER_SESSION[action]) {
      rensaSession();
      visaLogin(svar.message || 'Logga in igen.');
    }
    if (action === 'sparaInventering' && svar && svar.redanPlockade && svar.redanPlockade.length) {
      visaInventeringsvarning(svar.redanPlockade);
    }
  };

  function deviceId() {
    var id = localStorage.getItem(DEVICE_KEY);
    if (!id) {
      id = 'd' + Math.random().toString(36).slice(2) + Date.now().toString(36);
      localStorage.setItem(DEVICE_KEY, id);
    }
    return id;
  }

  function api(payload) {
    var session = lasSession();
    if (payload.action === 'login') payload.deviceId = deviceId();
    if (payload.action !== 'login' && session) payload.token = session.token;
    return originalFetch(scriptUrl(), {
      method: 'POST',
      redirect: 'follow',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload)
    }).then(function (res) { return res.text(); }).then(function (text) {
      var trimmed = String(text || '').trim();
      if (!trimmed || trimmed.charAt(0) === '<') throw new Error('Webbappen svarade inte med data.');
      return JSON.parse(trimmed);
    });
  }

  function saker(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  function knappsats() {
    var rader = ['123', '456', '789'];
    var html = '<div class="knappsats auth-knappar">';
    for (var i = 0; i < rader.length; i++) {
      for (var j = 0; j < 3; j++) {
        html += '<button type="button" class="tangent" data-auth="siffra" data-siffra="' + rader[i][j] + '">' + rader[i][j] + '</button>';
      }
    }
    html += '<button type="button" class="tangent" data-auth="radera">Sudda</button>';
    html += '<button type="button" class="tangent" data-auth="siffra" data-siffra="0">0</button>';
    html += '<button type="button" class="tangent" data-auth="login">OK</button>';
    return html + '</div>';
  }

  function pinPrickar() {
    var html = '<span class="auth-prickar" aria-hidden="true">';
    for (var i = 0; i < 6; i++) {
      html += '<span class="auth-prick' + (i < kod.length ? ' fylld' : '') + '"></span>';
    }
    return html + '</span>';
  }

  function uppdateraPinVy(skaka) {
    if (!overlay || overlay.hidden || vy !== 'login') {
      rita();
      return;
    }
    var kodEl = document.getElementById('auth-kod');
    var knappar = overlay.querySelector('.auth-knappar');
    if (!kodEl || !knappar) {
      rita();
      return;
    }
    kodEl.innerHTML = pinPrickar();
    var felEl = overlay.querySelector('.auth-skarm .fel');
    if (fel) {
      if (!felEl) {
        felEl = document.createElement('p');
        felEl.className = 'fel';
        kodEl.parentNode.insertBefore(felEl, kodEl.nextSibling);
      }
      felEl.textContent = fel;
    } else if (felEl) {
      felEl.remove();
    }
    var vantaEl = document.getElementById('auth-vanta');
    if (vantanKvar()) {
      if (!vantaEl) {
        vantaEl = document.createElement('p');
        vantaEl.className = 'led';
        vantaEl.id = 'auth-vanta';
        knappar.parentNode.insertBefore(vantaEl, knappar);
      }
      vantaEl.textContent = 'Vänta ' + vantanKvar() + ' s';
    } else if (vantaEl) {
      vantaEl.remove();
    }
    var ok = overlay.querySelector('[data-auth="login"]');
    if (ok) ok.disabled = !!vantanKvar() || upptagen;
    var progress = document.getElementById('auth-progress');
    if (upptagen) {
      if (!progress) {
        progress = document.createElement('div');
        progress.id = 'auth-progress';
        progress.className = 'auth-progress';
        progress.setAttribute('role', 'status');
        progress.setAttribute('aria-live', 'polite');
        progress.innerHTML = '<div class="auth-progress-spar"><span class="auth-progress-fyll"></span></div><p class="auth-progress-text">Loggar in…</p>';
        knappar.parentNode.insertBefore(progress, knappar);
      }
      progress.hidden = false;
    } else if (progress) {
      progress.remove();
    }
    if (skaka) {
      var skarm = overlay.querySelector('.auth-skarm');
      if (skarm) {
        skarm.classList.remove('skaka');
        void skarm.offsetWidth;
        skarm.classList.add('skaka');
      }
    }
  }

  function rita() {
    if (!overlay) return;
    var session = lasSession();
    if (vy === 'admin' && session && session.anvandare && session.anvandare.roll === 'admin') {
      overlay.innerHTML = adminHtml(session);
      overlay.hidden = false;
      document.body.classList.add('auth-last');
      return;
    }
    if (vy !== 'login') {
      overlay.hidden = true;
      overlay.innerHTML = '';
      document.body.classList.remove('auth-last');
      return;
    }
    overlay.hidden = false;
    document.body.classList.add('auth-last');
    if (overlay.querySelector('.auth-knappar') && overlay.querySelector('#auth-kod')) {
      uppdateraPinVy(false);
      return;
    }
    overlay.innerHTML = '<section class="skarm auth-skarm">'
      + '<div class="topp"><button type="button" class="tillbaka" data-auth="stang-login">Tillbaka</button></div>'
      + '<p class="ogat">Pickr</p>'
      + '<h1>Logga in</h1>'
      + '<p class="led">Skriv din 6-siffriga kod. Koden hör till dig, inte till telefonen.</p>'
      + '<p class="auth-kod" id="auth-kod">' + pinPrickar() + '</p>'
      + (fel ? '<p class="fel">' + saker(fel) + '</p>' : '')
      + (vantanKvar() ? '<p class="led" id="auth-vanta">Vänta ' + vantanKvar() + ' s</p>' : '')
      + (upptagen ? '<div class="auth-progress" id="auth-progress" role="status" aria-live="polite"><div class="auth-progress-spar"><span class="auth-progress-fyll"></span></div><p class="auth-progress-text">Loggar in…</p></div>' : '')
      + knappsats()
      + '</section>';
    var ok = overlay.querySelector('[data-auth="login"]');
    if (ok && (vantanKvar() || upptagen)) ok.disabled = true;
    var tangenter = overlay.querySelectorAll('.auth-knappar .tangent');
    for (var i = 0; i < tangenter.length; i++) tangenter[i].disabled = !!upptagen;
  }

  function vantanKvar() {
    var kvar = Math.ceil((vantanTill - Date.now()) / 1000);
    return kvar > 0 ? kvar : 0;
  }

  function startaVantan(sek) {
    vantanTill = Date.now() + Math.max(1, Number(sek) || 1) * 1000;
    localStorage.setItem(VANTAR_KEY, String(vantanTill));
    clearInterval(vantanTimer);
    vantanTimer = setInterval(function () {
      if (!vantanKvar()) {
        clearInterval(vantanTimer);
        vantanTill = 0;
        localStorage.removeItem(VANTAR_KEY);
      }
      if (vy === 'login') uppdateraPinVy(false);
    }, 250);
  }

  function adminHtml(session) {
    var rader = (adminLista || []).map(function (a) {
      var aktiv = a.status !== 'inaktiv';
      var namnRad = renameId === a.id
        ? '<label class="falt">Nytt namn<input id="auth-byt-namn" maxlength="40" autocomplete="off" value="' + saker(a.namn) + '"></label><button type="button" class="pappers" data-auth="spara-namn" data-id="' + saker(a.id) + '">Spara namn</button>'
        : '';
      return '<article class="auth-anvandare">'
        + '<div><strong>' + saker(a.namn) + '</strong><p class="led">' + saker(a.roll === 'admin' ? 'Admin' : 'Användare') + ' · ' + saker(a.typ === 'gemensam' ? 'Gemensamt' : 'Personligt') + ' · ' + (aktiv ? 'Aktiv' : 'Avstängd') + '</p>' + namnRad + '</div>'
        + '<div class="auth-anvandare-knappar">'
        + '<button type="button" class="pappers" data-auth="ny-kod" data-id="' + saker(a.id) + '">Ny kod</button>'
        + '<button type="button" class="pappers" data-auth="byt-namn" data-id="' + saker(a.id) + '">Byt namn</button>'
        + '<button type="button" class="pappers" data-auth="status" data-id="' + saker(a.id) + '" data-status="' + (aktiv ? 'inaktiv' : 'aktiv') + '">' + (aktiv ? 'Stäng av' : 'Aktivera') + '</button>'
        + '</div></article>';
    }).join('');
    return '<section class="skarm auth-skarm">'
      + '<div class="topp"><button type="button" class="tillbaka" data-auth="stang-admin">Tillbaka</button></div>'
      + '<h1>Användare</h1>'
      + '<p class="led">Inloggad som ' + saker(session.anvandare.namn) + '.</p>'
      + (visadKod ? '<p class="auth-visad-kod">Ny kod: <strong>' + saker(visadKod) + '</strong></p><p class="led">Koden visas bara nu. Lämna den till personen.</p>' : '')
      + (fel ? '<p class="fel">' + saker(fel) + '</p>' : '')
      + '<label class="falt">Namn<input id="auth-nytt-namn" maxlength="40" autocomplete="off"></label>'
      + '<label class="auth-admin-val"><input id="auth-ny-admin" type="checkbox"> Admin</label>'
      + '<label class="auth-admin-val"><input id="auth-ny-gemensam" type="checkbox"> Gemensamt konto</label>'
      + '<p class="led">Personligt konto: namnet är låst. Gemensamt konto: den som använder det kan byta namn.</p>'
      + '<button type="button" class="prim" data-auth="skapa">Skapa användare</button>'
      + '<button type="button" class="pappers" data-auth="arkivera">Arkivera äldre plocklogg</button>'
      + rensaHtml()
      + '<div class="auth-lista">' + (rader || '<p class="led">Inga användare.</p>') + '</div>'
      + '</section>';
  }

  function rensaHtml() {
    var html = '<div class="auth-rensa" id="admin-rensa">'
      + '<h2>Rensa senaste timmen</h2>'
      + '<p class="led">Tar bara bort eller nollställer poster från de senaste 60 minuterna.</p>'
      + '<label class="auth-admin-val"><input id="rensa-plocklogg" type="checkbox"' + (rensaVal.plocklogg ? ' checked' : '') + '> Plocklogg</label>'
      + '<label class="auth-admin-val"><input id="rensa-plockstatus" type="checkbox"' + (rensaVal.plockstatus ? ' checked' : '') + '> Återställ plockstatus</label>'
      + '<label class="auth-admin-val"><input id="rensa-fack" type="checkbox"' + (rensaVal.fack ? ' checked' : '') + '> Fack-inläggningar</label>';
    if (rensaBekrafta) {
      html += '<div class="auth-rensa-bekrafta" id="rensa-bekrafta">'
        + '<p>Rensa valda poster från senaste timmen?</p>'
        + '<button type="button" class="prim" data-auth="rensa-ja"' + (rensaBusy ? ' disabled' : '') + '>Ja, rensa</button>'
        + '<button type="button" class="pappers" data-auth="rensa-nej"' + (rensaBusy ? ' disabled' : '') + '>Avbryt</button>'
        + '</div>';
    } else {
      html += '<button type="button" class="pappers" data-auth="rensa-timme"' + (rensaBusy ? ' disabled' : '') + '>Rensa senaste timmen</button>';
    }
    if (rensaResultat) html += '<p class="led" id="rensa-resultat">' + saker(rensaResultat) + '</p>';
    return html + '</div>';
  }

  function lasRensaVal() {
    var logg = document.getElementById('rensa-plocklogg');
    var status = document.getElementById('rensa-plockstatus');
    var fack = document.getElementById('rensa-fack');
    rensaVal.plocklogg = !!(logg && logg.checked);
    rensaVal.plockstatus = !!(status && status.checked);
    rensaVal.fack = !!(fack && fack.checked);
  }

  function startaRensa() {
    lasRensaVal();
    rensaResultat = '';
    if (!rensaVal.plocklogg && !rensaVal.plockstatus && !rensaVal.fack) {
      fel = 'Välj minst en sak att rensa.';
      rensaBekrafta = false;
      rita();
      return;
    }
    fel = '';
    rensaBekrafta = true;
    rita();
  }

  function korRensa() {
    if (rensaBusy) return;
    lasRensaVal();
    if (!rensaVal.plocklogg && !rensaVal.plockstatus && !rensaVal.fack) {
      fel = 'Välj minst en sak att rensa.';
      rensaBekrafta = false;
      rita();
      return;
    }
    rensaBusy = true;
    rita();
    api({
      action: 'rensaSenasteTimmen',
      plocklogg: rensaVal.plocklogg,
      plockstatus: rensaVal.plockstatus,
      fack: rensaVal.fack
    }).then(function (svar) {
      rensaBusy = false;
      rensaBekrafta = false;
      if (!svar || !svar.ok) {
        fel = (svar && svar.message) || 'Kunde inte rensa.';
        rensaResultat = '';
        rita();
        return;
      }
      var n = svar.rensat || {};
      fel = '';
      rensaResultat = 'Rensat: Plocklogg ' + (n.plocklogg || 0)
        + ', plockstatus ' + (n.plockstatus || 0)
        + ', Fack ' + (n.fack || 0) + '.';
      rita();
    }).catch(function (err) {
      rensaBusy = false;
      rensaBekrafta = false;
      fel = err.message || 'Kunde inte rensa.';
      rita();
    });
  }

  function visaLogin(meddelande) {
    sakerstallOverlay();
    vy = 'login';
    kod = '';
    fel = meddelande || '';
    visadKod = '';
    rita();
  }

  function sakerstallOverlay() {
    overlay = document.getElementById('auth-overlay');
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'auth-overlay';
      overlay.hidden = true;
      document.body.appendChild(overlay);
    }
  }

  function loggaIn() {
    if (upptagen || kod.length !== 6 || vantanKvar()) return;
    upptagen = true;
    fel = '';
    rita();
    api({ action: 'login', kod: kod }).then(function (svar) {
      upptagen = false;
      kod = '';
      if (!svar || !svar.ok) {
        fel = (svar && svar.message) || 'Fel kod.';
        if (svar && svar.retryAfterSec) startaVantan(svar.retryAfterSec);
        rita();
        uppdateraPinVy(true);
        return;
      }
      sparaSession(svar);
      vy = 'klar';
      fel = '';
      rita();
      efterRita();
      if (typeof window.PickrEfterLogin === 'function') window.PickrEfterLogin();
    }).catch(function (err) {
      upptagen = false;
      fel = err.message || 'Kunde inte logga in.';
      rita();
    });
  }

  function laddaAdminLista() {
    return api({ action: 'listaAnvandare' }).then(function (lista) {
      adminLista = (lista && lista.anvandare) || [];
      rita();
    });
  }

  function oppnaAdmin() {
    var session = lasSession();
    if (!session || !session.anvandare || session.anvandare.roll !== 'admin') {
      visaLogin('Logga in som admin.');
      return;
    }
    vy = 'admin';
    fel = '';
    visadKod = '';
    renameId = '';
    rensaBekrafta = false;
    rensaBusy = false;
    rensaResultat = '';
    api({ action: 'listaAnvandare' }).then(function (svar) {
      if (!svar || !svar.ok) {
        fel = (svar && svar.message) || 'Kunde inte läsa användare.';
        adminLista = [];
      } else {
        adminLista = svar.anvandare || [];
      }
      rita();
    }).catch(function (err) {
      fel = err.message;
      rita();
    });
  }

  function skapaAnvandare() {
    var namnEl = document.getElementById('auth-nytt-namn');
    var adminEl = document.getElementById('auth-ny-admin');
    var gemensamEl = document.getElementById('auth-ny-gemensam');
    var namn = namnEl ? String(namnEl.value || '').trim() : '';
    if (!namn) {
      fel = 'Skriv ett namn.';
      rita();
      return;
    }
    api({
      action: 'skapaAnvandare',
      namn: namn,
      roll: adminEl && adminEl.checked ? 'admin' : 'user',
      typ: gemensamEl && gemensamEl.checked ? 'gemensam' : 'personlig'
    }).then(function (svar) {
      if (!svar || !svar.ok) {
        fel = (svar && svar.message) || 'Kunde inte skapa användaren.';
        visadKod = '';
        rita();
        return;
      }
      visadKod = svar.kod || '';
      fel = '';
      return laddaAdminLista();
    }).catch(function (err) {
      fel = err.message;
      rita();
    });
  }

  function sattStatus(id, status) {
    api({ action: 'sattAnvandareStatus', userId: id, status: status }).then(function (svar) {
      if (!svar || !svar.ok) {
        fel = (svar && svar.message) || 'Kunde inte ändra användaren.';
        rita();
        return;
      }
      visadKod = '';
      fel = '';
      return laddaAdminLista();
    }).catch(function (err) {
      fel = err.message;
      rita();
    });
  }

  function nyKod(id) {
    api({ action: 'nyKodAnvandare', userId: id }).then(function (svar) {
      if (!svar || !svar.ok) {
        fel = (svar && svar.message) || 'Kunde inte skapa ny kod.';
        visadKod = '';
        rita();
        return;
      }
      visadKod = svar.kod || '';
      fel = '';
      renameId = '';
      return laddaAdminLista();
    }).catch(function (err) {
      fel = err.message;
      rita();
    });
  }

  function sparaAdminNamn(id) {
    var falt = document.getElementById('auth-byt-namn');
    var namn = falt ? String(falt.value || '').trim() : '';
    api({ action: 'bytNamnAdmin', userId: id, namn: namn }).then(function (svar) {
      if (!svar || !svar.ok) {
        fel = (svar && svar.message) || 'Kunde inte byta namn.';
        rita();
        return;
      }
      fel = '';
      visadKod = '';
      renameId = '';
      var session = lasSession();
      if (session && session.anvandare && session.anvandare.id === id) {
        session.anvandare = svar.anvandare;
        sparaSession(session);
      }
      return laddaAdminLista();
    }).catch(function (err) {
      fel = err.message;
      rita();
    });
  }

  function arkiveraLogg() {
    api({ action: 'arkiveraPlocklogg' }).then(function (svar) {
      if (!svar || !svar.ok) {
        fel = (svar && svar.message) || 'Kunde inte arkivera.';
        rita();
        return;
      }
      fel = '';
      visadKod = '';
      rita();
      alert('Arkiverade ' + (svar.arkiverade || 0) + ' rader.');
    }).catch(function (err) {
      fel = err.message;
      rita();
    });
  }

  function bytNamnFranAppen(ev) {
    var knapp = ev.target.closest('[data-akt="spara-operator"]');
    if (!knapp) return;
    var session = lasSession();
    if (!session) return;
    ev.preventDefault();
    ev.stopPropagation();
    if (!session.anvandare || session.anvandare.typ !== 'gemensam') {
      alert('Namnet på ett personligt konto kan bara admin ändra.');
      return;
    }
    var falt = document.getElementById('operator-namn');
    var namn = falt ? String(falt.value || '').trim() : '';
    if (!namn) return;
    api({ action: 'bytNamn', namn: namn }).then(function (svar) {
      if (!svar || !svar.ok) {
        alert((svar && svar.message) || 'Kunde inte spara namnet.');
        return;
      }
      session.anvandare = svar.anvandare;
      sparaSession(session);
      localStorage.setItem('fack-operator', svar.anvandare.namn);
      location.reload();
    }).catch(function (err) {
      alert(err.message || 'Kunde inte spara namnet.');
    });
  }

  function kravLoginForPlock(ev) {
    var knapp = ev.target.closest('[data-akt="plocka"], [data-akt="plocka-ja"], [data-akt="angra"], [data-akt="angra-ja"], [data-akt="oppna-plockorder"], [data-akt="plockorder-plocka"], [data-akt="plockorder-ja"]');
    if (!knapp || lasSession()) return;
    ev.preventDefault();
    ev.stopPropagation();
    visaLogin('Logga in för att markera plockad.');
  }

  function fyllMeny() {
    var session = lasSession();
    var pill = document.querySelector('.operator-pill');
    if (pill && session && session.anvandare && session.anvandare.namn) {
      var roll = session.anvandare.roll === 'admin' ? 'Admin' : 'Användare';
      var text = pill.classList.contains('hem-anvandare')
        ? session.anvandare.namn + ' · ' + roll
        : session.anvandare.namn;
      if (pill.textContent !== text) pill.textContent = text;
    }
    synkaLampaKnapp();
  }

  function efterRita() {
    fyllMeny();
    fyllSok();
    fyllInstallningar();
  }

  function kopplaRita() {
    var app = document.getElementById('app');
    if (!app || app.getAttribute('data-pickr-rita') === '1') return;
    var beskrivning = Object.getOwnPropertyDescriptor(Element.prototype, 'innerHTML');
    Object.defineProperty(app, 'innerHTML', {
      configurable: true,
      get: function () { return beskrivning.get.call(this); },
      set: function (varde) {
        beskrivning.set.call(this, varde);
        efterRita();
      }
    });
    app.setAttribute('data-pickr-rita', '1');
  }

  function start() {
    if (startad) return;
    startad = true;
    rensaLegacyTestlage();
    kopplaRita();
    sakerstallOverlay();
    var session = lasSession();
    if (session) {
      api({ action: 'session' }).then(function (svar) {
        if (!svar || !svar.ok) {
          rensaSession();
          efterRita();
          return;
        }
        session.expires = svar.expires;
        session.anvandare = svar.anvandare;
        sparaSession(session);
        efterRita();
      }).catch(function () {});
    }
    document.addEventListener('click', function (ev) {
      var authKnapp = ev.target.closest('[data-auth]');
      if (authKnapp) {
        var akt = authKnapp.getAttribute('data-auth');
        if (akt === 'siffra' && kod.length < 6) {
          kod += authKnapp.getAttribute('data-siffra');
          fel = '';
          uppdateraPinVy(false);
          if (kod.length === 6 && !upptagen && !vantanKvar()) loggaIn();
        }
        else if (akt === 'radera') { kod = kod.slice(0, -1); fel = ''; uppdateraPinVy(false); }
        else if (akt === 'login') loggaIn();
        else if (akt === 'login-oppna') {
          visaLogin('');
        }
        else if (akt === 'stang-login') { vy = 'klar'; fel = ''; rita(); efterRita(); }
        else if (akt === 'admin') oppnaAdmin();
        else if (akt === 'stang-admin') { vy = 'klar'; visadKod = ''; fel = ''; renameId = ''; rita(); efterRita(); }
        else if (akt === 'skapa') skapaAnvandare();
        else if (akt === 'status') sattStatus(authKnapp.getAttribute('data-id'), authKnapp.getAttribute('data-status'));
        else if (akt === 'ny-kod') nyKod(authKnapp.getAttribute('data-id'));
        else if (akt === 'byt-namn') { renameId = authKnapp.getAttribute('data-id'); rita(); }
        else if (akt === 'spara-namn') sparaAdminNamn(authKnapp.getAttribute('data-id'));
        else if (akt === 'arkivera') arkiveraLogg();
        else if (akt === 'rensa-timme') startaRensa();
        else if (akt === 'rensa-ja') korRensa();
        else if (akt === 'rensa-nej') { rensaBekrafta = false; rita(); }
        else if (akt === 'byt-person') {
          var s = lasSession();
          if (s && s.token) api({ action: 'logout', token: s.token }).catch(function () {});
          rensaSession();
          location.reload();
        }
        else if (akt === 'sok-historik') sokHistorikFranVy(false);
        else if (akt === 'sok-historik-fler') sokHistorikFranVy(true);
        else if (akt === 'auto-lampa') {
          ev.preventDefault();
          vaxlaAutoLampa();
        }
        return;
      }
      kravLoginForPlock(ev);
      kravAdminForLista(ev);
      bytNamnFranAppen(ev);
      hanteraLampaKlick(ev);
    }, true);
    document.addEventListener('change', function (ev) {
      var el = ev.target;
      if (!el || !el.getAttribute) return;
      if (el.getAttribute('data-auth') === 'auto-lampa' && el.type === 'checkbox') {
        localStorage.setItem(AUTO_LAMPA_KEY, el.checked ? '1' : '0');
        synkaAutoLampaKnapp();
      }
      if (el.id === 'rensa-plocklogg' || el.id === 'rensa-plockstatus' || el.id === 'rensa-fack') {
        lasRensaVal();
      }
    });
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter' && ev.target && ev.target.id === 'historik-q') {
        ev.preventDefault();
        sokHistorikFranVy(false);
      }
    });
    startaTorch();
    var sparadVanta = Number(localStorage.getItem(VANTAR_KEY) || 0);
    if (sparadVanta > Date.now()) startaVantan(Math.ceil((sparadVanta - Date.now()) / 1000));
    efterRita();
  }

  function arAdmin() {
    var session = lasSession();
    return !!(session && session.anvandare && session.anvandare.roll === 'admin');
  }

  function kravAdminForLista(ev) {
    var knapp = ev.target.closest('[data-akt="plock-ny"], [data-akt="plock-anvand"], [data-akt="plock-fil"], [data-akt="plock-bild"], [data-akt="plock-las"]');
    if (!knapp || arAdmin()) return;
    ev.preventDefault();
    ev.stopPropagation();
    visaLogin('Logga in som admin för att ändra plocklistan.');
  }

  function fyllSok() {
    var app = document.getElementById('app');
    if (!app || app.querySelector('#sok-siffror') == null) return;
    var sektion = app.querySelector('section.skarm');
    if (!sektion) return;
    var inloggad = !!lasSession();
    var bef = app.querySelector('#plock-historik');
    if (bef && bef.getAttribute('data-inloggad') === (inloggad ? '1' : '0')) return;
    if (bef) bef.remove();
    var box = document.createElement('div');
    box.id = 'plock-historik';
    box.className = 'plock-historik';
    box.setAttribute('data-inloggad', inloggad ? '1' : '0');
    if (!inloggad) {
      box.innerHTML = '<p class="led">Logga in för att söka plockhistorik.</p>';
    } else {
      box.innerHTML = '<h2>Plockhistorik</h2><label class="falt">Ordernummer eller namn<input id="historik-q" autocomplete="off"></label><button type="button" class="pappers" data-auth="sok-historik">Sök historik</button><div id="historik-svar"></div>';
    }
    sektion.appendChild(box);
  }

  function ritaHistorik(ut, rader, fler) {
    if (!rader.length) {
      ut.innerHTML = '<p>Ingen historik.</p>';
      return;
    }
    ut.innerHTML = rader.map(function (r) {
      return '<article class="order"><h2>' + saker(r.ordernr) + '</h2><p>' + saker(r.handelse) + ' · ' + saker(r.operator) + '</p><p class="led">' + saker(r.tid) + (r.fack ? ' · ' + saker(r.fack) : '') + '</p></article>';
    }).join('') + (fler ? '<button type="button" class="pappers" data-auth="sok-historik-fler">Visa fler</button>' : '');
  }

  function sokHistorikFranVy(fler) {
    var falt = document.getElementById('historik-q');
    var ut = document.getElementById('historik-svar');
    var q = falt ? String(falt.value || '').trim() : '';
    if (!q || !ut) return;
    if (!fler || q !== historikQ) {
      historikOffset = 0;
      historikQ = q;
    }
    api({ action: 'sokHistorik', q: q, limit: 50, offset: historikOffset, inklArkiv: true }).then(function (svar) {
      if (!svar || !svar.ok) {
        ut.innerHTML = '<p class="fel">' + saker((svar && svar.message) || 'Kunde inte söka.') + '</p>';
        return;
      }
      var rader = svar.traffar || [];
      if (fler && historikOffset > 0) {
        var gamla = ut.querySelectorAll('article.order');
        var html = '';
        for (var i = 0; i < gamla.length; i++) html += gamla[i].outerHTML;
        ut.innerHTML = html;
        ritaHistorik(ut, [], false);
        ut.innerHTML = html + rader.map(function (r) {
          return '<article class="order"><h2>' + saker(r.ordernr) + '</h2><p>' + saker(r.handelse) + ' · ' + saker(r.operator) + '</p><p class="led">' + saker(r.tid) + (r.fack ? ' · ' + saker(r.fack) : '') + '</p></article>';
        }).join('') + (svar.fler ? '<button type="button" class="pappers" data-auth="sok-historik-fler">Visa fler</button>' : '');
      } else {
        ritaHistorik(ut, rader, !!svar.fler);
      }
      historikOffset += rader.length;
    }).catch(function (err) {
      ut.innerHTML = '<p class="fel">' + saker(err.message) + '</p>';
    });
  }

  function autoLampaPa() {
    return localStorage.getItem(AUTO_LAMPA_KEY) !== '0';
  }

  function synkaAutoLampaKnapp() {
    var knapp = document.getElementById('auto-lampa-val');
    if (!knapp) return;
    var pa = autoLampaPa();
    knapp.setAttribute('aria-pressed', pa ? 'true' : 'false');
    knapp.classList.toggle('pa', pa);
    knapp.classList.toggle('av', !pa);
    var lage = knapp.querySelector('.auto-lampa-lage');
    if (lage) lage.textContent = pa ? 'PÅ' : 'AV';
    var ruta = knapp.querySelector('.auto-lampa-ruta');
    if (ruta) {
      ruta.classList.toggle('checked', pa);
      ruta.setAttribute('data-checked', pa ? '1' : '0');
    }
  }

  function vaxlaAutoLampa() {
    localStorage.setItem(AUTO_LAMPA_KEY, autoLampaPa() ? '0' : '1');
    synkaAutoLampaKnapp();
  }

  function fyllAutoLampa() {
    var svar = document.getElementById('installningar-svar');
    if (!svar) return;
    var bef = document.getElementById('auto-lampa-val');
    if (bef) {
      synkaAutoLampaKnapp();
      return;
    }
    var knapp = document.createElement('button');
    knapp.type = 'button';
    knapp.id = 'auto-lampa-val';
    knapp.className = 'auto-lampa-knapp';
    knapp.setAttribute('data-auth', 'auto-lampa');
    knapp.innerHTML = '<span class="auto-lampa-ruta" aria-hidden="true"></span>'
      + '<span class="auto-lampa-text">Automatisk ficklampa vid mörker</span>'
      + '<span class="auto-lampa-lage"></span>';
    var avancerat = document.querySelector('.install-avancerat');
    svar.parentNode.insertBefore(knapp, avancerat || svar);
    synkaAutoLampaKnapp();
  }

  function fyllInstallningar() {
    var konto = document.getElementById('install-konto');
    if (konto) konto.remove();
    fyllAutoLampa();
  }

  function kameraIgång() {
    var kamera = document.getElementById('kamera');
    var video = document.getElementById('video');
    return !!(kamera && !kamera.hidden && video && video.srcObject);
  }

  function ficklampaSpar() {
    var video = document.getElementById('video');
    var track = video && video.srcObject && video.srcObject.getVideoTracks && video.srcObject.getVideoTracks()[0];
    if (!track) return null;
    try {
      var caps = track.getCapabilities ? track.getCapabilities() : null;
      if (!caps || !caps.torch) return null;
    } catch (e) {
      return null;
    }
    return track;
  }

  function synkaLampaKnapp() {
    var knapp = document.querySelector('[data-akt="ficklampa"]');
    if (!knapp) return;
    if (lampaPa && !knapp.classList.contains('pa')) knapp.classList.add('pa');
  }

  function markeraLampaKnapp(pa) {
    var knapp = document.querySelector('[data-akt="ficklampa"]');
    if (!knapp) return;
    if (pa) knapp.classList.add('pa');
    else knapp.classList.remove('pa');
  }

  function nollstallLampa() {
    lampaPa = false;
    torchFelN = 0;
    torchFelTill = 0;
    if (torchAuto) torchAuto.nyKamerasession();
    markeraLampaKnapp(false);
  }

  function sattFicklampa(pa) {
    var track = ficklampaSpar();
    if (!track || !track.applyConstraints) return Promise.resolve(false);
    return track.applyConstraints({ advanced: [{ torch: !!pa }] }).then(function () {
      lampaPa = !!pa;
      torchFelN = 0;
      torchFelTill = 0;
      markeraLampaKnapp(lampaPa);
      return true;
    }).catch(function () {
      torchFelN += 1;
      torchFelTill = Date.now() + Math.min(30000, 450 * Math.pow(2, torchFelN));
      return false;
    });
  }

  function hanteraLampaKlick(ev) {
    var knapp = ev.target.closest('[data-akt="ficklampa"]');
    if (!knapp) return;
    if (torchAuto) torchAuto.pausaManuell();
    if (!lampaPa) return;
    ev.preventDefault();
    ev.stopPropagation();
    sattFicklampa(false);
  }

  function torchTick() {
    var igang = kameraIgång();
    if (!igang) {
      stoppaTorchTimer();
      return;
    }
    if (!kameraVarIgång) nollstallLampa();
    kameraVarIgång = true;
    if (!autoLampaPa() || !ficklampaSpar()) return;
    if (Date.now() < torchFelTill) return;
    var luma = window.PickrTorchAuto.lumaFranVideo(document.getElementById('video'));
    if (luma == null) return;
    var beslut = torchAuto.prova(luma, Date.now(), { aktiv: true });
    if (beslut === 'on' || beslut === 'off') {
      sattFicklampa(beslut === 'on').then(function (ok) {
        if (ok && torchAuto) torchAuto.bekrafta(beslut, Date.now());
      });
    }
  }

  function startaTorchTimer() {
    if (!window.PickrTorchAuto) return;
    if (!torchAuto) torchAuto = window.PickrTorchAuto.skapa();
    if (torchTimer) return;
    kameraVarIgång = true;
    nollstallLampa();
    torchTimer = setInterval(torchTick, 900);
  }

  function stoppaTorchTimer() {
    if (torchTimer) {
      clearInterval(torchTimer);
      torchTimer = 0;
    }
    if (kameraVarIgång || lampaPa) {
      if (lampaPa) sattFicklampa(false);
      nollstallLampa();
    }
    kameraVarIgång = false;
  }

  function startaTorch() {
    if (!window.PickrTorchAuto) return;
    torchAuto = window.PickrTorchAuto.skapa();
    stoppaTorchTimer();
  }

  window.PickrLampa = {
    arPa: function () { return lampaPa; },
    satt: sattFicklampa,
    aterstall: nollstallLampa,
    felTill: function () { return torchFelTill; },
    timerAktiv: function () { return !!torchTimer; },
    kameraStart: startaTorchTimer,
    kameraStop: stoppaTorchTimer
  };
  window.PickrTorchKameraStart = startaTorchTimer;
  window.PickrTorchKameraStop = stoppaTorchTimer;
  window.PickrEfterSvar = hanteraBackendSvar;
  window.PickrEfterRita = efterRita;
  window.PickrVisaLogin = visaLogin;
  window.PickrInloggad = function () { return !!lasSession(); };
  window.PickrAnvandare = function () {
    var session = lasSession();
    return session && session.anvandare ? session.anvandare : null;
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();

(()=>{var oe=function(t,e){let a=t,s=we[e],l=null,c=0,d=null,g=[],b={},y=function(S,F){c=a*4+17,l=(function(x){let T=new Array(x);for(let A=0;A<x;A+=1){T[A]=new Array(x);for(let B=0;B<x;B+=1)T[A][B]=null}return T})(c),k(0,0),k(c-7,0),k(0,c-7),U(),R(),I(S,F),a>=7&&z(S),d==null&&(d=J(a,s,g)),_(d,F)},k=function(S,F){for(let x=-1;x<=7;x+=1)if(!(S+x<=-1||c<=S+x))for(let T=-1;T<=7;T+=1)F+T<=-1||c<=F+T||(0<=x&&x<=6&&(T==0||T==6)||0<=T&&T<=6&&(x==0||x==6)||2<=x&&x<=4&&2<=T&&T<=4?l[S+x][F+T]=!0:l[S+x][F+T]=!1)},E=function(){let S=0,F=0;for(let x=0;x<8;x+=1){y(!0,x);let T=Kt.getLostPoint(b);(x==0||S>T)&&(S=T,F=x)}return F},R=function(){for(let S=8;S<c-8;S+=1)l[S][6]==null&&(l[S][6]=S%2==0);for(let S=8;S<c-8;S+=1)l[6][S]==null&&(l[6][S]=S%2==0)},U=function(){let S=Kt.getPatternPosition(a);for(let F=0;F<S.length;F+=1)for(let x=0;x<S.length;x+=1){let T=S[F],A=S[x];if(l[T][A]==null)for(let B=-2;B<=2;B+=1)for(let N=-2;N<=2;N+=1)B==-2||B==2||N==-2||N==2||B==0&&N==0?l[T+B][A+N]=!0:l[T+B][A+N]=!1}},z=function(S){let F=Kt.getBCHTypeNumber(a);for(let x=0;x<18;x+=1){let T=!S&&(F>>x&1)==1;l[Math.floor(x/3)][x%3+c-8-3]=T}for(let x=0;x<18;x+=1){let T=!S&&(F>>x&1)==1;l[x%3+c-8-3][Math.floor(x/3)]=T}},I=function(S,F){let x=s<<3|F,T=Kt.getBCHTypeInfo(x);for(let A=0;A<15;A+=1){let B=!S&&(T>>A&1)==1;A<6?l[A][8]=B:A<8?l[A+1][8]=B:l[c-15+A][8]=B}for(let A=0;A<15;A+=1){let B=!S&&(T>>A&1)==1;A<8?l[8][c-A-1]=B:A<9?l[8][15-A-1+1]=B:l[8][15-A-1]=B}l[c-8][8]=!S},_=function(S,F){let x=-1,T=c-1,A=7,B=0,N=Kt.getMaskFunction(F);for(let Z=c-1;Z>0;Z-=2)for(Z==6&&(Z-=1);;){for(let at=0;at<2;at+=1)if(l[T][Z-at]==null){let et=!1;B<S.length&&(et=(S[B]>>>A&1)==1),N(T,Z-at)&&(et=!et),l[T][Z-at]=et,A-=1,A==-1&&(B+=1,A=7)}if(T+=x,T<0||c<=T){T-=x,x=-x;break}}},tt=function(S,F){let x=0,T=0,A=0,B=new Array(F.length),N=new Array(F.length);for(let D=0;D<F.length;D+=1){let X=F[D].dataCount,ot=F[D].totalCount-X;T=Math.max(T,X),A=Math.max(A,ot),B[D]=new Array(X);for(let gt=0;gt<B[D].length;gt+=1)B[D][gt]=255&S.getBuffer()[gt+x];x+=X;let Ht=Kt.getErrorCorrectPolynomial(ot),It=$e(B[D],Ht.getLength()-1).mod(Ht);N[D]=new Array(Ht.getLength()-1);for(let gt=0;gt<N[D].length;gt+=1){let Gt=gt+It.getLength()-N[D].length;N[D][gt]=Gt>=0?It.getAt(Gt):0}}let Z=0;for(let D=0;D<F.length;D+=1)Z+=F[D].totalCount;let at=new Array(Z),et=0;for(let D=0;D<T;D+=1)for(let X=0;X<F.length;X+=1)D<B[X].length&&(at[et]=B[X][D],et+=1);for(let D=0;D<A;D+=1)for(let X=0;X<F.length;X+=1)D<N[X].length&&(at[et]=N[X][D],et+=1);return at},J=function(S,F,x){let T=Jr.getRSBlocks(S,F),A=Yr();for(let N=0;N<x.length;N+=1){let Z=x[N];A.put(Z.getMode(),4),A.put(Z.getLength(),Kt.getLengthInBits(Z.getMode(),S)),Z.write(A)}let B=0;for(let N=0;N<T.length;N+=1)B+=T[N].dataCount;if(A.getLengthInBits()>B*8)throw"code length overflow. ("+A.getLengthInBits()+">"+B*8+")";for(A.getLengthInBits()+4<=B*8&&A.put(0,4);A.getLengthInBits()%8!=0;)A.putBit(!1);for(;!(A.getLengthInBits()>=B*8||(A.put(236,8),A.getLengthInBits()>=B*8));)A.put(17,8);return tt(A,T)};b.addData=function(S,F){F=F||"Byte";let x=null;switch(F){case"Numeric":x=fl(S);break;case"Alphanumeric":x=ul(S);break;case"Byte":x=dl(S);break;case"Kanji":x=pl(S);break;default:throw"mode:"+F}g.push(x),d=null},b.isDark=function(S,F){if(S<0||c<=S||F<0||c<=F)throw S+","+F;return l[S][F]},b.getModuleCount=function(){return c},b.make=function(){if(a<1){let S=1;for(;S<40;S++){let F=Jr.getRSBlocks(S,s),x=Yr();for(let A=0;A<g.length;A++){let B=g[A];x.put(B.getMode(),4),x.put(B.getLength(),Kt.getLengthInBits(B.getMode(),S)),B.write(x)}let T=0;for(let A=0;A<F.length;A++)T+=F[A].dataCount;if(x.getLengthInBits()<=T*8)break}a=S}y(!1,E())},b.createTableTag=function(S,F){S=S||2,F=typeof F>"u"?S*4:F;let x="";x+='<table style="',x+=" border-width: 0px; border-style: none;",x+=" border-collapse: collapse;",x+=" padding: 0px; margin: "+F+"px;",x+='">',x+="<tbody>";for(let T=0;T<b.getModuleCount();T+=1){x+="<tr>";for(let A=0;A<b.getModuleCount();A+=1)x+='<td style="',x+=" border-width: 0px; border-style: none;",x+=" border-collapse: collapse;",x+=" padding: 0px; margin: 0px;",x+=" width: "+S+"px;",x+=" height: "+S+"px;",x+=" background-color: ",x+=b.isDark(T,A)?"#000000":"#ffffff",x+=";",x+='"/>';x+="</tr>"}return x+="</tbody>",x+="</table>",x},b.createSvgTag=function(S,F,x,T){let A={};typeof arguments[0]=="object"&&(A=arguments[0],S=A.cellSize,F=A.margin,x=A.alt,T=A.title),S=S||2,F=typeof F>"u"?S*4:F,x=typeof x=="string"?{text:x}:x||{},x.text=x.text||null,x.id=x.text?x.id||"qrcode-description":null,T=typeof T=="string"?{text:T}:T||{},T.text=T.text||null,T.id=T.text?T.id||"qrcode-title":null;let B=b.getModuleCount()*S+F*2,N,Z,at,et,D="",X;for(X="l"+S+",0 0,"+S+" -"+S+",0 0,-"+S+"z ",D+='<svg version="1.1" xmlns="http://www.w3.org/2000/svg"',D+=A.scalable?"":' width="'+B+'px" height="'+B+'px"',D+=' viewBox="0 0 '+B+" "+B+'" ',D+=' preserveAspectRatio="xMinYMin meet"',D+=T.text||x.text?' role="img" aria-labelledby="'+it([T.id,x.id].join(" ").trim())+'"':"",D+=">",D+=T.text?'<title id="'+it(T.id)+'">'+it(T.text)+"</title>":"",D+=x.text?'<description id="'+it(x.id)+'">'+it(x.text)+"</description>":"",D+='<rect width="100%" height="100%" fill="white" cx="0" cy="0"/>',D+='<path d="',at=0;at<b.getModuleCount();at+=1)for(et=at*S+F,N=0;N<b.getModuleCount();N+=1)b.isDark(at,N)&&(Z=N*S+F,D+="M"+Z+","+et+X);return D+='" stroke="transparent" fill="black"/>',D+="</svg>",D},b.createDataURL=function(S,F){S=S||2,F=typeof F>"u"?S*4:F;let x=b.getModuleCount()*S+F*2,T=F,A=x-F;return vl(x,x,function(B,N){if(T<=B&&B<A&&T<=N&&N<A){let Z=Math.floor((B-T)/S),at=Math.floor((N-T)/S);return b.isDark(at,Z)?0:1}else return 1})},b.createImgTag=function(S,F,x){S=S||2,F=typeof F>"u"?S*4:F;let T=b.getModuleCount()*S+F*2,A="";return A+="<img",A+=' src="',A+=b.createDataURL(S,F),A+='"',A+=' width="',A+=T,A+='"',A+=' height="',A+=T,A+='"',x&&(A+=' alt="',A+=it(x),A+='"'),A+="/>",A};let it=function(S){let F="";for(let x=0;x<S.length;x+=1){let T=S.charAt(x);switch(T){case"<":F+="&lt;";break;case">":F+="&gt;";break;case"&":F+="&amp;";break;case'"':F+="&quot;";break;default:F+=T;break}}return F},rt=function(S){S=typeof S>"u"?2:S;let x=b.getModuleCount()*1+S*2,T=S,A=x-S,B,N,Z,at,et,D={"\u2588\u2588":"\u2588","\u2588 ":"\u2580"," \u2588":"\u2584","  ":" "},X={"\u2588\u2588":"\u2580","\u2588 ":"\u2580"," \u2588":" ","  ":" "},ot="";for(B=0;B<x;B+=2){for(Z=Math.floor((B-T)/1),at=Math.floor((B+1-T)/1),N=0;N<x;N+=1)et="\u2588",T<=N&&N<A&&T<=B&&B<A&&b.isDark(Z,Math.floor((N-T)/1))&&(et=" "),T<=N&&N<A&&T<=B+1&&B+1<A&&b.isDark(at,Math.floor((N-T)/1))?et+=" ":et+="\u2588",ot+=S<1&&B+1>=A?X[et]:D[et];ot+=`
`}return x%2&&S>0?ot.substring(0,ot.length-x-1)+Array(x+1).join("\u2580"):ot.substring(0,ot.length-1)};return b.createASCII=function(S,F){if(S=S||1,S<2)return rt(F);S-=1,F=typeof F>"u"?S*2:F;let x=b.getModuleCount()*S+F*2,T=F,A=x-F,B,N,Z,at,et=Array(S+1).join("\u2588\u2588"),D=Array(S+1).join("  "),X="",ot="";for(B=0;B<x;B+=1){for(Z=Math.floor((B-T)/S),ot="",N=0;N<x;N+=1)at=1,T<=N&&N<A&&T<=B&&B<A&&b.isDark(Z,Math.floor((N-T)/S))&&(at=0),ot+=at?et:D;for(Z=0;Z<S;Z+=1)X+=ot+`
`}return X.substring(0,X.length-1)},b.renderTo2dContext=function(S,F){F=F||2;let x=b.getModuleCount();for(let T=0;T<x;T++)for(let A=0;A<x;A++)S.fillStyle=b.isDark(T,A)?"black":"white",S.fillRect(A*F,T*F,F,F)},b};oe.stringToBytes=function(t){let e=[];for(let n=0;n<t.length;n+=1){let r=t.charCodeAt(n);e.push(r&255)}return e};oe.createStringToBytes=function(t,e){let n=(function(){let a=gl(t),s=function(){let d=a.read();if(d==-1)throw"eof";return d},l=0,c={};for(;;){let d=a.read();if(d==-1)break;let g=s(),b=s(),y=s(),k=String.fromCharCode(d<<8|g),E=b<<8|y;c[k]=E,l+=1}if(l!=e)throw l+" != "+e;return c})(),r=63;return function(a){let s=[];for(let l=0;l<a.length;l+=1){let c=a.charCodeAt(l);if(c<128)s.push(c);else{let d=n[a.charAt(l)];typeof d=="number"?(d&255)==d?s.push(d):(s.push(d>>>8),s.push(d&255)):s.push(r)}}return s}};var vt={MODE_NUMBER:1,MODE_ALPHA_NUM:2,MODE_8BIT_BYTE:4,MODE_KANJI:8},we={L:1,M:0,Q:3,H:2},Ut={PATTERN000:0,PATTERN001:1,PATTERN010:2,PATTERN011:3,PATTERN100:4,PATTERN101:5,PATTERN110:6,PATTERN111:7},Kt=(function(){let t=[[],[6,18],[6,22],[6,26],[6,30],[6,34],[6,22,38],[6,24,42],[6,26,46],[6,28,50],[6,30,54],[6,32,58],[6,34,62],[6,26,46,66],[6,26,48,70],[6,26,50,74],[6,30,54,78],[6,30,56,82],[6,30,58,86],[6,34,62,90],[6,28,50,72,94],[6,26,50,74,98],[6,30,54,78,102],[6,28,54,80,106],[6,32,58,84,110],[6,30,58,86,114],[6,34,62,90,118],[6,26,50,74,98,122],[6,30,54,78,102,126],[6,26,52,78,104,130],[6,30,56,82,108,134],[6,34,60,86,112,138],[6,30,58,86,114,142],[6,34,62,90,118,146],[6,30,54,78,102,126,150],[6,24,50,76,102,128,154],[6,28,54,80,106,132,158],[6,32,58,84,110,136,162],[6,26,54,82,110,138,166],[6,30,58,86,114,142,170]],e=1335,n=7973,r=21522,a={},s=function(l){let c=0;for(;l!=0;)c+=1,l>>>=1;return c};return a.getBCHTypeInfo=function(l){let c=l<<10;for(;s(c)-s(e)>=0;)c^=e<<s(c)-s(e);return(l<<10|c)^r},a.getBCHTypeNumber=function(l){let c=l<<12;for(;s(c)-s(n)>=0;)c^=n<<s(c)-s(n);return l<<12|c},a.getPatternPosition=function(l){return t[l-1]},a.getMaskFunction=function(l){switch(l){case Ut.PATTERN000:return function(c,d){return(c+d)%2==0};case Ut.PATTERN001:return function(c,d){return c%2==0};case Ut.PATTERN010:return function(c,d){return d%3==0};case Ut.PATTERN011:return function(c,d){return(c+d)%3==0};case Ut.PATTERN100:return function(c,d){return(Math.floor(c/2)+Math.floor(d/3))%2==0};case Ut.PATTERN101:return function(c,d){return c*d%2+c*d%3==0};case Ut.PATTERN110:return function(c,d){return(c*d%2+c*d%3)%2==0};case Ut.PATTERN111:return function(c,d){return(c*d%3+(c+d)%2)%2==0};default:throw"bad maskPattern:"+l}},a.getErrorCorrectPolynomial=function(l){let c=$e([1],0);for(let d=0;d<l;d+=1)c=c.multiply($e([1,zt.gexp(d)],0));return c},a.getLengthInBits=function(l,c){if(1<=c&&c<10)switch(l){case vt.MODE_NUMBER:return 10;case vt.MODE_ALPHA_NUM:return 9;case vt.MODE_8BIT_BYTE:return 8;case vt.MODE_KANJI:return 8;default:throw"mode:"+l}else if(c<27)switch(l){case vt.MODE_NUMBER:return 12;case vt.MODE_ALPHA_NUM:return 11;case vt.MODE_8BIT_BYTE:return 16;case vt.MODE_KANJI:return 10;default:throw"mode:"+l}else if(c<41)switch(l){case vt.MODE_NUMBER:return 14;case vt.MODE_ALPHA_NUM:return 13;case vt.MODE_8BIT_BYTE:return 16;case vt.MODE_KANJI:return 12;default:throw"mode:"+l}else throw"type:"+c},a.getLostPoint=function(l){let c=l.getModuleCount(),d=0;for(let y=0;y<c;y+=1)for(let k=0;k<c;k+=1){let E=0,R=l.isDark(y,k);for(let U=-1;U<=1;U+=1)if(!(y+U<0||c<=y+U))for(let z=-1;z<=1;z+=1)k+z<0||c<=k+z||U==0&&z==0||R==l.isDark(y+U,k+z)&&(E+=1);E>5&&(d+=3+E-5)}for(let y=0;y<c-1;y+=1)for(let k=0;k<c-1;k+=1){let E=0;l.isDark(y,k)&&(E+=1),l.isDark(y+1,k)&&(E+=1),l.isDark(y,k+1)&&(E+=1),l.isDark(y+1,k+1)&&(E+=1),(E==0||E==4)&&(d+=3)}for(let y=0;y<c;y+=1)for(let k=0;k<c-6;k+=1)l.isDark(y,k)&&!l.isDark(y,k+1)&&l.isDark(y,k+2)&&l.isDark(y,k+3)&&l.isDark(y,k+4)&&!l.isDark(y,k+5)&&l.isDark(y,k+6)&&(d+=40);for(let y=0;y<c;y+=1)for(let k=0;k<c-6;k+=1)l.isDark(k,y)&&!l.isDark(k+1,y)&&l.isDark(k+2,y)&&l.isDark(k+3,y)&&l.isDark(k+4,y)&&!l.isDark(k+5,y)&&l.isDark(k+6,y)&&(d+=40);let g=0;for(let y=0;y<c;y+=1)for(let k=0;k<c;k+=1)l.isDark(k,y)&&(g+=1);let b=Math.abs(100*g/c/c-50)/5;return d+=b*10,d},a})(),zt=(function(){let t=new Array(256),e=new Array(256);for(let r=0;r<8;r+=1)t[r]=1<<r;for(let r=8;r<256;r+=1)t[r]=t[r-4]^t[r-5]^t[r-6]^t[r-8];for(let r=0;r<255;r+=1)e[t[r]]=r;let n={};return n.glog=function(r){if(r<1)throw"glog("+r+")";return e[r]},n.gexp=function(r){for(;r<0;)r+=255;for(;r>=256;)r-=255;return t[r]},n})(),$e=function(t,e){if(typeof t.length>"u")throw t.length+"/"+e;let n=(function(){let a=0;for(;a<t.length&&t[a]==0;)a+=1;let s=new Array(t.length-a+e);for(let l=0;l<t.length-a;l+=1)s[l]=t[l+a];return s})(),r={};return r.getAt=function(a){return n[a]},r.getLength=function(){return n.length},r.multiply=function(a){let s=new Array(r.getLength()+a.getLength()-1);for(let l=0;l<r.getLength();l+=1)for(let c=0;c<a.getLength();c+=1)s[l+c]^=zt.gexp(zt.glog(r.getAt(l))+zt.glog(a.getAt(c)));return $e(s,0)},r.mod=function(a){if(r.getLength()-a.getLength()<0)return r;let s=zt.glog(r.getAt(0))-zt.glog(a.getAt(0)),l=new Array(r.getLength());for(let c=0;c<r.getLength();c+=1)l[c]=r.getAt(c);for(let c=0;c<a.getLength();c+=1)l[c]^=zt.gexp(zt.glog(a.getAt(c))+s);return $e(l,0).mod(a)},r},Jr=(function(){let t=[[1,26,19],[1,26,16],[1,26,13],[1,26,9],[1,44,34],[1,44,28],[1,44,22],[1,44,16],[1,70,55],[1,70,44],[2,35,17],[2,35,13],[1,100,80],[2,50,32],[2,50,24],[4,25,9],[1,134,108],[2,67,43],[2,33,15,2,34,16],[2,33,11,2,34,12],[2,86,68],[4,43,27],[4,43,19],[4,43,15],[2,98,78],[4,49,31],[2,32,14,4,33,15],[4,39,13,1,40,14],[2,121,97],[2,60,38,2,61,39],[4,40,18,2,41,19],[4,40,14,2,41,15],[2,146,116],[3,58,36,2,59,37],[4,36,16,4,37,17],[4,36,12,4,37,13],[2,86,68,2,87,69],[4,69,43,1,70,44],[6,43,19,2,44,20],[6,43,15,2,44,16],[4,101,81],[1,80,50,4,81,51],[4,50,22,4,51,23],[3,36,12,8,37,13],[2,116,92,2,117,93],[6,58,36,2,59,37],[4,46,20,6,47,21],[7,42,14,4,43,15],[4,133,107],[8,59,37,1,60,38],[8,44,20,4,45,21],[12,33,11,4,34,12],[3,145,115,1,146,116],[4,64,40,5,65,41],[11,36,16,5,37,17],[11,36,12,5,37,13],[5,109,87,1,110,88],[5,65,41,5,66,42],[5,54,24,7,55,25],[11,36,12,7,37,13],[5,122,98,1,123,99],[7,73,45,3,74,46],[15,43,19,2,44,20],[3,45,15,13,46,16],[1,135,107,5,136,108],[10,74,46,1,75,47],[1,50,22,15,51,23],[2,42,14,17,43,15],[5,150,120,1,151,121],[9,69,43,4,70,44],[17,50,22,1,51,23],[2,42,14,19,43,15],[3,141,113,4,142,114],[3,70,44,11,71,45],[17,47,21,4,48,22],[9,39,13,16,40,14],[3,135,107,5,136,108],[3,67,41,13,68,42],[15,54,24,5,55,25],[15,43,15,10,44,16],[4,144,116,4,145,117],[17,68,42],[17,50,22,6,51,23],[19,46,16,6,47,17],[2,139,111,7,140,112],[17,74,46],[7,54,24,16,55,25],[34,37,13],[4,151,121,5,152,122],[4,75,47,14,76,48],[11,54,24,14,55,25],[16,45,15,14,46,16],[6,147,117,4,148,118],[6,73,45,14,74,46],[11,54,24,16,55,25],[30,46,16,2,47,17],[8,132,106,4,133,107],[8,75,47,13,76,48],[7,54,24,22,55,25],[22,45,15,13,46,16],[10,142,114,2,143,115],[19,74,46,4,75,47],[28,50,22,6,51,23],[33,46,16,4,47,17],[8,152,122,4,153,123],[22,73,45,3,74,46],[8,53,23,26,54,24],[12,45,15,28,46,16],[3,147,117,10,148,118],[3,73,45,23,74,46],[4,54,24,31,55,25],[11,45,15,31,46,16],[7,146,116,7,147,117],[21,73,45,7,74,46],[1,53,23,37,54,24],[19,45,15,26,46,16],[5,145,115,10,146,116],[19,75,47,10,76,48],[15,54,24,25,55,25],[23,45,15,25,46,16],[13,145,115,3,146,116],[2,74,46,29,75,47],[42,54,24,1,55,25],[23,45,15,28,46,16],[17,145,115],[10,74,46,23,75,47],[10,54,24,35,55,25],[19,45,15,35,46,16],[17,145,115,1,146,116],[14,74,46,21,75,47],[29,54,24,19,55,25],[11,45,15,46,46,16],[13,145,115,6,146,116],[14,74,46,23,75,47],[44,54,24,7,55,25],[59,46,16,1,47,17],[12,151,121,7,152,122],[12,75,47,26,76,48],[39,54,24,14,55,25],[22,45,15,41,46,16],[6,151,121,14,152,122],[6,75,47,34,76,48],[46,54,24,10,55,25],[2,45,15,64,46,16],[17,152,122,4,153,123],[29,74,46,14,75,47],[49,54,24,10,55,25],[24,45,15,46,46,16],[4,152,122,18,153,123],[13,74,46,32,75,47],[48,54,24,14,55,25],[42,45,15,32,46,16],[20,147,117,4,148,118],[40,75,47,7,76,48],[43,54,24,22,55,25],[10,45,15,67,46,16],[19,148,118,6,149,119],[18,75,47,31,76,48],[34,54,24,34,55,25],[20,45,15,61,46,16]],e=function(a,s){let l={};return l.totalCount=a,l.dataCount=s,l},n={},r=function(a,s){switch(s){case we.L:return t[(a-1)*4+0];case we.M:return t[(a-1)*4+1];case we.Q:return t[(a-1)*4+2];case we.H:return t[(a-1)*4+3];default:return}};return n.getRSBlocks=function(a,s){let l=r(a,s);if(typeof l>"u")throw"bad rs block @ typeNumber:"+a+"/errorCorrectionLevel:"+s;let c=l.length/3,d=[];for(let g=0;g<c;g+=1){let b=l[g*3+0],y=l[g*3+1],k=l[g*3+2];for(let E=0;E<b;E+=1)d.push(e(y,k))}return d},n})(),Yr=function(){let t=[],e=0,n={};return n.getBuffer=function(){return t},n.getAt=function(r){let a=Math.floor(r/8);return(t[a]>>>7-r%8&1)==1},n.put=function(r,a){for(let s=0;s<a;s+=1)n.putBit((r>>>a-s-1&1)==1)},n.getLengthInBits=function(){return e},n.putBit=function(r){let a=Math.floor(e/8);t.length<=a&&t.push(0),r&&(t[a]|=128>>>e%8),e+=1},n},fl=function(t){let e=vt.MODE_NUMBER,n=t,r={};r.getMode=function(){return e},r.getLength=function(l){return n.length},r.write=function(l){let c=n,d=0;for(;d+2<c.length;)l.put(a(c.substring(d,d+3)),10),d+=3;d<c.length&&(c.length-d==1?l.put(a(c.substring(d,d+1)),4):c.length-d==2&&l.put(a(c.substring(d,d+2)),7))};let a=function(l){let c=0;for(let d=0;d<l.length;d+=1)c=c*10+s(l.charAt(d));return c},s=function(l){if("0"<=l&&l<="9")return l.charCodeAt(0)-48;throw"illegal char :"+l};return r},ul=function(t){let e=vt.MODE_ALPHA_NUM,n=t,r={};r.getMode=function(){return e},r.getLength=function(s){return n.length},r.write=function(s){let l=n,c=0;for(;c+1<l.length;)s.put(a(l.charAt(c))*45+a(l.charAt(c+1)),11),c+=2;c<l.length&&s.put(a(l.charAt(c)),6)};let a=function(s){if("0"<=s&&s<="9")return s.charCodeAt(0)-48;if("A"<=s&&s<="Z")return s.charCodeAt(0)-65+10;switch(s){case" ":return 36;case"$":return 37;case"%":return 38;case"*":return 39;case"+":return 40;case"-":return 41;case".":return 42;case"/":return 43;case":":return 44;default:throw"illegal char :"+s}};return r},dl=function(t){let e=vt.MODE_8BIT_BYTE,n=t,r=oe.stringToBytes(t),a={};return a.getMode=function(){return e},a.getLength=function(s){return r.length},a.write=function(s){for(let l=0;l<r.length;l+=1)s.put(r[l],8)},a},pl=function(t){let e=vt.MODE_KANJI,n=t,r=oe.stringToBytes;(function(l,c){let d=r(l);if(d.length!=2||(d[0]<<8|d[1])!=c)throw"sjis not supported."})("\u53CB",38726);let a=r(t),s={};return s.getMode=function(){return e},s.getLength=function(l){return~~(a.length/2)},s.write=function(l){let c=a,d=0;for(;d+1<c.length;){let g=(255&c[d])<<8|255&c[d+1];if(33088<=g&&g<=40956)g-=33088;else if(57408<=g&&g<=60351)g-=49472;else throw"illegal char at "+(d+1)+"/"+g;g=(g>>>8&255)*192+(g&255),l.put(g,13),d+=2}if(d<c.length)throw"illegal char at "+(d+1)},s},Qr=function(){let t=[],e={};return e.writeByte=function(n){t.push(n&255)},e.writeShort=function(n){e.writeByte(n),e.writeByte(n>>>8)},e.writeBytes=function(n,r,a){r=r||0,a=a||n.length;for(let s=0;s<a;s+=1)e.writeByte(n[s+r])},e.writeString=function(n){for(let r=0;r<n.length;r+=1)e.writeByte(n.charCodeAt(r))},e.toByteArray=function(){return t},e.toString=function(){let n="";n+="[";for(let r=0;r<t.length;r+=1)r>0&&(n+=","),n+=t[r];return n+="]",n},e},hl=function(){let t=0,e=0,n=0,r="",a={},s=function(c){r+=String.fromCharCode(l(c&63))},l=function(c){if(c<0)throw"n:"+c;if(c<26)return 65+c;if(c<52)return 97+(c-26);if(c<62)return 48+(c-52);if(c==62)return 43;if(c==63)return 47;throw"n:"+c};return a.writeByte=function(c){for(t=t<<8|c&255,e+=8,n+=1;e>=6;)s(t>>>e-6),e-=6},a.flush=function(){if(e>0&&(s(t<<6-e),t=0,e=0),n%3!=0){let c=3-n%3;for(let d=0;d<c;d+=1)r+="="}},a.toString=function(){return r},a},gl=function(t){let e=t,n=0,r=0,a=0,s={};s.read=function(){for(;a<8;){if(n>=e.length){if(a==0)return-1;throw"unexpected end of file./"+a}let d=e.charAt(n);if(n+=1,d=="=")return a=0,-1;if(d.match(/^\s$/))continue;r=r<<6|l(d.charCodeAt(0)),a+=6}let c=r>>>a-8&255;return a-=8,c};let l=function(c){if(65<=c&&c<=90)return c-65;if(97<=c&&c<=122)return c-97+26;if(48<=c&&c<=57)return c-48+52;if(c==43)return 62;if(c==47)return 63;throw"c:"+c};return s},kl=function(t,e){let n=t,r=e,a=new Array(t*e),s={};s.setPixel=function(g,b,y){a[b*n+g]=y},s.write=function(g){g.writeString("GIF87a"),g.writeShort(n),g.writeShort(r),g.writeByte(128),g.writeByte(0),g.writeByte(0),g.writeByte(0),g.writeByte(0),g.writeByte(0),g.writeByte(255),g.writeByte(255),g.writeByte(255),g.writeString(","),g.writeShort(0),g.writeShort(0),g.writeShort(n),g.writeShort(r),g.writeByte(0);let b=2,y=c(b);g.writeByte(b);let k=0;for(;y.length-k>255;)g.writeByte(255),g.writeBytes(y,k,255),k+=255;g.writeByte(y.length-k),g.writeBytes(y,k,y.length-k),g.writeByte(0),g.writeString(";")};let l=function(g){let b=g,y=0,k=0,E={};return E.write=function(R,U){if(R>>>U)throw"length over";for(;y+U>=8;)b.writeByte(255&(R<<y|k)),U-=8-y,R>>>=8-y,k=0,y=0;k=R<<y|k,y=y+U},E.flush=function(){y>0&&b.writeByte(k)},E},c=function(g){let b=1<<g,y=(1<<g)+1,k=g+1,E=d();for(let _=0;_<b;_+=1)E.add(String.fromCharCode(_));E.add(String.fromCharCode(b)),E.add(String.fromCharCode(y));let R=Qr(),U=l(R);U.write(b,k);let z=0,I=String.fromCharCode(a[z]);for(z+=1;z<a.length;){let _=String.fromCharCode(a[z]);z+=1,E.contains(I+_)?I=I+_:(U.write(E.indexOf(I),k),E.size()<4095&&(E.size()==1<<k&&(k+=1),E.add(I+_)),I=_)}return U.write(E.indexOf(I),k),U.write(y,k),U.flush(),R.toByteArray()},d=function(){let g={},b=0,y={};return y.add=function(k){if(y.contains(k))throw"dup key:"+k;g[k]=b,b+=1},y.size=function(){return b},y.indexOf=function(k){return g[k]},y.contains=function(k){return typeof g[k]<"u"},y};return s},vl=function(t,e,n){let r=kl(t,e);for(let c=0;c<e;c+=1)for(let d=0;d<t;d+=1)r.setPixel(d,c,n(d,c));let a=Qr();r.write(a);let s=hl(),l=a.toByteArray();for(let c=0;c<l.length;c+=1)s.writeByte(l[c]);return s.flush(),"data:image/gif;base64,"+s},ta=oe,Mf=oe.stringToBytes;function m(t){let e=String(t??"").trim();return e.startsWith("'")&&(e=e.slice(1).trim()),e}function xe(t){return/^\d{8}$/.test(m(t))}function Se(t){return/^\d{2,3}$/.test(m(t))}function xt(t,e){let n=m(t),r=m(e);return!xe(n)||!Se(r)?"":`${n}-${r}`}function yt(t=new Date){let e=new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Stockholm",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:"h23"}).formatToParts(t),n={};for(let r of e)n[r.type]=r.value;return`${n.year}-${n.month}-${n.day} ${n.hour}:${n.minute}:${n.second}`}function se(t){return{tid:m(t.tid),fack:m(t.fack),ordernr:m(t.ordernr),pos:m(t.pos),id:m(t.id),serienr:m(t.serienr),status:m(t.status),uttagen_tid:m(t.uttagen_tid),flagga:m(t.flagga)}}function Bt(t,e){return{ok:!1,code:t,message:e}}function ea(t){let e=String(t||""),n=/(?:^|\D)(\d{8})-(\d{2,3})(?!\d)/g,r=[],a;for(;a=n.exec(e);)r.push({ordernr:a[1],pos:a[2],id:`${a[1]}-${a[2]}`});let s=[...new Map(r.map(d=>[d.id,d])).values()];if(s.length!==1)return null;let l=s[0],c=e.replace(l.id,"");return/(?:^|\D)\d{8}(?!\d)/.test(c)?null:l}function na(t,e){if(!t||!t.length||!e)return null;let n=[];for(let s of t){let l=String(s.symbol??s.text??"");for(let c of l)n.push({symbol:c,confidence:Number(s.confidence)})}let a=n.map(s=>s.symbol).join("").indexOf(e);return a<0?null:n.slice(a,a+e.length)}function Mn(t){let e=Number(t);return Number.isFinite(e)?e:-1}function ra(t,e){return(t||[]).some(n=>m(n.text)===e&&Mn(n.confidence)>=90)}function ia(t,e){let n={saker:!1,id:"",ordernr:"",pos:"",orsak:"ingen"},r=ea(t&&t.text),a=ea(e&&e.text);if(!r||!a||r.id!==a.id)return{...n,orsak:r&&a&&r.id!==a.id?"olika":"osaker"};if(Mn(t.confidence)<70||Mn(e.confidence)<70)return{saker:!1,id:r.id,ordernr:r.ordernr,pos:r.pos,orsak:"osaker"};let s=na(t.tecken,r.id),l=na(e.tecken,r.id),c=s&&s.length===r.id.length,d=l&&l.length===r.id.length;if(c&&d){let g=aa(s,r.id.length),b=aa(l,r.id.length);return g>=90&&b>=90?{saker:!0,id:r.id,ordernr:r.ordernr,pos:r.pos,orsak:""}:{saker:!1,id:r.id,ordernr:r.ordernr,pos:r.pos,orsak:"tecken"}}return ra(t.ord,r.id)&&ra(e.ord,r.id)?{saker:!0,id:r.id,ordernr:r.ordernr,pos:r.pos,orsak:""}:{saker:!1,id:r.id,ordernr:r.ordernr,pos:r.pos,orsak:"tecken"}}function aa(t,e){if(!t||t.length!==e)return-1;let n=0;for(let r of t){if(!(r.confidence>=85))return-1;n+=r.confidence}return n/t.length}function ml(t,{serienr:e,ordernr:n,pos:r}){let a=(t||[]).filter(c=>m(c.status)==="i fack"),s=[],l=new Set;for(let c of a){let d="";if(m(c.serienr)===e?d="serienr":n&&r&&m(c.ordernr)===n&&m(c.pos)===r&&(d="id"),!d)continue;let g=`${m(c.tid)}|${m(c.serienr)}|${m(c.fack)}`;l.has(g)||(l.add(g),s.push({...se(c),orsak:d}))}return s}function yl(t){if(!t||!t.length)return"";if(t.length===1){let e=t[0];return e.orsak==="serienr"?`Serienumret ligger redan i fack ${e.fack}.`:`Positionen ${e.id} ligger redan i fack ${e.fack}.`}return t.map(e=>e.orsak==="serienr"?`Serienumret ligger redan i fack ${e.fack}.`:`Positionen ${e.id} ligger redan i fack ${e.fack}.`).join(" ")}function Bn(t,e,n){let r=m(e&&e.fack),a=m(e&&e.ordernr),s=m(e&&e.pos),l=m(e&&e.serienr);if(!r)return Bt("validering","Fack saknas.");if(r.length>200)return Bt("validering","Fack-koden \xE4r f\xF6r l\xE5ng.");let c=!a&&!s,d=c?"":xt(a,s);if(!c&&!d)return Bt("validering","Numret m\xE5ste vara 8 siffror, bindestreck och position med 2 eller 3 siffror.");if(!l)return Bt("validering","Serienummer saknas.");if(l.length>200)return Bt("validering","Serienumret \xE4r f\xF6r l\xE5ngt.");let g=(t||[]).filter(b=>m(b.status)==="i fack"&&m(b.serienr)===l);if(g.length){let b=g[0],y=m(b.fack)===r;return{ok:!1,code:y?"redan":"dubblett",message:y?`${l} ligger redan i fack ${r}.`:`Dubblett: ${l} ligger redan i fack ${m(b.fack)} \u2014 inget \xE4ndrat`,fack:m(b.fack),traffar:g.map(se)}}if(d&&!(e&&e.tvinga)){let b=ml(t,{serienr:l,ordernr:a,pos:s}).filter(y=>y.orsak==="id");if(b.length)return{ok:!1,code:"dubblett",message:yl(b),traffar:b}}return{ok:!0,rad:{tid:n,fack:r,ordernr:d?a:"",pos:d?s:"",id:d,serienr:l,status:"i fack",uttagen_tid:"",flagga:d?"":"ej-lista"}}}function oa(t,e){return t.tid===e.tid?0:t.tid<e.tid?1:-1}function Ye(t,e){let n=m(e).replace(/\s/g,""),r;if(/^\d{4}$/.test(n))r=(t||[]).filter(a=>m(a.ordernr).endsWith(n));else if(/^\d{8}$/.test(n))r=(t||[]).filter(a=>m(a.ordernr)===n);else if(/^\d{8}-\d{2,3}$/.test(n))r=(t||[]).filter(a=>m(a.id)===n);else return Bt("validering","Skriv de fyra sista siffrorna eller hela ordernumret (8 siffror).");return r=r.map(se).sort((a,s)=>{let l=a.status==="i fack"?0:1,c=s.status==="i fack"?0:1;return l!==c?l-c:oa(a,s)}),{ok:!0,traffar:r}}function le(t,e,n){let r=m(e&&e.serienr),a=m(e&&e.ordernr),s=m(e&&e.pos),l=m(e&&e.tid),c=m(e&&e.fack);if(!r&&!a&&!l)return Bt("validering","Skanna etiketten eller skriv numret.");if(a&&!xe(a))return Bt("validering","Ordernumret m\xE5ste vara exakt 8 siffror.");if(s&&!Se(s))return Bt("validering","Positionen m\xE5ste vara 2 eller 3 siffror.");let d=t||[],g=d.filter(k=>m(k.status)==="i fack"),b=g.slice();if(l&&(b=b.filter(k=>m(k.tid)===l)),c&&(l||r)&&(b=b.filter(k=>m(k.fack)===c)),r){let k=b.filter(E=>m(E.serienr)===r);k.length?b=k:a&&s?b=g.filter(E=>m(E.ordernr)===a&&m(E.pos)===s):b=[]}else!l&&a&&s?b=b.filter(k=>m(k.ordernr)===a&&m(k.pos)===s):!l&&a&&(b=b.filter(k=>m(k.ordernr)===a));if(b.length===1){let k={...se(b[0]),status:"uttagen",uttagen_tid:n};return b[0].radnummer&&(k.radnummer=b[0].radnummer),{ok:!0,rad:k}}if(b.length>1)return{ok:!1,code:"flera",message:"Flera skivor matchar. V\xE4lj en.",traffar:b.map(se)};let y=d.filter(k=>m(k.status)==="uttagen"&&(r&&m(k.serienr)===r||!r&&a&&s&&m(k.ordernr)===a&&m(k.pos)===s||!r&&!s&&a&&m(k.ordernr)===a));if(y.length){let k=y.map(se).sort(oa)[0];return{ok:!1,code:"redan",message:"Skivan \xE4r redan uttagen.",fack:k.fack,ordernr:k.ordernr,pos:k.pos,id:k.id,serienr:k.serienr,uttagen_tid:k.uttagen_tid}}return Bt("saknas","Ingen skiva i fack matchar.")}function Ln(t){try{let e=new URL(m(t));return e.protocol==="https:"&&/\/exec$/.test(e.pathname)&&(e.hostname==="script.google.com"||e.hostname.endsWith(".googleusercontent.com"))}catch{return!1}}function bl(t){return String(t||"").toLowerCase().replace(/[^a-z0-9]/g,"")}function sa(t){let e=m(t.serienr),n=m(t.ordernr),r=m(t.pos),a=m(t.id)||xt(n,r);return!e||!a?null:{serienr:e,ordernr:n,pos:r,id:a}}function la(t){let e=new Map;for(let a of t&&t.mappning||[]){let s=sa(a);s&&e.set(s.serienr,s)}for(let a of t&&t.plock||[]){let s=sa(a);s&&e.set(s.serienr,s)}let n=(t&&t.iFack||[]).filter(a=>m(a.status||"i fack")==="i fack").map(a=>({tid:m(a.tid),fack:m(a.fack),ordernr:m(a.ordernr),pos:m(a.pos),id:m(a.id),serienr:m(a.serienr),status:"i fack",uttagen_tid:"",flagga:m(a.flagga)})),r=new Set(t&&t.fack||[]);for(let a of n)a.fack&&r.add(a.fack);return{fack:"",vantarFack:!1,fackFormat:"",serieFormat:"",mappning:e,kandaFack:r,iFack:n,seddaSession:new Set,seddaIFack:new Map,hanteraSen:[],ignoreraTill:new Map,inventering:!!(t&&t.inventering),invBesokta:new Map,bananShot:!1,bananFore:""}}function wl(t){return/^bana[n]?$/i.test(m(t))}function $l(t){let e=m(t);if(e.length>=2&&e.charAt(0)==="*"&&e.charAt(e.length-1)==="*")e=e.slice(1,-1).trim();if(wl(e))return"Banan";let w=/^[Ww](\d{1,4})$/.exec(e);return w?w[1]:e}function ca(t){return t?t.bananShot||t.fack==="Banan"?(t.fack=t.bananFore&&t.bananFore!=="Banan"?t.bananFore:"",t.bananShot=!1,t.bananFore="",{typ:"banan-av",fack:t.fack}):(t.bananFore=t.fack||"",t.bananShot=!0,t.fack="Banan",t.vantarFack=!1,t.kandaFack.add("Banan"),t.seddaIFack.has("Banan")||t.seddaIFack.set("Banan",new Set),{typ:"banan",fack:"Banan",fore:t.bananFore}):{typ:"tom"}}function On(t){!t||!t.bananShot||(t.fack=t.bananFore||"",t.bananShot=!1,t.bananFore="")}function jn(t,e){t.inventering&&(t.bananShot&&t.fack==="Banan"||(t.invBesokta.has(t.fack)||t.invBesokta.set(t.fack,new Set),t.invBesokta.get(t.fack).add(e)))}function Qe(t,e,n){let r=t.seddaIFack.get(e);r||(r=new Set,t.seddaIFack.set(e,r)),r.add(n)}function xl(t,e){if(!e)return{fack:"",sedda:[],rader:[]};let n=t.seddaIFack.get(e)||new Set;if(!n.size)return{fack:e,sedda:[],rader:[]};let r=[];for(let a of t.iFack)if(!(a.fack!==e||a.status!=="i fack"||!a.serienr)){if(n.has(a.serienr)){a.flagga==="saknas?"&&(a.flagga="");continue}a.flagga!=="saknas?"&&(a.flagga="saknas?",r.push(a))}return{fack:e,sedda:[...n],rader:r}}function fa(t,{text:e,format:n,nu:r,nuMs:a}){let s=$l(e);if(!s||s.length>200)return{typ:"tom"};let l=Number.isFinite(a)?a:0;if((t.ignoreraTill.get(s)||0)>l)return{typ:"tyst",orsak:"hall"};t.ignoreraTill.set(s,l+(/^\d{7}$/.test(s)?2500:900));let c=bl(n),d=t.mappning.get(s),g;if(s==="Banan"?g="fack":d||/^\d{7}$/.test(s)?g="skiva":/^\d{1,4}$/.test(s)||t.kandaFack.has(s)||t.vantarFack?g="fack":t.fack?g="skiva":g="vantar",g==="fack"){if(t.fack===s&&!(s==="Banan"&&t.bananShot))return{typ:"tyst",orsak:"samma-fack"};let R=t.bananShot?t.bananFore:t.fack,U=R&&!t.inventering&&R!==s?xl(t,R):{fack:"",sedda:[],rader:[]};return t.bananShot=!1,t.bananFore="",t.inventering&&!t.invBesokta.has(s)&&t.invBesokta.set(s,new Set),t.fack=s,t.vantarFack=!1,t.kandaFack.add(s),c&&!t.fackFormat&&(t.fackFormat=c),t.hanteraSen=t.hanteraSen.filter(z=>z.kod!==s),t.seddaIFack.has(s)||t.seddaIFack.set(s,new Set),{typ:"fack",fack:s,lamna:R,saknas:U}}if(g==="vantar"||!t.fack)return{typ:"behover-fack",kod:s,meddelande:"Skanna facket f\xF6rst."};let b=t.iFack.find(R=>R.serienr===s&&R.status==="i fack");if(b&&b.fack===t.fack)return t.seddaSession.add(s),Qe(t,t.fack,s),jn(t,s),t.bananShot&&On(t),{typ:"redan",kod:s,fack:b.fack,meddelande:`${s} ligger redan i fack ${b.fack}.`};if(b&&b.fack!==t.fack){if(t.inventering){let R=b.fack;return b.fack=t.fack,t.seddaSession.add(s),Qe(t,t.fack,s),jn(t,s),t.bananShot&&On(t),{typ:"flyttad",rad:b,fran:R,kod:s}}return{typ:"dubblett",kod:s,fack:b.fack,meddelande:`Dubblett: ${s} ligger redan i fack ${b.fack} \u2014 inget \xE4ndrat`}}if(t.seddaSession.has(s))return{typ:"tyst",orsak:"session"};c&&!t.serieFormat&&(t.serieFormat=c),t.seddaSession.add(s),Qe(t,t.fack,s),t.hanteraSen=t.hanteraSen.filter(R=>R.kod!==s);let y=!d,k={tid:r,fack:t.fack,ordernr:d?d.ordernr:"",pos:d?d.pos:"",id:d?d.id:"",serienr:s,status:"i fack",uttagen_tid:"",flagga:y?"ej-lista":""};t.iFack.push(k),jn(t,s);let E=t.fack;return t.bananShot&&On(t),y?{typ:"sparad",rad:k,utanfor:!0,varning:`Ej p\xE5 plocklista (sparad i fack ${E})`}:{typ:"sparad",rad:k}}function _n(t,{serienr:e,ordernr:n,pos:r,fack:a,nu:s}){let l=xt(n,r),c=m(e);if(!l||!c)return null;let d={serienr:c,ordernr:m(n),pos:m(r),id:l};t.mappning.set(c,d),t.hanteraSen=t.hanteraSen.filter(k=>k.kod!==c);let g=null,b=m(a)||t.fack,y=t.iFack.find(k=>k.serienr===c&&k.status==="i fack");return y&&!y.id?(y.ordernr=d.ordernr,y.pos=d.pos,y.id=l,y.flagga="",{post:d,rad:null,uppdaterad:y}):(b&&!y&&(g={tid:s,fack:b,ordernr:d.ordernr,pos:d.pos,id:l,serienr:c,status:"i fack",uttagen_tid:"",flagga:""},t.iFack.push(g),t.seddaSession.add(c),Qe(t,b,c)),{post:d,rad:g})}function ua(t,e){let n=(t||[]).map(r=>({...r}));for(let r of e||[]){if(r.typ!=="in"||!r.rad)continue;n.some(s=>m(s.serienr)===r.rad.serienr&&m(s.status)==="i fack")||n.push(r.rad)}return n}function Sl(t){return m(t).toLowerCase().replace(/[åä]/g,"a").replace(/ö/g,"o").replace(/[\s._\-]/g,"")}var Tl=new Set(["ordernr","ordernummer","order"]),Al=new Set(["pos","position","positionsnr","posnr"]),Cl=new Set(["id","etikett","etikettid","nummer","ordernrpos"]),Il=new Set(["serienr","serienummer","serial","serie","streckkod"]);function pa(t,e){let n=[],r="",a=!1,s=String(t);for(let l=0;l<s.length;l+=1){let c=s[l];a?c==='"'?s[l+1]==='"'?(r+='"',l+=1):a=!1:r+=c:c==='"'?a=!0:c===e?(n.push(r.trim()),r=""):r+=c}return n.push(r.trim()),n}function ha(){return{ok:!1,rader:[],varningar:["Ingen text att l\xE4sa."],ofullstandiga:0}}function Fl(t){let e=[";","	",","],n="",r=0;for(let a of e){let s=t.filter(l=>pa(l,a).length>1).length;s>r&&(r=s,n=a)}return n?t.length===1?r===1?n:"":r>=Math.ceil(t.length*.6)?n:"":""}function El(t){return t.some(e=>/[A-Za-zÅÄÖåäö]{2,}/.test(e))}function Dn(t){let e=/(?:^|\D)(\d{8})-(\d{2,3})(?!\d)/.exec(m(t));return e?{ordernr:e[1],pos:e[2],id:`${e[1]}-${e[2]}`}:null}function tn(t){let e=m(t);return/^\d{8}$/.test(e)?e:""}function en(t){let e=m(t);return/^\d{2,3}$/.test(e)?e:""}function ga(t){let e=m(t);return!e||e.length<2||e.length>80||Dn(e)||tn(e)||en(e)||!/^[A-Za-z0-9][A-Za-z0-9._+/-]*$/.test(e)?"":e}function ka(t,e){for(let n of t){if(!n||n===e.id||n===e.ordernr||n===e.pos)continue;let r=ga(n);if(r)return r}return""}function Pl(t,e,n){let r=n>=0?ga(e[n]):"";return{...t,serienr:r||(e?ka(e,t):"")}}function Rn(t,e,n,r){let a=r.pos?r.id:`order:${r.ordernr}`,s={serienr:"",...r};if(n.has(a)){e.push(`Dubblett i listan: ${s.id}`);return}s.serienr&&n.has(`s:${s.serienr}`)&&e.push(`Serienumret ${s.serienr} finns p\xE5 flera rader.`),n.add(a),s.serienr&&n.add(`s:${s.serienr}`),t.push(s)}function Nn(t,e,n){let r=t.filter(a=>!a.pos).length;return{ok:t.length>0,rader:t,varningar:e,ofullstandiga:r,meta:n||{}}}function Un(t){return/^ja$/i.test(m(t))}function Kn(t){let e=m(t),n=/^(\d+)\s*(?:[×xX]\s*\d+\s*[×xX]\s*\d+\s*)?([A-Za-z])?/.exec(e);return n?n[2]?`${n[1]} ${n[2].toUpperCase()}`:n[1]:e}function Ml(t){let e=m(t),n=/(?:L[åa]da\s*\([^)]*\)\s*:|Sammanfattning l[åa]dval:)\s*(\d+)\s*(?:[×xX]\s*|\s+)(\d+)\s*(?:[×xX]\s*|\s+)(\d+)(?:\s*mm)?\s*(?:[—–-]\s*h[öo]jdklass\s*)?([A-Za-z])?/i.exec(e);if(!n)return null;let r=(n[4]||"").toUpperCase();return{lada:r?`${n[1]} \xD7 ${n[2]} \xD7 ${n[3]} ${r}`:`${n[1]} \xD7 ${n[2]} \xD7 ${n[3]}`,ladaKort:r?`${n[1]} ${r}`:n[1]}}function da(t){let e=/^(\d{8})\s+(\d{2,3})\s+(\d{7})\s+(\d{10})\s+(.+?)\s+(Ja|Nej)\s*$/i.exec(m(t));if(!e)return null;let n=e[5].trim(),r=/^(.*\S)\s+(\d+(?:[.,]\d+)?)\s+(\d+(?:[.,]\d+)?)$/.exec(n);return{ordernr:e[1],pos:e[2],id:`${e[1]}-${e[2]}`,serienr:e[3],beskrivning:r?r[1]:n,langd:r?r[2].replace(",","."):"",bredd:r?r[3].replace(",","."):"",vask:/^ja$/i.test(e[6])?"Ja":"Nej",lada:"",ladaKort:""}}function Bl(t){let e=[];for(let n=0;n<t.length;n+=1){let r=t[n],a=t[n+1]||"";/^\d{8}\s+\d{2,3}\s+\d{7}\s+\d{10}\s+/.test(r)&&!/\s(Ja|Nej)$/i.test(r)&&/^(Ja|Nej)$/i.test(a)&&(r=`${r} ${a}`,n+=1),e.push(r)}return e}function Ll(t){let e=Bl(t);if(!e.some(d=>da(d)))return null;let n=[],r=[],a=new Set,s={plocklistenummer:"",leveransdatum:""},l="",c=new Map;for(let d of e){let g=/Plocklistenummer\s+(\d+)/i.exec(d);g&&(s.plocklistenummer=g[1]);let b=/Leveransdatum\s+(\d{4}-\d{2}-\d{2})/i.exec(d);b&&(s.leveransdatum=b[1]);let y=/^Order\s+(\d{8})\b/i.exec(d);y&&(l=y[1]);let k=da(d);if(k){l=k.ordernr,Rn(r,n,a,k);continue}let E=Ml(d);E&&l&&c.set(l,E)}for(let d of r){let g=c.get(d.ordernr);g&&(d.lada=g.lada,d.ladaKort=g.ladaKort)}return r.length||n.push("Inga ordernummer hittades."),Nn(r,n,s)}function zn(t){let e=[],n=[],r=new Set,s=(t||[]).map(z=>(z||[]).map(I=>m(I))).filter(z=>z.some(I=>I));if(!s.length)return ha();let l=0,c=-1,d=-1,g=-1,b=-1,y=-1,k=-1,E=-1,R=-1,U=-1;El(s[0])&&(l=1,s[0].forEach((z,I)=>{let _=Sl(z).replace(/[()]/g,"");Il.has(_)&&b<0?b=I:Cl.has(_)&&g<0?g=I:Tl.has(_)&&c<0?c=I:Al.has(_)&&d<0?d=I:(_==="vask"||_==="vaska")&&y<0?y=I:(_==="lada"||_==="ladstorlek")&&k<0?k=I:(_==="beskrivning"||_==="text")&&E<0?E=I:(_==="langd"||_==="langdmm"||_.startsWith("langd"))&&R<0?R=I:(_==="bredd"||_==="breddmm"||_.startsWith("bredd"))&&U<0&&(U=I)}));for(let z=l;z<s.length;z+=1){let I=s[z],_=[];if(g>=0&&I[g]){let tt=Dn(I[g]);tt?_.push(tt):tn(I[g])&&_.push({ordernr:I[g],pos:"",id:I[g]})}else if(c>=0&&tn(I[c])){let tt=d>=0?en(I[d]):"",J=I[c];_.push(tt?{ordernr:J,pos:tt,id:`${J}-${tt}`}:{ordernr:J,pos:"",id:J})}else{let tt=[];if(I.forEach(J=>{let it=Dn(J);it&&tt.push(it)}),tt.length)_.push(...tt);else{let J="",it=-1;if(I.forEach((rt,S)=>{!J&&tn(rt)&&(J=rt,it=S)}),J){let rt="";for(let S=it+1;S<I.length;S+=1)if(en(I[S])){rt=I[S];break}if(!rt){let S=I.find((F,x)=>x!==it&&en(F));S&&(rt=S)}_.push(rt?{ordernr:J,pos:rt,id:`${J}-${rt}`}:{ordernr:J,pos:"",id:J})}else I.some(rt=>/\d/.test(rt))&&e.push(`Hoppar \xF6ver rad: ${I.filter(Boolean).join(" ")}`)}}for(let tt of _){let J=Pl(tt,I,b);y>=0&&I[y]&&(J.vask=Un(I[y])?"Ja":/^nej$/i.test(I[y])?"Nej":m(I[y])),E>=0&&I[E]&&(J.beskrivning=I[E]),R>=0&&I[R]&&(J.langd=I[R]),U>=0&&I[U]&&(J.bredd=I[U]),k>=0&&I[k]&&(J.lada=I[k],J.ladaKort=Kn(I[k])),Rn(n,e,r,J)}}return!n.length&&!e.length&&e.push("Inga ordernummer hittades."),Nn(n,e)}function Ol(t){return String(t||"").split(/\r?\n/).map(e=>{let n=m(e).match(/^(\d{8})\s+(\d{2,3})$/);return n?`${n[1]}-${n[2]}`:e}).join(`
`)}function jl(t){let e=Ol(t),n=/(?:^|\D)(\d{8})-(\d{2,3})(?!\d)|(?:^|\D)(\d{8})(?!\d)/g,r=[],a;for(;a=n.exec(e);)a[1]?r.push({index:a.index,ordernr:a[1],pos:a[2],id:`${a[1]}-${a[2]}`}):r.push({index:a.index,ordernr:a[3],pos:"",id:a[3]});return r}function Qt(t){let n=String(t||"").replace(/^\uFEFF/,"").replace(/\u00a0/g," ").split(/\r?\n/).map(d=>d.trim()).filter(d=>d&&!d.startsWith("#"));if(!n.length)return ha();let r=Ll(n);if(r)return r;let a=Fl(n);if(a)return zn(n.map(d=>pa(d,a)));let s=[],l=[],c=new Set;for(let d of n){let g=jl(d);for(let b of g){let y=g.length===1?ka(d.split(/[\s,;|\t]+/),b):"";Rn(l,s,c,{ordernr:b.ordernr,pos:b.pos,id:b.id,serienr:y})}}return l.length||s.push("Inga ordernummer hittades."),Nn(l,s)}function _l(t){let e=[],n=new Map;for(let r of t||[])if(r.iFack)for(let a of r.fack||[]){let s=n.get(a);s||(s={fack:a,positioner:[],bitar:[]},n.set(a,s),e.push(s)),s.positioner.includes(r.pos)||(s.positioner.push(r.pos),s.bitar.push(r))}return e}function Dl(t){let e=(t.positioner||[]).filter(a=>a.iFack).map(a=>{let s=(a.fack||[]).join(" och ");return`-${a.pos}: fack ${s}`}),n=(t.positioner||[]).filter(a=>!a.iFack).map(a=>`-${a.pos}`),r=t.ordernr;return e.length&&(r+=` \u2013 ${e.join(", ")}`),t.klass==="ej"?(n.length?r+=`${e.length?". ":" \u2013 "}inte skannade: ${n.join(", ")}`:t.okand&&(r+=" \u2013 inga positioner p\xE5 listan"),r):(n.length&&(r+=`${e.length?". ":" \u2013 "}Saknas: ${n.join(", ")}`),t.okand&&t.klass==="delvis"&&(r+=". Ok\xE4nt vad som fattas"),t.okand&&!e.length&&!n.length&&(r+=" \u2013 inga positioner p\xE5 listan"),r)}function Rl(t,e,n,r,a){let s=r||["i fack"],l=[],c=m(a);for(let d of t){if(!s.includes(m(d.status)))continue;let g=m(d.ordernr)===e&&m(d.pos)===n,b=c&&m(d.serienr)===c;if(!g&&!b)continue;let y=m(d.fack);y&&!l.includes(y)&&l.push(y)}return l}function Nl(t,e,n){return(t||[]).some(r=>m(r.status)==="uttagen"&&m(r.ordernr)===e&&m(r.pos)===n)}function Ul(t,e){let n=!!t.plockadAv,r=t.rader.map(k=>{let E=Rl(e,t.ordernr,k.pos,n?["i fack","plockad"]:["i fack"],k.serienr),R=E.length>0;return{pos:k.pos,id:k.id||xt(t.ordernr,k.pos),serienr:k.serienr||"",beskrivning:k.beskrivning||"",langd:k.langd||"",bredd:k.bredd||"",vask:Un(k.vask),iFack:R,fack:E,uttagen:!R&&Nl(e,t.ordernr,k.pos)}}),a=!1;if(!r.length){a=!0;let k=new Map;for(let E of e||[]){if(m(E.status)!=="i fack"||m(E.ordernr)!==t.ordernr)continue;let R=m(E.pos);if(!Se(R))continue;k.has(R)||k.set(R,[]);let U=m(E.fack);U&&!k.get(R).includes(U)&&k.get(R).push(U)}for(let[E,R]of k)r.push({pos:E,id:`${t.ordernr}-${E}`,iFack:!0,fack:R,uttagen:!1})}let s=r.filter(k=>k.iFack).length,l=r.filter(k=>k.vask),c=r.filter(k=>!k.vask),d=!a&&r.length>0&&c.length===0,g="ej";n||!a&&d||!a&&c.length>0&&c.every(k=>k.iFack)?g="klar":s>0&&(g="delvis");let b=t.lada||"",y={ordernr:t.ordernr,klass:g,okand:a,positioner:r,grupper:_l(r),saknade:c.filter(k=>!k.iFack).map(k=>({pos:k.pos,uttagen:k.uttagen})),harVask:l.length>0,vaskPos:l.map(k=>k.pos),endastVask:d,lada:b,ladaKort:t.ladaKort||Kn(b),typText:zl(r),plockad:n,plockadAv:t.plockadAv||"",plockadTid:t.plockadTid||"",plockadIso:t.plockadIso||""};return y.sammanfattning=Dl(y),y}function va(t){if(!t||t.klass!=="klar")return null;let e=[];for(let n of t.positioner||[])if(n.iFack)for(let r of n.fack||[])r&&!e.includes(r)&&e.push(r);return{ordernr:t.ordernr,fack:e,lada:t.ladaKort||t.lada||"",ladaFull:t.lada||"",typText:t.typText||"",harVask:!!t.harVask,vaskPos:t.vaskPos||[],vaskIFack:(t.positioner||[]).filter(n=>n.vask&&n.iFack).map(n=>({pos:n.pos,fack:n.fack}))}}function $t(t,e){let n=[],r=new Map,a="";for(let l of t||[]){let c=m(l.ordernr);if(!xe(c))continue;!a&&m(l.tid)&&(a=m(l.tid));let d=r.get(c);d||(d={ordernr:c,rader:[],lada:"",ladaKort:"",plockadAv:"",plockadTid:"",plockadIso:""},r.set(c,d),n.push(d)),!d.plockadAv&&m(l.plockad_av)&&(d.plockadAv=m(l.plockad_av),d.plockadTid=m(l.plockad_tid),d.plockadIso=m(l.plockad_iso)),!d.lada&&m(l.lada)&&(d.lada=m(l.lada),d.ladaKort=m(l.ladaKort)||Kn(l.lada));let g=m(l.pos);g&&Se(g)&&(d.rader.some(b=>b.pos===g)||d.rader.push({pos:g,id:xt(c,g),serienr:m(l.serienr),beskrivning:m(l.beskrivning),langd:m(l.langd),bredd:m(l.bredd),vask:m(l.vask)}))}let s=n.map(l=>Ul(l,e||[]));return{tid:a,antal:s.length,klara:s.filter(l=>l.klass==="klar").length,klaraKvar:s.filter(l=>l.klass==="klar"&&!l.plockad).length,plockade:s.filter(l=>l.plockad).length,delvis:s.filter(l=>l.klass==="delvis").length,ej:s.filter(l=>l.klass==="ej").length,ordrar:s}}function ma(t){let e=t&&t.antal||0,n=t&&t.plockade||0,r=t&&t.klaraKvar||0;return`${n}/${e} plockade \xB7 ${r} klara`}function Kl(t){let e=/(\d{2}):(\d{2})/.exec(m(t));return e?`${e[1]}:${e[2]}`:m(t)}function ya(t,e,n){let r=[];for(let a of t||[]){if(m(a.status)!==n||m(a.ordernr)!==e)continue;let s=m(a.fack);s&&!r.includes(s)&&r.push(s)}return r}function Te(t,e,n){let r=m(n&&n.ordernr),a=m(n&&n.operator);if(!a)return{ok:!1,code:"operator",message:"Skriv namn eller initialer f\xF6rst."};let l=($t(e,t).ordrar||[]).find(y=>y.ordernr===r);if(!l)return{ok:!1,code:"saknas",message:"Ordern finns inte p\xE5 listan."};if(l.plockad)return{ok:!1,code:"redan",message:"Ordern \xE4r redan plockad."};if(l.klass!=="klar")return{ok:!1,code:"inte-klar",message:"Ordern \xE4r inte klar att plocka."};let c=m(n&&n.nu)||"",d=m(n&&n.iso)||"",g=Kl(c),b=ya(t,r,"i fack");for(let y of t||[])m(y.status)!=="i fack"||m(y.ordernr)!==r||(y.status="plockad",y.uttagen_tid=c);for(let y of e||[])m(y.ordernr)===r&&(y.plockad_av=a,y.plockad_tid=g,y.plockad_iso=d);return{ok:!0,logg:{tid:c,plocklistenr:m(n&&n.plocklistenr),ordernr:r,handelse:"PLOCKAD",operator:a,fack:b.join(", ")}}}function Ae(t,e,n){let r=m(n&&n.ordernr),a=m(n&&n.operator);if(!a)return{ok:!1,code:"operator",message:"Skriv namn eller initialer f\xF6rst."};let l=($t(e,t).ordrar||[]).find(g=>g.ordernr===r);if(!l||!l.plockad)return{ok:!1,code:"saknas",message:"Ordern \xE4r inte plockad."};let c=m(n&&n.nu)||"",d=ya(t,r,"plockad");for(let g of t||[])m(g.status)!=="plockad"||m(g.ordernr)!==r||(g.status="i fack",g.uttagen_tid="");for(let g of e||[])m(g.ordernr)===r&&(g.plockad_av="",g.plockad_tid="",g.plockad_iso="");return{ok:!0,logg:{tid:c,plocklistenr:m(n&&n.plocklistenr),ordernr:r,handelse:"\xC5NGRAD",operator:a,fack:d.join(", ")}}}function ba(t){let e=[];for(let n of t||[]){let r=m(n.ordernr),a=m(n.pos);if(a){let s=xt(r,a);if(!s)return{ok:!1,message:"Ogiltig rad i plocklistan."};e.push({id:s,ordernr:r,pos:a,serienr:m(n.serienr),vask:Un(n.vask)?"Ja":m(n.vask)?"Nej":"",lada:m(n.lada),beskrivning:m(n.beskrivning),langd:m(n.langd),bredd:m(n.bredd)})}else if(xe(r))e.push({id:r,ordernr:r,pos:"",serienr:m(n.serienr),vask:"",lada:m(n.lada),beskrivning:m(n.beskrivning),langd:m(n.langd),bredd:m(n.bredd)});else return{ok:!1,message:"Ogiltig rad i plocklistan."}}return e.length?e.length>2e3?{ok:!1,message:"Listan har fler \xE4n 2000 rader."}:{ok:!0,rader:e}:{ok:!1,message:"Listan \xE4r tom."}}function Vn(t){let e=m(t).toLowerCase();if(!e)return"";if(e.includes("bakpanel")||e.includes("panel"))return"BP";if(e.includes("b\xE4nkskiva")||e.includes("bankskiva")||e.includes("skiva"))return"BS";let n=m(t).split(/\s+/).filter(Boolean).pop()||"";return n?n.length>8?"\xD6vr":n:"\xD6vr"}function wa(t){let e=Vn(t&&t.beskrivning),n=m(t&&t.langd).replace(/[^\d]/g,""),r=m(t&&t.bredd).replace(/[^\d]/g,"");return e&&n&&r?`${e} ${n}\xD7${r}`:e&&n?`${e} ${n}`:t&&t.pos?`-${t.pos}`:""}function zl(t){let e=0,n=0,r=new Map;for(let s of t||[]){let l=m(s.beskrivning).toLowerCase();l&&(l.includes("bakpanel")?n+=1:l.includes("b\xE4nkskiva")||l.includes("bankskiva")?e+=1:r.set(l,(r.get(l)||0)+1))}let a=[];e===1?a.push("1 b\xE4nkskiva"):e>1&&a.push(`${e} b\xE4nkskivor`),n===1?a.push("1 bakpanel"):n>1&&a.push(`${n} bakpaneler`);for(let[s,l]of r)a.push(l===1?s:`${l} ${s}`);return a.join(" \xB7 ")}function nn(t,e){if(!e||!e.serienr)return{ok:!1};let n=(t||[]).find(r=>m(r.serienr)===m(e.serienr)&&m(r.status)==="i fack");return n?e.typ==="flyttad"?(n.fack=m(e.fran),{ok:!0,rad:n}):(n.status="angrad",n.uttagen_tid=e.nu||"",{ok:!0,rad:n}):{ok:!1}}function rn(t,e,n){let r=e instanceof Map?e:new Map(Object.entries(e||{}).map(([s,l])=>[s,new Set(l||[])])),a=0;for(let s of t||[]){if(m(s.status)!=="i fack")continue;let l=m(s.fack);!r.has(l)||(r.get(l)||new Set).has(m(s.serienr))||(s.status="rensad",s.uttagen_tid=n||"",a+=1)}return{ok:!0,rensade:a}}function $a(t,e,n,r){let a=$t(e,t),s=[...new Set((n||[]).map(g=>m(g)).filter(Boolean))],l=new Set((e||[]).map(g=>m(g.serienr)).filter(Boolean)),c=s.filter(g=>!l.has(g)).length,d=(a.ordrar||[]).filter(g=>g.klass==="klar"&&!g.plockad);return{skivor:s.length,fack:r||0,klara:d.length,sparade:c,klaraOrdrar:d,text:`${s.length} skivor i ${r||0} fack \xB7 ${d.length} ordrar klara`}}var St=Uint8Array,ce=Uint16Array,Vl=Int32Array,xa=new St([0,0,0,0,0,0,0,0,1,1,1,1,2,2,2,2,3,3,3,3,4,4,4,4,5,5,5,5,0,0,0,0]),Sa=new St([0,0,0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7,8,8,9,9,10,10,11,11,12,12,13,13,0,0]),Wl=new St([16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15]),Ta=function(t,e){for(var n=new ce(31),r=0;r<31;++r)n[r]=e+=1<<t[r-1];for(var a=new Vl(n[30]),r=1;r<30;++r)for(var s=n[r];s<n[r+1];++s)a[s]=s-n[r]<<5|r;return{b:n,r:a}},Aa=Ta(xa,2),Ca=Aa.b,Hl=Aa.r;Ca[28]=258,Hl[258]=28;var Ia=Ta(Sa,0),Gl=Ia.b,Rf=Ia.r,Zn=new ce(32768);for(Q=0;Q<32768;++Q)Rt=(Q&43690)>>1|(Q&21845)<<1,Rt=(Rt&52428)>>2|(Rt&13107)<<2,Rt=(Rt&61680)>>4|(Rt&3855)<<4,Zn[Q]=((Rt&65280)>>8|(Rt&255)<<8)>>1;var Rt,Q,Ce=(function(t,e,n){for(var r=t.length,a=0,s=new ce(e);a<r;++a)t[a]&&++s[t[a]-1];var l=new ce(e);for(a=1;a<e;++a)l[a]=l[a-1]+s[a-1]<<1;var c;if(n){c=new ce(1<<e);var d=15-e;for(a=0;a<r;++a)if(t[a])for(var g=a<<4|t[a],b=e-t[a],y=l[t[a]-1]++<<b,k=y|(1<<b)-1;y<=k;++y)c[Zn[y]>>d]=g}else for(c=new ce(r),a=0;a<r;++a)t[a]&&(c[a]=Zn[l[t[a]-1]++]>>15-t[a]);return c}),Ie=new St(288);for(Q=0;Q<144;++Q)Ie[Q]=8;var Q;for(Q=144;Q<256;++Q)Ie[Q]=9;var Q;for(Q=256;Q<280;++Q)Ie[Q]=7;var Q;for(Q=280;Q<288;++Q)Ie[Q]=8;var Q,Fa=new St(32);for(Q=0;Q<32;++Q)Fa[Q]=5;var Q;var Zl=Ce(Ie,9,1);var ql=Ce(Fa,5,1),Wn=function(t){for(var e=t[0],n=1;n<t.length;++n)t[n]>e&&(e=t[n]);return e},Et=function(t,e,n){var r=e/8|0;return(t[r]|t[r+1]<<8)>>(e&7)&n},Hn=function(t,e){var n=e/8|0;return(t[n]|t[n+1]<<8|t[n+2]<<16)>>(e&7)},Xl=function(t){return(t+7)/8|0},Xn=function(t,e,n){return(e==null||e<0)&&(e=0),(n==null||n>t.length)&&(n=t.length),new St(t.subarray(e,n))};var Jl=["unexpected EOF","invalid block type","invalid length/literal","invalid distance","stream finished","no stream handler",,"no callback","invalid UTF-8 data","extra field too long","date not in range 1980-2099","filename too long","stream finishing","invalid zip data"],At=function(t,e,n){var r=new Error(e||Jl[t]);if(r.code=t,Error.captureStackTrace&&Error.captureStackTrace(r,At),!n)throw r;return r},Yl=function(t,e,n,r){var a=t.length,s=r?r.length:0;if(!a||e.f&&!e.l)return n||new St(0);var l=!n,c=l||e.i!=2,d=e.i;l&&(n=new St(a*3));var g=function(ge){var De=n.length;if(ge>De){var ke=new St(Math.max(De*2,ge));ke.set(n),n=ke}},b=e.f||0,y=e.p||0,k=e.b||0,E=e.l,R=e.d,U=e.m,z=e.n,I=a*8;do{if(!E){b=Et(t,y,1);var _=Et(t,y+1,3);if(y+=3,_)if(_==1)E=Zl,R=ql,U=9,z=5;else if(_==2){var rt=Et(t,y,31)+257,S=Et(t,y+10,15)+4,F=rt+Et(t,y+5,31)+1;y+=14;for(var x=new St(F),T=new St(19),A=0;A<S;++A)T[Wl[A]]=Et(t,y+A*3,7);y+=S*3;for(var B=Wn(T),N=(1<<B)-1,Z=Ce(T,B,1),A=0;A<F;){var at=Z[Et(t,y,N)];y+=at&15;var tt=at>>4;if(tt<16)x[A++]=tt;else{var et=0,D=0;for(tt==16?(D=3+Et(t,y,3),y+=2,et=x[A-1]):tt==17?(D=3+Et(t,y,7),y+=3):tt==18&&(D=11+Et(t,y,127),y+=7);D--;)x[A++]=et}}var X=x.subarray(0,rt),ot=x.subarray(rt);U=Wn(X),z=Wn(ot),E=Ce(X,U,1),R=Ce(ot,z,1)}else At(1);else{var tt=Xl(y)+4,J=t[tt-4]|t[tt-3]<<8,it=tt+J;if(it>a){d&&At(0);break}c&&g(k+J),n.set(t.subarray(tt,it),k),e.b=k+=J,e.p=y=it*8,e.f=b;continue}if(y>I){d&&At(0);break}}c&&g(k+131072);for(var Ht=(1<<U)-1,re=(1<<z)-1,It=y;;It=y){var et=E[Hn(t,y)&Ht],gt=et>>4;if(y+=et&15,y>I){d&&At(0);break}if(et||At(2),gt<256)n[k++]=gt;else if(gt==256){It=y,E=null;break}else{var Gt=gt-254;if(gt>264){var A=gt-257,Zt=xa[A];Gt=Et(t,y,(1<<Zt)-1)+Ca[A],y+=Zt}var pe=R[Hn(t,y)&re],he=pe>>4;pe||At(3),y+=pe&15;var ot=Gl[he];if(he>3){var Zt=Sa[he];ot+=Hn(t,y)&(1<<Zt)-1,y+=Zt}if(y>I){d&&At(0);break}c&&g(k+131072);var Oe=k+Gt;if(k<ot){var je=s-ot,_e=Math.min(ot,Oe);for(je+k<0&&At(3);k<_e;++k)n[k]=r[je+k]}for(;k<Oe;++k)n[k]=n[k-ot]}}e.l=E,e.p=It,e.b=k,e.f=b,E&&(b=1,e.m=U,e.d=R,e.n=z)}while(!b);return k!=n.length&&l?Xn(n,0,k):n.subarray(0,k)};var Ql=new St(0);var Lt=function(t,e){return t[e]|t[e+1]<<8},Pt=function(t,e){return(t[e]|t[e+1]<<8|t[e+2]<<16|t[e+3]<<24)>>>0},Gn=function(t,e){return Pt(t,e)+Pt(t,e+4)*4294967296};function tc(t,e){return Yl(t,{i:2},e&&e.out,e&&e.dictionary)}var qn=typeof TextDecoder<"u"&&new TextDecoder,ec=0;try{qn.decode(Ql,{stream:!0}),ec=1}catch{}var nc=function(t){for(var e="",n=0;;){var r=t[n++],a=(r>127)+(r>223)+(r>239);if(n+a>t.length)return{s:e,r:Xn(t,n-1)};a?a==3?(r=((r&15)<<18|(t[n++]&63)<<12|(t[n++]&63)<<6|t[n++]&63)-65536,e+=String.fromCharCode(55296|r>>10,56320|r&1023)):a&1?e+=String.fromCharCode((r&31)<<6|t[n++]&63):e+=String.fromCharCode((r&15)<<12|(t[n++]&63)<<6|t[n++]&63):e+=String.fromCharCode(r)}};function an(t,e){if(e){for(var n="",r=0;r<t.length;r+=16384)n+=String.fromCharCode.apply(null,t.subarray(r,r+16384));return n}else{if(qn)return qn.decode(t);var a=nc(t),s=a.s,n=a.r;return n.length&&At(8),s}}var rc=function(t,e){return e+30+Lt(t,e+26)+Lt(t,e+28)},ac=function(t,e,n){var r=Lt(t,e+28),a=an(t.subarray(e+46,e+46+r),!(Lt(t,e+8)&2048)),s=e+46+r,l=Pt(t,e+20),c=n&&l==4294967295?ic(t,s):[l,Pt(t,e+24),Pt(t,e+42)],d=c[0],g=c[1],b=c[2];return[Lt(t,e+10),d,g,a,s+Lt(t,e+30)+Lt(t,e+32),b]},ic=function(t,e){for(;Lt(t,e)!=1;e+=4+Lt(t,e+2));return[Gn(t,e+12),Gn(t,e+4),Gn(t,e+20)]};function Ea(t,e){for(var n={},r=t.length-22;Pt(t,r)!=101010256;--r)(!r||t.length-r>65558)&&At(13);var a=Lt(t,r+8);if(!a)return{};var s=Pt(t,r+16),l=s==4294967295||a==65535;if(l){var c=Pt(t,r-12);l=Pt(t,c)==101075792,l&&(a=Pt(t,c+32),s=Pt(t,c+48))}for(var d=e&&e.filter,g=0;g<a;++g){var b=ac(t,s,l),y=b[0],k=b[1],E=b[2],R=b[3],U=b[4],z=b[5],I=rc(t,z);s=U,(!d||d({name:R,size:k,originalSize:E,compression:y}))&&(y?y==8?n[R]=tc(t.subarray(I,I+k),{out:new St(E)}):At(14,"unknown compression type "+y):n[R]=Xn(t,I,I+k))}return n}function Jn(t){return String(t).replace(/&amp;/g,"&").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&quot;/g,'"').replace(/&apos;/g,"'")}function Pa(t){return String(t).replace(/<(\/?)[A-Za-z0-9]+:/g,"<$1")}function oc(t){let e=Pa(t),n=[],r=/<si\b[^>]*>([\s\S]*?)<\/si>/g,a;for(;a=r.exec(e);){let s=[],l=/<t\b[^>]*>([\s\S]*?)<\/t>/g,c;for(;c=l.exec(a[1]);)s.push(Jn(c[1]));n.push(s.join(""))}return n}function sc(t){let e=/^([A-Z]+)/.exec(t||"");if(!e)return null;let n=0;for(let r of e[1])n=n*26+(r.charCodeAt(0)-64);return n-1}function lc(t,e,n){let r=/t="([^"]+)"/.exec(t),a=r?r[1]:"";if(a==="inlineStr"){let c=[],d=/<t\b[^>]*>([\s\S]*?)<\/t>/g,g;for(;g=d.exec(e);)c.push(Jn(g[1]));return c.join("")}let s=/<v\b[^>]*>([\s\S]*?)<\/v>/.exec(e);if(!s)return"";let l=Jn(s[1]).trim();if(a==="s"){let c=Number(l);return Number.isFinite(c)&&n[c]!=null?String(n[c]):""}return/^\d+\.0+$/.test(l)?l.replace(/\.0+$/,""):l}function cc(t,e){let n=Pa(t),r=[],a=/<row\b([^>]*)>([\s\S]*?)<\/row>/g,s;for(;s=a.exec(n);){let l=/r="(\d+)"/.exec(s[1]),c=l?Number(l[1]):r.length+1,d=[],g=/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g,b;for(;b=g.exec(s[2]);){if(b[0].endsWith("/>"))continue;let E=/r="([A-Z]+\d+)"/.exec(b[1]),R=E?sc(E[1]):d.length;R!=null&&(d[R]=lc(b[1],b[2]||"",e))}let y=d.length,k=[];for(let E=0;E<y;E+=1)k.push(d[E]==null?"":String(d[E]));r.push({nr:c,celler:k})}return r.sort((l,c)=>l.nr-c.nr),r.map(l=>l.celler)}function Ma(t){let e;try{e=Ea(t instanceof Uint8Array?t:new Uint8Array(t))}catch{throw new Error("Kunde inte l\xE4sa Excel-filen. Prova CSV.")}let n=Object.keys(e),r=n.find(s=>s==="xl/worksheets/sheet1.xml")||n.find(s=>/^xl\/worksheets\/sheet\d+\.xml$/.test(s));if(!r)throw new Error("Hittade inget blad i Excel-filen.");let a=e["xl/sharedStrings.xml"]?oc(an(e["xl/sharedStrings.xml"])):[];return cc(an(e[r]),a)}var Ba="fack-data-v1";function La(t){let e=t||(typeof localStorage<"u"?localStorage:null);return e?String(e.getItem("fack-operator")||"").trim():""}function Oa(t,e){let n=t||(typeof localStorage<"u"?localStorage:null),r=String(e||"").trim();return!n||!r?"":(n.setItem("fack-operator",r),r)}function fc(){return{lager:[],plock:[],mappning:[],plocklogg:[]}}function ct(t){let e=t||localStorage;try{let n=JSON.parse(e.getItem(Ba)||"");if(n&&Array.isArray(n.lager)&&Array.isArray(n.plock))return Array.isArray(n.mappning)||(n.mappning=[]),Array.isArray(n.plocklogg)||(n.plocklogg=[]),n}catch{}return fc()}function pt(t,e){(e||localStorage).setItem(Ba,JSON.stringify(t))}function ja(t){let n=t||(typeof localStorage<"u"?localStorage:null),r=typeof window<"u"&&window.FACK_CONFIG||{},s=n?n.getItem("fack-script-url"):null,l=m(s||r&&r.scriptUrl||"");return pc(l)}function uc(){let t=new Map;return{getItem:e=>t.has(e)?t.get(e):null,setItem:(e,n)=>t.set(e,String(n)),removeItem:e=>t.delete(e)}}async function Yn(t,e){let n;try{n=await fetch(t,{method:"POST",redirect:"follow",headers:{"Content-Type":"text/plain;charset=utf-8"},body:JSON.stringify(e)})}catch{throw new Error("Kunde inte n\xE5 kalkylbladet. Kontrollera n\xE4tet och f\xF6rs\xF6k igen.")}let a=(await n.text()).trim();if(!a||a.startsWith("<"))throw new Error("Webbappen svarade inte med data. Publicera den som Alla och anv\xE4nd l\xE4nken som slutar med /exec.");try{let s=JSON.parse(a);typeof window.PickrEfterSvar=="function"&&window.PickrEfterSvar(s,e&&e.action);return s}catch{throw new Error("Ogiltigt svar fr\xE5n kalkylbladet.")}}function pc(t){return{url:t,anropa(e){return Yn(t,e)}}}var _a=5e3,Da=5e3,Qn=["4200","3200","2400"];function Ra(t){let e=m(t&&(t.lada||t.ladaKort)||""),n=/^(\d{3,4})\b/.exec(e);return n?n[1]:""}function Na(t){if(!t)return"";if(t.plockad)return`\u2713 PLOCKAD \xB7 ${t.plockadAv||""} ${t.plockadTid||""}`.trim();if(t.klass==="klar")return"KLAR";if(t.klass==="delvis"){let e=t.positioner||[];return`DELVIS (${e.filter(r=>r.iFack).length}/${e.length})`}return"V\xC4NTAR"}function Ua(t){return t?t.text?t.text:t.typ==="fack"?t.fack==="Banan"?"\u2713 Banan valt":`\u2713 Fack ${t.fack} valt`:t.serienr&&t.fack==="Banan"?`\u2713 ${t.serienr} \u2192 Banan`:t.serienr&&t.fack?`\u2713 ${t.serienr} \u2192 Fack ${t.fack}`:"":""}function Ka(t,e){return t==="lokal"?"Lokal l\xE4ge (inget Google-ark kopplat)":t==="offline"||t==="fel"?`Offline \xB7 ${e||0} i k\xF6`:"Synkad"}function za(t){if(!t)return"";let e=(t.fack||[]).filter(Boolean),n=e.length?`Fack ${e.join(", ")}`:"Vask";return`\u2713 ${t.ordernr} KLAR \xB7 ${n}`}function hc(t,e,n){let r=m(n).replace(/\s/g,"");if(!r)return!0;let a=m(t&&t.ordernr);if(a===r||a.endsWith(r)&&r.length>=4||a.includes(r)&&r.length>=4)return!0;for(let s of t&&t.positioner||[])if(m(s.serienr)===r||(s.fack||[]).some(l=>m(l)===r))return!0;return(e||[]).some(s=>m(s.ordernr)===a&&(m(s.serienr)===r||m(s.fack)===r))}function tr(t,e,{fraga:n,filter:r,lada:a}={}){return(t||[]).filter(s=>!hc(s,e,n)||a&&a!=="alla"&&Ra(s)!==a?!1:!r||r==="alla"?!0:r==="plockade"?!!s.plockad:r==="klar"?s.klass==="klar"&&!s.plockad:r==="delvis"?s.klass==="delvis":r==="vantar"?s.klass==="ej":!0)}function Va(t){let e={alla:0};for(let n of Qn)e[n]=0;for(let n of t||[]){e.alla+=1;let r=Ra(n);r&&e[r]!=null&&(e[r]+=1)}return e}function Wa(t,e){let n=new Map;for(let s of e||[])n.set(s.ordernr,s);let r=new Map;for(let s of t||[]){if(m(s.status)!=="i fack")continue;let l=m(s.fack);if(!l)continue;r.has(l)||r.set(l,[]);let c=n.get(m(s.ordernr)),d="ej p\xE5 plocklista";c&&c.plockad?d="plockad":c&&c.klass==="klar"?d="klar":c&&c.klass==="delvis"?d="delvis":c&&(d="v\xE4ntar"),r.get(l).push({ordernr:m(s.ordernr),pos:m(s.pos),id:m(s.id)||m(s.serienr),serienr:m(s.serienr),beskrivning:"",lage:d})}let a=new Map;for(let s of e||[])for(let l of s.positioner||[])a.set(`${s.ordernr}-${l.pos}`,l.beskrivning||"");return[...r.entries()].sort((s,l)=>s[0].localeCompare(l[0],"sv",{numeric:!0})).map(([s,l])=>({fack:s,antal:l.length,skivor:l.map(c=>({...c,beskrivning:a.get(`${c.ordernr}-${c.pos}`)||c.beskrivning}))}))}function L(t){return String(t??"").replace(/[&<>"']/g,e=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[e])}function er(t){let e=String(t||"");return e.length===8?`${e.slice(0,4)} ${e.slice(4)}`:e}function nr(t,e){let n=er(t);return e?`${n}-${e}`:n}function synkOk(){u.synkFelAntal=0,u.synkFel=!1}function synkMiss(){u.synkFelAntal=(u.synkFelAntal||0)+1,u.synkFel=(u.synkFelAntal||0)>=3}function synkText(){if(typeof navigator<"u"&&navigator.onLine===!1)return"Ingen t\xE4ckning";if((u.synkFelAntal||0)>=3)return"Servern svarade inte";return"Synkad"}function zcSynk(t){if(!t.synkRutaOppen)return"";let n=t.ko||0;return`<div class="synk-bak" data-akt="synk-stang"></div><div class="synk-ruta" id="synk-ruta"><p>${synkText()}</p>${n?`<p class="synk-ko">${n} i k\xF6</p>`:""}<button type="button" class="prim" data-akt="synk-nu">Synka nu</button><button type="button" class="pappers" data-akt="synk-stang">St\xE4ng</button></div>`}function gc(t){let n=t.ko||0,e=typeof navigator<"u"&&navigator.onLine===!1||(t.synkFelAntal||0)>=3||n>0;let text=e?synkText():"Allt synkat";return`<button type="button" class="synk-prick synk-pill${e?" varning":""}" data-akt="synk-status" aria-label="Synkstatus"><span class="prick"></span><span class="synk-pill-text">${text}</span>${n?`<span class="synk-antal">${n}</span>`:""}</button>`}function kc(t){if(!t.inloggad)return"";let e=t.operator?L(t.operator):"Namn";return`<div class="list-huvud">
    <p class="raknare-topp" id="plock-raknare">${L(t.raknare||"0/0 plockade \xB7 0 klara")}</p>
    ${gc(t)}
    <button type="button" class="operator-pill" data-akt="byt-operator">${e}</button>
    <button type="button" class="ikonknapp" data-akt="oppna-meny" aria-label="Meny">\u2630</button>
  </div>`}function vc(t){return t.inloggad&&t.menyOppen?`<div class="meny-bak" data-akt="stang-meny"></div>
    <aside class="meny-sheet" id="meny-sheet">
      <button type="button" class="pappers" data-akt="hem">Hem</button>
      <button type="button" class="pappers" data-akt="ta-ut">Ta ut</button>
      <button type="button" class="pappers" data-akt="sok">S\xF6k</button>
      <button type="button" class="pappers" data-akt="start-inventering">Inventering</button>
      <button type="button" class="pappers" data-akt="plock-ny">Ny lista</button>
      <button type="button" class="pappers" data-akt="installningar">Inst\xE4llningar</button>
      <button type="button" class="pappers" data-akt="installera">Installera</button>
      <button type="button" class="pappers" data-akt="byt-operator">Operat\xF6r (${t.operator?L(t.operator):"Namn"})</button>
      <button type="button" class="textknapp" data-akt="stang-meny">St\xE4ng</button>
    </aside>`:""}function rr(t){return`<label class="falt sokfalt sokfalt-tyst"><input id="lista-sok" inputmode="search" autocomplete="off" placeholder="S\xF6k ordernummer" value="${L(t.listaSok||"")}"></label>`}function mc(t){if(t.vy!=="inventering")return"";let e=t.inventeringLage?t.invLjud!==!1:t.skannLjud!==!1;return`<div class="skann-dock" id="skann-topp">
    <div class="skann-fack">
      <strong id="fack-id">Fack ${L(t.fack||"\u2014")}</strong>
      <span id="skannade">${t.skannade||0}</span>
    </div>
    <div class="skann-ikoner">
      <button type="button" class="banan-knapp${t.bananShot?" pa":""}" data-akt="banan" aria-pressed="${t.bananShot?"true":"false"}">Banan</button>
      <button type="button" class="ikonknapp${t.ficklampa?" pa":""}" data-akt="ficklampa" aria-label="Ficklampa" ${t.ficklampaFinns===!1?"disabled":""}>Lampa</button>
      <button type="button" class="ikonknapp" data-akt="vaxla-ljud" aria-label="${e?"Ljud":"Vibration"}">${e?"Ljud":"Tyst"}</button>
      <button type="button" class="ikonknapp" data-akt="visa-manuell" aria-label="Manuell">123</button>
    </div>
  </div>`}function yc(t){if(t.vy==="hem")return"";if(!t.inloggad&&t.vy!=="inventering")return"";return`<div class="docka" id="docka">${mc(t)}${kc(t)}</div>`}function bc(t){let e=t.klaraKvar||0,n=t.vy==="inventering"?"skanna":t.vy==="klar"||t.vy==="plock"||t.vy==="plockorder"?"klar":t.vy==="hela"?"hela":t.vy==="fackvy"?"fack":t.vy==="hem"?"hem":"";if(!t.inloggad)return`<nav class="botten botten-utloggad" id="bottenmeny">
    <button type="button" class="navknapp nav-skanna${n==="skanna"?" vald avsluta":""}" data-akt="inventering">${n==="skanna"?"Avsluta":"Scanna"}</button>
    <button type="button" class="navknapp${n==="hem"?" vald":""}" data-akt="hem">Hem</button>
  </nav>`;return`<nav class="botten" id="bottenmeny">
    <button type="button" class="navknapp nav-skanna${n==="skanna"?" vald avsluta":""}" data-akt="inventering">${n==="skanna"?"Avsluta":"Scanna"}</button>
    <button type="button" class="navknapp${n==="klar"?" vald":""}" data-akt="nav-klar">Klar <span class="nav-badge" id="klar-badge">${e}</span></button>
    <button type="button" class="navknapp${n==="hela"?" vald":""}" data-akt="nav-hela">Hela</button>
    <button type="button" class="navknapp${n==="fack"?" vald":""}" data-akt="nav-fack">Fack</button>
    <button type="button" class="navknapp${n==="hem"?" vald":""}" data-akt="hem">Hem</button>
  </nav>`}function Vt(t,e){return`<div class="topp">${e?`<button type="button" class="tillbaka" data-akt="${e}">Tillbaka</button>`:"<span></span>"}</div><h1>${L(t)}</h1>`}function ft(t,e,n,r){return`<button type="button" class="${n}" data-akt="${t}"${r||""}>${e}</button>`}function wc(t){let e=t.slice(0,8),n=t.slice(8,11),r=`<div class="slottrad" id="siffror" data-order="${L(t)}" data-id="${L(xt(e,n)||"")}">`;for(let a=0;a<8;a+=1)r+=`<span class="slot${e[a]?"":" tom"}">${L(e[a]||"")}</span>`,a===3&&(r+='<span class="grupp-gap"></span>');r+='<span class="bind">-</span>';for(let a=0;a<3;a+=1)r+=`<span class="slot pos${a===2?" liten":""}${n[a]?"":" tom"}">${L(n[a]||"")}</span>`;return r+="</div>",r}function ar(){let t=["123","456","789"],e='<div class="knappsats">';for(let n of t)for(let r of n)e+=`<button type="button" class="tangent" data-akt="siffra" data-siffra="${r}">${r}</button>`;return e+='<button type="button" class="tangent" data-akt="radera">Sudda</button>',e+='<button type="button" class="tangent" data-akt="siffra" data-siffra="0">0</button>',e+="<span></span></div>",e}function $c(t){if(typeof t=="string"||!t||typeof t!="object")return`<p class="bitrad"><span class="bitmatt">-${L(t)}</span></p>`;let e=Vn(t.beskrivning),n=wa(t);if(!e)return`<p class="bitrad"><span class="bitmatt">${L(n)}</span></p>`;let r=n.startsWith(`${e} `)?n.slice(e.length+1):n;return`<p class="bitrad"><span class="bitkod ${e==="BP"?"bp":e==="BS"?"bs":"ovr"}">${L(e)}</span><span class="bitmatt">${L(r)}</span></p>`}function on(t,e,n){let r=String(t)==="Banan",a=r||String(t).length>6?" lang":"",s=(n&&n.length?n:e||[]).map($c).join("");return`<div class="fackblock${r?" banan":""}"><div class="fack-tal"><span class="fack-etikett">${r?"Plats":"Fack"}</span><span class="fack-siffra${a}">${L(t)}</span></div><div class="bitlista">${s}</div></div>`}function xc(t){if(!t||!t.harVask)return"";if(t.endastVask)return'<div class="vask-band endast-vask"><strong>Endast vask</strong><span>Endast vask \xB7 h\xE4mtas vid vask</span></div>';let e=(t.vaskPos||[]).map(a=>`Pos ${L(a)}`).join(", "),n=(t.positioner||[]).filter(a=>a.vask&&a.iFack),r=n.length?` \xB7 ${n.map(a=>`Pos ${L(a.pos)} i fack ${L((a.fack||[]).join(", "))}`).join(", ")}`:"";return`<div class="vask-band"><strong>\u26A0 VASK SKA MED</strong><span>${e}: Vask, h\xE4mtas separat${r}</span></div>`}function Sc(t){if(!t||!(t.ladaKort||t.lada))return"";let e=t.lada||t.ladaKort;return`<p class="lada-badge">${L(e)}</p>`}function Ha(t,e){let n=(t.grupper||[]).map(b=>on(b.fack,b.positioner,b.bitar)).join(""),r="";if(t.klass==="delvis"&&t.saknade&&t.saknade.length&&(r=`<div class="saknasblock"><p class="saknas-rubrik">Saknas</p><p class="saknas-pos">${t.saknade.map(b=>`-${L(b.pos)}${b.uttagen?" uttagen":""}`).join("  ")}</p></div>`),t.klass==="ej"){let b=(t.positioner||[]).filter(k=>!k.vask).map(k=>`-${L(k.pos)}`).join("  ");r=`<p class="ej-rubrik">${t.endastVask?"Endast vask (h\xE4mtas vid vask)":t.okand?"Inga positioner p\xE5 listan":"Inte skannade"}</p>${b?`<p class="ej-pos">${b}</p>`:""}`}let a=t.okand&&t.klass==="delvis"?'<p class="okand">Listan har inga positioner. Ok\xE4nt vad som fattas.</p>':"",s=t.harVask?" har-vask":"",l=t.plockad?" plockad":"",c="";t.klass==="klar"&&t.plockad?(c="",e&&e.angraOrder===t.ordernr?c+=`<div class="bekrafta-rad"><button type="button" class="prim" data-akt="angra-ja" data-ordernr="${L(t.ordernr)}">Bekr\xE4fta \xE5ngra</button><button type="button" class="pappers" data-akt="angra-nej">Avbryt</button></div>`:c+=`<button type="button" class="pappers angra" data-akt="angra" data-ordernr="${L(t.ordernr)}">\xC5ngra</button>`):t.klass==="klar"&&(e&&e.operatorFraga===t.ordernr?c=`<label class="falt">Namn eller initialer<input id="operator-namn" maxlength="40" value="${L(e.operatorUtkast||"")}"></label><button type="button" class="prim" data-akt="spara-operator" data-ordernr="${L(t.ordernr)}">Spara namn</button>`:e&&e.bekraftaOrder===t.ordernr&&t.endastVask?c=`<div class="bekrafta-rad vask-bekrafta" id="vask-bekrafta"><p>\xC4r vasken klar och h\xE4mtad?</p><button type="button" class="prim" data-akt="plocka-ja" data-ordernr="${L(t.ordernr)}">Ja, markera plockad</button><button type="button" class="pappers" data-akt="plocka-nej">Avbryt</button></div>`:e&&e.bekraftaOrder===t.ordernr?c=`<div class="bekrafta-rad"><button type="button" class="prim" data-akt="plocka-ja" data-ordernr="${L(t.ordernr)}">BEKR\xC4FTA PLOCKAD</button><button type="button" class="pappers" data-akt="plocka-nej">Avbryt</button></div>`:c=`<button type="button" class="prim plockad-knapp" data-akt="plocka" data-ordernr="${L(t.ordernr)}">PLOCKAD</button>`);let d=Na(t),g=t.typText?`<p class="typ-badge">${L(t.typText)}</p>`:"";let chips=(t.grupper||[]).map(b=>`<span class="order-chip">${String(b.fack)==="Banan"?"Banan":"Fack "+L(b.fack)} \xB7 ${(b.positioner||[]).map(p=>"-"+L(p)).join(", ")}</span>`).join("");return`<article class="order${s}${l}${e&&e.vy==="klar"&&t.klass==="klar"&&!t.plockad?" order-oppna":""}" data-ordernr="${L(t.ordernr)}"${e&&e.vy==="klar"&&t.klass==="klar"&&!t.plockad?` data-akt="oppna-plockorder"`:""} data-klass="${L(t.klass)}" data-plockad="${t.plockad?"ja":"nej"}" data-status="${L(d)}" data-vask="${t.harVask?"ja":"nej"}" data-sammanfattning="${L(t.sammanfattning)}"><h2>${L(t.ordernr)}</h2>${t.plockad?`<p class="status-badge status-plockad">\u2713 Plockad</p>`:t.harVask?`<span class="vask-pill">Inkl. vask</span>`:""}${e&&e.vy==="klar"&&!t.plockad?`<span class="order-pil" aria-hidden="true">\u203A</span>`:""}<div class="order-meta">${chips}</div>${g}${c&&t.plockad?c:""}${t.klass!=="klar"||e&&e.vy!=="klar"?Sc(t)+xc(t)+n+r+a:""}${c&&!t.plockad&&!(e&&e.vy==="klar")?c:""}</article>`}function Tc(t){if(!t)return"";let e=t.harVask?'<span class="vask-pill">\u26A0 VASK</span>':"",n=t.typText?`<span class="typ-pill">${L(t.typText)}</span>`:"";return`<div class="klar-banner" id="klar-banner">
    <button type="button" class="klar-yta" data-akt="nav-klar">
      <span class="klar-rubrik">${L(za(t))}</span>
      ${n}
      ${e}
    </button>
  </div>`}function Ac(t){let e=t.senasteScan,n=Ua(e);if(!n)return"";let r=e.angra?'<button type="button" class="senaste-angra" data-akt="angra-scan">\xC5ngra</button>':"";return`<div class="senaste-scan skann-toast visa${e.blek?" blek":""}${e.ut?" ut":""}" id="senaste-scan"><span>${L(n)}</span>${r}</div>`}function pickrInloggad(){return typeof window.PickrInloggad==="function"?window.PickrInloggad():!1}function pickrAnvandare(){return typeof window.PickrAnvandare==="function"?window.PickrAnvandare():null}function Cc(t){let s=pickrAnvandare();let html=`<section class="skarm hem-skarm" id="hem-skarm"><div class="hem-topp"><h1>Pickr</h1><div class="hem-topp-hoger">`;if(s){html+=gc(t);let roll=s.roll==="admin"?"Admin":"Anv\xE4ndare";html+=`<button type="button" class="operator-pill hem-anvandare" data-akt="byt-operator">${L(s.namn||"")} \xB7 ${roll}</button><button type="button" class="ikonknapp" data-akt="oppna-meny" aria-label="Meny">\u2630</button>`}html+=`</div></div><button type="button" class="hem-hero" data-akt="inventering"><span class="hem-hero-ikon" aria-hidden="true"><svg viewBox="0 0 24 24" width="26" height="26"><path fill="none" stroke="#04210f" stroke-width="2" d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.2" fill="none" stroke="#04210f" stroke-width="2"/></svg></span><strong>Scanna</strong><span>Skanna fack &amp; skivor</span><span class="hem-hero-pil" aria-hidden="true">\u203A</span></button>`;if(!s){html+=`<button type="button" class="hem-login-kort" data-auth="login-oppna"><strong>Logga in</strong><span>6-siffrig kod</span></button><button type="button" class="hem-install" data-akt="installningar">Inst\xE4llningar</button>`}else{let klara=t.klaraKvar||0;html+=`<div class="hem-rutnat"><button type="button" class="hem-ruta" data-akt="nav-klar"><span class="hem-ruta-ikon" aria-hidden="true">\u2713</span><strong>Klar \xB7 ${klara} st</strong><span>Redo att plocka</span><span class="hem-antal">${klara}</span></button><button type="button" class="hem-ruta" data-akt="start-inventering"><span class="hem-ruta-ikon" aria-hidden="true">\u25A1</span><strong>Inventering</strong><span>R\xE4kna fack</span></button><button type="button" class="hem-ruta" data-akt="plock"><span class="hem-ruta-ikon" aria-hidden="true">\u2630</span><strong>Plocklista</strong><span>Dagens lista</span></button><button type="button" class="hem-ruta" data-akt="sok"><span class="hem-ruta-ikon" aria-hidden="true">\u2315</span><strong>S\xF6k</strong><span>Hitta en order</span></button></div><div class="hem-bottenrad${s.roll==="admin"?"":" tva"}"><button type="button" data-akt="ta-ut">Ta ut</button>${s.roll==="admin"?`<button type="button" data-auth="admin">Admin</button>`:""}<button type="button" data-akt="installningar">Inst\xE4llningar</button></div><div class="hem-konto" id="hem-konto"><button type="button" class="hem-logga-ut" data-auth="byt-person">Logga ut</button></div>`}return html+`</section>`}function Ic(t){let e=t.visaManuell?'<div class="manuell-sheet" id="manuell-sheet"><input id="manuell-kod" inputmode="text" autocomplete="off" autocapitalize="characters" placeholder="801, Banan eller 7044581"><button type="button" class="prim" data-akt="manuell-skicka">Anv\xE4nd</button><button type="button" class="textknapp" data-akt="visa-manuell">St\xE4ng</button></div>':"",n=t.kameraFel||t.varning||(t.bananShot?"Skanna skivan till Banan":t.fack?"":"Skanna fackets streckkod"),r=t.redanNotis?"":Ac(t);return`<section class="skarm skann-skarm${r?" har-senaste":""}${t.inventeringLage?" har-inv":""}${t.bananShot?" har-banan":""}">
    ${t.inventeringLage?`<div class="inv-slim" id="inv-bar"><span>INVENTERING P\xC5G\xC5R</span><span id="inv-raknare">${L(t.invRaknare||"")}</span></div>`:Tc(t.klarBanner)}${t.fack&&!t.bananShot?`<p class="aktiv-fack-pill" id="aktiv-fack-pill">Aktivt fack ${L(t.fack)} \xB7 ${t.fackSkannade||0} skannade</p>`:""}
    <div class="siktruta${t.sikte==="ok"?" traff":""}${t.sikte==="fel"?" fel":""}" id="siktruta" aria-hidden="true"></div>
    ${t.zoomFinns?`<div class="zoom-pill" id="zoom-pill" role="group" aria-label="Zoom"><button type="button" data-akt="zoom" data-zoom="1"${Number(t.zoomNiva)===1?' class="vald"':""}>1x</button><button type="button" data-akt="zoom" data-zoom="1.5"${Math.abs(Number(t.zoomNiva)-1.5)<0.05?' class="vald"':""}>1,5x</button><button type="button" data-akt="zoom" data-zoom="2"${Number(t.zoomNiva)===2?' class="vald"':""}>2x</button></div>`:""}
    ${t.redanNotis?`<p class="redan-notis" id="redan-notis">${L(t.redanNotis)} redan skannad</p>`:""}
    ${n?`<p class="skann-hint" id="skann-varning">${L(n)}</p>`:""}
    ${r}
    ${e}
  </section>`}function Fc(t){let e=(t.hanteraSen||[]).map((n,r)=>`<button type="button" class="traff" data-akt="oppna-hantera" data-index="${r}"><strong>${L(n.kod)}</strong><span>${L(n.orsak==="annat-fack"?`Ligger i fack ${n.fack}`:n.orsak==="inget-fack"?"Inget fack":"Ok\xE4nd kod")}</span></button>`).join("");return`<section class="skarm">${Vt("Hantera sen","inventering")}<p class="led">Ok\xE4nda koder. \xD6ppna en och skriv numret fr\xE5n etiketten.</p>${e||"<p>Inget att hantera.</p>"}</section>`}function Ec(t){let e=xt(t.inmatning.slice(0,8),t.inmatning.slice(8));return`<section class="skarm larm">
    <div class="larm-blink"><h1>Os\xE4ker avl\xE4sning</h1><p>Numret sparades inte. Skriv det som st\xE5r p\xE5 etiketten.</p><p class="serie">Serie <strong id="serienr">${L(t.valdKod)}</strong></p></div>
    <div class="larm-kort">
      ${wc(t.inmatning)}
      ${ft("spara-manuellt",e?`Spara ${L(nr(e.slice(0,8),e.slice(9)))}`:"Spara","prim",e?"":" disabled")}
      ${ar()}
      ${ft("hantera","Tillbaka till listan","textknapp")}
    </div>
  </section>`}function Pc(t){let e=t.invSumma||{},n=(e.klaraOrdrar||[]).map(r=>`<article class="order${r.harVask?" har-vask":""}" data-ordernr="${L(r.ordernr)}"><h2>${L(er(r.ordernr))}</h2>${(r.grupper||[]).map(a=>on(a.fack,a.positioner,a.bitar)).join("")}${r.harVask?'<p class="vask-band"><strong>\u26A0 VASK</strong></p>':""}</article>`).join("");return`<section class="skarm" id="inv-klar">
    <h1>Inventering klar</h1>
    <p class="summa" id="inv-summa">${L(e.text||"")}</p>
    <p class="led" id="inv-sparade">${e.sparade||0} sparade till n\xE4sta plocklista</p>
    <div id="inv-klara">${n||'<p class="led">Inga nya klara ordrar.</p>'}</div>
    ${ft("nav-klar","\xD6ppna Klar-listan","prim")}
  </section>`}function Mc(t){if(!t.plock||!t.plock.antal)return`<section class="skarm"><h1>Klar</h1><p class="led">Ingen lista. Tryck Ny lista och v\xE4lj PDF:en.</p>${ft("plock-ny","Ny lista","prim")}</section>`;let e=t.lager||[],n=(t.plock.ordrar||[]).filter(c=>c.klass==="klar"),r=Va(n),a=t.ladaFilter||"alla",s=tr(n,e,{fraga:t.listaSok,lada:a}),l=["alla",...Qn].filter(c=>c==="alla"||r[c]).map(c=>{let d=c==="alla"?"Alla":c,g=r[c]||0;return`<button type="button" class="filterknapp${a===c?" vald":""}" data-akt="lada-filter" data-lada="${c}">${d}<span class="antal">${g}</span></button>`}).join("");return`<section class="skarm"><h1>Klar</h1>
    <p class="summa" id="plock-summa">${L(t.raknare||"")}</p>
    ${rr(t)}
    <div class="filter" id="lada-filter">${l}</div>
    <div id="plock-lista">${s.length?s.map(c=>Ha(c,t)).join(""):'<p class="led">Inga ordrar i det h\xE4r urvalet.</p>'}</div>
  </section>`}function Bc(t){if(!t.plock||!t.plock.antal)return`<section class="skarm"><h1>Hela listan</h1><p class="led">Ingen lista. Tryck Ny lista.</p>${ft("plock-ny","Ny lista","prim")}</section>`;let e=t.helaFilter||"alla",n=tr(t.plock.ordrar,t.lager||[],{fraga:t.listaSok,filter:e}),r=(a,s)=>`<button type="button" class="chip${e===a?" vald":""}" data-akt="hela-filter" data-filter="${a}">${s}</button>`;return`<section class="skarm"><h1>Hela listan</h1>
    ${rr(t)}
    <div class="chiprad">${r("alla","Alla")}${r("klar","Klar")}${r("delvis","Delvis")}${r("vantar","V\xE4ntar")}${r("plockade","Plockade")}</div>
    <div id="plock-lista">${n.length?n.map(a=>Ha(a,t)).join(""):'<p class="led">Ingen order matchar.</p>'}</div>
  </section>`}function Lc(t){let e=t.fackGrupper||[],n=(t.listaSok||"").trim(),a=e.filter(s=>!n||s.fack===n||s.skivor.some(l=>l.serienr===n||l.ordernr.endsWith(n)||l.ordernr===n)).map(s=>{let c=t.oppetFack===s.fack?`<ul class="fack-skivor">${s.skivor.map(g=>`<li><strong>${L(g.id)}</strong><span>${L(g.serienr)}${g.beskrivning?` \xB7 ${L(g.beskrivning)}`:""} \xB7 ${L(g.lage)}</span></li>`).join("")}</ul>`:"",d=s.fack==="Banan";return`<button type="button" class="fackrad${d?" banan":""}" data-akt="oppna-fack" data-fack="${L(s.fack)}"><span class="fack-siffra${d?" lang":""}">${L(d?"Banan":s.fack)}</span><span>${d?"Plats \xB7 ":""}${s.antal} ${s.antal===1?"skiva":"skivor"}</span></button>${c}`}).join("");return`<section class="skarm"><h1>Fack</h1>
    ${rr(t)}
    <div id="fack-lista">${a||'<p class="led">Inga skivor i fack.</p>'}</div>
  </section>`}function Oc(t){return`<section class="skarm">${Vt("Installera Pickr","hem")}
    <p class="led">Visa QR-koden. N\xE4sta telefon skannar den och \xF6ppnar Pickr. Adressen till kalkylbladet f\xF6ljer med.</p>
    <div id="qr" class="qr" aria-label="QR-kod till appen"></div>
    <p class="led" id="app-url">${L(t.appUrl||"")}</p>
    ${t.kanInstallera?ft("installera-nu","Installera app","prim"):""}
    <div class="ios-guide">
      <p class="saknas-rubrik">iPhone</p>
      <p>1. Tryck p\xE5 Dela-knappen.</p>
      <p>2. V\xE4lj L\xE4gg till p\xE5 hemsk\xE4rmen.</p>
    </div>
    <div class="ios-guide">
      <p class="saknas-rubrik">Android</p>
      <p>Tryck Installera app om knappen syns. Annars: menyn i Chrome, sedan Installera app eller L\xE4gg till p\xE5 startsk\xE4rmen.</p>
    </div>
  </section>`}function jc(t){return`<section class="skarm">${Vt("Vem plockar","hem")}
    <label class="falt">Namn eller initialer<input id="operator-namn" maxlength="40" value="${L(t.operatorUtkast||t.operator||"")}"></label>
    ${ft("spara-operator","Spara","prim")}
  </section>`}function Ga(){return`<section class="skarm">${Vt("Ny plocklista","plock")}
    <p class="led">Klistra in text, eller skicka PDF:en du fick. CSV och Excel g\xE5r ocks\xE5. Varje rad ska ha ordernr-pos och serienummer.</p>
    <textarea id="plocktext" placeholder="50162205-10 BS104928"></textarea>
    ${ft("plock-las","L\xE4s texten","prim")}
    ${ft("plock-fil","PDF, CSV eller Excel","pappers")}
    ${ft("plock-bild","Foto av listan","pappers")}
  </section>`}function _c(t){let e=t.forhands;if(!e)return Ga();let n=e.meta||{},r=[n.plocklistenummer?`Plocklista ${n.plocklistenummer}`:"",n.leveransdatum?`Leverans ${n.leveransdatum}`:""].filter(Boolean).join(" \xB7 "),a=(e.rader||[]).slice(0,80).map(l=>`<li>${L(l.id)}${l.serienr?` \xB7 ${L(l.serienr)}`:""}${l.vask==="Ja"?" \xB7 Vask":""}${l.ladaKort?` \xB7 ${L(l.ladaKort)}`:""}</li>`).join(""),s=(e.varningar||[]).map(l=>`<li>${L(l)}</li>`).join("");return`<section class="skarm">${Vt("S\xE5 l\xE4stes listan","plock-ny")}
    <p class="led">${e.rader.length} rader, varav ${e.ofullstandiga||0} utan position.</p>
    ${r?`<p class="led">${L(r)}</p>`:""}
    ${s?`<ul class="varningar">${s}</ul>`:""}
    <ol class="forhands">${a}</ol>
    ${e.rader.length>80?`<p>och ${e.rader.length-80} till</p>`:""}
    ${ft("plock-anvand","Anv\xE4nd listan","prim",e.ok?"":" disabled")}
  </section>`}function Za(t){return`<section class="skarm taut-vy">
    <div class="topp taut-topp"><button type="button" class="tillbaka" data-akt="hem">Tillbaka</button><h1>Ta ut</h1></div>
    <input id="taut-kil" class="kil synlig" autocomplete="off" placeholder="Serie eller 50162205-10">
    ${ar()}
    ${ft("taut-visa","Visa i fack","prim",t.inmatning.length===8||t.inmatning.length>=10?"":" disabled")}
    ${t.fel?`<p class="fel">${L(t.fel)}</p>`:""}
    ${(t.tautTraffar||[]).map((e,n)=>`<button type="button" class="traff" data-akt="taut-val" data-index="${n}"><span class="fack-siffra liten">${L(e.fack)}</span><span>${L(e.id)} \xB7 ${L(e.serienr)}</span></button>`).join("")}
  </section>`}function Dc(t){let e=t.tautVal;return e?`<section class="skarm">${Vt("Ta ut","ta-ut")}<h1>${L(nr(e.ordernr,e.pos))}</h1>${on(e.fack,[e.pos])}<p class="led">Serienummer ${L(e.serienr)}</p>${ft("taut-ja","Ta ut","mork")}${ft("ta-ut","Avbryt","textknapp")}</section>`:Za(t)}function Rc(t){let e=t.sokTraffar,n=Array.isArray(e)?e.map(r=>`<article class="order"><h2>${L(nr(r.ordernr,r.pos))}</h2>${on(r.fack,[r.pos||""])}<p>${L(r.status)}${r.flagga?` \xB7 ${L(r.flagga)}`:""}</p><p class="led">${L(r.serienr)}</p></article>`).join(""):"";return`<section class="skarm">${Vt("S\xF6k","hem")}<p class="led">Fyra sista siffrorna eller hela ordernumret.</p>
    <div class="slottrad" id="sok-siffror">${t.inmatning}</div>
    ${ar()}
    ${ft("sok-kor","S\xF6k","prim",t.inmatning.length===4||t.inmatning.length===8?"":" disabled")}
    ${e&&!n?"<p>Ingen tr\xE4ff.</p>":n}
  </section>`}function Nc(t){let e=pickrAnvandare(),n=!!(e&&e.roll==="admin");return`<section class="skarm">${Vt("Inst\xE4llningar","hem")}
    ${n?`<details class="install-avancerat"><summary>Avancerat (server)</summary>
    <label class="falt">Webbappens adress<textarea id="script-url">${L(t.scriptUrl||"")}</textarea></label>
    ${ft("spara-url","Spara adressen","prim")}
    ${ft("testa-url","Testa koppling","pappers")}
    </details>`:""}
    <p id="installningar-svar">${L(t.installSvar||"")}</p>
  </section>`}function plockorderBitar(order){let bitar=[];for(let g of order&&order.grupper||[]){let fack=g.fack,lista=g.bitar&&g.bitar.length?g.bitar:(g.positioner||[]).map(p=>({pos:p}));lista.forEach((bit,i)=>{let pos=bit&&bit.pos||"",id=bit&&(bit.id||bit.serienr)||"";bitar.push({fack:fack,pos:pos,nyckel:String(fack)+"|"+String(pos||i)+"|"+String(id||i),bit:bit})})}return bitar}function plockorderAllaBockade(t,bitar){if(!bitar.length)return!0;let b=t.plockBockade||{};return bitar.every(p=>!!b[p.nyckel])}function plockKryssHtml(checked){return`<span class="plock-kryss${checked?" checked":""}" aria-hidden="true"><svg class="plock-bock-svg" viewBox="0 0 24 24"><path class="plock-bock-streck" d="M5 12.5 10 17.5 19 7"/></svg><span class="plock-kryss-tecken">${checked?"\u2713":""}</span></span>`}
function plockKvarText(kvar){return kvar>0?`Plockad (${kvar} skiva kvar)`:"Plockad"}
function plockorderVy(t){if(t.plockKlarNotis)return`<section class="skarm plockorder-klar" id="plockorder-klar"><p class="plock-klar-banner" id="plock-klar-banner">Order ${L(t.plockKlarNotis)} plockad \u2713</p><button type="button" class="prim" data-akt="plockorder-tillbaka">Tillbaka till Klar</button></section>`;let order=(t.plock&&t.plock.ordrar||[]).find(o=>o.ordernr===t.aktivOrdernr);if(!order)return`<section class="skarm"><div class="topp"><button type="button" class="tillbaka" data-akt="klar">\u2190 Tillbaka</button></div><h1>Plocka</h1><p class="led">Ordern finns inte kvar i Klar.</p></section>`;let bitar=plockorderBitar(order),bockade=bitar.filter(p=>t.plockBockade&&t.plockBockade[p.nyckel]).length,alla=plockorderAllaBockade(t,bitar),kvar=Math.max(0,bitar.length-bockade),andel=bitar.length?Math.round(bockade/bitar.length*100):0,grupperHtml=(order.grupper||[]).map(g=>{let fack=g.fack,rubrik=String(fack)==="Banan"?"Banan":"Fack "+fack,rader=bitar.filter(p=>p.fack===fack).map(p=>{let checked=!!(t.plockBockade&&t.plockBockade[p.nyckel]),etikett=(String(fack)==="Banan"?"Banan":"Fack "+fack)+" \xB7 "+(p.pos?"-"+p.pos:"1 skiva");return`<button type="button" class="plock-rad${checked?" bockad":""}" data-akt="plock-bocka" data-nyckel="${L(p.nyckel)}" aria-pressed="${checked?"true":"false"}">${plockKryssHtml(checked)}<span class="plock-rad-text">${L(etikett)}</span></button>`}).join("");return`<div class="plock-fackgrupp"><p class="plock-fackrubrik">${L(rubrik)}</p>${rader}</div>`}).join("");let bekrafta=t.plockBekrafta?`<div class="bekrafta-rad" id="plock-bekrafta"><div class="plock-svep" id="plock-svep"><span class="plock-svep-etikett">Dra f\xF6r att bekr\xE4fta \u2192</span><button type="button" class="plock-svep-tumme" id="plock-svep-tumme" aria-label="Dra f\xf6r att bekr\xe4fta">\u2192</button></div><button type="button" class="pappers" data-akt="plockorder-nej">Avbryt</button></div>`:`<button type="button" class="prim plockad-knapp" data-akt="plockorder-plocka"${alla?"":" disabled"}>${plockKvarText(kvar)}</button>`;return`<section class="skarm plockorder-skarm" id="plockorder"><div class="plock-topp"><button type="button" class="tillbaka" data-akt="klar">\u2190 Klar</button><p class="plock-ordernr" id="plock-ordernr">${L(order.ordernr)}</p><p class="plock-raknare plock-progress-pill" id="plock-bock-raknare">${bockade} / ${bitar.length}</p></div><div class="plock-progress" id="plock-progress" aria-hidden="true"><span style="transform:scaleX(${andel/100})"></span></div>${order.harVask?'<p class="plock-vask" id="plock-vask">Inkl. vask</p>':""}${grupperHtml||'<p class="led">Inga bitar i fack.</p>'}<div class="plock-botten">${bekrafta}</div></section>`}function qa(t){let e;return t.upptagen?e=`<section class="skarm"><p class="vantar-rubrik">${L(t.upptagenText||"V\xE4ntar\u2026")}</p></section>`:t.vy==="inventering"?e=Ic(t):t.vy==="inventering-klar"?e=Pc(t):t.vy==="hantera"?e=Fc(t):t.vy==="manuell"?e=Ec(t):t.vy==="plockorder"?e=plockorderVy(t):t.vy==="plock"||t.vy==="klar"?e=Mc(t):t.vy==="hela"?e=Bc(t):t.vy==="fackvy"?e=Lc(t):t.vy==="plock-in"?e=Ga():t.vy==="plock-forhands"?e=_c(t):t.vy==="taut"?e=Za(t):t.vy==="taut-bekrafta"?e=Dc(t):t.vy==="sok"?e=Rc(t):t.vy==="installningar"?e=Nc(t):t.vy==="installera"?e=Oc(t):t.vy==="operator"?e=jc(t):e=Cc(t),e+vc(t)+yc(t)+bc(t)+zcSynk(t)}var Xa="fack-ko-v1";function Ja(t,e){let n=[];try{let b=JSON.parse(t.getItem(Xa)||"[]");Array.isArray(b)&&(n=b)}catch{n=[]}let r=0,a=!1,s=0;function l(){t.setItem(Xa,JSON.stringify(n))}function c(b){clearTimeout(r),r=setTimeout(()=>{g()},b)}function d(b){n.push(b),l(),c(350)}async function g(){let b=e();if(!b)return{ok:!0,lokal:!0};if(typeof navigator<"u"&&navigator.onLine===!1)return{ok:!1,offline:!0};if(!n.length||a)return{ok:!0};a=!0;let y=n.splice(0,25);l();try{let k=y.filter(I=>I.typ==="angraScan");for(let I of k){let _=await b.anropa({action:"angraScan",serienr:I.serienr,typ:I.scanTyp,fran:I.fran});if(!_||!_.ok)throw new Error("Kunde inte \xE5ngra skanningen.")}let E=y.filter(I=>I.typ==="inventering");for(let I of E){let _=await b.anropa({action:"sparaInventering",besokta:I.besokta,rader:I.rader});if(!_||!_.ok)throw new Error("Kunde inte spara inventeringen.")}let R=y.filter(I=>I.typ==="in").map(I=>I.rad),U=y.filter(I=>I.typ==="mappning").map(I=>I.rad),z=y.filter(I=>I.typ==="saknas");if(R.length){let I=await b.anropa({action:"laggInBatch",rader:R});if(!I||!I.ok)throw new Error(I&&I.message||"Kunde inte spara bunten.")}if(U.length){let I=await b.anropa({action:"sparaMappning",rader:U});if(!I||!I.ok)throw new Error("Kunde inte spara mappningen.")}for(let I of z){let _=await b.anropa({action:"flaggaSaknas",fack:I.fack,sedda:I.sedda});if(!_||!_.ok)throw new Error("Kunde inte markera saknade.")}for(let I of y.filter(_=>_.typ==="plocka"||_.typ==="angra")){let _=await b.anropa({action:I.typ==="plocka"?"plockaOrder":"angraPlock",ordernr:I.ordernr,operator:I.operator,nu:I.nu,iso:I.iso,plocklistenr:I.plocklistenr});if(!_||!_.ok)throw new Error(_&&_.message||"Kunde inte spara plocket.")}return s=0,a=!1,n.length&&c(150),{ok:!0}}catch{return n=y.concat(n),l(),s+=1,a=!1,c(Math.min(2e4,400*2**s)),{ok:!1}}}return typeof window<"u"&&(window.addEventListener("online",()=>c(200)),window.setInterval(()=>{n.length&&g()},8e3),document.addEventListener("visibilitychange",()=>{document.visibilityState==="hidden"&&g()})),{lagg:d,flush:g,langd:()=>n.length,ko:()=>n.slice(),behall(b){n=n.filter(b),l()}}}var ln=[["Aztec","M"],["Codabar","L"],["Code39","L"],["Code93","L"],["Code128","L"],["DataBar","L"],["DataBarExpanded","L"],["DataMatrix","M"],["EAN-8","L"],["EAN-13","L"],["ITF","L"],["MaxiCode","M"],["PDF417","M"],["QRCode","M"],["UPC-A","L"],["UPC-E","L"],["MicroQRCode","M"],["rMQRCode","M"],["DXFilmEdge","L"],["DataBarLimited","L"]],Fe=ln.map(([t])=>t),Qa=Fe.filter((t,e)=>ln[e][1]==="L"),ti=Fe.filter((t,e)=>ln[e][1]==="M");function or(t){switch(t){case"Linear-Codes":return Qa.reduce((e,n)=>e|or(n),0);case"Matrix-Codes":return ti.reduce((e,n)=>e|or(n),0);case"Any":return(1<<ln.length)-1;case"None":return 0;default:return 1<<Fe.indexOf(t)}}function Uc(t){if(t===0)return"None";let e=31-Math.clz32(t);return Fe[e]}function Kc(t){return t.reduce((e,n)=>e|or(n),0)}var ei=["LocalAverage","GlobalHistogram","FixedThreshold","BoolCast"];function zc(t){return ei.indexOf(t)}var sr=["Unknown","ASCII","ISO8859_1","ISO8859_2","ISO8859_3","ISO8859_4","ISO8859_5","ISO8859_6","ISO8859_7","ISO8859_8","ISO8859_9","ISO8859_10","ISO8859_11","ISO8859_13","ISO8859_14","ISO8859_15","ISO8859_16","Cp437","Cp1250","Cp1251","Cp1252","Cp1256","Shift_JIS","Big5","GB2312","GB18030","EUC_JP","EUC_KR","UTF16BE","UTF16BE","UTF8","UTF16LE","UTF32BE","UTF32LE","BINARY"];function Vc(t){return t==="UnicodeBig"?sr.indexOf("UTF16BE"):sr.indexOf(t)}var ni=["Text","Binary","Mixed","GS1","ISO15434","UnknownECI"];function Wc(t){return ni[t]}var ri=["Ignore","Read","Require"];function Hc(t){return ri.indexOf(t)}var ai=["Plain","ECI","HRI","Hex","Escaped"];function Gc(t){return ai.indexOf(t)}var sn={formats:[],tryHarder:!0,tryRotate:!0,tryInvert:!0,tryDownscale:!0,tryDenoise:!1,binarizer:"LocalAverage",isPure:!1,downscaleFactor:3,downscaleThreshold:500,minLineCount:2,maxNumberOfSymbols:255,tryCode39ExtendedMode:!0,returnErrors:!1,eanAddOnSymbol:"Ignore",textMode:"HRI",characterSet:"Unknown"};function Ya(t){return{...t,formats:Kc(t.formats),binarizer:zc(t.binarizer),eanAddOnSymbol:Hc(t.eanAddOnSymbol),textMode:Gc(t.textMode),characterSet:Vc(t.characterSet)}}function Zc(t){return{...t,format:Uc(t.format),contentType:Wc(t.contentType),eccLevel:t.ecLevel}}var qc={format:"QRCode",readerInit:!1,forceSquareDataMatrix:!1,ecLevel:"",scale:0,sizeHint:0,rotate:0,withHRT:!1,withQuietZones:!0,options:""};var Xc={locateFile:(t,e)=>{let n=t.match(/_(.+?)\.wasm$/);return n?`https://fastly.jsdelivr.net/npm/zxing-wasm@2.2.1/dist/${n[1]}/${t}`:e+t}},ir=new WeakMap;function Jc(t,e){return Object.is(t,e)||Object.keys(t).length===Object.keys(e).length&&Object.keys(t).every(n=>Object.hasOwn(e,n)&&t[n]===e[n])}function lr(t,{overrides:e,equalityFn:n=Jc,fireImmediately:r=!1}={}){var a;let[s,l]=(a=ir.get(t))!=null?a:[Xc],c=e??s,d;if(r){if(l&&(d=n(s,c)))return l;let g=t({...c});return ir.set(t,[c,g]),g}(d??n(s,c))||ir.set(t,[c])}async function ii(t,e,n=sn){let r={...sn,...n},a=await lr(t,{fireImmediately:!0}),s,l;if("width"in e&&"height"in e&&"data"in e){let{data:d,data:{byteLength:g},width:b,height:y}=e;l=a._malloc(g),a.HEAPU8.set(d,l),s=a.readBarcodesFromPixmap(l,b,y,Ya(r))}else{let d,g;if("buffer"in e)[d,g]=[e.byteLength,e];else if("byteLength"in e)[d,g]=[e.byteLength,new Uint8Array(e)];else if("size"in e)[d,g]=[e.size,new Uint8Array(await e.arrayBuffer())];else throw new TypeError("Invalid input type");l=a._malloc(d),a.HEAPU8.set(g,l),s=a.readBarcodesFromImage(l,d,Ya(r))}a._free(l);let c=[];for(let d=0;d<s.size();++d)c.push(Zc(s.get(d)));return c}var Yc={...sn,formats:[...sn.formats]},Qf={...qc};var oi=async function(t={}){var e,n,r=t,a,s,l=new Promise((o,i)=>{a=o,s=i}),c=typeof window=="object",d=typeof Bun<"u",g=typeof WorkerGlobalScope<"u";typeof process=="object"&&!((n=process.versions)===null||n===void 0)&&n.node&&process.type!="renderer";var b="./this.program",y,k="";function E(o){return r.locateFile?r.locateFile(o,k):k+o}var R,U;if(c||g||d){try{k=new URL(".",y).href}catch{}g&&(U=o=>{var i=new XMLHttpRequest;return i.open("GET",o,!1),i.responseType="arraybuffer",i.send(null),new Uint8Array(i.response)}),R=async o=>{var i=await fetch(o,{credentials:"same-origin"});if(i.ok)return i.arrayBuffer();throw new Error(i.status+" : "+i.url)}}var z=console.log.bind(console),I=console.error.bind(console),_,tt,J=!1,it,rt,S,F,x,T,A,B;function N(){var o=tt.buffer;it=new Int8Array(o),S=new Int16Array(o),r.HEAPU8=rt=new Uint8Array(o),F=new Uint16Array(o),x=new Int32Array(o),T=new Uint32Array(o),A=new Float32Array(o),B=new Float64Array(o)}function Z(){if(r.preRun)for(typeof r.preRun=="function"&&(r.preRun=[r.preRun]);r.preRun.length;)ji(r.preRun.shift());_e(ke)}function at(){st.ya()}function et(){if(r.postRun)for(typeof r.postRun=="function"&&(r.postRun=[r.postRun]);r.postRun.length;)De(r.postRun.shift());_e(ge)}var D=0,X=null;function ot(o){var i;D++,(i=r.monitorRunDependencies)===null||i===void 0||i.call(r,D)}function Ht(o){var i;if(D--,(i=r.monitorRunDependencies)===null||i===void 0||i.call(r,D),D==0&&X){var f=X;X=null,f()}}function re(o){var i;(i=r.onAbort)===null||i===void 0||i.call(r,o),o="Aborted("+o+")",I(o),J=!0,o+=". Build with -sASSERTIONS for more info.";var f=new WebAssembly.RuntimeError(o);throw s(f),f}var It;function gt(){return E("zxing_reader.wasm")}function Gt(o){if(o==It&&_)return new Uint8Array(_);if(U)return U(o);throw"both async and sync fetching of the wasm failed"}async function Zt(o){if(!_)try{var i=await R(o);return new Uint8Array(i)}catch{}return Gt(o)}async function pe(o,i){try{var f=await Zt(o),p=await WebAssembly.instantiate(f,i);return p}catch(h){I(`failed to asynchronously prepare wasm: ${h}`),re(h)}}async function he(o,i,f){if(!o&&typeof WebAssembly.instantiateStreaming=="function")try{var p=fetch(i,{credentials:"same-origin"}),h=await WebAssembly.instantiateStreaming(p,f);return h}catch(v){I(`wasm streaming compile failed: ${v}`),I("falling back to ArrayBuffer instantiation")}return pe(i,f)}function Oe(){return{a:ks}}async function je(){function o(v,$){return st=v.exports,tt=st.xa,N(),Or=st.Ba,Ht(),st}ot();function i(v){return o(v.instance)}var f=Oe();if(r.instantiateWasm)return new Promise((v,$)=>{r.instantiateWasm(f,(w,C)=>{v(o(w))})});It!=null||(It=gt());try{var p=await he(_,It,f),h=i(p);return h}catch(v){return s(v),Promise.reject(v)}}var _e=o=>{for(;o.length>0;)o.shift()(r)},ge=[],De=o=>ge.push(o),ke=[],ji=o=>ke.push(o),W=o=>bs(o),H=()=>ws(),Re=[],Ne=0,_i=o=>{var i=new mn(o);return i.get_caught()||(i.set_caught(!0),Ne--),i.set_rethrown(!1),Re.push(i),xs(o),ms(o)},Ot=0,Di=()=>{V(0,0);var o=Re.pop();$s(o.excPtr),Ot=0};class mn{constructor(i){this.excPtr=i,this.ptr=i-24}set_type(i){T[this.ptr+4>>2]=i}get_type(){return T[this.ptr+4>>2]}set_destructor(i){T[this.ptr+8>>2]=i}get_destructor(){return T[this.ptr+8>>2]}set_caught(i){i=i?1:0,it[this.ptr+12]=i}get_caught(){return it[this.ptr+12]!=0}set_rethrown(i){i=i?1:0,it[this.ptr+13]=i}get_rethrown(){return it[this.ptr+13]!=0}init(i,f){this.set_adjusted_ptr(0),this.set_type(i),this.set_destructor(f)}set_adjusted_ptr(i){T[this.ptr+16>>2]=i}get_adjusted_ptr(){return T[this.ptr+16>>2]}}var Ue=o=>ys(o),yn=o=>{var i=Ot;if(!i)return Ue(0),0;var f=new mn(i);f.set_adjusted_ptr(i);var p=f.get_type();if(!p)return Ue(0),i;for(var h of o){if(h===0||h===p)break;var v=f.ptr+16;if(Ss(h,p,v))return Ue(h),i}return Ue(p),i},Ri=()=>yn([]),Ni=o=>yn([o]),Ui=(o,i)=>yn([o,i]),Ki=()=>{var o=Re.pop();o||re("no exception to throw");var i=o.excPtr;throw o.get_rethrown()||(Re.push(o),o.set_rethrown(!0),o.set_caught(!1),Ne++),Ot=i,Ot},zi=(o,i,f)=>{var p=new mn(o);throw p.init(i,f),Ot=o,Ne++,Ot},Vi=()=>Ne,Wi=o=>{throw Ot||(Ot=o),Ot},Hi=()=>re(""),Ke={},bn=o=>{for(;o.length;){var i=o.pop(),f=o.pop();f(i)}};function ve(o){return this.fromWireType(T[o>>2])}var ae={},qt={},ze={},Gi=class extends Error{constructor(o){super(o),this.name="InternalError"}},Ve=o=>{throw new Gi(o)},Xt=(o,i,f)=>{o.forEach(w=>ze[w]=i);function p(w){var C=f(w);C.length!==o.length&&Ve("Mismatched type converter count");for(var P=0;P<o.length;++P)Mt(o[P],C[P])}var h=new Array(i.length),v=[],$=0;i.forEach((w,C)=>{qt.hasOwnProperty(w)?h[C]=qt[w]:(v.push(w),ae.hasOwnProperty(w)||(ae[w]=[]),ae[w].push(()=>{h[C]=qt[w],++$,$===v.length&&p(h)}))}),v.length===0&&p(h)},Zi=o=>{var i=Ke[o];delete Ke[o];var f=i.rawConstructor,p=i.rawDestructor,h=i.fields,v=h.map($=>$.getterReturnType).concat(h.map($=>$.setterArgumentType));Xt([o],v,$=>{var w={};return h.forEach((C,P)=>{var j=C.fieldName,K=$[P],q=$[P].optional,Y=C.getter,lt=C.getterContext,ht=$[P+h.length],dt=C.setter,kt=C.setterContext;w[j]={read:Dt=>K.fromWireType(Y(lt,Dt)),write:(Dt,wt)=>{var Tt=[];dt(kt,Dt,ht.toWireType(Tt,wt)),bn(Tt)},optional:q}}),[{name:i.name,fromWireType:C=>{var P={};for(var j in w)P[j]=w[j].read(C);return p(C),P},toWireType:(C,P)=>{for(var j in w)if(!(j in P)&&!w[j].optional)throw new TypeError(`Missing field: "${j}"`);var K=f();for(j in w)w[j].write(K,P[j]);return C!==null&&C.push(p,K),K},argPackAdvance:jt,readValueFromPointer:ve,destructorFunction:p}]})},qi=(o,i,f,p,h)=>{},Xi=()=>{for(var o=new Array(256),i=0;i<256;++i)o[i]=String.fromCharCode(i);Ar=o},Ar,mt=o=>{for(var i="",f=o;rt[f];)i+=Ar[rt[f++]];return i},me=class extends Error{constructor(o){super(o),this.name="BindingError"}},nt=o=>{throw new me(o)};function Ji(o,i){let f=arguments.length>2&&arguments[2]!==void 0?arguments[2]:{};var p=i.name;if(o||nt(`type "${p}" must have a positive integer typeid pointer`),qt.hasOwnProperty(o)){if(f.ignoreDuplicateRegistrations)return;nt(`Cannot register type '${p}' twice`)}if(qt[o]=i,delete ze[o],ae.hasOwnProperty(o)){var h=ae[o];delete ae[o],h.forEach(v=>v())}}function Mt(o,i){let f=arguments.length>2&&arguments[2]!==void 0?arguments[2]:{};return Ji(o,i,f)}var jt=8,Yi=(o,i,f,p)=>{i=mt(i),Mt(o,{name:i,fromWireType:function(h){return!!h},toWireType:function(h,v){return v?f:p},argPackAdvance:jt,readValueFromPointer:function(h){return this.fromWireType(rt[h])},destructorFunction:null})},Qi=o=>({count:o.count,deleteScheduled:o.deleteScheduled,preservePointerOnDelete:o.preservePointerOnDelete,ptr:o.ptr,ptrType:o.ptrType,smartPtr:o.smartPtr,smartPtrType:o.smartPtrType}),wn=o=>{function i(f){return f.$$.ptrType.registeredClass.name}nt(i(o)+" instance already deleted")},$n=!1,Cr=o=>{},to=o=>{o.smartPtr?o.smartPtrType.rawDestructor(o.smartPtr):o.ptrType.registeredClass.rawDestructor(o.ptr)},Ir=o=>{o.count.value-=1;var i=o.count.value===0;i&&to(o)},ye=o=>typeof FinalizationRegistry>"u"?(ye=i=>i,o):($n=new FinalizationRegistry(i=>{Ir(i.$$)}),ye=i=>{var f=i.$$,p=!!f.smartPtr;if(p){var h={$$:f};$n.register(i,h,i)}return i},Cr=i=>$n.unregister(i),ye(o)),eo=()=>{let o=We.prototype;Object.assign(o,{isAliasOf(f){if(!(this instanceof We)||!(f instanceof We))return!1;var p=this.$$.ptrType.registeredClass,h=this.$$.ptr;f.$$=f.$$;for(var v=f.$$.ptrType.registeredClass,$=f.$$.ptr;p.baseClass;)h=p.upcast(h),p=p.baseClass;for(;v.baseClass;)$=v.upcast($),v=v.baseClass;return p===v&&h===$},clone(){if(this.$$.ptr||wn(this),this.$$.preservePointerOnDelete)return this.$$.count.value+=1,this;var f=ye(Object.create(Object.getPrototypeOf(this),{$$:{value:Qi(this.$$)}}));return f.$$.count.value+=1,f.$$.deleteScheduled=!1,f},delete(){this.$$.ptr||wn(this),this.$$.deleteScheduled&&!this.$$.preservePointerOnDelete&&nt("Object already scheduled for deletion"),Cr(this),Ir(this.$$),this.$$.preservePointerOnDelete||(this.$$.smartPtr=void 0,this.$$.ptr=void 0)},isDeleted(){return!this.$$.ptr},deleteLater(){return this.$$.ptr||wn(this),this.$$.deleteScheduled&&!this.$$.preservePointerOnDelete&&nt("Object already scheduled for deletion"),this.$$.deleteScheduled=!0,this}});let i=Symbol.dispose;i&&(o[i]=o.delete)};function We(){}var xn=(o,i)=>Object.defineProperty(i,"name",{value:o}),Fr={},Er=(o,i,f)=>{if(o[i].overloadTable===void 0){var p=o[i];o[i]=function(){for(var h=arguments.length,v=new Array(h),$=0;$<h;$++)v[$]=arguments[$];return o[i].overloadTable.hasOwnProperty(v.length)||nt(`Function '${f}' called with an invalid number of arguments (${v.length}) - expects one of (${o[i].overloadTable})!`),o[i].overloadTable[v.length].apply(this,v)},o[i].overloadTable=[],o[i].overloadTable[p.argCount]=p}},Pr=(o,i,f)=>{r.hasOwnProperty(o)?((f===void 0||r[o].overloadTable!==void 0&&r[o].overloadTable[f]!==void 0)&&nt(`Cannot register public name '${o}' twice`),Er(r,o,o),r[o].overloadTable.hasOwnProperty(f)&&nt(`Cannot register multiple overloads of a function with the same number of arguments (${f})!`),r[o].overloadTable[f]=i):(r[o]=i,r[o].argCount=f)},no=48,ro=57,ao=o=>{o=o.replace(/[^a-zA-Z0-9_]/g,"$");var i=o.charCodeAt(0);return i>=no&&i<=ro?`_${o}`:o};function io(o,i,f,p,h,v,$,w){this.name=o,this.constructor=i,this.instancePrototype=f,this.rawDestructor=p,this.baseClass=h,this.getActualType=v,this.upcast=$,this.downcast=w,this.pureVirtualFunctions=[]}var Sn=(o,i,f)=>{for(;i!==f;)i.upcast||nt(`Expected null or instance of ${f.name}, got an instance of ${i.name}`),o=i.upcast(o),i=i.baseClass;return o},Tn=o=>{if(o===null)return"null";var i=typeof o;return i==="object"||i==="array"||i==="function"?o.toString():""+o};function oo(o,i){if(i===null)return this.isReference&&nt(`null is not a valid ${this.name}`),0;i.$$||nt(`Cannot pass "${Tn(i)}" as a ${this.name}`),i.$$.ptr||nt(`Cannot pass deleted object as a pointer of type ${this.name}`);var f=i.$$.ptrType.registeredClass,p=Sn(i.$$.ptr,f,this.registeredClass);return p}function so(o,i){var f;if(i===null)return this.isReference&&nt(`null is not a valid ${this.name}`),this.isSmartPointer?(f=this.rawConstructor(),o!==null&&o.push(this.rawDestructor,f),f):0;(!i||!i.$$)&&nt(`Cannot pass "${Tn(i)}" as a ${this.name}`),i.$$.ptr||nt(`Cannot pass deleted object as a pointer of type ${this.name}`),!this.isConst&&i.$$.ptrType.isConst&&nt(`Cannot convert argument of type ${i.$$.smartPtrType?i.$$.smartPtrType.name:i.$$.ptrType.name} to parameter type ${this.name}`);var p=i.$$.ptrType.registeredClass;if(f=Sn(i.$$.ptr,p,this.registeredClass),this.isSmartPointer)switch(i.$$.smartPtr===void 0&&nt("Passing raw pointer to smart pointer is illegal"),this.sharingPolicy){case 0:i.$$.smartPtrType===this?f=i.$$.smartPtr:nt(`Cannot convert argument of type ${i.$$.smartPtrType?i.$$.smartPtrType.name:i.$$.ptrType.name} to parameter type ${this.name}`);break;case 1:f=i.$$.smartPtr;break;case 2:if(i.$$.smartPtrType===this)f=i.$$.smartPtr;else{var h=i.clone();f=this.rawShare(f,_t.toHandle(()=>h.delete())),o!==null&&o.push(this.rawDestructor,f)}break;default:nt("Unsupporting sharing policy")}return f}function lo(o,i){if(i===null)return this.isReference&&nt(`null is not a valid ${this.name}`),0;i.$$||nt(`Cannot pass "${Tn(i)}" as a ${this.name}`),i.$$.ptr||nt(`Cannot pass deleted object as a pointer of type ${this.name}`),i.$$.ptrType.isConst&&nt(`Cannot convert argument of type ${i.$$.ptrType.name} to parameter type ${this.name}`);var f=i.$$.ptrType.registeredClass,p=Sn(i.$$.ptr,f,this.registeredClass);return p}var Mr=(o,i,f)=>{if(i===f)return o;if(f.baseClass===void 0)return null;var p=Mr(o,i,f.baseClass);return p===null?null:f.downcast(p)},co={},fo=(o,i)=>{for(i===void 0&&nt("ptr should not be undefined");o.baseClass;)i=o.upcast(i),o=o.baseClass;return i},uo=(o,i)=>(i=fo(o,i),co[i]),He=(o,i)=>{(!i.ptrType||!i.ptr)&&Ve("makeClassHandle requires ptr and ptrType");var f=!!i.smartPtrType,p=!!i.smartPtr;return f!==p&&Ve("Both smartPtrType and smartPtr must be specified"),i.count={value:1},ye(Object.create(o,{$$:{value:i,writable:!0}}))};function po(o){var i=this.getPointee(o);if(!i)return this.destructor(o),null;var f=uo(this.registeredClass,i);if(f!==void 0){if(f.$$.count.value===0)return f.$$.ptr=i,f.$$.smartPtr=o,f.clone();var p=f.clone();return this.destructor(o),p}function h(){return this.isSmartPointer?He(this.registeredClass.instancePrototype,{ptrType:this.pointeeType,ptr:i,smartPtrType:this,smartPtr:o}):He(this.registeredClass.instancePrototype,{ptrType:this,ptr:o})}var v=this.registeredClass.getActualType(i),$=Fr[v];if(!$)return h.call(this);var w;this.isConst?w=$.constPointerType:w=$.pointerType;var C=Mr(i,this.registeredClass,w.registeredClass);return C===null?h.call(this):this.isSmartPointer?He(w.registeredClass.instancePrototype,{ptrType:w,ptr:C,smartPtrType:this,smartPtr:o}):He(w.registeredClass.instancePrototype,{ptrType:w,ptr:C})}var ho=()=>{Object.assign(Ge.prototype,{getPointee(o){return this.rawGetPointee&&(o=this.rawGetPointee(o)),o},destructor(o){var i;(i=this.rawDestructor)===null||i===void 0||i.call(this,o)},argPackAdvance:jt,readValueFromPointer:ve,fromWireType:po})};function Ge(o,i,f,p,h,v,$,w,C,P,j){this.name=o,this.registeredClass=i,this.isReference=f,this.isConst=p,this.isSmartPointer=h,this.pointeeType=v,this.sharingPolicy=$,this.rawGetPointee=w,this.rawConstructor=C,this.rawShare=P,this.rawDestructor=j,!h&&i.baseClass===void 0?p?(this.toWireType=oo,this.destructorFunction=null):(this.toWireType=lo,this.destructorFunction=null):this.toWireType=so}var Br=(o,i,f)=>{r.hasOwnProperty(o)||Ve("Replacing nonexistent public symbol"),r[o].overloadTable!==void 0&&f!==void 0?r[o].overloadTable[f]=i:(r[o]=i,r[o].argCount=f)},Lr=[],Or,G=o=>{var i=Lr[o];return i||(Lr[o]=i=Or.get(o)),i},go=function(o,i){let f=arguments.length>2&&arguments[2]!==void 0?arguments[2]:[];if(o.includes("j"))return dynCallLegacy(o,i,f);var p=G(i),h=p(...f);function v($){return $}return h},ko=function(o,i){let f=arguments.length>2&&arguments[2]!==void 0?arguments[2]:!1;return function(){for(var p=arguments.length,h=new Array(p),v=0;v<p;v++)h[v]=arguments[v];return go(o,i,h,f)}},Ft=function(o,i){o=mt(o);function f(){if(o.includes("j"))return ko(o,i);var h=G(i);return h}var p=f();return typeof p!="function"&&nt(`unknown function pointer with signature ${o}: ${i}`),p};class vo extends Error{}var jr=o=>{var i=vs(o),f=mt(i);return Yt(i),f},Ze=(o,i)=>{var f=[],p={};function h(v){if(!p[v]&&!qt[v]){if(ze[v]){ze[v].forEach(h);return}f.push(v),p[v]=!0}}throw i.forEach(h),new vo(`${o}: `+f.map(jr).join([", "]))},mo=(o,i,f,p,h,v,$,w,C,P,j,K,q)=>{j=mt(j),v=Ft(h,v),w&&(w=Ft($,w)),P&&(P=Ft(C,P)),q=Ft(K,q);var Y=ao(j);Pr(Y,function(){Ze(`Cannot construct ${j} due to unbound types`,[p])}),Xt([o,i,f],p?[p]:[],lt=>{lt=lt[0];var ht,dt;p?(ht=lt.registeredClass,dt=ht.instancePrototype):dt=We.prototype;var kt=xn(j,function(){if(Object.getPrototypeOf(this)!==Dt)throw new me(`Use 'new' to construct ${j}`);if(wt.constructor_body===void 0)throw new me(`${j} has no accessible constructor`);for(var qr=arguments.length,Xe=new Array(qr),Je=0;Je<qr;Je++)Xe[Je]=arguments[Je];var Xr=wt.constructor_body[Xe.length];if(Xr===void 0)throw new me(`Tried to invoke ctor of ${j} with invalid number of parameters (${Xe.length}) - expected (${Object.keys(wt.constructor_body).toString()}) parameters instead!`);return Xr.apply(this,Xe)}),Dt=Object.create(dt,{constructor:{value:kt}});kt.prototype=Dt;var wt=new io(j,kt,Dt,q,ht,v,w,P);if(wt.baseClass){var Tt,qe;(qe=(Tt=wt.baseClass).__derivedClasses)!==null&&qe!==void 0||(Tt.__derivedClasses=[]),wt.baseClass.__derivedClasses.push(wt)}var cl=new Ge(j,wt,!0,!1,!1),Gr=new Ge(j+"*",wt,!1,!1,!1),Zr=new Ge(j+" const*",wt,!1,!0,!1);return Fr[o]={pointerType:Gr,constPointerType:Zr},Br(Y,kt),[cl,Gr,Zr]})},An=(o,i)=>{for(var f=[],p=0;p<o;p++)f.push(T[i+p*4>>2]);return f};function yo(o){for(var i=1;i<o.length;++i)if(o[i]!==null&&o[i].destructorFunction===void 0)return!0;return!1}function Cn(o,i,f,p,h,v){var $=i.length;$<2&&nt("argTypes array size mismatch! Must at least get return value and 'this' types!");var w=i[1]!==null&&f!==null,C=yo(i),P=i[0].name!=="void",j=$-2,K=new Array(j),q=[],Y=[],lt=function(){Y.length=0;var ht;q.length=w?2:1,q[0]=h,w&&(ht=i[1].toWireType(Y,this),q[1]=ht);for(var dt=0;dt<j;++dt)K[dt]=i[dt+2].toWireType(Y,dt<0||arguments.length<=dt?void 0:arguments[dt]),q.push(K[dt]);var kt=p(...q);function Dt(wt){if(C)bn(Y);else for(var Tt=w?1:2;Tt<i.length;Tt++){var qe=Tt===1?ht:K[Tt-2];i[Tt].destructorFunction!==null&&i[Tt].destructorFunction(qe)}if(P)return i[0].fromWireType(wt)}return Dt(kt)};return xn(o,lt)}var bo=(o,i,f,p,h,v)=>{var $=An(i,f);h=Ft(p,h),Xt([],[o],w=>{w=w[0];var C=`constructor ${w.name}`;if(w.registeredClass.constructor_body===void 0&&(w.registeredClass.constructor_body=[]),w.registeredClass.constructor_body[i-1]!==void 0)throw new me(`Cannot register multiple constructors with identical number of parameters (${i-1}) for class '${w.name}'! Overload resolution is currently only performed using the parameter count, not actual type info!`);return w.registeredClass.constructor_body[i-1]=()=>{Ze(`Cannot construct ${w.name} due to unbound types`,$)},Xt([],$,P=>(P.splice(1,0,null),w.registeredClass.constructor_body[i-1]=Cn(C,P,null,h,v),[])),[]})},_r=o=>{o=o.trim();let i=o.indexOf("(");return i===-1?o:o.slice(0,i)},wo=(o,i,f,p,h,v,$,w,C,P)=>{var j=An(f,p);i=mt(i),i=_r(i),v=Ft(h,v),Xt([],[o],K=>{K=K[0];var q=`${K.name}.${i}`;i.startsWith("@@")&&(i=Symbol[i.substring(2)]),w&&K.registeredClass.pureVirtualFunctions.push(i);function Y(){Ze(`Cannot call ${q} due to unbound types`,j)}var lt=K.registeredClass.instancePrototype,ht=lt[i];return ht===void 0||ht.overloadTable===void 0&&ht.className!==K.name&&ht.argCount===f-2?(Y.argCount=f-2,Y.className=K.name,lt[i]=Y):(Er(lt,i,q),lt[i].overloadTable[f-2]=Y),Xt([],j,dt=>{var kt=Cn(q,dt,K,v,$);return lt[i].overloadTable===void 0?(kt.argCount=f-2,lt[i]=kt):lt[i].overloadTable[f-2]=kt,[]}),[]})},Dr=[],Jt=[0,1,,1,null,1,!0,1,!1,1],In=o=>{o>9&&--Jt[o+1]===0&&(Jt[o]=void 0,Dr.push(o))},_t={toValue:o=>(o||nt(`Cannot use deleted val. handle = ${o}`),Jt[o]),toHandle:o=>{switch(o){case void 0:return 2;case null:return 4;case!0:return 6;case!1:return 8;default:{let i=Dr.pop()||Jt.length;return Jt[i]=o,Jt[i+1]=1,i}}}},Rr={name:"emscripten::val",fromWireType:o=>{var i=_t.toValue(o);return In(o),i},toWireType:(o,i)=>_t.toHandle(i),argPackAdvance:jt,readValueFromPointer:ve,destructorFunction:null},$o=o=>Mt(o,Rr),xo=(o,i)=>{switch(i){case 4:return function(f){return this.fromWireType(A[f>>2])};case 8:return function(f){return this.fromWireType(B[f>>3])};default:throw new TypeError(`invalid float width (${i}): ${o}`)}},So=(o,i,f)=>{i=mt(i),Mt(o,{name:i,fromWireType:p=>p,toWireType:(p,h)=>h,argPackAdvance:jt,readValueFromPointer:xo(i,f),destructorFunction:null})},To=(o,i,f,p,h,v,$,w)=>{var C=An(i,f);o=mt(o),o=_r(o),h=Ft(p,h),Pr(o,function(){Ze(`Cannot call ${o} due to unbound types`,C)},i-1),Xt([],C,P=>{var j=[P[0],null].concat(P.slice(1));return Br(o,Cn(o,j,null,h,v),i-1),[]})},Ao=(o,i,f)=>{switch(i){case 1:return f?p=>it[p]:p=>rt[p];case 2:return f?p=>S[p>>1]:p=>F[p>>1];case 4:return f?p=>x[p>>2]:p=>T[p>>2];default:throw new TypeError(`invalid integer width (${i}): ${o}`)}},Co=(o,i,f,p,h)=>{i=mt(i);let v=p===0,$=C=>C;if(v){var w=32-8*f;$=C=>C<<w>>>w,h=$(h)}Mt(o,{name:i,fromWireType:$,toWireType:(C,P)=>P,argPackAdvance:jt,readValueFromPointer:Ao(i,f,p!==0),destructorFunction:null})},Io=(o,i,f)=>{var p=[Int8Array,Uint8Array,Int16Array,Uint16Array,Int32Array,Uint32Array,Float32Array,Float64Array],h=p[i];function v($){var w=T[$>>2],C=T[$+4>>2];return new h(it.buffer,C,w)}f=mt(f),Mt(o,{name:f,fromWireType:v,argPackAdvance:jt,readValueFromPointer:v},{ignoreDuplicateRegistrations:!0})},Fo=Object.assign({optional:!0},Rr),Eo=(o,i)=>{Mt(o,Fo)},Po=(o,i,f,p)=>{if(!(p>0))return 0;for(var h=f,v=f+p-1,$=0;$<o.length;++$){var w=o.charCodeAt($);if(w>=55296&&w<=57343){var C=o.charCodeAt(++$);w=65536+((w&1023)<<10)|C&1023}if(w<=127){if(f>=v)break;i[f++]=w}else if(w<=2047){if(f+1>=v)break;i[f++]=192|w>>6,i[f++]=128|w&63}else if(w<=65535){if(f+2>=v)break;i[f++]=224|w>>12,i[f++]=128|w>>6&63,i[f++]=128|w&63}else{if(f+3>=v)break;i[f++]=240|w>>18,i[f++]=128|w>>12&63,i[f++]=128|w>>6&63,i[f++]=128|w&63}}return i[f]=0,f-h},ie=(o,i,f)=>Po(o,rt,i,f),Nr=o=>{for(var i=0,f=0;f<o.length;++f){var p=o.charCodeAt(f);p<=127?i++:p<=2047?i+=2:p>=55296&&p<=57343?(i+=4,++f):i+=3}return i},Ur=typeof TextDecoder<"u"?new TextDecoder:void 0,Kr=function(o){let i=arguments.length>1&&arguments[1]!==void 0?arguments[1]:0,f=arguments.length>2&&arguments[2]!==void 0?arguments[2]:NaN;for(var p=i+f,h=i;o[h]&&!(h>=p);)++h;if(h-i>16&&o.buffer&&Ur)return Ur.decode(o.subarray(i,h));for(var v="";i<h;){var $=o[i++];if(!($&128)){v+=String.fromCharCode($);continue}var w=o[i++]&63;if(($&224)==192){v+=String.fromCharCode(($&31)<<6|w);continue}var C=o[i++]&63;if(($&240)==224?$=($&15)<<12|w<<6|C:$=($&7)<<18|w<<12|C<<6|o[i++]&63,$<65536)v+=String.fromCharCode($);else{var P=$-65536;v+=String.fromCharCode(55296|P>>10,56320|P&1023)}}return v},Mo=(o,i)=>o?Kr(rt,o,i):"",Bo=(o,i)=>{i=mt(i),Mt(o,{name:i,fromWireType(f){for(var p=T[f>>2],h=f+4,v,w,$=h,w=0;w<=p;++w){var C=h+w;if(w==p||rt[C]==0){var P=C-$,j=Mo($,P);v===void 0?v=j:(v+="\0",v+=j),$=C+1}}return Yt(f),v},toWireType(f,p){p instanceof ArrayBuffer&&(p=new Uint8Array(p));var h,v=typeof p=="string";v||ArrayBuffer.isView(p)&&p.BYTES_PER_ELEMENT==1||nt("Cannot pass non-string to std::string"),v?h=Nr(p):h=p.length;var $=Hr(4+h+1),w=$+4;return T[$>>2]=h,v?ie(p,w,h+1):rt.set(p,w),f!==null&&f.push(Yt,$),$},argPackAdvance:jt,readValueFromPointer:ve,destructorFunction(f){Yt(f)}})},zr=typeof TextDecoder<"u"?new TextDecoder("utf-16le"):void 0,Lo=(o,i)=>{for(var f=o>>1,p=f+i/2,h=f;!(h>=p)&&F[h];)++h;if(h-f>16&&zr)return zr.decode(F.subarray(f,h));for(var v="",$=f;!($>=p);++$){var w=F[$];if(w==0)break;v+=String.fromCharCode(w)}return v},Oo=(o,i,f)=>{if(f!=null||(f=2147483647),f<2)return 0;f-=2;for(var p=i,h=f<o.length*2?f/2:o.length,v=0;v<h;++v){var $=o.charCodeAt(v);S[i>>1]=$,i+=2}return S[i>>1]=0,i-p},jo=o=>o.length*2,_o=(o,i)=>{for(var f=0,p="";!(f>=i/4);){var h=x[o+f*4>>2];if(h==0)break;if(++f,h>=65536){var v=h-65536;p+=String.fromCharCode(55296|v>>10,56320|v&1023)}else p+=String.fromCharCode(h)}return p},Do=(o,i,f)=>{if(f!=null||(f=2147483647),f<4)return 0;for(var p=i,h=p+f-4,v=0;v<o.length;++v){var $=o.charCodeAt(v);if($>=55296&&$<=57343){var w=o.charCodeAt(++v);$=65536+(($&1023)<<10)|w&1023}if(x[i>>2]=$,i+=4,i+4>h)break}return x[i>>2]=0,i-p},Ro=o=>{for(var i=0,f=0;f<o.length;++f){var p=o.charCodeAt(f);p>=55296&&p<=57343&&++f,i+=4}return i},No=(o,i,f)=>{f=mt(f);var p,h,v,$;i===2?(p=Lo,h=Oo,$=jo,v=w=>F[w>>1]):i===4&&(p=_o,h=Do,$=Ro,v=w=>T[w>>2]),Mt(o,{name:f,fromWireType:w=>{for(var C=T[w>>2],P,j=w+4,K=0;K<=C;++K){var q=w+4+K*i;if(K==C||v(q)==0){var Y=q-j,lt=p(j,Y);P===void 0?P=lt:(P+="\0",P+=lt),j=q+i}}return Yt(w),P},toWireType:(w,C)=>{typeof C!="string"&&nt(`Cannot pass non-string to C++ string type ${f}`);var P=$(C),j=Hr(4+P+i);return T[j>>2]=P/i,h(C,j+4,P+i),w!==null&&w.push(Yt,j),j},argPackAdvance:jt,readValueFromPointer:ve,destructorFunction(w){Yt(w)}})},Uo=(o,i,f,p,h,v)=>{Ke[o]={name:mt(i),rawConstructor:Ft(f,p),rawDestructor:Ft(h,v),fields:[]}},Ko=(o,i,f,p,h,v,$,w,C,P)=>{Ke[o].fields.push({fieldName:mt(i),getterReturnType:f,getter:Ft(p,h),getterContext:v,setterArgumentType:$,setter:Ft(w,C),setterContext:P})},zo=(o,i)=>{i=mt(i),Mt(o,{isVoid:!0,name:i,argPackAdvance:0,fromWireType:()=>{},toWireType:(f,p)=>{}})},Fn=[],Vo=(o,i,f,p)=>(o=Fn[o],i=_t.toValue(i),o(null,i,f,p)),Wo={},Ho=o=>{var i=Wo[o];return i===void 0?mt(o):i},Vr=()=>{if(typeof globalThis=="object")return globalThis;function o(i){i.$$$embind_global$$$=i;var f=typeof $$$embind_global$$$=="object"&&i.$$$embind_global$$$==i;return f||delete i.$$$embind_global$$$,f}if(typeof $$$embind_global$$$=="object"||(typeof global=="object"&&o(global)?$$$embind_global$$$=global:typeof self=="object"&&o(self)&&($$$embind_global$$$=self),typeof $$$embind_global$$$=="object"))return $$$embind_global$$$;throw Error("unable to get global object.")},Go=o=>o===0?_t.toHandle(Vr()):(o=Ho(o),_t.toHandle(Vr()[o])),Zo=o=>{var i=Fn.length;return Fn.push(o),i},Wr=(o,i)=>{var f=qt[o];return f===void 0&&nt(`${i} has unknown type ${jr(o)}`),f},qo=(o,i)=>{for(var f=new Array(o),p=0;p<o;++p)f[p]=Wr(T[i+p*4>>2],`parameter ${p}`);return f},Xo=(o,i,f)=>{var p=[],h=o.toWireType(p,f);return p.length&&(T[i>>2]=_t.toHandle(p)),h},Jo=Reflect.construct,Yo=(o,i,f)=>{var p=qo(o,i),h=p.shift();o--;var v=new Array(o),$=(C,P,j,K)=>{for(var q=0,Y=0;Y<o;++Y)v[Y]=p[Y].readValueFromPointer(K+q),q+=p[Y].argPackAdvance;var lt=f===1?Jo(P,v):P.apply(C,v);return Xo(h,j,lt)},w=`methodCaller<(${p.map(C=>C.name).join(", ")}) => ${h.name}>`;return Zo(xn(w,$))},Qo=o=>{o>9&&(Jt[o+1]+=1)},ts=o=>{var i=_t.toValue(o);bn(i),In(o)},es=(o,i)=>{o=Wr(o,"_emval_take_value");var f=o.readValueFromPointer(i);return _t.toHandle(f)},ns=(o,i,f,p)=>{var h=new Date().getFullYear(),v=new Date(h,0,1),$=new Date(h,6,1),w=v.getTimezoneOffset(),C=$.getTimezoneOffset(),P=Math.max(w,C);T[o>>2]=P*60,x[i>>2]=+(w!=C);var j=Y=>{var lt=Y>=0?"-":"+",ht=Math.abs(Y),dt=String(Math.floor(ht/60)).padStart(2,"0"),kt=String(ht%60).padStart(2,"0");return`UTC${lt}${dt}${kt}`},K=j(w),q=j(C);C<w?(ie(K,f,17),ie(q,p,17)):(ie(K,p,17),ie(q,f,17))},rs=()=>2147483648,as=(o,i)=>Math.ceil(o/i)*i,is=o=>{var i=tt.buffer,f=(o-i.byteLength+65535)/65536|0;try{return tt.grow(f),N(),1}catch{}},os=o=>{var i=rt.length;o>>>=0;var f=rs();if(o>f)return!1;for(var p=1;p<=4;p*=2){var h=i*(1+.2/p);h=Math.min(h,o+100663296);var v=Math.min(f,as(Math.max(o,h),65536)),$=is(v);if($)return!0}return!1},En={},ss=()=>b||"./this.program",be=()=>{if(!be.strings){var o=(typeof navigator=="object"&&navigator.languages&&navigator.languages[0]||"C").replace("-","_")+".UTF-8",i={USER:"web_user",LOGNAME:"web_user",PATH:"/",PWD:"/",HOME:"/home/web_user",LANG:o,_:ss()};for(var f in En)En[f]===void 0?delete i[f]:i[f]=En[f];var p=[];for(var f in i)p.push(`${f}=${i[f]}`);be.strings=p}return be.strings},ls=(o,i)=>{var f=0,p=0;for(var h of be()){var v=i+f;T[o+p>>2]=v,f+=ie(h,v,1/0)+1,p+=4}return 0},cs=(o,i)=>{var f=be();T[o>>2]=f.length;var p=0;for(var h of f)p+=Nr(h)+1;return T[i>>2]=p,0},fs=o=>52;function us(o,i,f,p,h){return 70}var ds=[null,[],[]],ps=(o,i)=>{var f=ds[o];i===0||i===10?((o===1?z:I)(Kr(f)),f.length=0):f.push(i)},hs=(o,i,f,p)=>{for(var h=0,v=0;v<f;v++){var $=T[i>>2],w=T[i+4>>2];i+=8;for(var C=0;C<w;C++)ps(o,rt[$+C]);h+=w}return T[p>>2]=h,0},gs=o=>o;Xi(),eo(),ho(),r.noExitRuntime&&r.noExitRuntime,r.print&&(z=r.print),r.printErr&&(I=r.printErr),r.wasmBinary&&(_=r.wasmBinary),r.arguments&&r.arguments,r.thisProgram&&(b=r.thisProgram);var ks={s:_i,w:Di,a:Ri,j:Ni,m:Ui,P:Ki,p:zi,ga:Vi,d:Wi,ba:Hi,ua:Zi,aa:qi,pa:Yi,sa:mo,ra:bo,H:wo,na:$o,V:So,W:To,x:Co,t:Io,ta:Eo,oa:Bo,Q:No,I:Uo,va:Ko,qa:zo,da:Vo,wa:In,D:Go,ma:Yo,X:Qo,Y:ts,U:es,ca:ns,ha:os,ea:ls,fa:cs,ia:fs,_:us,S:hs,K:Xs,C:Ys,M:Fs,R:al,q:Hs,b:Ms,E:qs,ka:tl,c:Bs,ja:el,h:Is,i:_s,r:Us,O:Zs,v:zs,F:Ws,L:Gs,z:Qs,J:il,$:ol,Z:sl,k:Ls,f:Cs,e:Ps,g:Es,N:rl,l:js,la:Js,o:Ks,B:Ds,u:Vs,T:Ns,A:nl,n:Os,G:Rs,y:gs},st=await je();st.ya;var vs=st.za,Yt=r._free=st.Aa,Hr=r._malloc=st.Ca,ms=st.Da,V=st.Ea,ys=st.Fa,bs=st.Ga,ws=st.Ha,$s=st.Ia,xs=st.Ja,Ss=st.Ka;r.dynCall_viijii=st.La;var Ts=r.dynCall_iiijj=st.Ma;r.dynCall_jiji=st.Na;var As=r.dynCall_jiiii=st.Oa;r.dynCall_iiiiij=st.Pa,r.dynCall_iiiiijj=st.Qa,r.dynCall_iiiiiijj=st.Ra;function Cs(o,i){var f=H();try{G(o)(i)}catch(p){if(W(f),p!==p+0)throw p;V(1,0)}}function Is(o,i,f,p){var h=H();try{return G(o)(i,f,p)}catch(v){if(W(h),v!==v+0)throw v;V(1,0)}}function Fs(o,i,f,p,h){var v=H();try{return G(o)(i,f,p,h)}catch($){if(W(v),$!==$+0)throw $;V(1,0)}}function Es(o,i,f,p){var h=H();try{G(o)(i,f,p)}catch(v){if(W(h),v!==v+0)throw v;V(1,0)}}function Ps(o,i,f){var p=H();try{G(o)(i,f)}catch(h){if(W(p),h!==h+0)throw h;V(1,0)}}function Ms(o,i){var f=H();try{return G(o)(i)}catch(p){if(W(f),p!==p+0)throw p;V(1,0)}}function Bs(o,i,f){var p=H();try{return G(o)(i,f)}catch(h){if(W(p),h!==h+0)throw h;V(1,0)}}function Ls(o){var i=H();try{G(o)()}catch(f){if(W(i),f!==f+0)throw f;V(1,0)}}function Os(o,i,f,p,h,v,$,w,C,P,j){var K=H();try{G(o)(i,f,p,h,v,$,w,C,P,j)}catch(q){if(W(K),q!==q+0)throw q;V(1,0)}}function js(o,i,f,p,h){var v=H();try{G(o)(i,f,p,h)}catch($){if(W(v),$!==$+0)throw $;V(1,0)}}function _s(o,i,f,p,h){var v=H();try{return G(o)(i,f,p,h)}catch($){if(W(v),$!==$+0)throw $;V(1,0)}}function Ds(o,i,f,p,h,v,$){var w=H();try{G(o)(i,f,p,h,v,$)}catch(C){if(W(w),C!==C+0)throw C;V(1,0)}}function Rs(o,i,f,p,h,v,$,w,C,P,j,K,q,Y,lt,ht){var dt=H();try{G(o)(i,f,p,h,v,$,w,C,P,j,K,q,Y,lt,ht)}catch(kt){if(W(dt),kt!==kt+0)throw kt;V(1,0)}}function Ns(o,i,f,p,h,v,$,w,C){var P=H();try{G(o)(i,f,p,h,v,$,w,C)}catch(j){if(W(P),j!==j+0)throw j;V(1,0)}}function Us(o,i,f,p,h,v){var $=H();try{return G(o)(i,f,p,h,v)}catch(w){if(W($),w!==w+0)throw w;V(1,0)}}function Ks(o,i,f,p,h,v){var $=H();try{G(o)(i,f,p,h,v)}catch(w){if(W($),w!==w+0)throw w;V(1,0)}}function zs(o,i,f,p,h,v,$){var w=H();try{return G(o)(i,f,p,h,v,$)}catch(C){if(W(w),C!==C+0)throw C;V(1,0)}}function Vs(o,i,f,p,h,v,$,w){var C=H();try{G(o)(i,f,p,h,v,$,w)}catch(P){if(W(C),P!==P+0)throw P;V(1,0)}}function Ws(o,i,f,p,h,v,$,w){var C=H();try{return G(o)(i,f,p,h,v,$,w)}catch(P){if(W(C),P!==P+0)throw P;V(1,0)}}function Hs(o){var i=H();try{return G(o)()}catch(f){if(W(i),f!==f+0)throw f;V(1,0)}}function Gs(o,i,f,p,h,v,$,w,C){var P=H();try{return G(o)(i,f,p,h,v,$,w,C)}catch(j){if(W(P),j!==j+0)throw j;V(1,0)}}function Zs(o,i,f,p,h,v,$){var w=H();try{return G(o)(i,f,p,h,v,$)}catch(C){if(W(w),C!==C+0)throw C;V(1,0)}}function qs(o,i,f,p){var h=H();try{return G(o)(i,f,p)}catch(v){if(W(h),v!==v+0)throw v;V(1,0)}}function Xs(o,i,f,p){var h=H();try{return G(o)(i,f,p)}catch(v){if(W(h),v!==v+0)throw v;V(1,0)}}function Js(o,i,f,p,h,v,$,w){var C=H();try{G(o)(i,f,p,h,v,$,w)}catch(P){if(W(C),P!==P+0)throw P;V(1,0)}}function Ys(o,i,f,p,h,v){var $=H();try{return G(o)(i,f,p,h,v)}catch(w){if(W($),w!==w+0)throw w;V(1,0)}}function Qs(o,i,f,p,h,v,$,w,C,P){var j=H();try{return G(o)(i,f,p,h,v,$,w,C,P)}catch(K){if(W(j),K!==K+0)throw K;V(1,0)}}function tl(o,i,f){var p=H();try{return G(o)(i,f)}catch(h){if(W(p),h!==h+0)throw h;V(1,0)}}function el(o,i,f,p,h){var v=H();try{return G(o)(i,f,p,h)}catch($){if(W(v),$!==$+0)throw $;V(1,0)}}function nl(o,i,f,p,h,v,$,w,C,P){var j=H();try{G(o)(i,f,p,h,v,$,w,C,P)}catch(K){if(W(j),K!==K+0)throw K;V(1,0)}}function rl(o,i,f,p,h,v,$){var w=H();try{G(o)(i,f,p,h,v,$)}catch(C){if(W(w),C!==C+0)throw C;V(1,0)}}function al(o,i,f,p){var h=H();try{return G(o)(i,f,p)}catch(v){if(W(h),v!==v+0)throw v;V(1,0)}}function il(o,i,f,p,h,v,$,w,C,P,j,K){var q=H();try{return G(o)(i,f,p,h,v,$,w,C,P,j,K)}catch(Y){if(W(q),Y!==Y+0)throw Y;V(1,0)}}function ol(o,i,f,p,h,v,$){var w=H();try{return Ts(o,i,f,p,h,v,$)}catch(C){if(W(w),C!==C+0)throw C;V(1,0)}}function sl(o,i,f,p,h){var v=H();try{return As(o,i,f,p,h)}catch($){if(W(v),$!==$+0)throw $;V(1,0)}}function Pn(){if(D>0){X=Pn;return}if(Z(),D>0){X=Pn;return}function o(){var i;r.calledRun=!0,!J&&(at(),a(r),(i=r.onRuntimeInitialized)===null||i===void 0||i.call(r),et())}r.setStatus?(r.setStatus("Running..."),setTimeout(()=>{setTimeout(()=>r.setStatus(""),1),o()},1)):o()}function ll(){if(r.preInit)for(typeof r.preInit=="function"&&(r.preInit=[r.preInit]);r.preInit.length>0;)r.preInit.shift()()}return ll(),Pn(),e=l,e};function si(t){return lr(oi,t)}async function li(t,e){return ii(oi,t,e)}function ci(t){return t?(typeof t.length=="number"?Array.from(t):[]).map(n=>({x:typeof n.getX=="function"?n.getX():n.x,y:typeof n.getY=="function"?n.getY():n.y})).filter(n=>Number.isFinite(n.x)&&Number.isFinite(n.y)):[]}function Qc(t){if(!t||t.length<2)return null;let e=1/0,n=1/0,r=-1/0,a=-1/0;for(let s of t)e=Math.min(e,s.x),n=Math.min(n,s.y),r=Math.max(r,s.x),a=Math.max(a,s.y);return Number.isFinite(n)?{minX:e,minY:n,maxX:r,maxY:a}:null}function fi(t,e,n){let r=Math.max(1,Math.round(t)),a=Math.max(1,Math.round(e)),s={x:0,y:0,w:r,h:Math.max(8,Math.round(a*.45))},l=Qc(n);if(!l)return s;let c=Math.max(8,l.maxY-l.minY),d=Math.max(4,Math.round(c*.12)),g=Math.round(l.minY-d);return g<16?s:{x:0,y:0,w:r,h:Math.min(g,a)}}var tf=["Code128","Code39","QRCode","DataMatrix","EAN-13","EAN-8","ITF","Codabar","PDF417","Aztec","UPC-A","UPC-E"],ef={code128:"Code128",code39:"Code39",qrcode:"QRCode",datamatrix:"DataMatrix",ean13:"EAN-13",ean8:"EAN-8",itf:"ITF",codabar:"Codabar",pdf417:"PDF417",aztec:"Aztec",upca:"UPC-A",upce:"UPC-E"},nf=["code_128","code_39","qr_code","data_matrix","ean_13","ean_8","itf","codabar","pdf417","aztec","upc_a","upc_e"],cn=!1,fn=!1,cr=null,ui=!1,te=[];var skannVarv=0;function rf(){return{formats:[...new Set(["QRCode","Code128","Code39",...te.length?te:tf])],tryHarder:!1,tryRotate:!1,tryInvert:!1,tryDownscale:!0,binarizer:"LocalAverage",maxNumberOfSymbols:1}}function rfRoterad(){return{...rf(),tryRotate:!0}}function rfGlare(){return{...rf(),binarizer:"GlobalHistogram",tryInvert:!0,tryHarder:!0}}function pi(t){let e=ef[String(t||"").toLowerCase().replace(/[^a-z0-9]/g,"")];!e||te.includes(e)||(te.push(e),te.length>2&&(te=te.slice(-2)))}async function fr(){ui||typeof document>"u"||(ui=!0,si({overrides:{locateFile:(t,e)=>String(t).endsWith(".wasm")?new URL("vendor/zxing/zxing_reader.wasm",document.baseURI).href:e+t}}))}function di(t,e){let n=t.videoWidth||640,r=t.videoHeight||480,a=e&&n>e?e/n:1,s=document.createElement("canvas");return s.width=Math.max(1,Math.round(n*a)),s.height=Math.max(1,Math.round(r*a)),s.getContext("2d").drawImage(t,0,0,s.width,s.height),s}function af(t){let e=Math.round(t.width*.92),n=Math.max(80,Math.round(t.height*.42)),r=Math.round((t.width-e)/2),a=Math.round((t.height-n)/2),s=document.createElement("canvas");return s.width=e,s.height=n,s.getContext("2d").drawImage(t,r,a,e,n,0,0,e,n),s}function afHog(t){let e=Math.max(80,Math.round(t.width*.58)),n=Math.round(t.height*.92),r=Math.round((t.width-e)/2),a=Math.round((t.height-n)/2),s=document.createElement("canvas");return s.width=e,s.height=n,s.getContext("2d").drawImage(t,r,a,e,n,0,0,e,n),s}function kontrastRuta(t){let s=document.createElement("canvas");s.width=t.width,s.height=t.height;let n=s.getContext("2d");n.drawImage(t,0,0);let r=n.getImageData(0,0,s.width,s.height),a=r.data,l=255,c=0;for(let d=0;d<a.length;d+=4){let e=(a[d]*77+a[d+1]*150+a[d+2]*29)>>8;e<l&&(l=e),e>c&&(c=e)}let h=Math.max(1,c-l);for(let d=0;d<a.length;d+=4){let e=(a[d]*77+a[d+1]*150+a[d+2]*29)>>8,n=Math.max(0,Math.min(255,Math.round((e-l)*255/h)));a[d]=a[d+1]=a[d+2]=n}return n.putImageData(r,0,0),s}async function of(t,rotera){let e=t.getContext("2d").getImageData(0,0,t.width,t.height),n=performance.now(),r=await li(e,rotera===!0?rfRoterad():rotera&&typeof rotera=="object"?rotera:rf()),a=performance.now()-n,s=(r||[]).find(l=>l&&l.text&&l.isValid!==!1);return s?{text:String(s.text).trim(),format:s.format||"",ms:a}:null}async function lasRuta(t){let d=await of(t);if(d)return d;d=await of(kontrastRuta(t),rfGlare());return d||await of(t,!0)}var zoomFinns=!1,zoomNiva=1.5,zoomMin=1,zoomMax=1,fokusKan=!1;function hi(){let t=document.getElementById("video"),e=t&&t.srcObject;return e?e.getVideoTracks()[0]:null}function klammaZoom(t){let e=Number(t);if(!Number.isFinite(e))e=1.5;return Math.min(zoomMax,Math.max(zoomMin,e))}async function sattZoom(t){let e=hi();if(!e||!zoomFinns)return!1;let n=klammaZoom(t);try{await e.applyConstraints({advanced:[{zoom:n}]}),zoomNiva=n,u.zoomNiva=n;return!0}catch{return!1}}async function stallInKamera(){let t=hi();zoomFinns=!1,fokusKan=!1,u.zoomFinns=!1,u.zoomNiva=1;if(!t)return;let e=null;try{e=t.getCapabilities?t.getCapabilities():null}catch{e=null}if(e&&e.focusMode&&e.focusMode.indexOf("continuous")>=0){try{await t.applyConstraints({advanced:[{focusMode:"continuous"}]})}catch{}fokusKan=!0}else if(e&&e.focusMode&&e.focusMode.length)fokusKan=!0;if(e&&e.zoom&&Number.isFinite(e.zoom.min)&&Number.isFinite(e.zoom.max)&&e.zoom.max>e.zoom.min){zoomMin=e.zoom.min,zoomMax=e.zoom.max,zoomFinns=!0,u.zoomFinns=!0;let n=klammaZoom(1.5);await sattZoom(n),u.zoomNiva=zoomNiva}else zoomFinns=!1,u.zoomFinns=!1}async function tapFokus(t){let e=hi();if(!e||!fokusKan)return;let n=document.getElementById("video");if(!n)return;let r=n.getBoundingClientRect();if(!r.width||!r.height)return;let a=Math.min(1,Math.max(0,(t.clientX-r.left)/r.width)),s=Math.min(1,Math.max(0,(t.clientY-r.top)/r.height));try{let l=e.getCapabilities?e.getCapabilities():null,c={};if(l&&l.focusMode&&l.focusMode.indexOf("single-shot")>=0)c.focusMode="single-shot";else if(l&&l.focusMode&&l.focusMode.indexOf("continuous")>=0)c.focusMode="continuous";if(l&&l.pointsOfInterest)c.pointsOfInterest=[{x:a,y:s}];if(!Object.keys(c).length)return;await e.applyConstraints({advanced:[c]});if(c.focusMode==="single-shot"&&l.focusMode.indexOf("continuous")>=0)setTimeout(()=>{e.applyConstraints({advanced:[{focusMode:"continuous"}]}).catch(()=>{})},700)}catch{}}function ur(){let t=hi(),e=t&&t.getCapabilities?t.getCapabilities():null;return!!(e&&e.torch)}async function gi(t){let e=hi();if(!e||!ur())return!1;try{return await e.applyConstraints({advanced:[{torch:!!t}]}),!0}catch{return!1}}function dr(t){t&&(t.style.position="fixed",t.style.inset="0",t.style.top="0",t.style.left="0",t.style.right="0",t.style.bottom="0",t.style.width="100vw",t.style.height="100dvh",t.style.objectFit="cover")}function un(t){t&&(t.removeAttribute("width"),t.removeAttribute("height"),dr(t))}function pn(){let t=document.getElementById("kamera"),e=document.getElementById("video");!t||t.hidden||!e||!e.srcObject||(dr(t),un(e),e.paused&&e.play().catch(()=>{}))}function ee(){typeof window.PickrTorchKameraStop=="function"&&window.PickrTorchKameraStop(),cn=!0,fn=!1;let t=document.getElementById("video"),e=t&&t.srcObject;if(e)for(let r of e.getTracks())r.stop();t&&(t.pause(),t.srcObject=null,t.removeAttribute("src"),t.load());let n=document.getElementById("kamera");n&&(n.hidden=!0,n.removeAttribute("style")),t&&t.removeAttribute("style")}async function pr(t){ee(),cn=!1;let e=document.getElementById("kamera"),n=document.getElementById("video");e.hidden=!1,dr(e);let r=null;try{let l=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"},width:{ideal:1920},height:{ideal:1080}},audio:!1});n.srcObject=l,un(n),n.addEventListener("loadedmetadata",()=>un(n),{once:!0}),await n.play(),un(n),await stallInKamera(),typeof window.PickrTorchKameraStart=="function"&&window.PickrTorchKameraStart()}catch{throw e.hidden=!0,new Error("Kameran gick inte att \xF6ppna. Skanner och tangentbord fungerar \xE4nd\xE5.")}if(typeof BarcodeDetector=="function")try{r=new BarcodeDetector({formats:nf})}catch{r=null}r||await fr();let a=async()=>{if(cn)return;if(fn||!n.videoWidth){s();return}fn=!0;let l=performance.now();try{if(r){let c=await r.detect(n),d=c&&c[0];d&&d.rawValue&&t({text:String(d.rawValue).trim(),format:d.format||"",ms:performance.now()-l,canvas:di(n)})}else{let c=di(n,960),d=await of(c);if(!d){skannVarv=skannVarv+1;if(skannVarv%2==0)d=await of(kontrastRuta(c),rfGlare());if(!d&&skannVarv%3==0)d=await of(c,!0)}d&&d.text&&t({...d,canvas:c})}}catch{}fn=!1,s()};function s(){cn||(n.requestVideoFrameCallback?n.requestVideoFrameCallback(()=>{a()}):requestAnimationFrame(()=>{a()}))}s()}function sf(t){let e=(t.words||[]).map(r=>({text:r.text,confidence:r.confidence})),n=[];for(let r of t.words||[])for(let a of r.symbols||[])n.push({symbol:a.text,confidence:a.confidence});return{text:t.text||"",confidence:t.confidence,tecken:n,ord:e}}async function lf(){return cr||(cr=(async()=>{if(!window.Tesseract)throw new Error("Sifferl\xE4sningen saknas.");let t=document.baseURI;return window.Tesseract.createWorker("eng",1,{workerPath:new URL("vendor/tesseract/worker.min.js",t).href,corePath:new URL("vendor/tesseract/",t).href,langPath:new URL("vendor/tessdata",t).href,workerBlobURL:!1})})()),cr}async function dn(t,e,n){let r=await lf();await r.setParameters({user_defined_dpi:"300",tessedit_char_whitelist:e,tessedit_pageseg_mode:n});let{data:a}=await r.recognize(t);return sf(a)}async function ki(t){return(await dn(t,"0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-.,;: ","6")).text||""}function cf(t,e){let n=document.createElement("canvas");n.width=Math.max(1,e.w),n.height=Math.max(1,e.h);let r=n.getContext("2d");return r.fillStyle="#fff",r.fillRect(0,0,n.width,n.height),r.drawImage(t,e.x,e.y,e.w,e.h,0,0,n.width,n.height),n}async function vi(t){let e=fi(t.width,t.height,ci([])),n=cf(t,e);try{let r=await dn(n,"0123456789-","7"),a=await dn(n,"0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-","7");return ia(r,a)}catch{return{saker:!1,id:"",ordernr:"",pos:"",orsak:"ocr"}}}async function mi(t){let e=await ff(t);return(await dn(e,"0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-","6")).text||""}function ff(t){return new Promise((e,n)=>{let r=URL.createObjectURL(t),a=new Image;a.onload=()=>{let s=document.createElement("canvas");s.width=a.naturalWidth||a.width,s.height=a.naturalHeight||a.height,s.getContext("2d").drawImage(a,0,0),URL.revokeObjectURL(r),e(s)},a.onerror=()=>{URL.revokeObjectURL(r),n(new Error("Kunde inte l\xE4sa bilden."))},a.src=r})}function yi(t){let e=t.slice().sort((a,s)=>a.x-s.x),n="",r=null;for(let a of e){let s=String(a.str||"");if(!s)continue;let l=Number.isFinite(a.bredd)?a.bredd:s.length*6;r!=null&&a.x-r>6&&(n+=" "),n+=s,r=a.x+l}return n.trim()}function bi(t){let e=(t||[]).map(s=>({str:String(s.str||""),x:Number(s.x)||0,y:Number(s.y)||0,bredd:Number(s.bredd)||0})).filter(s=>s.str.trim());e.sort((s,l)=>l.y-s.y||s.x-l.x);let n=[],r=[],a=null;for(let s of e)a==null||Math.abs(s.y-a)>3?(r.length&&n.push(yi(r)),r=[s],a=s.y):r.push(s);return r.length&&n.push(yi(r)),n.filter(Boolean).join(`
`)}var wi=100,uf=8,hr=null;function df(){return hr||(hr=(async()=>{let t=document.baseURI,e=await import(new URL("vendor/pdfjs/pdf.min.mjs",t).href);return e.GlobalWorkerOptions.workerSrc=new URL("vendor/pdfjs/pdf.worker.min.mjs",t).href,e})()),hr}function pf(t){return(t||[]).map(e=>({str:e.str,x:e.transform?e.transform[4]:0,y:e.transform?e.transform[5]:0,bredd:e.width||0}))}async function hf(t){let e=Math.min(t.numPages,wi),n=[];for(let r=1;r<=e;r+=1){let s=await(await t.getPage(r)).getTextContent();n.push(bi(pf(s.items)))}return{text:n.filter(Boolean).join(`
`),trunkerad:t.numPages>e,antal:t.numPages}}async function gf(t,e){let n=Math.min(t.numPages,uf),r=[];for(let a=1;a<=n;a+=1){e&&e(`L\xE4ser sida ${a} av ${n}\u2026`);let s=await t.getPage(a),l=s.getViewport({scale:1.6}),c=document.createElement("canvas");c.width=Math.ceil(l.width),c.height=Math.ceil(l.height),await s.render({canvasContext:c.getContext("2d"),viewport:l}).promise,r.push(await ki(c))}return r.filter(Boolean).join(`
`)}async function $i(t,e){let n=await df(),r=document.baseURI,a;try{a=await n.getDocument({data:t instanceof Uint8Array?t:new Uint8Array(t),cMapUrl:new URL("vendor/pdfjs/cmaps/",r).href,cMapPacked:!0,standardFontDataUrl:new URL("vendor/pdfjs/standard_fonts/",r).href}).promise}catch{throw new Error("Kunde inte l\xE4sa PDF-filen.")}e&&e("L\xE4ser PDF\u2026");let s=await hf(a),l=Qt(s.text);if(!l.ok){e&&e("Ingen text i filen. L\xE4ser sidorna\u2026");let c=await gf(a,e),d=Qt(c);(d.ok||d.rader.length)&&(l=d)}return s.trunkerad&&(l.varningar=l.varningar||[],l.varningar.push(`Bara de f\xF6rsta ${wi} sidorna l\xE4stes.`)),!l.ok&&!(l.varningar||[]).length&&(l.varningar=["Inga ordernummer hittades i PDF-filen."]),l}var Nt;function Wt(){let t=window.AudioContext||window.webkitAudioContext;if(!t)return null;Nt||(Nt=new t),Nt.state==="suspended"&&Nt.resume();try{let e=Nt.createBuffer(1,1,Nt.sampleRate||22050),n=Nt.createBufferSource();n.buffer=e,n.connect(Nt.destination),n.start(0)}catch{}return Nt}function Ee(t,e,n,r,a){let s=t.createOscillator(),l=t.createGain();s.type=a||"sine",s.frequency.value=e,l.gain.setValueAtTime(1e-4,t.currentTime+n),l.gain.exponentialRampToValueAtTime(.12,t.currentTime+n+.02),l.gain.exponentialRampToValueAtTime(1e-4,t.currentTime+n+r),s.connect(l),l.connect(t.destination),s.start(t.currentTime+n),s.stop(t.currentTime+n+r+.02)}function Pe(){let t=Wt();t&&Ee(t,988,0,.08)}function gr(){let t=Wt();t&&(Ee(t,1174,0,.09),Ee(t,1568,.12,.14))}function xi(){let t=Wt();t&&Ee(t,880,0,.08)}function hn(){let t=Wt();t&&Ee(t,140,0,.24,"square")}function Rd(){let t=Wt();t&&Ee(t,660,0,.06)}function gn(){navigator.vibrate&&navigator.vibrate(40)}function kn(){navigator.vibrate&&navigator.vibrate([200,100,200,100,280])}var ut=ja(),bt=Ja(localStorage,()=>ut),O=null,kf=!1,kr=!1,Si=0,u={vy:"hem",fel:"",upptagen:!1,upptagenText:"",fack:"",bevapnad:!1,skannade:0,hanteraAntal:0,hanteraSen:[],ko:0,senasteMs:0,saknasNotis:null,valdKod:"",inmatning:"",plock:null,filter:"klar",forhands:null,sokTraffar:null,tautTraffar:null,tautVal:null,inloggad:!1,scriptUrl:"",installSvar:"",klarBanner:null,varning:"",operator:"",operatorUtkast:"",operatorFraga:"",bekraftaOrder:"",angraOrder:"",raknare:"",appUrl:"",kanInstallera:!1,listaSok:"",ladaFilter:"alla",helaFilter:"alla",oppetFack:"",visaManuell:!1,manuellKod:"",ficklampa:!1,ficklampaFinns:!0,kameraFel:"",klaraKvar:0,lager:[],fackGrupper:[],inventeringLage:!1,redanNotis:"",zoomFinns:!1,zoomNiva:1.5,skannLjud:!0,menyOppen:!1,sikte:"",invLjud:!0,invRaknare:"",invSumma:null,senasteScan:null,synkLage:"lokal",synkFel:!1,synkFelAntal:0,synkRutaOppen:!1,bananShot:!1,foreSkanna:"klar",aktivOrdernr:"",plockBockade:{},plockBekrafta:!1,plockKlarNotis:"",fackSkannade:0},yr=0,Me=null,br=null,ue=new Set,$r=!1,vf=0;function mf(){u.inloggad=pickrInloggad(),u.ko=bt.langd(),typeof navigator<"u"&&navigator.onLine===!1?u.synkLage="offline":(u.synkFelAntal||0)>=3||u.ko?u.synkLage="fel":u.synkLage="synkad",u.operator=La(localStorage),u.appUrl=location.href.split("#")[0];let t=ct(),e=$t(t.plock,t.lager);if(u.raknare=ma(e),u.plock=e,u.klaraKvar=e.klaraKvar||0,u.lager=t.lager,u.fackGrupper=Wa(t.lager,e.ordrar),O&&O.inventering){let n=O.invBesokta.size;u.invRaknare=`Fack ${O.fack||"\u2014"} \xB7 ${O.seddaSession.size} skannade i ${n} fack`}O&&(u.fack=O.fack,u.bananShot=!!O.bananShot,u.bevapnad=O.vantarFack,u.skannade=O.seddaSession.size,u.hanteraAntal=O.hanteraSen.length,u.hanteraSen=O.hanteraSen.slice());u.fackSkannade=O&&O.fack?(O.seddaIFack.get(O.fack)||new Set).size:0}function vyKraverLogin(vy,inventeringLage){if(vy==="inventering")return!!inventeringLage;return vy==="klar"||vy==="plockorder"||vy==="plock"||vy==="hela"||vy==="fackvy"||vy==="taut"||vy==="taut-bekrafta"||vy==="sok"||vy==="inventering-klar"||vy==="plock-in"||vy==="plock-forhands"||vy==="operator"}function M(){mf();if(!u.inloggad&&vyKraverLogin(u.vy,u.inventeringLage)){u.vy="hem",u.inventeringLage=!1,u.menyOppen=!1}document.body.classList.toggle("inventering",u.vy==="inventering"),document.getElementById("app").innerHTML=qa(u),yf(),bindSvep();let e=document.getElementById("kil");e&&document.activeElement===e&&e.blur()}function yf(){let t=document.getElementById("qr");if(!t)return;let e=ta(0,"M");e.addData(u.appUrl||location.href),e.make(),t.innerHTML=e.createSvgTag(6,2)}
function plockRadFranNyckel(nyckel){let vyEl=document.getElementById("plockorder");if(!vyEl)return null;let rader=vyEl.querySelectorAll(".plock-rad");for(let i=0;i<rader.length;i++)if(rader[i].getAttribute("data-nyckel")===nyckel)return rader[i];return null}
function uppdateraPlockBock(nyckel){let rad=plockRadFranNyckel(nyckel);if(!rad)return!1;let checked=!!(u.plockBockade&&u.plockBockade[nyckel]);rad.classList.toggle("bockad",checked);rad.setAttribute("aria-pressed",checked?"true":"false");let kryss=rad.querySelector(".plock-kryss");if(kryss){kryss.classList.toggle("checked",checked);kryss.classList.remove("rita");if(checked){void kryss.offsetWidth;kryss.classList.add("rita")}let tecken=kryss.querySelector(".plock-kryss-tecken");if(tecken)tecken.textContent=checked?"\u2713":""}let order=(u.plock&&u.plock.ordrar||[]).find(o=>o.ordernr===u.aktivOrdernr);let bitar=plockorderBitar(order);let bockade=bitar.filter(p=>u.plockBockade&&u.plockBockade[p.nyckel]).length;let rak=document.getElementById("plock-bock-raknare");if(rak){rak.textContent=bockade+" / "+bitar.length;rak.classList.remove("pop");void rak.offsetWidth;rak.classList.add("pop")}let bar=document.querySelector("#plock-progress span");if(bar)bar.style.transform="scaleX("+(bitar.length?bockade/bitar.length:0)+")";let knapp=document.querySelector('#plockorder [data-akt="plockorder-plocka"]');if(knapp){let alla=plockorderAllaBockade(u,bitar);knapp.disabled=!alla;knapp.textContent=plockKvarText(Math.max(0,bitar.length-bockade))}return!0}
function listaKortHtml(){if(u.vy==="klar"||u.vy==="plock"){if(!u.plock||!u.plock.antal)return"";let e=u.lager||[],n=(u.plock.ordrar||[]).filter(c=>c.klass==="klar"),a=u.ladaFilter||"alla",s=tr(n,e,{fraga:u.listaSok,lada:a});return s.length?s.map(c=>Ha(c,u)).join(""):'<p class="led">Inga ordrar i det h\xE4r urvalet.</p>'}if(u.vy==="hela"){if(!u.plock||!u.plock.antal)return"";let e=u.helaFilter||"alla",n=tr(u.plock.ordrar,u.lager||[],{fraga:u.listaSok,filter:e});return n.length?n.map(a=>Ha(a,u)).join(""):'<p class="led">Ingen order matchar.</p>'}return""}
function fackListaHtml(){let e=u.fackGrupper||[],n=(u.listaSok||"").trim();return e.filter(s=>!n||s.fack===n||s.skivor.some(l=>l.serienr===n||l.ordernr.endsWith(n)||l.ordernr===n)).map(s=>{let c=u.oppetFack===s.fack?`<ul class="fack-skivor">${s.skivor.map(g=>`<li><strong>${L(g.id)}</strong><span>${L(g.serienr)}${g.beskrivning?` \xB7 ${L(g.beskrivning)}`:""} \xB7 ${L(g.lage)}</span></li>`).join("")}</ul>`:"",d=s.fack==="Banan";return`<button type="button" class="fackrad${d?" banan":""}" data-akt="oppna-fack" data-fack="${L(s.fack)}"><span class="fack-siffra${d?" lang":""}">${L(d?"Banan":s.fack)}</span><span>${d?"Plats \xB7 ":""}${s.antal} ${s.antal===1?"skiva":"skivor"}</span></button>${c}`}).join("")||'<p class="led">Inga skivor i fack.</p>'}
function uppdateraListaSok(){mf();if(u.vy==="fackvy"){let lista=document.getElementById("fack-lista");if(!lista){M();return}lista.innerHTML=fackListaHtml();return}let lista=document.getElementById("plock-lista");if(!lista){M();return}lista.innerHTML=listaKortHtml()}
var sokTimer=0,svepAktiv=!1,svepStartX=0,svepX=0,svepMax=0,svepKlar=!1,svepPekare=null;
function svepMatt(){let track=document.getElementById("plock-svep"),tum=document.getElementById("plock-svep-tumme");if(!track||!tum)return 0;return Math.max(0,track.clientWidth-tum.offsetWidth-12)}
function sattSvep(x,fjader){let tum=document.getElementById("plock-svep-tumme");if(!tum)return;tum.classList.toggle("fjadrar",!!fjader);tum.style.transform="translate3d("+x+"px,0,0)"}
function svepKlientX(ev){if(ev.touches&&ev.touches[0])return ev.touches[0].clientX;if(ev.changedTouches&&ev.changedTouches[0])return ev.changedTouches[0].clientX;return ev.clientX}
function svepStart(ev){let mal=ev.target&&ev.target.closest&&ev.target.closest("#plock-svep");if(!mal||svepKlar)return;svepAktiv=!0;svepMax=svepMatt();svepStartX=svepKlientX(ev)-svepX;svepPekare=ev.pointerId;if(mal.setPointerCapture&&ev.pointerId!=null)try{mal.setPointerCapture(ev.pointerId)}catch(e){}ev.preventDefault()}
function svepMove(ev){if(!svepAktiv||svepKlar)return;let x=Math.max(0,Math.min(svepMax,svepKlientX(ev)-svepStartX));svepX=x;sattSvep(x,!1);ev.preventDefault()}
function svepSlut(ev){if(!svepAktiv)return;svepAktiv=!1;let x=svepX;if(svepMax>0&&x>=svepMax*0.84){svepKlar=!0;sattSvep(svepMax,!1);plockorderBekrafta();return}svepX=0;sattSvep(0,!0)}
function bindSvep(){svepAktiv=!1;svepX=0;svepKlar=!1;sattSvep(0,!1)}
function skakaEl(el){if(!el)return;el.classList.remove("skaka");void el.offsetWidth;el.classList.add("skaka")}
function xr(t){return la({plock:t.plock,mappning:t.mappning,iFack:t.lager.filter(e=>e.status==="i fack"),fack:[...new Set(t.lager.map(e=>e.fack).filter(Boolean))],inventering:u.inventeringLage})}function Sr(t){let e=ct(),n=e.lager.findIndex(r=>r.status==="i fack"&&r.serienr===t.serienr);n>=0?e.lager[n]={...e.lager[n],...t,fack:e.lager[n].fack}:e.lager.push(t),pt(e),n<0&&!u.inventeringLage&&bt.lagg({typ:"in",rad:t})}function Pi(t){let e=ct();e.mappning.some(n=>n.serienr===t.serienr)||(e.mappning.push({...t,tid:yt()}),pt(e)),bt.lagg({typ:"mappning",rad:{...t,tid:yt()}})}function bf(t,e){if(!e||!e.length)return;let n=new Set(e),r=ct();for(let a of r.lager)a.fack!==t||a.status!=="i fack"||!a.serienr||(a.flagga=n.has(a.serienr)?"":"saknas?");pt(r),bt.lagg({typ:"saknas",fack:t,sedda:e})}function Be(t,e,n){let r=document.getElementById("flash");r.className=t==="fel"?"flash-fel":"flash-ok",r.hidden=!1,r.replaceChildren();let a=document.createElement("p");a.className="flash-rubrik",a.textContent=e;let s=document.createElement("p");s.className="flash-id",s.textContent=n,r.append(a,s),clearTimeout(Si),Si=setTimeout(()=>{r.hidden=!0},t==="fel"?1400:340)}function Mi(){let t=ct();return $t(t.plock,t.lager).ordrar.filter(e=>e.klass==="klar")}function Bi(t){let e=Mi(),n=new Set(e.map(a=>a.ordernr)),r=null;return t&&n.has(t)&&!ue.has(t)?r=e.find(a=>a.ordernr===t):r=e.find(a=>!ue.has(a.ordernr))||null,ue=n,r?(u.klarBanner=va(r),clearTimeout(yr),yr=setTimeout(()=>{u.klarBanner=null,u.vy==="inventering"&&M()},_a),!0):!1}function wf(){ue=new Set(Mi().map(t=>t.ordernr)),$r=!0}var Ti=0;function ne(t){u.sikte=t,clearTimeout(Ti),Ti=setTimeout(()=>{u.sikte="",u.vy==="inventering"&&M()},420)}var vn=0;function vr(t){u.senasteScan={...t,tidMs:Date.now(),angra:t.typ==="sparad"||t.typ==="flyttad",blek:!1,ut:!1},clearTimeout(vn),vn=setTimeout(()=>{if(!u.senasteScan)return;u.senasteScan.ut=!0;let toast=document.getElementById("senaste-scan");if(toast){toast.classList.remove("visa");toast.classList.add("ut")}vn=setTimeout(()=>{if(u.senasteScan&&u.senasteScan.ut){u.senasteScan=null;u.vy==="inventering"&&M()}},140)},1500)}function Ai(t,e){if(!O)return;O.seddaSession.delete(t),O.ignoreraTill.delete(t);let n=O.seddaIFack.get(e);if(n&&n.delete(t),O.inventering){let r=O.invBesokta.get(e);r&&r.delete(t)}}function $f(){let t=u.senasteScan;if(!t||!t.angra||!t.serienr)return;let e=ct();if(nn(e.lager,{serienr:t.serienr,typ:t.typ,fran:t.fran,nu:yt()}).ok){if(pt(e),O)if(t.typ==="flyttad"){let r=O.iFack.find(a=>a.serienr===t.serienr&&a.status==="i fack");r&&(r.fack=t.fran),Ai(t.serienr,t.fack),t.fran&&O.inventering&&O.invBesokta.has(t.fran)&&O.invBesokta.get(t.fran).add(t.serienr)}else O.iFack=O.iFack.filter(r=>r.serienr!==t.serienr),Ai(t.serienr,t.fack);if(!u.inventeringLage){let r=bt.ko().some(a=>a.typ==="in"&&a.rad&&a.rad.serienr===t.serienr);bt.behall(a=>!(a.typ==="in"&&a.rad&&a.rad.serienr===t.serienr)),(!r||t.typ==="flyttad")&&bt.lagg({typ:"angraScan",serienr:t.serienr,scanTyp:t.typ,fran:t.fran||""})}t.ordernr&&ue.delete(t.ordernr),u.klarBanner=null,u.varning="",u.senasteScan={text:"\xC5ngrad",angra:!1,blek:!1,tidMs:Date.now()},clearTimeout(vn),vn=setTimeout(()=>{u.senasteScan&&u.senasteScan.text==="\xC5ngrad"&&(u.senasteScan=null),u.vy==="inventering"&&M()},1600),M()}}function Le(t,e,n){if(!O)return;let r=performance.now(),a=fa(O,{text:t,format:e,nu:yt(),nuMs:performance.now()}),s=Math.round(performance.now()-r);if(window.__FACK_MS=s,u.senasteMs=s,e&&pi(e),a.typ==="flyttad"){let l=ct(),c=l.lager.find(d=>d.status==="i fack"&&d.serienr===a.kod);c&&(c.fack=a.rad.fack),pt(l),vr({typ:"flyttad",serienr:a.kod,fack:a.rad.fack,fran:a.fran,ordernr:a.rad.ordernr||""}),redanLugn(a.kod),M();return}if(a.typ==="sparad"){if(Sr(a.rad),vr({typ:"sparad",serienr:a.rad.serienr,fack:a.rad.fack,ordernr:a.rad.ordernr||""}),u.inventeringLage){u.varning=a.utanfor?a.varning:"",mr(),ne(a.utanfor?"fel":"ok"),M();return}let l=a.rad.ordernr?Bi(a.rad.ordernr):!1;a.utanfor?(u.varning=a.varning,fe()&&hn(),kn(),ne("fel")):l?(u.varning="",fe()?gr():navigator.vibrate&&navigator.vibrate(40),ne("ok")):(u.varning="",fe()?(Pe(),gn()):navigator.vibrate&&navigator.vibrate(40),ne("ok"))}else a.typ==="fack"?(u.varning="",vr({typ:"fack",fack:O.fack}),a.saknas&&a.saknas.sedda&&a.saknas.sedda.length?(bf(a.saknas.fack,a.saknas.sedda),u.saknasNotis=a.saknas):u.saknasNotis=null,u.inventeringLage?mr():fe()?xi():navigator.vibrate&&navigator.vibrate(40),ne("ok")):a.typ==="redan"?redanLugn(a.kod):a.typ==="dubblett"||a.typ==="behover-fack"?(u.varning=a.meddelande,fe()&&hn(),kn(),ne("fel"),Be("fel",a.typ==="dubblett"?"Dubblett":"Obs",a.meddelande),0):a.typ==="hantera"&&(fe()&&hn(),kn(),Be("fel","Ok\xE4nd kod",a.kod),n&&a.orsak==="okand"&&xf(a.kod,n));M();if(u.varning){skakaEl(document.getElementById("skann-varning"))}let pill=document.getElementById("aktiv-fack-pill");if(pill){pill.classList.remove("pop");void pill.offsetWidth;pill.classList.add("pop")}}async function xf(t,e){if(!kr){kr=!0;try{let n=await vi(e);if(!n.saker||!O||!O.hanteraSen.some(a=>a.kod===t))return;let r=_n(O,{serienr:t,ordernr:n.ordernr,pos:n.pos,fack:O.fack,nu:yt()});if(!r)return;Pi(r.post),r.rad&&(Sr(r.rad),Pe(),Be("ok","Sparat",r.rad.id)),M()}finally{kr=!1}}}function Tr(t){let e=ct();if(t.plock&&(e.plock=t.plock),t.mappning){let c=new Set(e.mappning.map(d=>d.serienr));for(let d of t.mappning)c.has(d.serienr)||e.mappning.push(d)}let n=new Map((t.iFack||[]).map(c=>[c.serienr,c])),r=bt.ko(),a=[];for(let c of r){if(c.typ!=="in"||!c.rad){a.push(c);continue}let d=n.get(c.rad.serienr);d&&d.fack!==c.rad.fack||a.push(c)}bt.behall(c=>a.includes(c));let s=ua(t.iFack||[],a);for(let c of bt.ko())if(c.typ==="angraScan")if(c.scanTyp==="flyttad"&&c.fran){let d=s.find(g=>g.serienr===c.serienr);d&&(d.fack=c.fran)}else s=s.filter(d=>d.serienr!==c.serienr);let l=e.lager.filter(c=>c.status!=="i fack"&&c.status!=="plockad");e.lager=l.concat(s).concat(t.plockade||[]),t.plocklogg&&(e.plocklogg=t.plocklogg);for(let c of bt.ko())c.typ==="plocka"&&Te(e.lager,e.plock,c),c.typ==="angra"&&Ae(e.lager,e.plock,c);if(pt(e),O){let c={fack:O.fack,seddaSession:O.seddaSession,seddaIFack:O.seddaIFack,hanteraSen:O.hanteraSen,bananShot:O.bananShot,bananFore:O.bananFore,vantarFack:O.vantarFack,invBesokta:O.invBesokta,inventering:O.inventering,ignoreraTill:O.ignoreraTill,fackFormat:O.fackFormat,serieFormat:O.serieFormat,kandaFack:O.kandaFack};O=xr(e),O.fack=c.fack,O.seddaSession=c.seddaSession,O.seddaIFack=c.seddaIFack,O.hanteraSen=c.hanteraSen,O.bananShot=c.bananShot,O.bananFore=c.bananFore,O.vantarFack=c.vantarFack,O.invBesokta=c.invBesokta,O.inventering=c.inventering,O.ignoreraTill=c.ignoreraTill,O.fackFormat=c.fackFormat,O.serieFormat=c.serieFormat;for(let d of c.kandaFack||[])O.kandaFack.add(d)}}var deSnap="",plockKlarTimer=0;function plockorderTillKlar(){clearTimeout(plockKlarTimer),plockKlarTimer=0,u.plockKlarNotis="",u.aktivOrdernr="",u.plockBockade={},u.plockBekrafta=!1,u.vy="klar",wr()}async function plockorderBekrafta(){let nr=u.aktivOrdernr;if(!nr)return;if(!u.operator){u.operatorFraga=nr,u.operatorUtkast="",u.vy="klar",M();return}await Fi(nr,"plocka");let order=(u.plock&&u.plock.ordrar||[]).find(o=>o.ordernr===nr);if(!order||!order.plockad)return;u.vy="plockorder",u.plockKlarNotis=nr,u.plockBekrafta=!1,M(),clearTimeout(plockKlarTimer),plockKlarTimer=setTimeout(()=>{u.plockKlarNotis===nr&&plockorderTillKlar()},1100)}async function de(t){if(pickrInloggad())try{let e=await ut.anropa({action:"startInventering"});if(!e||!e.ok)throw new Error("inget svar");let n=JSON.stringify({lager:[e.iFack||[],e.plockade||[]],plock:e.plock||[],mappning:e.mappning||[]}),r=n===deSnap,a=kf,s=u.fel,o=(u.synkFelAntal||0)>=3;synkOk();let l=(u.synkFelAntal||0)>=3;if(t&&r&&a&&!s&&o===l)return;s&&(u.fel=""),Tr(e),deSnap=n,kf=!0,$r&&u.vy==="inventering"&&Bi()&&gr(),u.vy==="plock"&&(u.plock=$t(ct().plock,ct().lager)),(u.vy==="inventering"||u.vy==="plock"||u.vy==="klar"||u.vy==="hela"||u.vy==="fackvy"||u.vy==="plockorder"||u.vy==="hem")&&M()}catch{synkMiss(),t||(u.fel="Ingen kontakt. Skannar mot det som finns i telefonen."),M()}}async function Ci(){Wt(),ee(),u.fel="",u.upptagen=!1,u.upptagenText="",u.vy="inventering",O=xr(ct()),wf(),u.saknasNotis=null,u.varning="",u.redanNotis="",u.kameraFel="",u.ficklampa=!1,M(),Cf(),de(!0);try{if(await pr(e=>Le(e.text,e.format,e.canvas)),u.vy!=="inventering")return;u.ficklampaFinns=ur(),M()}catch(e){if(u.vy!=="inventering")return;u.kameraFel="Kameran \xE4r inte tillg\xE4nglig. Skriv koden eller anv\xE4nd skannern.",u.fel=e.message,u.ficklampaFinns=!1,M()}let t=document.getElementById("kil");t&&t.blur()}function Sf(){let t=xt(u.inmatning.slice(0,8),u.inmatning.slice(8));if(!t||!u.valdKod||!O)return;let e=_n(O,{serienr:u.valdKod,ordernr:t.slice(0,8),pos:t.slice(9),fack:O.fack,nu:yt()});e&&(Pi(e.post),e.rad&&Sr(e.rad),u.inmatning="",u.vy="inventering",Pe(),gn(),M(),Tf())}async function Tf(){if(u.vy==="inventering")try{await pr(t=>Le(t.text,t.format,t.canvas))}catch(t){u.fel=t.message,M()}}async function Ii(t,e){let n=t.name.toLowerCase();if(n.endsWith(".xls")&&!n.endsWith(".xlsx"))throw new Error("Gamla .xls-filer st\xF6ds inte. Spara som .xlsx eller .csv.");return n.endsWith(".pdf")||t.type==="application/pdf"?$i(await t.arrayBuffer(),e):n.endsWith(".xlsx")||t.type&&t.type.includes("spreadsheet")?zn(Ma(new Uint8Array(await t.arrayBuffer()))):t.type&&t.type.startsWith("image/")||/\.(png|jpe?g|webp|gif)$/.test(n)?Qt(await mi(t)):Qt(await t.text())}function Af(){if(!u.forhands||!u.forhands.ok)return;let t=ct(),e=yt();t.plock=u.forhands.rader.map((n,r)=>({rad:String(r+1),...n,tid:e})),t.plockMeta=u.forhands.meta||{},pt(t),u.plock=$t(t.plock,t.lager),u.vy="klar",u.forhands=null,u.klarBanner=null,ue=new Set,$r=!0,ut.anropa({action:"sparaPlocklista",rader:t.plock}).then(()=>de(!0)).catch(()=>{u.fel="Listan finns i telefonen men n\xE5dde inte kalkylbladet. F\xF6rs\xF6k igen p\xE5 n\xE4tet.",M()}),M()}async function Fi(t,e){let n=ct(),r=yt(),a=new Date().toISOString(),s=n.plockMeta&&n.plockMeta.plocklistenummer||"",c=(e==="plocka"?Te:Ae)(n.lager,n.plock,{ordernr:t,operator:u.operator,nu:r,iso:a,plocklistenr:s});if(!c.ok){u.fel=c.message,M();return}if(n.plocklogg=n.plocklogg||[],n.plocklogg.push(c.logg),pt(n),u.bekraftaOrder="",u.angraOrder="",u.plock=$t(n.plock,n.lager),O&&(O=xr(n)),M(),!0)try{let d=await ut.anropa({action:e==="plocka"?"plockaOrder":"angraPlock",ordernr:t,operator:u.operator,nu:r,iso:a,plocklistenr:s});if(!d||!d.ok)throw new Error(d&&d.message||"Kunde inte spara.");Tr(d),u.plock=$t(ct().plock,ct().lager),M()}catch{bt.lagg({typ:e,ordernr:t,operator:u.operator,nu:r,iso:a,plocklistenr:s})}}function fe(){return u.inventeringLage?u.invLjud!==!1:u.skannLjud!==!1}function mr(){if(u.invLjud){Pe(),gn();return}navigator.vibrate&&navigator.vibrate(40),document.body.classList.add("inv-blixt"),setTimeout(()=>document.body.classList.remove("inv-blixt"),180)}var RdT=0,RdB=0;function redanLugn(t){u.varning="",u.redanNotis=t||"",clearTimeout(RdT),RdT=setTimeout(()=>{u.redanNotis="",u.vy==="inventering"&&M()},1100),fe()&&Rd(),gn(),ne("ok"),document.body.classList.add("inv-blixt"),clearTimeout(RdB),RdB=setTimeout(()=>document.body.classList.remove("inv-blixt"),180)}async function Ei(){if(!O||!O.inventering)return;let t=ct(),e=yt(),n={},r=[];for(let[l,c]of O.invBesokta)n[l]=[...c],r.push(...c);rn(t.lager,n,e),pt(t);let a=t.lager.filter(l=>l.status==="i fack"&&n[l.fack]&&n[l.fack].includes(l.serienr));try{let l=await ut.anropa({action:"sparaInventering",besokta:n,rader:a});l&&l.ok&&Tr(l)}catch{bt.lagg({typ:"inventering",besokta:n,rader:a}),synkMiss(),u.fel="Inventeringen finns i telefonen men n\xE5dde inte kalkylbladet."}let s=ct();u.invSumma=$a(s.lager,s.plock,r,Object.keys(n).length),u.inventeringLage=!1,Ct(),u.vy="inventering-klar",M()}function Ct(){ee(),If(),u.ficklampa=!1,u.zoomFinns=!1,u.visaManuell=!1;let t=document.getElementById("kil");t&&(t.value="",t.blur())}function Li(){Ct(),u.inventeringLage=!1,u.menyOppen=!1;if(!pickrInloggad()){u.vy="hem",M();return}let t=u.foreSkanna==="hela"||u.foreSkanna==="fackvy"?u.foreSkanna:"klar";u.vy=t,t==="klar"?wr():M()}async function Cf(){try{navigator.wakeLock&&navigator.wakeLock.request&&(Me=await navigator.wakeLock.request("screen"))}catch{Me=null}}function If(){Me&&(Me.release().catch(()=>{}),Me=null)}function wr(){let t=ct();u.plock=$t(t.plock,t.lager),u.vy!=="hela"&&u.vy!=="fackvy"&&(u.vy="klar"),M()}function Oi(t){let e=ct(),n=/^(\d{8})-(\d{2,3})$/.exec(m(t)),r=n?le(e.lager,{ordernr:n[1],pos:n[2]},yt()):le(e.lager,{serienr:m(t)},yt());r.code==="flera"?(u.tautTraffar=r.traffar,u.fel=r.message):r.ok||r.rad?(u.tautVal=r.rad,u.vy="taut-bekrafta",u.fel=""):r.traffar&&r.traffar.length===1?(u.tautVal=r.traffar[0],u.vy="taut-bekrafta"):u.fel=r.message||"Ingen tr\xE4ff.",M()}async function Ff(){if(!u.tautVal)return;let t=u.tautVal,e=await ut.anropa({action:"taUt",serienr:t.serienr,ordernr:t.ordernr,pos:t.pos,tid:t.tid,fack:t.fack});if(!e.ok){u.fel=e.message,M();return}let n=ct(),r=n.lager.findIndex(a=>a.status==="i fack"&&a.serienr===t.serienr&&a.fack===t.fack&&a.tid===t.tid);r>=0&&(n.lager[r]=e.rad),pt(n),u.vy="hem",u.tautVal=null,M(),Be("ok","Uttagen",e.rad.id||"")}function Ef(t,e){if(Wt(),t==="hem"){Ct(),u.menyOppen=!1,u.vy="hem",u.fel="",M();return}if(!pickrInloggad()&&(t==="start-inventering"||t==="plock"||t==="plock-klar"||t==="nav-klar"||t==="nav-hela"||t==="nav-fack"||t==="ta-ut"||t==="sok"||t==="plock-ny"||t==="byt-operator"||t==="oppna-meny")){u.vy="hem",u.menyOppen=!1,M();window.PickrVisaLogin&&window.PickrVisaLogin("Logga in för att fortsätta.");return}if(t==="inventering"){if(u.vy==="inventering"){u.inventeringLage?Ei():Li();return}u.vy==="klar"||u.vy==="hela"||u.vy==="fackvy"?u.foreSkanna=u.vy:u.foreSkanna||(u.foreSkanna="klar"),u.inventeringLage=!1,Ci();return}if(t==="start-inventering"){u.vy==="klar"||u.vy==="hela"||u.vy==="fackvy"?u.foreSkanna=u.vy:u.foreSkanna||(u.foreSkanna="klar"),u.menyOppen=!1,u.inventeringLage=!0,u.invLjud=localStorage.getItem("fack-inv-ljud")!=="0",Ci();return}if(t==="inv-ljud"){u.invLjud=!0,localStorage.setItem("fack-inv-ljud","1"),M();return}if(t==="inv-tyst"){u.invLjud=!1,localStorage.setItem("fack-inv-ljud","0"),M();return}if(t==="avsluta-inventering"){Ei();return}if(t==="nav-klar"||t==="klar"){Ct(),clearTimeout(plockKlarTimer),u.plockKlarNotis="",u.aktivOrdernr="",u.plockBockade={},u.plockBekrafta=!1,u.vy="klar",u.listaSok=u.listaSok||"",wr();return}if(t==="plockorder-tillbaka"){plockorderTillKlar();return}if(t==="oppna-plockorder"){if(!pickrInloggad()){u.vy="hem",M();window.PickrVisaLogin&&window.PickrVisaLogin("Logga in f\xF6r att forts\xE4tta.");return}let n=e.dataset.ordernr||"",r=(u.plock&&u.plock.ordrar||[]).find(o=>o.ordernr===n);if(!r||r.klass!=="klar"||r.plockad)return;u.vy="plockorder",u.aktivOrdernr=n,u.plockBockade={},u.plockBekrafta=!1,u.plockKlarNotis="",M();return}if(t==="plock-bocka"){let n=e.dataset.nyckel||"";if(!n)return;u.plockBockade=u.plockBockade||{},u.plockBockade[n]=!u.plockBockade[n],u.plockBekrafta=!1,uppdateraPlockBock(n)||M();return}if(t==="plockorder-plocka"){let n=(u.plock&&u.plock.ordrar||[]).find(o=>o.ordernr===u.aktivOrdernr),r=plockorderBitar(n);if(!plockorderAllaBockade(u,r))return;u.plockBekrafta=!0,M();return}if(t==="plockorder-nej"){u.plockBekrafta=!1,M();return}if(t==="plockorder-ja"){plockorderBekrafta();return}if(t==="nav-hela"){Ct(),u.vy="hela",M();return}if(t==="nav-fack"){Ct(),u.vy="fackvy",M();return}if(t==="lada-filter"){u.ladaFilter=e.dataset.lada,M();return}if(t==="hela-filter"){u.helaFilter=e.dataset.filter,M();return}if(t==="oppna-fack"){u.oppetFack=u.oppetFack===e.dataset.fack?"":e.dataset.fack,M();return}if(t==="visa-manuell"){if(u.visaManuell=!u.visaManuell,u.menyOppen=!1,M(),u.visaManuell){let n=document.getElementById("manuell-kod");n&&n.focus()}return}if(t==="oppna-meny"){u.menyOppen=!0,M();return}if(t==="stang-meny"){u.menyOppen=!1,M();return}if(t==="vaxla-ljud"){u.inventeringLage?(u.invLjud=!u.invLjud,localStorage.setItem("fack-inv-ljud",u.invLjud?"1":"0")):(u.skannLjud=!u.skannLjud,localStorage.setItem("fack-skann-ljud",u.skannLjud?"1":"0")),M();return}if(t==="manuell-skicka"){let n=document.getElementById("manuell-kod"),r=(n&&n.value||"").trim();u.visaManuell=!1,u.manuellKod="",r?Le(r,"",null):M();return}if(t==="banan"){if(!O)return;let n=ca(O);u.varning="",u.senasteScan=null,M();return}if(t==="zoom"){let n=Number(e.dataset.zoom);sattZoom(n).then(()=>M());return}if(t==="ficklampa"){u.ficklampa=!u.ficklampa,gi(u.ficklampa).then(n=>{n||(u.ficklampa=!1,u.ficklampaFinns=!1),M()});return}if(t==="bevapna"){O&&(O.vantarFack=!O.vantarFack),M();return}if(t==="hantera"){ee(),u.vy="hantera",M();return}if(t==="oppna-hantera"){let n=O.hanteraSen[Number(e.dataset.index)];if(!n)return;u.valdKod=n.kod,u.inmatning="",u.vy="manuell",M();return}if(t==="siffra"){let n=u.vy==="sok"?8:11;if(u.inmatning.length>=n)return;u.inmatning+=e.dataset.siffra,M();return}if(t==="radera"){u.inmatning=u.inmatning.slice(0,-1),M();return}if(t==="spara-manuellt"){Sf();return}if(t==="plock"||t==="plock-klar"){Ct(),u.vy="klar",wr();return}if(t==="stang-banner"){u.klarBanner=null,clearTimeout(yr),M();return}if(t==="byt-operator"){u.menyOppen=!1,Ct(),u.operatorUtkast=u.operator,u.vy="operator",M();return}if(t==="spara-operator"){let n=document.getElementById("operator-namn"),r=(n&&n.value||"").trim();if(!r)return;u.operator=Oa(localStorage,r);let a=e.dataset.ordernr||"";u.operatorFraga="",a?(u.bekraftaOrder=a,u.vy="klar",u.filter="klar"):u.vy="hem",M();return}if(t==="plocka"){if(!u.operator){u.operatorFraga=e.dataset.ordernr,u.operatorUtkast="",M();return}u.bekraftaOrder=e.dataset.ordernr,u.angraOrder="",M();return}if(t==="plocka-nej"){u.bekraftaOrder="",M();return}if(t==="plocka-ja"){Fi(e.dataset.ordernr,"plocka");return}if(t==="angra"){u.angraOrder=e.dataset.ordernr,u.bekraftaOrder="",M();return}if(t==="angra-nej"){u.angraOrder="",M();return}if(t==="angra-ja"){Fi(e.dataset.ordernr,"angra");return}if(t==="angra-scan"){$f();return}if(t==="synk-status"){u.synkRutaOppen=!0,M();return}if(t==="synk-stang"){u.synkRutaOppen=!1,M();return}if(t==="synk-nu"){bt.flush().then(()=>de()).then(()=>{u.synkRutaOppen=!0,M()});return}if(t==="installera"){u.menyOppen=!1,ee(),u.vy="installera",M();return}if(t==="installera-nu"){br&&br.prompt();return}if(t==="plock-ny"){u.menyOppen=!1,Ct(),u.vy="plock-in",u.fel="",M();return}if(t==="plock-las"){let n=document.getElementById("plocktext").value;u.forhands=Qt(n),u.vy="plock-forhands",M();return}if(t==="plock-fil"){document.getElementById("fil-plock").click();return}if(t==="plock-bild"){document.getElementById("fil-bild").click();return}if(t==="plock-anvand"){Af();return}if(t==="filter"){u.filter=e.dataset.filter,de(!0),M();return}if(t==="ta-ut"){u.menyOppen=!1,Ct(),u.vy="taut",u.inmatning="",u.tautTraffar=null,u.fel="",M();return}if(t==="taut-visa"){let n=u.inmatning;if(n.length>=10)Oi(`${n.slice(0,8)}-${n.slice(8)}`);else if(n.length===8){let r=le(ct().lager,{ordernr:n},yt());u.tautTraffar=r.traffar||[],u.fel=r.ok?"":r.message||"",r.ok&&(u.tautVal=r.rad,u.vy="taut-bekrafta"),M()}return}if(t==="taut-val"){u.tautVal=(u.tautTraffar||[])[Number(e.dataset.index)],u.vy="taut-bekrafta",M();return}if(t==="taut-ja"){Ff();return}if(t==="sok"){u.menyOppen=!1,Ct(),u.vy="sok",u.inmatning="",u.sokTraffar=null,M();return}if(t==="sok-kor"){let n=Ye(ct().lager,u.inmatning);u.sokTraffar=n.ok?n.traffar:[],u.fel=n.ok?"":n.message,M();return}if(t==="installningar"){u.menyOppen=!1,Ct(),u.vy="installningar",u.scriptUrl=localStorage.getItem("fack-script-url")||window.FACK_CONFIG&&window.FACK_CONFIG.scriptUrl||"",M();return}if(t==="testa-url"){let a=pickrAnvandare();if(!a||a.roll!=="admin")return;let s=document.getElementById("script-url");if(!s)return;let n=s.value.trim();if(!Ln(n)){u.installSvar="Adressen ska sluta med /exec.",M();return}Yn(n,{action:"ping"}).then(r=>{u.installSvar=r.ok?`Svarar. ${r.namn||""} ${r.rader!=null?`${r.rader} rader`:""}`:r.message||"Inget svar",M()}).catch(r=>{u.installSvar=r.message,M()});return}if(t==="spara-url"){let a=pickrAnvandare();if(!a||a.roll!=="admin")return;let s=document.getElementById("script-url");if(!s)return;let n=s.value.trim();if(!Ln(n)){u.installSvar="Adressen ska sluta med /exec.",M();return}localStorage.setItem("fack-script-url",n),location.reload();return}}function Pf(){u.skannLjud=localStorage.getItem("fack-skann-ljud")!=="0",u.invLjud=localStorage.getItem("fack-inv-ljud")!=="0",fr(),window.addEventListener("beforeinstallprompt",n=>{n.preventDefault(),br=n,u.kanInstallera=!0}),"serviceWorker"in navigator&&(()=>{let hadeKontroll=!!navigator.serviceWorker.controller,forstaClaim=!hadeKontroll,laddarOm=!1;navigator.serviceWorker.addEventListener("controllerchange",()=>{if(forstaClaim){forstaClaim=!1;hadeKontroll=!0;return}if(!hadeKontroll||laddarOm)return;laddarOm=!0;location.reload()});navigator.serviceWorker.register("sw.js",{updateViaCache:"none"}).then(reg=>{let kolla=()=>{try{reg.update()}catch{}};kolla();document.addEventListener("visibilitychange",()=>{document.visibilityState==="visible"&&kolla()});}).catch(()=>{});})();for(let n of["pointerdown","touchstart","keydown"])window.addEventListener(n,()=>Wt(),{passive:!0});window.addEventListener("online",()=>{synkOk(),bt.flush().then(()=>de(!0)),M()}),window.addEventListener("offline",()=>{u.synkLage="offline",M()}),vf=window.setInterval(()=>{bt.flush().then(n=>{n&&n.ok===!1&&synkMiss(),de(!0)})},30e3);let t=()=>{u.vy==="inventering"?Li():ee()};document.addEventListener("visibilitychange",()=>{if(document.hidden||document.visibilityState==="hidden"){t();return}document.visibilityState==="visible"&&de(!0)}),window.addEventListener("pagehide",t),window.addEventListener("resize",()=>{u.vy==="inventering"&&pn()}),window.addEventListener("focusout",()=>{u.vy==="inventering"&&setTimeout(pn,50)}),window.visualViewport&&window.visualViewport.addEventListener("resize",()=>{u.vy==="inventering"&&pn()}),document.getElementById("app").addEventListener("input",n=>{if(n.target.id!=="lista-sok")return;u.listaSok=n.target.value;clearTimeout(sokTimer);sokTimer=setTimeout(uppdateraListaSok,70)});document.getElementById("app").addEventListener("pointerdown",svepStart),document.getElementById("app").addEventListener("pointermove",svepMove),document.getElementById("app").addEventListener("pointerup",svepSlut),document.getElementById("app").addEventListener("pointercancel",svepSlut),document.getElementById("app").addEventListener("touchstart",function(ev){if(window.PointerEvent)return;svepStart(ev)},{passive:false}),document.getElementById("app").addEventListener("touchmove",function(ev){if(window.PointerEvent)return;svepMove(ev)},{passive:false}),document.getElementById("app").addEventListener("touchend",function(ev){if(window.PointerEvent)return;svepSlut(ev)}),document.getElementById("app").addEventListener("click",n=>{let r=n.target.closest("[data-akt]");!r||r.disabled||Ef(r.dataset.akt,r)}),document.getElementById("kil").addEventListener("keydown",n=>{if(u.vy!=="inventering"||n.key!=="Enter")return;let r=n.target.value.trim();n.target.value="",n.preventDefault(),r&&Le(r,"",null)}),document.getElementById("app").addEventListener("keydown",n=>{n.target.id==="taut-kil"&&n.key==="Enter"&&(Oi(n.target.value),n.target.value="",n.preventDefault())}),window.addEventListener("keydown",n=>{if(u.vy==="inventering"&&!(n.target&&n.target.id==="kil")&&!(n.target&&n.target.closest&&n.target.closest("input, textarea")))if(n.key==="Enter"){let r=document.getElementById("kil"),a=r.value.trim();r.value="",a&&Le(a,"",null),n.preventDefault()}else n.key.length===1&&!n.metaKey&&!n.ctrlKey&&!n.altKey&&(document.getElementById("kil").value+=n.key)}),document.getElementById("fil-plock").addEventListener("change",async n=>{let r=n.target.files&&n.target.files[0];if(n.target.value="",!!r){u.upptagen=!0,u.upptagenText="L\xE4ser filen\u2026",u.fel="",M();try{u.forhands=await Ii(r,a=>{u.upptagenText=a,M()}),u.vy="plock-forhands"}catch(a){u.fel=a.message,u.vy="plock-in"}u.upptagen=!1,M()}}),document.getElementById("fil-bild").addEventListener("change",async n=>{let r=n.target.files&&n.target.files[0];if(n.target.value="",!!r){u.upptagen=!0,u.upptagenText="L\xE4ser listan\u2026",M();try{u.forhands=await Ii(r),u.vy="plock-forhands"}catch(a){u.fel=a.message,u.vy="plock-in"}u.upptagen=!1,M()}}),window.PickrEfterLogin=function(){u.vy="hem",u.inventeringLage=!1,u.menyOppen=!1,M(),de(!0)},document.addEventListener("pointerdown",n=>{if(u.vy!=="inventering"||!n||n.target&&n.target.closest&&n.target.closest("button, input, a, .docka, .botten, .zoom-pill, .manuell-sheet, .meny-sheet"))return;tapFokus(n)},!0),M()}if(typeof window<"u")window.PickrKamera={lasRuta:lasRuta,installning:rf,installningRoterad:rfRoterad,installningGlare:rfGlare,fullRam:!0,sattZoom:sattZoom,zoomLage:()=>({finns:zoomFinns,niva:zoomNiva,min:zoomMin,max:zoomMax}),ritaQr:function(t){let e=ta(0,"M");e.addData(String(t||""));e.make();let n=e.getModuleCount(),r=8,a=4,s=document.createElement("canvas");s.width=s.height=(n+a*2)*r;let l=s.getContext("2d");l.fillStyle="#fff",l.fillRect(0,0,s.width,s.height),l.fillStyle="#000";for(let c=0;c<n;c++)for(let d=0;d<n;d++)e.isDark(c,d)&&l.fillRect((d+a)*r,(c+a)*r,r,r);return s}};Pf();})();
