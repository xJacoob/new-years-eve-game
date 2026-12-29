# Sylwestrowa gra w zgadywanie piosenek

Gra dla ok. 9 osób. Serwer działa na Macu prowadzącego, telefony łączą się przez to samo Wi-Fi.
Stack: TypeScript, React, Vite, Tailwind, Motion, Node.js, Socket.IO.

## Sposób pracy

- Rozmawiaj po polsku. Tłumacz, co robisz i dlaczego, bo użytkownik chce się uczyć.
- Pracuj małymi etapami. Po każdym powiedz, jak go przetestować, i poczekaj na OK.
- Commit po każdym działającym etapie, dopiero po OK użytkownika.
- Folder projektu ma apostrof w nazwie (`NewYear'sEveGame`). Zawsze cytuj ścieżki w komendach.

## Ekrany

1. **Telewizor `/tv`** (drugie okno na Macu): scena 3D sylwestrowego teleturnieju. Link i kod QR,
   ludziki graczy za pulpitami z punktami, rozmyty tytuł, numer piosenki (np. 7/40), kto odpowiada.
   Duży licznik punktów spada na żywo, obok widać, ile sekund gra piosenka. Po zgłoszeniu licznik
   staje i pokazuje, o ile punktów gra ta osoba. Po każdej piosence radość, publiczność
   z transparentami i ranking wszystkich, na koniec północ i podium 3, 2, 1.
   `/tv-prosty`: zapas bez 3D. `/tv` przechodzi na niego sam, gdy 3D nie działa.
   `/podglad`: każda animacja na zmyślonych danych, bez łączenia z grą.
2. **Telefon `/`**: imię, duży przycisk „Zgłoś się” i stan: czekaj, odpowiadasz, zablokowany.
   Pod spodem zdanie na transparent (do 40 znaków) i „Zmień myśl”.
3. **Prowadzący `/host`** (tylko z tego Maca): tytuł i wykonawca, widoczny odtwarzacz YouTube,
   start/stop, poprzednia/następna, przewijanie o 5 i 10 s, „Dobrze”, „Źle”, „Pokaż odpowiedź”,
   ręczny wybór odpowiadającego gracza, „Cofnij ostatnią decyzję”, ręczna korekta punktów,
   „Nowa gra”, „Usuń gracza”, „Zakończ i pokaż podium”, „Pomiń animację”, „Ukryj”/„Pokaż” przy
   zdaniu gracza, jakość obrazu i dźwięki telewizora. Pod spodem biblioteka i playlista gry.

## Biblioteka i playlista

- **Biblioteka** (ok. 1700 piosenek) pochodzi z pliku `biblioteka.json`:
  `{"version":1,"categories":[{"name","songs":[{"url","title","artist","durationSec?","uncertain?","startAt?"}]}]}`.
  Ponowne wczytanie zastępuje piosenki z pliku. Poprawki z panelu wygrywają, a piosenki dodane
  z linku i startowe zostają. Błędne wpisy są pomijane i pokazywane.
- **Playlista gry** ma własne kopie piosenek, bez powtórek i bez limitu. Można ją zmieniać w trakcie
  gry, ale zagranych i bieżącej nie da się usunąć ani przesunąć. Pilnuje tego `Game.arrange`.
- „Popraw” zmienia piosenkę w bibliotece, playliście i zapisanych playlistach. Linku zagranej
  i bieżącej piosenki nie zmienia, bo do ID filmu przypisany jest wynik.
- Odsłuch ma osobny odtwarzacz (`usePreview.ts`). Działa tylko poza rundą, gdy muzyka z gry stoi,
  i nic nie wysyła do serwera poza „Zacznij od tego miejsca”.
- Zapis: `data/library.json` i `data/playlists.json`. „Nowa gra” ich nie rusza. `songs.ts` jest
  playlistą startową tylko wtedy, gdy tych plików jeszcze nie ma.

## Zasady gry

- Punkty: `max(100, 1000 − 40 × pełne sekundy grania)`, czyli skokowo 1000, 960, 920…
- Punkty spadają tylko, gdy muzyka faktycznie gra. Przewijanie ich nie zmienia.
- Zgłosić się można tylko podczas grania. Pierwsze zgłoszenie, które dotrze do serwera,
  zatrzymuje muzykę i punkty oraz blokuje resztę.
- Prowadzący może sam wybrać odpowiadającego gracza (gdy nie działa mu telefon). Działa to
  dokładnie jak zgłoszenie, także dla rozłączonego gracza.
