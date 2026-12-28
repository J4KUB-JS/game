# Gra imprezowa

Zestaw krótkich minigier na telefony dla 2–8 osób przy jednym stole. Przegrany pije, wygrany psuje grę innym.

## Start

Potrzebny Node 22 lub nowszy.

```bash
npm install
npm run dev
```

Terminal pokaże dwa adresy. `Local` otwórz na komputerze, a `Network` na telefonie w tym samym Wi-Fi.

## Praca z Claude Code

Uruchom `claude` w folderze repo na gałęzi `main` i przywitaj się: „Cześć, tu Konrad, lets go”. Claude sam pokaże Twoje minigry i zacznie z Tobą pierwszą.

Jedną minigrę próbuje się bez pokoju i bez innych osób pod adresem `/?test=nalej`.

## Komendy

| Komenda | Co robi |
|---|---|
| `npm run dev` | strona i serwer gry na porcie 3000, odświeżają się po zmianie |
| `npm run check` | typy, testy i build; ma przejść przed każdym PR |
| `npm run build` i `npm start` | wersja produkcyjna, port z `PORT` (domyślnie 3000) |

## Dokumenty

- [Specyfikacja i plan](docs/specyfikacja.md): zasady gry, kontrakt minigry, podział pracy
- [CLAUDE.md](CLAUDE.md): zasady dla Claude Code, wspólne dla całej trójki
