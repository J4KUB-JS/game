# Bijatyka

Pomysł Konrada: bijatyka na wzór BlazBlue: Central Fiction, 1 na 1, jako mini turniej, w którym wszyscy walczą naraz. Postacie, grafika i dźwięki są własne, a walczą awatary graczy.

## Turniej
- Trzy rundy, w każdej wszyscy walczą naraz w parach. Wygrani trafiają na wygranych, nikt nie odpada.
- Wygrana to 2 punkty, remis 1. Przy równych punktach liczy się różnica życia.
- Wolne miejsce przy nieparzystej liczbie osób zajmuje bot. We dwoje gra się do dwóch wygranych.
- Kto skończył wcześniej, ogląda walkę, która jeszcze trwa. Milczący telefon zastępuje bot.
- Wszystko mieści się w 39 s, a sekunda zapasu jest na spóźniony zegar.

## Sterowanie
Obraz jest zawsze poziomy. Gdy telefon ma zablokowane obracanie, rysuje się bokiem.
- Cios, Mocny, W górę, Ulta pod prawym kciukiem, Blok i Odskok pod lewym
- Przycisk świeci, gdy teraz przedłuży combo: Cios + Cios + Mocny, W górę + Cios + Mocny
- Mocny bez combo to doskok, który łamie blok. Blok w ostatniej chwili to kontra
- Odskok zmienia się w ODBIJ!, gdy obrywasz drugi raz z rzędu. Działa raz na walkę
- Bez ulta wchodzi najwyżej osiem ciosów z rzędu
- Ulty różnią się tylko wyglądem, siła jest ta sama, żeby kolor nie dawał przewagi

## Pliki
- `walka.ts` zasady jednej walki w krokach po 1/60 s, `bot.ts` przeciwnik
- `turniej.ts` serwer: pary, czas, punkty; `paczka.ts` stan spakowany w liczby
- `siec.ts` telefon liczy walkę do przodu tym samym `krok`, a stan z serwera ją poprawia
- `scena.ts` obraz, `postac.ts` pozy, `ulty.ts` superataki, `karty.ts` plansze, `przyciski.ts` sterowanie, `nauka.ts` podpowiedzi, `dzwiek.ts` dźwięk
