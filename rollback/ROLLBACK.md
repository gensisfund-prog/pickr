# Återställning till nuvarande liveversion

Den här grenen sparar Pickr som den ser ut innan DEFCON 3.

- Frontend: `main` vid commit `fb653ab7c421b4585149f717e5f0a74befa57acb`, cache `fack-skal-v15`
- Apps Script: `rollback/Kod.gs` är den källkod som gällde när DEFCON 3 togs fram
- `config.js` ska fortsätta peka på samma `/exec`-adress

Gör ingen återställning förrän ägaren ber om det. Merga inte den här grenen till `main` utan att ägaren vill publicera.

## Frontend, GitHub Pages

Om DEFCON 3 redan har mergats till `main` och publicerats:

1. Återställ `main` till commit `fb653ab7c421b4585149f717e5f0a74befa57acb`, eller ersätt frontendfilerna med innehållet från den här grenen utan `rollback/`.
2. Kontrollera att `sw.js` åter har `fack-skal-v15`.
3. Kontrollera att `config.js` är oförändrad.
4. Låt GitHub Pages publicera `main` igen.
5. På telefonen: stäng appen och öppna den igen så att service workern hämtar `fack-skal-v15`.

Om DEFCON 3 aldrig mergades behövs ingen frontend-återställning. Live är redan v15.

## Apps Script

Om den nya `Kod.gs` redan har klistrats in och publicerats:

1. Öppna kalkylbladet → Tillägg → Apps Script.
2. Ersätt hela skriptet med `rollback/Kod.gs` från den här grenen.
3. Spara.
4. Publicera en ny version av samma webbapp, så att `/exec`-adressen är densamma.
5. Ändra inte `config.js`.

Om DEFCON 3-skriptet aldrig publicerades behövs ingen Apps Script-återställning.

Bladen `Anvandare` och `Sessioner` kan ligga kvar oanvända. Den gamla koden läser dem inte.
