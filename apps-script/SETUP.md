# DEFCON 3: installation senare

Publicera inte det här förrän ägaren säger till. Live är fortfarande `fack-skal-v15` och den gamla Apps Script-koden.

## Första admin

1. Öppna kalkylbladet → Tillägg → Apps Script.
2. Ersätt koden med hela `apps-script/Kod.gs`.
3. Kör `skapaForstaAdmin` i editorn.
4. Skriv upp koden som visas en gång. Den finns inte i repot.

## Vad som kräver kod

`laggIn`, `laggInBatch`, `sok` och `ping` fungerar utan inloggning så att skanning och inläggning i fack går att göra direkt. `plockaOrder`, `angraPlock`, `startInventering`, `sparaInventering`, `taUt` och `sokHistorik` kräver inloggning. `sparaPlocklista`, `nyKodAnvandare`, `bytNamnAdmin`, `arkiveraPlocklogg` och `rensaSenasteTimmen` kräver admin. `sokHistorik` söker även i `Plocklogg_ÅÅÅÅ`. Inventering lägger inte tillbaka en redan plockad skiva. `rensaSenasteTimmen` tar bara bort eller nollställer poster från de senaste 60 minuterna.

Vid plock och ångra skriver servern kontots namn. Personliga konton har låst namn. Gemensamma konton kan byta namn. Admin väljer typ när kontot skapas.

## Ordning om DEFCON 3 ska testas live

1. Spara nuvarande Apps Script, se grenen `cursor/preserve-fack-skal-v15-b2a8`.
2. Installera ny `Kod.gs` och skapa första admin.
3. Publicera samma `/exec`-adress.
4. Publicera DEFCON 3-frontend.
5. Ändra inte `config.js`.

Om ägaren inte gillar DEFCON 3: följ `rollback/ROLLBACK.md` på bevarandegrenen.
