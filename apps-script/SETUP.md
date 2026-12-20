# Pickr-inloggning: installation

Den här filen beskriver hur ägaren installerar den nya Apps Script-koden senare. Gör det inte förrän frontend och backend kan gå live i samma fönster. Ändra inte den live-publicerade webbappen eller GitHub Pages från den här grenen.

## Första admin

1. Öppna kalkylbladet och gå till Tillägg → Apps Script.
2. Ersätt den befintliga koden med hela `apps-script/Kod.gs`.
3. Spara.
4. Kör funktionen `skapaForstaAdmin` från editorn, eller välj Fack → Skapa första admin i kalkylbladet.
5. En 6-siffrig kod visas en gång i en dialog eller i körloggen. Skriv upp den. Koden sparas inte i källkoden och ska inte klistras in i GitHub.
6. Skapa konton för nuvarande användare, antingen från admin-sidan i appen efter att båda delarna är live, eller genom att köra inloggad admin mot den nya backend.

Om adminkoden försvinner: kör `nyKodForstaAdmin` från editorn. Den gamla koden och gamla sessioner slutar gälla.

## Ordning vid senare driftsättning

Nuvarande live-app har ingen inloggning. Om bara backend byts först låses alla ute, eftersom den gamla appen inte skickar session. Om bara frontend byts först kräver den nya appen inloggning mot en backend som saknar `login`.

1. Klistra in ny `Kod.gs` och skapa första admin. Publicera inte webbappen än.
2. Ha användarkoder redo, eller skapa dem direkt efteråt som admin.
3. Publicera en ny version av den befintliga Apps Script-webbappen så att samma `/exec`-adress gäller. Ändra inte `config.js`.
4. Publicera frontend direkt efteråt.
5. Låt varje person logga in med sin kod.

Tills båda är publicerade fortsätter den nuvarande öppna appen att fungera.

## Vad som fortfarande kräver ägarens Google-konto

- Själva kalkylbladet är privat, men den publicerade webbappen måste köras som ägaren och vara nåbar för appen.
- Script Properties med pepper skapas vid första admin och får inte kopieras till repot.
- Appar som anropar den gamla obehöriga webbappen slutar fungera först när den nya versionen är publicerad.
