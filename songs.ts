import type { Song } from './shared/types.ts'

/*
  LISTA PIOSENEK
  ==============

  Jak dodać piosenkę:
  1. Skopiuj cały blok od { do }, razem z przecinkiem na końcu.
  2. Wklej go niżej, przed zamykającym nawiasem ].
  3. Podmień dane:

     url      link z YouTube (zwykły, skrócony youtu.be albo z YouTube Music)
     title    tytuł
     artist   wykonawca
     startAt  od której sekundy zacząć, np. 45. Nieobowiązkowe: bez tej linijki
              piosenka gra od początku.

  Na co uważać:
  - Piosenki grają w takiej kolejności, w jakiej są tutaj zapisane.
  - Teksty muszą być w apostrofach: 'Dancing Queen'.
  - Gdy w tytule jest apostrof, użyj cudzysłowu: "Don't Stop Me Now".
  - Po każdej linijce i po każdym bloku musi być przecinek.
  - Po zapisaniu pliku serwer sprawdzi listę i wypisze błędy w terminalu.
*/

export const songs: Song[] = [
  {
    url: 'https://www.youtube.com/watch?v=3Uo0JAUWijM',
    title: 'Happy New Year',
    artist: 'ABBA',
  },
  {
    url: 'https://www.youtube.com/watch?v=djV11Xbc914',
    title: 'Take On Me',
    artist: 'a-ha',
    startAt: 10,
  },
  {
    url: 'https://youtu.be/dQw4w9WgXcQ',
    title: 'Never Gonna Give You Up',
    artist: 'Rick Astley',
  },
]
