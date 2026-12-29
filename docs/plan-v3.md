# Plan v3

Uwagi po pierwszym graniu, 29.12.2026. Baza: `main` 5a2fe68 (18 gier). Gałąź: `claude/v3`.

## Decyzje Jakuba
- Szoty zamiast łyków, a ich liczbę ustawia się w pokoju.
- Karę potwierdza zwycięzca rundy.
- Pojedynek najwyżej co 4. runda, gdy przy stole są co najmniej 3 osoby.

## Przyjęte założenia (do zmiany, jeśli Jakub powie inaczej)
- Ustawienie szotów: „co kilka rund” (kto wypił, przy następnej przegranej dostaje zadanie; domyślne), „1 za każdą przegraną”, „bez szotów, same zadania”. Nigdy więcej niż 1 szot na osobę w rundzie, także w 1 na resztę, przy rozdawaniu i przy pudle w obstawianiu.
- „Gram bez alkoholu” działa dalej: zawsze zadanie.
- Liczba gier: 6, 9, 12 (domyślnie) albo 18. Ustawienia zmienia zakładający pokój w lobby, reszta je widzi.

## Krok 1: zasady wieczoru (serwer, testy)
1. Gry się nie powtarzają: gra wraca dopiero, gdy przejdą wszystkie pasujące do liczby osób.
2. Układ: przy 3+ osobach pojedynek najwyżej co 4. runda, resztę losuje się spośród ffa, 2v2 i 1vRest. Dziś przy 4+ osobach pojedynek to ok. 37% rund, bo układ losuje się po równo z listy gry.
3. „Druga w nocy” (`noc`): bez pojedynku, od 3 osób. Dziś nie ma minimum osób dla ffa, więc potrzebne jest pole w opisie gry. Tak samo przejrzeć pozostałe gry z układem `duel`.
4. Ustawienia pokoju w stanie: liczba gier, szoty, pojedynki, długość przerw. Trudność rośnie do ostatniej rundy przy każdej liczbie gier.
5. Szoty zamiast łyków w `round.ts`, `layouts.ts`, `state.ts`, `tasks.ts` i tekstach (`Wheel`, `Result`, `Play`).

## Krok 2: ekran po grze
1. Przegrany klika „Zrobione”, zwycięzca „Widziałem”. Zwycięzca wybiera też sabotaż (albo „odpuszczam”) i osobę, której rozdaje szota.
2. „Dalej” odblokowuje się, gdy wszystkie akcje są wykonane. Widać listę, na kogo stół czeka.
3. Gra nie może utknąć: po 60 s da się pominąć, a gdy nie ma zwycięzcy (remis) albo się rozłączył, potwierdza dowolna inna osoba.
4. Opinia po każdej grze: ocena i krótka notatka, nieobowiązkowa. Na podium zestawienie i „Kopiuj opinie”. Opinie żyją w pokoju, bez bazy danych.
5. Dłuższe koło i spokojniejsze przejście do następnej gry.

## Krok 3: podgląd innych graczy
- Gry `shared` pokazują już pojedynek; dodać podgląd dla tych, którzy skończyli wcześniej.
- Gry `local` (11): telefon gracza wysyła mały obraz stanu kilka razy na sekundę, a widz rysuje go tym samym ekranem.
- To zmiana kontraktu `src/shared/minigame.ts`: osobny PR i zgoda Konrada i Michała.

## Krok 4: wydanie
- Poprawki Konrada, testy, próba pokoju, PR do `staging`, potem `main`. Railway wdraża `main` sam i przerywa trwające gry, więc scalać po graniu.
