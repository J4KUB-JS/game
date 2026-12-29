# Gra imprezowa

Minigry na telefony dla 2–8 osób przy jednym stole. Repo prowadzą trzy osoby (Jakub, Konrad, Michał), każda ze swoim Claude Code.
Zasady gry, kontrakt minigry i podział minigier: `docs/specyfikacja.md`. Przeczytaj go przed pierwszą zmianą.

## Start: „Cześć, tu [imię]”

Gdy rozmowa zaczyna się od przywitania albo samego „lets go” (np. „Czesc tu Konrad, lets goooo”), od razu przygotuj tej osobie pracę. Jeśli nie padło imię, zapytaj tylko: „Konrad, Michał czy Jakub?”. Start jest zawsze na `main`, gałąź zakładasz Ty w kroku 5.

1. `git pull` na `main`, `npm install`, `npm run check`. Potrzebny Node 22 lub nowszy. Jeśli coś nie przechodzi, napisz co i napraw środowisko, nie kod gry.
2. Przeczytaj `docs/specyfikacja.md`, `src/shared/minigame.ts` i wzorcową minigrę `minigames/nalej/`.
3. Sprawdź, czyje imię padło, i weź minigry tej osoby. Zrobione są te, które mają już folder w `minigames/`.
   - Konrad: Na zdrowie! (`zdrowie`), Taca (`taca`), Rzut do kubka (`rzut`)
   - Michał: Wieża z kufli (`wieza`), Przeciąganie liny (`lina`), Barman (`barman`)
   - Jakub: Kapsle (`kapsle`) i szkielet
4. Odpowiedz krótko: jakie gry na tę osobę czekają i którą proponujesz na początek (dla Konrada `zdrowie`, dla Michała `wieza`). Zadaj w jednej wiadomości najwyżej trzy pytania o tę grę: jak się steruje, za co są punkty, co zmienia trudność. Do każdego podaj swoją propozycję, żeby wystarczyło odpisać „ok”.
5. Po odpowiedzi załóż gałąź `<imię>/<id>` i zbuduj grę. Pokaż ją jak najszybciej na stronie testowej i podaj adres na telefon, potem poprawiaj po uwagach.

Podział gier to propozycja: gdy ktoś woli inną grę, zgódź się i przypomnij, żeby dał znać pozostałym.

## Jak zrobić minigrę

- Skopiuj układ z `minigames/nalej/`: `index.ts` (opis), `View.tsx` (ekran), `logic.ts` (czyste funkcje), `<id>.module.css`, `<id>.test.ts`. Folder dołącza się do gry sam. Poza nim dopisz tylko autora w `src/shared/autorzy.ts`, pokaże się pod nazwą gry.
- Strona testowa: `npm run dev` i adres `/?test=<id>`. Wybierasz trudność, układ i liczbę graczy. Gry `shared` też tu działają, a serwer udaje przeglądarka.
- Zasada, odliczanie, pasek czasu i ekran wyniku należą do szkieletu. Minigra rysuje tylko rozgrywkę i oddaje wynik przez `finish(score)`.
- `finish` wywołaj od razu, gdy gracz skończył. Bezczynnego gracza zamknie `durationMs`: bez wyniku jest ostatni.
- `handicap` ma realnie utrudniać, a trudność 1 ma być łatwa i 10 ledwo wykonalna.
- Podgląd dla widzów w grze `local`: wołaj `share(obraz)` z małym stanem gry (JSON do 1 KB), a gdy przyjdzie `frame`, narysuj go bez dotyku i bez `finish`. Wzór: `minigames/nalej/`.
- Losuj tylko przez `seededRandom(seed)`, żeby wszyscy mieli te same warunki. Czas mierz `performance.now()`, nie liczbą klatek.
- W `shared` stan to zwykły JSON, a `scores` po `durationMs` musi już zwracać wyniki.
- Dotyk obsługuj przez Pointer Events, razem z `onPointerCancel`.
- Pozycję dotyku licz z `event.nativeEvent.offsetX / event.currentTarget.clientWidth` (w pionie `offsetY` i `clientHeight`), a elementom wewnątrz pola daj `pointer-events: none`. Z `clientX` i `getBoundingClientRect` pod sabotażem Lustro wyjdzie miejsce odbite, a pod Trzęsawką lekko przesunięte.
- Kolory i krój: zmienne `--ink`, `--bg`, `--blue`, `--red`, `--display` z `src/client/style.css`; kolory graczy są w `me.bg` i `me.ink`.
- Skończona gra: `npm run check` przechodzi, sprawdzona na prawdziwym telefonie, potem push gałęzi i PR do `staging` (`gh pr create --base staging`). Jakub scala.

## Praca we trzech

- Jedna minigra to jeden folder `minigames/<id>/` i jedna gałąź. Pracując nad minigrą, nie zmieniaj niczego poza jej folderem.
- Zmiana kontraktu minigry to osobny PR, na który zgadza się cała trójka.
- Droga zmian: Twoja gałąź → PR do `staging` → PR `staging` → `main`. Nigdy nie otwieraj PR-a z gałęzi wprost do `main`.
- Do `staging` i `main` scala tylko Jakub. Nie pushuj na żadną z nich. `main` po scaleniu wdraża się sam na żywą stronę i przerywa trwające gry.
- Przed PR uruchom `npm run check`. Musi przejść w całości.
- Repo jest publiczne: żadnych kluczy, haseł ani prywatnych danych, także w historii.

## Komendy

- `npm run dev`: strona i serwer na porcie 3000; adres `Network` otwiera się na telefonie w tym samym Wi-Fi
- `npm test`: testy; jedna minigra: `npx vitest run minigames/<id>`
- `npm run check`: typy, testy i build

## Gdzie co leży

- `src/server/`: serwer Colyseus. `app.ts` opisuje serwer, `GameRoom.ts` pokój, `sharedGame.ts` prowadzi minigrę `shared` (20 kroków na sekundę), `main.ts` start na produkcji.
- `src/server/baza.ts`: opinie i przebieg rund w Postgresie (`DATABASE_URL`). Zapis idzie w tle, a bez bazy gra działa tak samo. `eksport.ts` i `POST /dev/eksport` oddają je po podaniu kodu `DEV_CODE`. Rundy trybu dev mają w bazie `dev` i eksport domyślnie je pomija. Przy wydaniu podnieś `VERSION` w `src/shared/config.ts`.
- Tryb dev: pięć szybkich stuknięć w kod pokoju w lobby, potem kod `DEV_CODE`. Panel w `src/client/dev/`, wiadomości w `src/shared/dev.ts`, obsługa w `GameRoom.ts` (`handleDev`). Wybiera następną grę, układ, trudność i sabotaże, przeskakuje fazy i dosadza udawanych graczy. Lokalnie: `DEV_CODE=co-najmniej-12-znakow npm run dev`.
- `src/client/`: strona w React. `session.ts` pilnuje połączenia i powrotu do gry, `Game.tsx` wybiera ekran fazy (`Wheel`, `Play`, `Result`), `MinigameStage.tsx` prowadzi minigrę, `test/` to strona testowa.
- `src/shared/minigame.ts`: kontrakt minigry.
- `minigames/`: minigry, każda w swoim folderze.
- `src/shared/`: stan pokoju i stałe, wspólne dla strony i serwera. `round.ts` to zasady rundy (kto pije, punkty, trudność), `layouts.ts` układy, drużyny i obstawianie, `tasks.ts` lista zadań.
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
