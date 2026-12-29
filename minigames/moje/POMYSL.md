# Moje!

Gra Konrada: zbieraj żywe fanty na swój stolik i kradnij cudze. Na razie prototyp z botami, bez pokoju (brak `index.ts`).

- Fant na stoliku daje punkty co sekundę, od 1 (Kaczka Prezes) do 15 (Złoty Gołąb). Stolik mieści 4, lepszy fant wypycha najtańszego.
- Każdy zaczyna z Kaczką Prezes na stoliku, a kaczek nie da się ukraść, więc nikt nie kończy z zerem.
- Fanta z podłogi łapie się od razu, z cudzego stolika trzeba go szarpać przez 0,75 s. Właściciel słyszy syrenę i widzi strzałkę do złodzieja.
- Stuknięcie to szarża. Trafiony leży i wypuszcza fanta, a odbity przez właściciela sam wraca na stolik. Z fantem w rękach stuknięcie to rzut.
- Runda trwa 50 s i 5 s wyniku. W 38. sekundzie wpada Złoty Gołąb, od 40. punkty liczą się podwójnie.

`logic.ts` to wspólny stan i zasady gotowe dla serwera, `boty.ts` boty, `gra.ts` obraz, `fanty.ts` rysunki, `dzwiek.ts` muzyka i dźwięki, `prototyp/` strona do wypróbowania.
W pokoju dojdą `index.ts` i przewidywanie własnego ruchu na telefonie, żeby bieganie nie czekało na serwer.
