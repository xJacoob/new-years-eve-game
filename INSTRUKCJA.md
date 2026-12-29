# Instrukcja na wieczór

## Dzień wcześniej, najlepiej w miejscu imprezy

1. Uruchom grę (komendy niżej) i otwórz panel. Kliknij **Wczytaj bibliotekę** i wybierz
   `biblioteka.json`. Ułóż playlistę gry (niżej) i zapisz ją pod nazwą.
2. Kliknij **Sprawdź linki**. Sprawdza tylko playlistę gry. Niedziałające zmień przez **Popraw**,
   bez restartu.
3. Dołącz telefonem przez Wi-Fi, które będzie na imprezie. Jeśli strona się nie otwiera, zobacz
   „Gdy coś nie działa”.
4. W Safari ustaw: Safari → Ustawienia → Witryny → Autoodtwarzanie → localhost → **Zezwalaj na całe
   autoodtwarzanie**.

5. Otwórz http://localhost:3000/podglad i przejrzyj animacje na telewizorze. To podgląd na zmyślonych
   danych, w grze niczego nie zmienia.

## Biblioteka i playlista

Są na dole panelu i działają także w trakcie gry. Zagranych i bieżącej piosenki nie da się usunąć
ani przesunąć, więc punktów nie stracisz.

- **Dodaj** albo **Dodaj losowe** w kategorii: piosenki trafiają na koniec playlisty.
- **Odsłuchaj**: działa między rundami, gdy muzyka z gry stoi. **Zacznij od tego miejsca** zapisuje
  aktualną sekundę jako początek piosenki.
- **Popraw**: link, tytuł, wykonawca i start. Ponowne wczytanie pliku nie skasuje poprawek.
- **Dodaj z linku**: nowa piosenka z YouTube. Sprawdź podpowiedziany tytuł i wykonawcę.
- **Wyczyść playlistę** działa od razu. Pomyłkę naprawia **Cofnij**, ale tylko do restartu serwera.

Wszystko zapisuje się w folderze `data`. Żeby przenieść piosenki na innego Maca, skopiuj
`data/library.json` i `data/playlists.json`, gdy gra jest wyłączona.

## Start

Podłącz Maca do prądu i do telewizora. W terminalu wpisz:

```
cd "/Users/kuba_kos/Documents/NewYear'sEveGame"
npm run impreza
```

1. **Telewizor jako osobny ekran:** Ustawienia systemowe → Ekrany → „Użyj jako: Rozszerzony ekran”.
   Przy kopii ekranu goście zobaczą panel z odpowiedziami.
2. Na telewizor przeciągnij okno http://localhost:3000/tv i włącz pełny ekran (`Ctrl+Cmd+F`).
   **Kliknij raz w tym oknie**, bo inaczej przeglądarka nie zagra fanfar i braw.
3. Na ekranie Maca otwórz http://localhost:3000/host. Okno musi być widoczne, nie zminimalizowane.
4. Dźwięk: Ustawienia systemowe → Dźwięk → wybierz telewizor albo głośnik.
5. Włącz tryb skupienia, żeby powiadomienia nie wyskakiwały na telewizorze.
6. Kliknij **Nowa gra → Usuń też graczy**, żeby skasować wyniki z testów.
7. Goście skanują kod. Poproś, żeby wydłużyli czas wygaszania ekranu w telefonie
   i wpisali swoją myśl na transparent.
8. Gdy wszyscy są na liście, kliknij **Rozpocznij grę**.

## Każda piosenka

1. **Start**. Punkty spadają z 1000 o 40 na sekundę, najniżej do 100.
2. Ktoś się zgłasza, muzyka staje. Gracz mówi tytuł i wykonawcę.
3. **Dobrze** albo **Źle**. Po pomyłce kliknij **Cofnij ostatnią decyzję**.
4. Nikt nie wie: **Pokaż odpowiedź**.
5. **Następna →**, a po ostatniej **Zakończ i pokaż podium**.

Na animacje nie trzeba czekać, wszystkie przyciski działają od razu. **Pomiń animację** od razu pokazuje
ranking albo całe podium. Niestosowne zdanie zdejmiesz z telewizora przyciskiem **Ukryj** przy graczu.

## Gdy coś nie działa

| Problem | Co zrobić |
|---|---|
| Telefon nie otwiera strony | To samo Wi-Fi co Mac, wyłączony VPN i dane komórkowe. Sieć dla gości często blokuje takie połączenia, wtedy użyj zwykłej sieci. |
| Żaden telefon się nie łączy | Włącz hotspot w jednym telefonie i podłącz do niego Maca oraz resztę. Kod QR na telewizorze sam się zmieni. |
| Adres na telewizorze jest zły | Zatrzymaj grę i podaj adres Maca: `HOST_IP=192.168.1.20 npm run impreza` |
| Telefon się rozładował | W panelu kliknij przy tym graczu **Odpowiada**, gdy muzyka gra. |
| Gracz ma inny telefon | Niech wpisze to samo imię. Odzyska punkty, jeśli stary telefon jest rozłączony. |
| Nie ma dźwięku | Kliknij odtwarzanie w samym odtwarzaczu. Sprawdź wyjście dźwięku w Macu. |
| Nie słychać fanfar i braw | Kliknij raz w oknie telewizora. W panelu „Dźwięki telewizora” muszą być włączone. Podczas piosenki są celowo ciche. |
| Obraz na telewizorze się tnie | W panelu ustaw „Jakość obrazu na telewizorze” na **Niska**. |
| Scena 3D nie działa | Otwórz http://localhost:3000/tv-prosty. To ta sama gra bez 3D. |
| Reklama w odtwarzaczu | Poczekaj albo ją pomiń. |
| Piosenka się nie odtwarza | Kliknij **Następna →**. |
| Panel albo telewizor się zawiesił | Odśwież stronę. Punkty są na serwerze. |
| Serwer się wyłączył | Wpisz jeszcze raz `npm run impreza`. Gra wróci do tego samego miejsca, a piosenka będzie na pauzie. |
| „Port 3000 jest zajęty” | Gra działa już w innym oknie terminala. Zamknij ją tam przez `Ctrl+C`. |

Nie zamykaj pokrywy Maca. Komenda chroni przed uśpieniem z bezczynności, ale nie przed zamknięciem
pokrywy.
