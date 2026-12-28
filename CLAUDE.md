# Gra imprezowa

Minigry na telefony dla 2–8 osób przy jednym stole. Repo prowadzą trzy osoby (Jakub, Konrad, Michał), każda ze swoim Claude Code.
Zasady gry, kontrakt minigry i podział minigier: `docs/specyfikacja.md`. Przeczytaj go przed pierwszą zmianą.

## Praca we trzech

- Jedna minigra to jeden folder `minigames/<id>/` i jedna gałąź. Pracując nad minigrą, nie zmieniaj niczego poza jej folderem.
- Zmiana kontraktu minigry to osobny PR, na który zgadza się cała trójka.
- Do `main` scala tylko Jakub. Nie pushuj na `main`.
- Przed PR uruchom `npm run check`. Musi przejść w całości.
- Repo jest publiczne: żadnych kluczy, haseł ani prywatnych danych, także w historii.

## Komendy

- `npm run dev`: strona i serwer na porcie 3000; adres `Network` otwiera się na telefonie w tym samym Wi-Fi
- `npm test`: testy; jeden plik: `npx vitest run tests/room.test.ts`
- `npm run check`: typy, testy i build

## Gdzie co leży

- `src/server/`: serwer Colyseus. `app.ts` opisuje serwer, `GameRoom.ts` pokój, `main.ts` start na produkcji.
- `src/client/`: strona w React.
- `src/shared/`: stan pokoju i stałe, wspólne dla strony i serwera.
- `tests/`: testy z prawdziwym serwerem i klientami (`@colyseus/testing`).

## Zasady kodu

- Stan pokoju zmienia tylko serwer. Telefon wysyła wiadomość, a zmiany stanu dostaje sam.
- Każdy typ wiadomości musi mieć obsługę w pokoju: nieznany typ rozłącza gracza.
- Tuż po wejściu do pokoju stan na telefonie jest pusty (`state.players` to `undefined`). Każdy ekran musi to przeżyć.
- Stan opisuj przez `schema()` i `t.*`, bez dekoratorów.
- Colyseus jest w wersji 0.18, a klient to `@colyseus/sdk`. Przykłady z `colyseus.js` są przestarzałe. Sprawdzaj w https://docs.colyseus.io, nie z pamięci.
- Teksty w grze są po polsku. Sterowanie tylko dotykiem.
- Projektuj na ekran telefonu od 360 px szerokości.
- Postacie, nazwy, grafiki i dźwięki są własne, nic z Mario Party.
