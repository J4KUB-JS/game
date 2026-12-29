# Bijatyka

Pomysł Konrada: bijatyka na wzór BlazBlue: Central Fiction, 1 na 1, jako mini turniej, w którym wszyscy walczą naraz. Postacie, grafika i dźwięki są własne, a walczą awatary graczy.

## Turniej
- Drabinka: wygrany gra dalej o tytuł. Dwie osoby to od razu finał, 3-4 dwie rundy, 5-8 trzy.
- Kto odpadł, bije się w tym samym czasie o niższe miejsca, więc nikt nie czeka. Na końcu każdy ma swoje miejsce.
- Przy nieparzystej liczbie osób ostatni bez pary bije się z botem. Bot nigdy nie przechodzi dalej.
- Wolne miejsce w drabince dostaje „druga szansa": przegrany, któremu najmniej zabrakło.
- Remis rozstrzyga los. Milczący telefon zastępuje bot.
- Kto skończył wcześniej, ogląda walkę, która jeszcze trwa, najchętniej tę o tytuł.
- Długość walki wynika z `DURATION_MS`. Przy 40 s to 13 s dla 3-4 osób i tylko 7 s dla 5-8. Przy 60 s to co najmniej 13 s dla wszystkich.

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
