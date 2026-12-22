(function () {
  var SESSION_KEY = 'pickr-session-v1';
  var overlay = null;
  var kod = '';
  var fel = '';
  var vy = 'klar';
  var adminLista = [];
  var visadKod = '';
  var upptagen = false;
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
    sokHistorik: true
  };
  var VANTAR_KEY = 'pickr-login-vanta';
  var DEVICE_KEY = 'pickr-device-id';
  var AUTO_LAMPA_KEY = 'pickr-auto-lampa';
  var vantanTill = 0;
  var vantanTimer = 0;
  var torchAuto = null;
  var torchTimer = 0;
  var kameraVarIgång = false;

  function testlage() {
    try {
      if (localStorage.getItem('fack-mock') === '1') return true;
      var url = localStorage.getItem('fack-script-url')
        || (window.FACK_CONFIG && window.FACK_CONFIG.scriptUrl)
        || '';
      return !String(url || '').trim();
    } catch (e) {
      return false;
    }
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

  var originalFetch = window.fetch.bind(window);
  window.fetch = function (input, init) {
    var url = typeof input === 'string' ? input : (input && input.url) || '';
    if (testlage() || !arBackend(url)) return originalFetch(input, init);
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
    if (data.action === 'sparaPlocklista' && (!session || !session.anvandare || session.anvandare.roll !== 'admin')) {
      visaLogin('Logga in som admin för att spara listan.');
      return Promise.resolve(jsonSvar({ ok: false, code: 'admin', message: 'Bara admin kan spara plocklistan.' }));
    }
    return originalFetch(input, opts).then(function (res) {
      return res.clone().text().then(function (text) {
        try {
          var svar = JSON.parse(text);
          if (svar && svar.code === 'auth' && KRAVER_SESSION[data.action]) {
            rensaSession();
            visaLogin(svar.message || 'Logga in igen.');
          }
        } catch (e) {}
        return res;
      });
    });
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
    overlay.innerHTML = '<section class="skarm auth-skarm">'
      + '<div class="topp"><button type="button" class="tillbaka" data-auth="stang-login">Tillbaka</button></div>'
      + '<p class="ogat">Pickr</p>'
      + '<h1>Logga in</h1>'
      + '<p class="led">Skriv din 6-siffriga kod. Koden hör till dig, inte till telefonen.</p>'
      + '<p class="auth-kod" id="auth-kod">' + saker(kod.replace(/./g, '•')) + (kod.length < 6 ? '<span class="auth-kod-tom">' + '·'.repeat(6 - kod.length) + '</span>' : '') + '</p>'
      + (fel ? '<p class="fel">' + saker(fel) + '</p>' : '')
      + (vantanKvar() ? '<p class="led" id="auth-vanta">Vänta ' + vantanKvar() + ' s</p>' : '')
      + knappsats()
      + '</section>';
    var ok = overlay.querySelector('[data-auth="login"]');
    if (ok && vantanKvar()) ok.disabled = true;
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
      if (vy === 'login') rita();
    }, 250);
  }

  function adminHtml(session) {
    var rader = (adminLista || []).map(function (a) {
      var aktiv = a.status !== 'inaktiv';
      return '<article class="auth-anvandare">'
        + '<div><strong>' + saker(a.namn) + '</strong><p class="led">' + saker(a.roll === 'admin' ? 'Admin' : 'Användare') + ' · ' + saker(a.typ === 'gemensam' ? 'Gemensamt' : 'Personligt') + ' · ' + (aktiv ? 'Aktiv' : 'Avstängd') + '</p></div>'
        + '<button type="button" class="pappers" data-auth="status" data-id="' + saker(a.id) + '" data-status="' + (aktiv ? 'inaktiv' : 'aktiv') + '">' + (aktiv ? 'Stäng av' : 'Aktivera') + '</button>'
        + '</article>';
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
      + '<div class="auth-lista">' + (rader || '<p class="led">Inga användare.</p>') + '</div>'
      + '</section>';
  }

  function visaLogin(meddelande) {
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
    api({ action: 'login', kod: kod }).then(function (svar) {
      upptagen = false;
      kod = '';
      if (!svar || !svar.ok) {
        fel = (svar && svar.message) || 'Fel kod.';
        if (svar && svar.retryAfterSec) startaVantan(svar.retryAfterSec);
        rita();
        return;
      }
      sparaSession(svar);
      location.reload();
    }).catch(function (err) {
      upptagen = false;
      fel = err.message || 'Kunde inte logga in.';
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
      return api({ action: 'listaAnvandare' }).then(function (lista) {
        adminLista = (lista && lista.anvandare) || [];
        rita();
      });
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
      return api({ action: 'listaAnvandare' }).then(function (lista) {
        adminLista = (lista && lista.anvandare) || [];
        rita();
      });
    }).catch(function (err) {
      fel = err.message;
      rita();
    });
  }

  function bytNamnFranAppen(ev) {
    var knapp = ev.target.closest('[data-akt="spara-operator"]');
    if (!knapp || testlage()) return;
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
    var knapp = ev.target.closest('[data-akt="plocka"], [data-akt="plocka-ja"], [data-akt="angra"], [data-akt="angra-ja"]');
    if (!knapp || testlage() || lasSession()) return;
    ev.preventDefault();
    ev.stopPropagation();
    visaLogin('Logga in för att markera plockad.');
  }

  function fyllMeny() {
    if (testlage()) return;
    var session = lasSession();
    var meny = document.getElementById('meny-sheet');
    if (!meny) return;
    if (!session && !meny.querySelector('[data-auth="login-oppna"]')) {
      var login = document.createElement('button');
      login.type = 'button';
      login.className = 'pappers';
      login.setAttribute('data-auth', 'login-oppna');
      login.textContent = 'Logga in';
      meny.insertBefore(login, meny.lastElementChild);
    }
    if (session && !meny.querySelector('[data-auth="byt-person"]')) {
      var byt = document.createElement('button');
      byt.type = 'button';
      byt.className = 'pappers';
      byt.setAttribute('data-auth', 'byt-person');
      byt.textContent = 'Byt person';
      meny.insertBefore(byt, meny.lastElementChild);
    }
    if (session && session.anvandare && session.anvandare.roll === 'admin' && !meny.querySelector('[data-auth="admin"]')) {
      var admin = document.createElement('button');
      admin.type = 'button';
      admin.className = 'pappers';
      admin.setAttribute('data-auth', 'admin');
      admin.textContent = 'Användare';
      meny.insertBefore(admin, meny.lastElementChild);
    }
    var pill = document.querySelector('.operator-pill');
    if (pill && session && session.anvandare && session.anvandare.namn && pill.textContent !== session.anvandare.namn) {
      pill.textContent = session.anvandare.namn;
    }
    synkaLampaKnapp();
  }

  function start() {
    if (testlage()) return;
    sakerstallOverlay();
    var session = lasSession();
    if (session) {
      api({ action: 'session' }).then(function (svar) {
        if (!svar || !svar.ok) {
          rensaSession();
          return;
        }
        session.expires = svar.expires;
        session.anvandare = svar.anvandare;
        sparaSession(session);
        fyllMeny();
      }).catch(function () {});
    }
    document.addEventListener('click', function (ev) {
      var authKnapp = ev.target.closest('[data-auth]');
      if (authKnapp) {
        var akt = authKnapp.getAttribute('data-auth');
        if (akt === 'siffra' && kod.length < 6) { kod += authKnapp.getAttribute('data-siffra'); fel = ''; rita(); }
        else if (akt === 'radera') { kod = kod.slice(0, -1); rita(); }
        else if (akt === 'login') loggaIn();
        else if (akt === 'login-oppna') visaLogin('');
        else if (akt === 'stang-login') { vy = 'klar'; fel = ''; rita(); }
        else if (akt === 'admin') oppnaAdmin();
        else if (akt === 'stang-admin') { vy = 'klar'; visadKod = ''; fel = ''; rita(); }
        else if (akt === 'skapa') skapaAnvandare();
        else if (akt === 'status') sattStatus(authKnapp.getAttribute('data-id'), authKnapp.getAttribute('data-status'));
        else if (akt === 'byt-person') {
          var s = lasSession();
          if (s && s.token) api({ action: 'logout', token: s.token }).catch(function () {});
          rensaSession();
          visaLogin('');
        }
        else if (akt === 'sok-historik') sokHistorikFranVy();
        else if (akt === 'auto-lampa') vaxlaAutoLampa();
        return;
      }
      kravLoginForPlock(ev);
      kravAdminForLista(ev);
      bytNamnFranAppen(ev);
      hanteraLampaKlick(ev);
    }, true);
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter' && ev.target && ev.target.id === 'historik-q') {
        ev.preventDefault();
        sokHistorikFranVy();
      }
    });
    var obs = new MutationObserver(function () {
      fyllMeny();
      fyllSok();
      fyllInstallningar();
    });
    obs.observe(document.getElementById('app'), { childList: true, subtree: true });
    startaTorch();
    var sparadVanta = Number(localStorage.getItem(VANTAR_KEY) || 0);
    if (sparadVanta > Date.now()) startaVantan(Math.ceil((sparadVanta - Date.now()) / 1000));
  }

  function arAdmin() {
    var session = lasSession();
    return !!(session && session.anvandare && session.anvandare.roll === 'admin');
  }

  function kravAdminForLista(ev) {
    var knapp = ev.target.closest('[data-akt="plock-ny"], [data-akt="plock-anvand"], [data-akt="plock-fil"], [data-akt="plock-bild"], [data-akt="plock-las"]');
    if (!knapp || testlage() || arAdmin()) return;
    ev.preventDefault();
    ev.stopPropagation();
    visaLogin('Logga in som admin för att ändra plocklistan.');
  }

  function fyllSok() {
    var app = document.getElementById('app');
    if (!app || app.querySelector('#sok-siffror') == null || app.querySelector('#plock-historik')) return;
    var sektion = app.querySelector('section.skarm');
    if (!sektion) return;
    var box = document.createElement('div');
    box.id = 'plock-historik';
    box.className = 'plock-historik';
    if (!lasSession()) {
      box.innerHTML = '<p class="led">Logga in för att söka plockhistorik.</p><button type="button" class="pappers" data-auth="login-oppna">Logga in</button>';
    } else {
      box.innerHTML = '<h2>Plockhistorik</h2><label class="falt">Ordernummer eller namn<input id="historik-q" autocomplete="off"></label><button type="button" class="pappers" data-auth="sok-historik">Sök historik</button><div id="historik-svar"></div>';
    }
    sektion.appendChild(box);
  }

  function sokHistorikFranVy() {
    var falt = document.getElementById('historik-q');
    var ut = document.getElementById('historik-svar');
    var q = falt ? String(falt.value || '').trim() : '';
    if (!q || !ut) return;
    api({ action: 'sokHistorik', q: q }).then(function (svar) {
      if (!svar || !svar.ok) {
        ut.innerHTML = '<p class="fel">' + saker((svar && svar.message) || 'Kunde inte söka.') + '</p>';
        return;
      }
      var rader = svar.traffar || [];
      if (!rader.length) {
        ut.innerHTML = '<p>Ingen historik.</p>';
        return;
      }
      ut.innerHTML = rader.map(function (r) {
        return '<article class="order"><h2>' + saker(r.ordernr) + '</h2><p>' + saker(r.handelse) + ' · ' + saker(r.operator) + '</p><p class="led">' + saker(r.tid) + (r.fack ? ' · ' + saker(r.fack) : '') + '</p></article>';
      }).join('');
    }).catch(function (err) {
      ut.innerHTML = '<p class="fel">' + saker(err.message) + '</p>';
    });
  }

  function autoLampaPa() {
    return localStorage.getItem(AUTO_LAMPA_KEY) !== '0';
  }

  function vaxlaAutoLampa() {
    localStorage.setItem(AUTO_LAMPA_KEY, autoLampaPa() ? '0' : '1');
    fyllInstallningar(true);
  }

  function fyllInstallningar(tvinga) {
    var svar = document.getElementById('installningar-svar');
    if (!svar) return;
    var bef = document.getElementById('auto-lampa-val');
    if (bef && !tvinga) return;
    if (bef) bef.remove();
    var rad = document.createElement('label');
    rad.id = 'auto-lampa-val';
    rad.className = 'auth-admin-val';
    rad.innerHTML = '<input type="checkbox" data-auth="auto-lampa"' + (autoLampaPa() ? ' checked' : '') + '> Automatisk ficklampa vid mörker';
    svar.parentNode.insertBefore(rad, svar);
  }

  function kameraIgång() {
    var kamera = document.getElementById('kamera');
    var video = document.getElementById('video');
    return !!(kamera && !kamera.hidden && video && video.srcObject);
  }

  var lampaPa = false;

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
    if (!lampaPa && knapp.classList.contains('pa')) knapp.classList.remove('pa');
  }

  function sattFicklampa(pa) {
    var track = ficklampaSpar();
    if (!track || !track.applyConstraints) return Promise.resolve(false);
    return track.applyConstraints({ advanced: [{ torch: !!pa }] }).then(function () {
      lampaPa = !!pa;
      synkaLampaKnapp();
      return true;
    }).catch(function () { return false; });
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

  function startaTorch() {
    if (!window.PickrTorchAuto) return;
    torchAuto = window.PickrTorchAuto.skapa();
    clearInterval(torchTimer);
    torchTimer = setInterval(function () {
      var igang = kameraIgång();
      if (igang && !kameraVarIgång) torchAuto.nyKamerasession();
      if (!igang && kameraVarIgång) {
        if (torchAuto.arAutoPa()) sattFicklampa(false);
        torchAuto.nyKamerasession();
      }
      kameraVarIgång = igang;
      if (!igang || !autoLampaPa() || !ficklampaSpar()) return;
      var luma = window.PickrTorchAuto.lumaFranVideo(document.getElementById('video'));
      if (luma == null) return;
      var beslut = torchAuto.prova(luma, Date.now(), { aktiv: true });
      if (beslut === 'on' || beslut === 'off') {
        sattFicklampa(beslut === 'on').then(function (ok) {
          if (ok && torchAuto) torchAuto.bekrafta(beslut, Date.now());
        });
      }
    }, 450);
  }

  window.PickrLampa = {
    arPa: function () { return lampaPa; },
    satt: sattFicklampa
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
