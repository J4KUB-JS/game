# Bijatyka: następna gra Konrada

Status: pomysł zapisany 29.12.2026, nic jeszcze nie zbudowane. Nazwa i id folderu są robocze.

## Czego chce Konrad
- Bijatyka na wzór BlazBlue: Central Fiction.
- Walki 1 na 1 między graczami przy stole.
- Całość jako mini turniej, w którym wszyscy walczą naraz (decyzja z 29.12.2026).

## Co z góry ogranicza
- Postacie, nazwy, grafika i dźwięki są własne. Z BlazBlue bierzemy tylko odczucie: szybkie tempo, efektowne ciosy, serie i mocne superataki. Walczą awatary graczy.
- Minigra trwa najwyżej 40 s, więc cały turniej musi się w tym zmieścić albo wymaga zmiany kontraktu, na którą zgadza się cała trójka.
- Przy stole jest 2-8 osób, także nieparzyście.
- Układ `duel` bierze tylko dwie osoby i przy 3+ graczach wypada najwyżej co czwartą rundę. Turniej całego stołu to układ `ffa` w trybie `shared`.
- Telefon trzymany pionowo, od 360 px, sam dotyk, opóźnienie sieci między graczami.

## Propozycja Claude, jeszcze niezatwierdzona

### Turniej
- Trzy walki po ok. 11 s, a między nimi ok. 2 s na pokazanie następnej pary. Razem mieści się w 40 s.
- Po każdej walce wygrani trafiają na wygranych, a przegrani na przegranych. Nikt nie odpada.
- Walkę wygrywa nokaut, a gdy zabraknie czasu, większa część życia.
- Przy nieparzystej liczbie osób wolne miejsce zajmuje bot. We dwoje gra się do dwóch wygranych.
- O miejscu decydują wygrane walki, potem zadane i przyjęte obrażenia.

### Sterowanie, cały ekran bez przycisków
- Stuknięcie: cios. Kolejne stuknięcia w rytmie łączą się w serię.
- Przesunięcie w stronę rywala: doskok z mocnym ciosem. Od rywala: odskok.
- Przesunięcie w górę: podbicie, po którym można bić rywala w powietrzu.
- Przytrzymanie: blok. Doskok go przełamuje, a blok w ostatniej chwili daje kontrę.
- Pełny pasek i przesunięcie w dół: superatak ze zbliżeniem na awatara.

### Superataki
- Każdy z ośmiu awatarów ma własny wygląd superataku, ale siła jest taka sama, żeby kolor nie dawał przewagi.

### Największe ryzyko
- Opóźnienie sieci przy blokach i kontrach. Prototyp ma to sprawdzić najpierw.

## Do ustalenia przed budową
1. Sterowanie gestami jak wyżej czy przyciski na ekranie?
2. Czy superataki mają się różnić tylko wyglądem?

## Prototyp

Jedna walka z botem, 12 s, wszystkie osiem awatarów. `walka.ts` liczy walkę bez rysowania i zegara, więc ten sam kod może później działać na serwerze.

- `walka.ts` zasady, `bot.ts` przeciwnik, `postac.ts` pozy, `scena.ts` obraz, `dzwiek.ts` dźwięk, `gesty.ts` sterowanie
- `prototyp/` to strona do sprawdzenia na telefonie, nie część gry
- Bez superataku wchodzi najwyżej osiem ciosów z rzędu, potem rywal zawsze upada i na chwilę jest nietykalny
