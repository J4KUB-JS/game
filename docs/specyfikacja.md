# Gra imprezowa: specyfikacja

Stan z 28 grudnia 2026

Zestaw krótkich minigier na telefony dla 2–8 osób przy jednym stole. Przegrany pije, wygrany psuje grę innym. Jakub buduje szkielet z jedną wzorcową minigrą, potem Jakub, Konrad i Michał pracują równolegle, każdy na swoim Claude Code.

Makiety: [Gra imprezowa: dwa kształty](https://claude.ai/artifact/9rUsYzu8SzvwpF9QR4C3DN) (wybrany kształt A, Kapsle wchodzą jako jedna z minigier).

## Ustalone

- Każdy gra na swoim telefonie, przez link w przeglądarce. Do pokoju wchodzi się kodem QR albo wpisanym kodem.
- Pokój mieści 2–8 osób.
- Między minigrami jest koło losujące, bez planszy z kostką.
- Cztery układy: każdy na każdego, pojedynek, 2 na 2, jeden na resztę.
- Trzy utrudnienia: sabotaże od graczy, trudniej dla lidera, trudniej z każdą rundą.
- Styl jak Mario Party, ale postacie, nazwy, grafiki i dźwięki są własne.

## Przebieg rundy

1. **Koło** losuje minigrę, układ i stawkę. Pokazuje tylko układy możliwe przy tej liczbie osób.
2. **Zasada** jednym zdaniem na ekranie i odliczanie 3, 2, 1.
3. **Minigra** trwa 15–40 sekund.
4. **Wynik:** kto pije i ile, potem tabela wieczoru.
5. **Sabotaż:** zwycięzca wybiera ofiarę i sabotaż na następną rundę.

Wieczór to domyślnie 12 rund. Na końcu jest podium i rewanż jednym przyciskiem.

## Kto pije

| Układ | Od ilu osób | Kto pije |
| --- | --- | --- |
| Każdy na każdego | 2 | Ostatni; przy remisie na końcu wszyscy remisujący |
| Pojedynek | 2 | Przegrany |
| 2 na 2 | 4 | Cała przegrana para |
| Jeden na resztę | 3 | Samotny pije podwójnie albo każdy z reszty pojedynczo |

Stawki na kole: łyk, dwa łyki, zadanie, zwycięzca rozdaje dwa łyki. Każdy może w pokoju włączyć „bez alkoholu” i wtedy zawsze dostaje zadanie zamiast łyka.

Kto nie gra w pojedynku albo w 2 na 2, obstawia zwycięzcę. Propozycja: trafienie daje 1 punkt, pudło kosztuje łyk.

## Utrudnienia

- **Sabotaże ekranowe robi szkielet, nie minigra.** Trzęsawka, lustro i kciuk na ekranie to nakładki na dowolną grę, więc działają w każdej minigrze bez dodatkowej pracy autora. Na jedną osobę wchodzą najwyżej dwa naraz.
- **Lider ma trudniej.** Minigra dostaje liczbę `handicap` i sama decyduje, co utrudnia, na przykład zmniejsza cel.
- **Każda runda jest trudniejsza.** Minigra dostaje `difficulty` od 1 do 10.

## Kontrakt minigry

To najważniejsza część: dzięki niej trzy osoby mogą pracować bez czekania na siebie. Minigra nie wie nic o pokojach, piciu ani tabeli. Dostaje graczy i poziom trudności, oddaje wynik.

```ts
type Layout = 'ffa' | 'duel' | '2v2' | '1vRest'

interface Minigame {
  id: string                 // nazwa folderu, np. 'nalej'
  name: string               // 'Nalej do kreski'
  rule: string               // jedno zdanie na ekran zasady
  layouts: Layout[]
  durationMs: number         // po tym czasie szkielet kończy grę
  mode: 'local' | 'shared'
  View: React.ComponentType<ViewProps>
  server?: SharedLogic       // tylko dla mode 'shared'
}

interface ViewProps {
  me: Player
  players: Player[]          // z numerem drużyny
  difficulty: number         // 1–10
  handicap: number           // 0 = brak, 1 = największy
  seed: number               // to samo losowanie na każdym telefonie
  state?: unknown            // wspólny stan, tylko 'shared'
  send(input: unknown): void // ruch gracza, tylko 'shared'
  finish(score: number): void // więcej = lepiej, tylko 'local'
}

interface SharedLogic {
  init(players: Player[], difficulty: number, seed: number): unknown
  input(state: unknown, playerId: string, input: unknown): unknown
  tick(state: unknown, dtMs: number): unknown
  scores(state: unknown): Record<string, number> | null // null = gra trwa
}
```

- **`local`:** każdy gra u siebie i odsyła sam wynik. Prostsze i odporne na słaby internet. To domyślny wybór.
- **`shared`:** wszyscy są na jednym polu, a stan liczy serwer. Tylko wtedy, gdy gracze naprawdę na siebie wpadają.

Wyniku z telefonu nie zabezpieczamy przed oszustwem: gracie ze znajomymi przy jednym stole.

## Pierwsze minigry

| Minigra | Na czym polega | Układy | Tryb | Autor |
| --- | --- | --- | --- | --- |
| Nalej do kreski (wzorcowa) | Przytrzymaj i puść na kresce | każdy, pojedynek | local | Jakub |
| Kapsle | Zepchnij innych ze stołu | każdy, pojedynek | shared | Jakub |
| Na zdrowie! | Stuknij na sygnał, falstart przegrywa | każdy, pojedynek | local | Konrad |
| Taca | Utrzymaj szkło na chwiejnej tacy | każdy | local | Konrad |
| Rzut do kubka | Pstryknij piłeczkę do kubka | pojedynek, 2 na 2 | local | Konrad |
| Wieża z kufli | Upuszczaj kufle równo jeden na drugi | każdy, pojedynek | local | Michał |
| Przeciąganie liny | Stukajcie parą w tym samym rytmie | 2 na 2 | shared | Michał |
| Barman | Jeden puszcza kufle po barze, reszta unika | jeden na resztę | shared | Michał |

Lista i podział to propozycja. Konrad i Michał mogą podmienić swoje pomysły, byle każdy układ miał co najmniej jedną grę.

## Technologia

- React z TypeScriptem w przeglądarce, serwer Node z WebSocketami, jedno repo, hosting na Railway. Bibliotekę do pokoi Jakub wybiera w planie szkieletu, po sprawdzeniu dokumentacji.
- Sterowanie tylko dotykiem. Wibracji na iPhonie w przeglądarce nie zakładamy, a czujnik ruchu wymaga osobnej zgody gracza.
- Zablokowany telefon nie może wyrzucić z gry: po powrocie gracz wraca do tego samego pokoju z tymi samymi punktami.

## Praca na trzy Claude Code

1. **Szkielet (Jakub):** pokoje, koło, wynik, tabela, sabotaże ekranowe, kontrakt i „Nalej do kreski”. Konrad i Michał w tym czasie opisują swoje minigry: zasada w jednym zdaniu, sterowanie, za co są punkty, co zmienia trudność.
2. **Próba we trzech na telefonach.** Bez niej nie ruszacie dalej. Jeśli „Nalej do kreski” z sabotażami nie bawi, poprawiacie rdzeń, a nie dokładacie gier.
3. **Równolegle:** każdy swoje minigry, Jakub dodatkowo obstawianie i drużyny.
4. **Próba na imprezie.** Najsłabsze minigry wylatują.

Zasady w repo, zapisane w `CLAUDE.md`, żeby każdy Claude je czytał:

- Jedna minigra to jeden folder `minigames/<id>/` i jedna gałąź. Claude nie zmienia niczego poza tym folderem.
- Zmiana kontraktu to osobny PR, na który zgadza się cała trójka.
- Szkielet ma stronę testową, która odpala jedną minigrę z udawanymi graczami, bez pokoju i innych osób.
- Do `main` scala Jakub.

Minigra jest gotowa, gdy:

- zasadę rozumie się z jednego zdania, bez tłumaczenia,
- działa na iPhonie i na Androidzie,
- da się w nią grać ze wszystkimi trzema sabotażami ekranowymi,
- trudność 1 jest łatwa, a 10 ledwo wykonalna,
- zawsze kończy się wynikiem, także gdy ktoś nic nie robi.

## Poza pierwszą wersją

Plansza z kostką, konta i statystyki między wieczorami, gra przez internet z osobnych domów, aplikacja w sklepach, własne postacie do odblokowania.

## Do rozstrzygnięcia we trzech

- [ ] Nazwa gry
- [ ] Czy pudło przy obstawianiu kosztuje łyk
- [ ] Lista zadań dla osób bez alkoholu i dla stawki „zadanie”
- [ ] Czy Konrad i Michał biorą zaproponowane minigry

## Plan szkieletu

Pokoje stoją na Colyseus, serwerze gier dla Node. Daje gotowe pokoje, powrót po zerwaniu połączenia, integrację z Reactem i narzędzia do testów. Socket.IO ma tylko kanały do rozsyłania wiadomości, więc stan pokoju i powrót do gry trzeba by pisać samemu.

1. **Podstawa repo.** Strona i serwer w jednym projekcie, na jednym porcie, z testami, `CLAUDE.md` i tą specyfikacją w `docs/`. Gotowe, gdy jedna komenda uruchamia całość.
2. **Pokoje.** Tworzenie, wejście kodem i QR, imię, kolor, „bez alkoholu”. Gotowe, gdy po odświeżeniu strony gracz wraca na swoje miejsce.
3. **Kontrakt i „Nalej do kreski”.** Do tego strona testowa z udawanymi graczami. Od tego kroku Konrad i Michał mogą próbować swoich minigier w trybie `local`.
4. **Cała runda.** Koło, zasada, odliczanie, minigra, kto pije, tabela, podium. Na razie tylko układ każdy na każdego.
5. **Utrudnienia.** Trzy sabotaże ekranowe, trudniej dla lidera, trudniej co rundę. Potem próba we trzech na telefonach w jednym Wi-Fi.
6. **Wspólne pole i układy.** Tryb `shared` sprawdzony na Kapslach, do tego pojedynek, 2 na 2 i jeden na resztę. Od tego kroku można robić Linę i Barmana.
7. **Internet.** Wdrożenie na Railway i próba na iPhonie oraz Androidzie przez sieć komórkową.

Ryzyka, które plan sprawdza na prawdziwych telefonach:

- **iPhone zrywa połączenie w tle.** Powrót do gry testujemy już w kroku 2: zablokowany ekran, przejście do innej aplikacji i zamknięta karta.
- **Wdrożenie kończy trwające gry.** Pokoje żyją w pamięci serwera, więc nie wdrażamy w trakcie imprezy.

Źródła: [pokoje](https://docs.colyseus.io/room), [powrót do gry](https://docs.colyseus.io/room/reconnection), [React](https://docs.colyseus.io/getting-started/react), [testy](https://docs.colyseus.io/tools/unit-testing), [Socket.IO](https://socket.io/docs/v4/rooms/), [limity Railway](https://docs.railway.com/networking/public-networking/specs-and-limits).
