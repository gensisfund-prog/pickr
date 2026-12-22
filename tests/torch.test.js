'use strict';

const { skapa } = require('../torch-auto.js');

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

const auto = skapa();
assert(auto.prova(20, 0, { aktiv: true }) == null, 'kort mörker tänder inte');
assert(auto.prova(20, 1000, { aktiv: true }) == null, 'mörker under 1,8 s tänder inte');
assert(auto.prova(80, 1200, { aktiv: true }) == null, 'kort glimt nollställer mörkerräknaren');
assert(auto.prova(20, 1300, { aktiv: true }) == null, 'ny mörkerperiod börjar om');
assert(auto.prova(20, 3100, { aktiv: true }) === 'on', 'ihållande mörker tänder lampan');
auto.bekrafta('on', 3100);
assert(auto.arAutoPa() === true, 'lampan räknas som tänd först efter bekräftelse');
assert(auto.prova(200, 4000, { aktiv: true }) == null, 'cooldown hindrar omedelbar släckning');
assert(auto.prova(200, 9200, { aktiv: true }) == null, 'kort ljus släcker inte');
assert(auto.prova(200, 12800, { aktiv: true }) === 'off', 'ihållande ljus släcker efter cooldown');
auto.bekrafta('off', 12800);
assert(auto.arAutoPa() === false, 'lampan räknas som släckt efter bekräftelse');

const misslyckad = skapa();
misslyckad.prova(20, 0, { aktiv: true });
assert(misslyckad.prova(20, 1800, { aktiv: true }) === 'on', 'mörker kan föreslå tändning');
assert(misslyckad.arAutoPa() === false, 'misslyckad hårdvara lämnar auto-läget av');

const manuell = skapa();
manuell.prova(20, 0, { aktiv: true });
manuell.pausaManuell();
assert(manuell.prova(20, 5000, { aktiv: true }) == null, 'manuell lampa pausar automatiken');

const av = skapa();
assert(av.prova(10, 0, { aktiv: false }) == null, 'avstängd inställning tänder aldrig');
assert(av.prova(10, 5000, { aktiv: false }) == null, 'avstängd inställning förblir av');

const omstart = skapa();
omstart.prova(20, 0, { aktiv: true });
assert(omstart.prova(20, 1800, { aktiv: true }) === 'on', 'mörker tänder före omstart');
omstart.bekrafta('on', 1800);
omstart.pausaManuell();
omstart.nyKamerasession();
assert(omstart.arManuell() === false && omstart.arAutoPa() === false, 'ny kamerasession nollställer manuell paus och auto-läge');
assert(omstart.prova(20, 6000, { aktiv: true }) == null, 'efter omstart krävs ny mörkerperiod');
assert(omstart.prova(20, 7800, { aktiv: true }) === 'on', 'efter omstart kan lampan tändas igen');

console.log(passed + ' passed, ' + failed + ' failed');
if (failed) process.exit(1);