- Gracz odpowiada na głos. O wyniku decyduje prowadzący.
- **Dobrze:** gracz dostaje pozostałe punkty, pokazuje się odpowiedź i ranking.
- **Źle:** gracz jest zablokowany do końca tej piosenki, bez utraty punktów, muzyka gra dalej.
- **Pokaż odpowiedź:** nikt nie dostaje punktów.
- **Cofnij ostatnią decyzję** („Dobrze” lub „Źle”): wraca chwila sprzed kliknięcia, z punktami
  i blokadami. Zgłoszenie złożone po pomyłce przepada, ręczne korekty punktów zostają. Działa do
  następnej decyzji, „Pokaż odpowiedź” lub zmiany piosenki.
- Po odsłonięciu muzyka gra dalej, ale punkty nie spadają.
- „Następna” ładuje piosenkę i czeka na start.
- Do odsłoniętej piosenki można wrócić, ale nie można zdobyć w niej punktów drugi raz.
- Remis daje to samo miejsce.
- Po rozłączeniu lub odświeżeniu gracz wraca z tym samym imieniem i punktami. Stan gry przetrwa
  restart serwera (`data/state.json`), a grająca piosenka wraca wtedy jako pauza.

## Zasady techniczne

- Serwer jest jedynym sędzią: trzyma stan, liczy punkty, rozstrzyga kolejność. Ekrany tylko
  wyświetlają i wysyłają kliknięcia.
- **Tajemnica:** prawdziwy tytuł, wykonawca, link, ID filmu i okładka nie mogą trafić na TV ani
  telefony przed odsłonięciem. Zamiast nich stałe, rozmyte atrapy. `client/` nie importuje
  `songs.ts`.
- Ukryte zdanie gracza nie może wyjść z serwera na TV. Nowe zdanie po ukryciu pokazuje się od razu.
- **Animacje:** serwer wysyła sam stan i na nic nie czeka. Zdarzenia odgaduje `stage/director.ts`
  z dwóch kolejnych stanów, a pozy w `poses.ts` to czyste funkcje czasu. Dzięki temu każdą animację
  można przerwać lub pominąć. Nową dodawaj też do `/podglad`.
- Scena ma trzymać co najmniej 60 klatek na sekundę przy 9 graczach i grającym YouTube.
- 3D ładuje się osobno (`React.lazy`). `Phone.tsx`, `Host.tsx` i `font.ts` nie mogą importować `three`.
  Nowe moduły `three/examples/...` dopisuj do `optimizeDeps` w `vite.config.ts`.
- Modele, tekstury i dźwięki (`stage/sounds.ts`) powstają w kodzie. Efekty są ciche, gdy gra piosenka.
- Czcionkę ładuje `font.ts`. Adres w CSS nie działa w trybie dev przez apostrof w nazwie folderu.
- Jeden proces i jeden port (3000). Nie uruchamiaj osobnego serwera Vite: pośredniczyłby w ruchu
  i blokada `/host` przestałaby działać.
- Muzyka gra tylko z panelu prowadzącego przez YouTube IFrame API. Odtwarzacza nie wolno niczym
  zasłaniać (wymóg YouTube), min. 200×200 px.
- Safari włącza dźwięk tylko w bezpośredniej reakcji na kliknięcie. `playVideo()` musi paść od razu
  w obsłudze kliknięcia, a nie dopiero po odpowiedzi serwera (`playNow` w `useMusic.ts`).
- Zaraz po `cueVideoById` odtwarzacz nie zna jeszcze filmu: `playVideo()` daje błąd 2, a spóźniona
  gotowość (stan 5) kasuje start. Muzykę puszczaj tylko przez `startPlayer` w `useMusic.ts`.
- Sprawdzanie linków (`LinkCheck.tsx`) ma własny odtwarzacz i działa tylko poza rundą. Na stronie nie
  mogą grać dwa odtwarzacze naraz.
- Zmiany w odtwarzaczu sprawdzaj na prawdziwym YouTube w Chrome i w WebKit.
- Telefony łączą się po `http://`, więc nie działają tam API wymagające HTTPS, np.
  `crypto.randomUUID` i Wake Lock.
- Każdy egzemplarz Vite musi mieć własny `cacheName` (patrz `server/app.ts`). Wspólny folder
  kończy się błędem 504 i pustą stroną.
- Gra musi działać w Safari i na iPhone'ach, w trybie dev i po zbudowaniu. Sprawdzaj w WebKit, nie
  tylko w Chrome. Sam kod 200 nie dowodzi, że strona się wyświetla.
- Nie zmieniaj `songs.ts` ani plików w `data/` bez pytania. To piosenki użytkownika.

## Komendy

- `npm run dev`: gra w trybie pracy, odświeża się po zmianach w plikach
- `npm run impreza`: wersja na wieczór. Buduje stronę, startuje serwer i nie pozwala Macowi zasnąć
- `npm run build` i `npm start`: gotowa wersja
- `npm test`: testy zasad
- `npm run typecheck`: sprawdzenie typów
