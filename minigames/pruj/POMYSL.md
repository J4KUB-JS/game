# Nie pruj!

Gra dla Pauli, podpisana jej imieniem. Na razie prototyp: jedna osoba i boty, bez pokoju.

- Szydełko samo jedzie po rzędzie, tam i z powrotem. Białe kółko: stuknij. Różowe: przytrzymaj do końca. Kropka robi się sama.
- Równe trafienia rozpędzają szydełko. Pudło zostawia dziurę i zwalnia. Bębnienie w ekran też zwalnia.
- 14 trafień daje haczyk. Haczyk i stuknięcie rywala pruje mu szalik, chyba że rywal złapie swój kłębek.
- Kłębek złapany w ostatniej chwili odsyła prucie z powrotem. Trzymany bez potrzeby spowalnia szydełko o połowę.
- W 21. sekundzie przebiega kot i ciągnie nitki wszystkim naraz.
- Wygrywa najdłuższy szalik. Na końcu rewia, w której szaliki rozwijają się po kolei.

`logika.ts` to zasady bez grafiki, gotowe na kilku ludzi. `scena.ts` i `wloczka.ts` rysują, `dzwiek.ts` gra: każde trafione oczko to nutka melodii. `prototyp/` to strona do wypróbowania.
