# Maskotka

Gra dla Pauli, podpisana jej imieniem. Każdy dzierga na swoim telefonie, a na końcu wszystkie pluszaki stają obok wzoru.

1. **Wzór:** przez około 3 sekundy widać pluszaka, potem znika. Trudniejszy wieczór i prowadzenie skracają podgląd.
2. **Robótka:** 18 rzędów od dołu. Odległość palca od środka to szerokość rzędu. Raz na grę można zerknąć na wzór.
3. **Przyszywanie:** oczy, nos i reszta po kolei, przeciągnięte na swoje miejsce z pamięci. Gdy wszyscy skończą, rewia zaczyna się od razu.
4. **Rewia:** wszystkie maskotki, procent podobieństwa i podpis od „Jak ze sklepu” do „Straszy dzieci”. Kształt to 60 punktów, części 40.

Czas liczy serwer. Telefon po każdym rzędzie i każdej części wysyła całą swoją robótkę, serwer tylko dokłada nowe i na końcu ocenia. Dzięki temu można wrócić w środku gry i oglądać cudzą robótkę.

`logika.ts` to wzory i ocena, `logic.ts` wspólny stan, `gra.ts` ekrany, `maskotka.ts` rysunek pluszaka i części, `wloczka.ts` oczka i szydełko, `dzwiek.ts` dźwięk, `prototyp/` strona do gry z botami bez serwera.
