# Wspólny wygląd gry

Stan: 29.12.2026. Wzór jest gotowy na Nalej do kreski i Kapslach, przyjęty przez Jakuba 29.12. Teraz przechodzą na niego pozostałe ekrany i gry. Zasady i trudność gier się nie zmieniają.

## Świat

Jeden bar, jeden wieczór. Każda gra to inne miejsce w tym samym barze albo tuż przed nim. Scena wypełnia cały ekran pod paskiem, bez żółtych marginesów i ramek wokół pola gry. Żółty zostaje kolorem ekranów między grami.

## Zasady

| Element | Zasada |
|---|---|
| Kontur | `#17120e`, zaokrąglony; 5 px na postaciach i głównych przedmiotach, 3 px na drobnych, tło bez konturu albo z cieńszym |
| Światło | z lewej góry: biały blik po lewej, cień własny po prawej, płaski owalny cień pod przedmiotem |
| Cieniowanie | płaskie plamy, dwa tony na materiał (drewno, szkło, metal, piwo); gradient tylko w świetle lampy |
| Kolory | wspólna lista materiałów w `style.css`; kolory graczy tylko na graczach i ich rzeczach |
| Gracz | wszędzie postać z `minigames/wspolne/Postac.tsx`, ta sama w lobby, w grze, w wyniku i na podium; litera w kółku znika |
| Napisy | tytuły i komunikaty czcionką `--display`, reszta Figtree; bez innych krojów |
| Litera „ł” | własna wersja z wyraźną kreską w `src/client/czcionka`, działa sama wszędzie, gdzie jest `--display` |
| Pasek u góry | jeden dla wszystkich gier: gracz, czas, sabotaże |
| Wynik w grze | jedna tabliczka, zawsze w lewym górnym rogu pod paskiem |
| Podpowiedź | jedna tabliczka na dole, znika po pierwszym dobrym ruchu |
| Trafienie i pudło | wspólne: napis z białą obwódką, rozbryzg, krótki wstrząs, reakcja miny postaci |
| Ruch | nic nie stoi martwo: tło lekko żyje, przedmioty mają odbicie; przy `prefers-reduced-motion` ozdoby stoją |
| Telefon | 360×640 bez przewijania, 60 klatek, czytelne przy trzech sabotażach |

## Klocki

- `minigames/wspolne/Klocki.tsx`: `Tabliczka` (wynik), `Podpowiedz`, `Okrzyk` (trafienie i pudło), `wstrzas`.
- `minigames/wspolne/Postac.tsx`: postać gracza z miną i `Imie`.
- Kolory materiałów: zmienne `--wall`, `--wood`, `--metal`, `--beer` i reszta w `src/client/style.css`.
- Wzór sceny z boku: `minigames/nalej/Bar.tsx`. Wzór sceny z góry: `minigames/kapsle/Stol.tsx`.

## Płynność

- Tło jest osobnym, nieruchomym `<svg>` z `will-change: transform` i nie ma w nim animacji. Inaczej telefon rysuje cały ekran w każdej klatce.
- Animujemy tylko `transform` i `opacity`. Bez `filter` i rozmytych cieni na tym, co się rusza.
- `<canvas>` ma gęstość najwyżej 2.
- Stan wspólnej gry przychodzi już w równym rytmie (`src/client/playout.ts`), gra wygładza tylko ruch między dwoma stanami.

## Co dziś odstaje

| Gra lub ekran | Co zmienić |
|---|---|
| Nalej do kreski | sam prostokąt: kran, szklany kufel, piana, bąbelki, lada, postać i przelanie |
| Kapsle | puste koło: stół barowy z drewna, krawędź, kapsle z postaciami, spadanie poza stół |
| Wieża z kufli | tło z samych promieni: wnętrze baru, które zmienia się z wysokością |
| Korki | pusta siatka: nocne miasto wokół baru, podpowiedź i licznik na wspólnych tabliczkach |
| Barman | żółty margines i pasek narzędzi: lada na cały ekran |
| Kufelgolf | żółty margines, drobne postacie: pole jako stół w barze |
| Rzut do kubka | ramka na żółtym: stół na cały ekran, przeciwnik po drugiej stronie |
| Przeciąganie liny | płaskie pasy i pusta dolna część: podwórko przed barem, publiczność |
| Ostatni klient | krój szeryfowy i wynik u góry po prawej; scena jest wzorem poziomu |
| Zamówienie, Na zdrowie!, Taca, Kurczak | poziom dobry: wspólne tabliczki, światło i postacie graczy |
| Start, lobby, koło, wynik, podium | puste żółte tło i litery w kółkach: postacie, wnętrze baru, ikony gier na kole |

## Kolejność

1. **Wzór:** wspólne klocki (scena, tabliczki, efekty, materiały) i dwie gry na nich: Nalej do kreski i Kapsle. Zdjęcia przed i po. Dalej dopiero po zgodzie Jakuba.
2. **Ekrany:** start, lobby, koło, zapowiedź, czekanie, wynik, podium.
3. **Gry**, równolegle z krokiem 2, bo to osobne pliki. Trzy zestawy: Korki, Zamówienie i Kurczak; Wieża, Barman, Kufelgolf i Lina; Na zdrowie!, Taca, Rzut i Ostatni klient.
4. **Porównanie:** wszystkie gry obok siebie, poprawki tych, które odstają, pełne rundy w pokoju na cztery osoby, nowe demo, PR do `staging`.

## Kiedy gra jest gotowa

- obok pozostałych na jednym zdjęciu nie widać, kto ją robił,
- spełnia każdy wiersz tabeli zasad,
- przechodzi na stronie testowej z trzema sabotażami i trudnością 1 oraz 10, bez błędów w konsoli,
- jej dotychczasowe testy przechodzą bez zmian w `logic.ts`.
