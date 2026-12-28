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
    url: 'https://www.youtube.com/watch?v=74awmTEOSOs',
    title: 'VOGUE',
    artist: 'Bedoes & Lanek',
  },
  {
    url: 'https://www.youtube.com/watch?v=ztygmWtWCjQ',
    title: 'Run This Town',
    artist: 'JAY-Z feat. Rihanna, Kanye West',
  },
  {
    url: 'https://www.youtube.com/watch?v=oGZw2GV57cM',
    title: '3K (KRESKA KROPKA KRESKA)',
    artist: 'ENZO x Malik Montana',
  },
  {
    url: 'https://www.youtube.com/watch?v=EVBsypHzF3U',
    title: 'Telephone',
    artist: 'Lady Gaga feat. Beyoncé',
  },
  {
    url: 'https://www.youtube.com/watch?v=v1ke7bIY6JE',
    title: 'Vitalyi',
    artist: 'Sentino',
  },
  {
    url: 'https://www.youtube.com/watch?v=lXkQaLMHNys',
    title: 'Brak snu, stres i używki',
    artist: 'Żabson feat. Szpaku',
  },
  {
    url: 'https://www.youtube.com/watch?v=AtaGspLbs6M',
    title: 'CHA CHA',
    artist: 'Sobel',
  },
  {
    url: 'https://www.youtube.com/watch?v=E1mU6h4Xdxc',
    title: 'Disturbia',
    artist: 'Rihanna',
  },
  {
    url: 'https://www.youtube.com/watch?v=QDxRol0Ubuo',
    title: 'Sukcesu Cena',
    artist: 'Malik Montana',
  },
  {
    url: 'https://www.youtube.com/watch?v=2Abk1jAONjw',
    title: 'Just Dance',
    artist: "Lady Gaga feat. Colby O'Donis",
  },
  {
    url: 'https://www.youtube.com/watch?v=d6XFmO7jDv8',
    title: 'Z TYŁU GŁOWY',
    artist: 'Sobel',
  },
  {
    url: 'https://www.youtube.com/watch?v=MTHvecw7NZ4',
    title: 'COWABONGA',
    artist: 'Żabson',
  },
  {
    url: 'https://www.youtube.com/watch?v=lnaIzDPRTSo',
    title: 'Proste fakty',
    artist: 'SB Maffija x 2115',
  },
  {
    url: 'https://www.youtube.com/watch?v=fbFnF-86eYs',
    title: 'Ni**as in Paris',
    artist: 'JAY-Z & Kanye West',
  },
  {
    url: 'https://www.youtube.com/watch?v=94SRf0JMKAI',
    title: 'NIENAWIDZĘ WARSZAWY',
    artist: 'Otsochodzi',
  },
  {
    url: 'https://www.youtube.com/watch?v=F6VfsJ7LAlE',
    title: 'Fashion Killa',
    artist: 'A$AP Rocky',
  },
  {
    url: 'https://www.youtube.com/watch?v=Sug433bP-mw',
    title: 'Impreza',
    artist: 'Sobel',
  },
  {
    url: 'https://www.youtube.com/watch?v=u9sz3_Avmlo',
    title: 'Robię Yeah',
    artist: 'Malik Montana feat. K Koke',
  },
  {
    url: 'https://www.youtube.com/watch?v=YpzEpV9y1O0',
    title: 'FPS',
    artist: 'Bedoes 2115',
  },
  {
    url: 'https://www.youtube.com/watch?v=koVHN6eO4Xg',
    title: 'Live Your Life',
    artist: 'T.I. feat. Rihanna',
  },
  {
    url: 'https://www.youtube.com/watch?v=3OLiFd4AtO4',
    title: 'GATSBY',
    artist: 'SVM!R feat. OKI',
  },
  {
    url: 'https://www.youtube.com/watch?v=CRuOOxF-ENQ',
    title: 'Head & Heart',
    artist: 'Joel Corry x MNEK',
  },
  {
    url: 'https://www.youtube.com/watch?v=QGJuMBdaqIw',
    title: 'Firework',
    artist: 'Katy Perry',
  },
  {
    url: 'https://www.youtube.com/watch?v=UK4ubtUIHf8',
    title: 'Mr. Drip',
    artist: 'Żabson feat. Deemz, Otsochodzi, Lil Gotit',
  },
  {
    url: 'https://www.youtube.com/watch?v=OLuWHr6-0YQ',
    title: 'I Cry',
    artist: 'Flo Rida',
  },
  {
    url: 'https://www.youtube.com/watch?v=hGbPZEvq4Xw',
    title: 'Mieli',
    artist: 'Malik Montana',
  },
  {
    url: 'https://www.youtube.com/watch?v=csGo9-sPVRY',
    title: 'Zawsze tam gdzie Ty',
    artist: 'Lady Pank',
  },
  {
    url: 'https://www.youtube.com/watch?v=vk6014HuxcE',
    title: 'Empire State Of Mind',
    artist: 'JAY-Z feat. Alicia Keys',
  },
  {
    url: 'https://www.youtube.com/watch?v=bTXJQ5ql5Fw',
    title: 'Time of Our Lives',
    artist: 'Pitbull, Ne-Yo',
  },
  {
    url: 'https://www.youtube.com/watch?v=mRTYVIH6h0o',
    title: 'MIASTO 24H',
    artist: 'Kizo',
  },
  {
    url: 'https://www.youtube.com/watch?v=evkC9LiR2sQ',
    title: 'KOCHASZ?',
    artist: 'Sobel',
  },
  {
    url: 'https://www.youtube.com/watch?v=IFAF3NYM_KI',
    title: 'BUBBLETEA',
    artist: 'Quebonafide feat. Daria Zawiałow',
  },
  {
    url: 'https://www.youtube.com/watch?v=Kbj2Zss-5GY',
    title: 'Praise The Lord (Da Shine)',
    artist: 'A$AP Rocky feat. Skepta',
  },
  {
    url: 'https://www.youtube.com/watch?v=tONC33XYxfk',
    title: 'Do Tańca',
    artist: 'Malik Montana x Żabson',
  },
  {
    url: 'https://www.youtube.com/watch?v=YXRjhahM2Xs',
    title: 'W ZWIĄZKU Z MUZYKĄ',
    artist: 'Sobel',
  },
  {
    url: 'https://www.youtube.com/watch?v=GxBSyx85Kp8',
    title: 'Yeah!',
    artist: 'Usher feat. Lil Jon, Ludacris',
  },
  {
    url: 'https://www.youtube.com/watch?v=ZESyq7kvjeE',
    title: 'Danza Kuduro',
    artist: 'Don Omar feat. Lucenzo',
  },
  {
    url: 'https://www.youtube.com/watch?v=ckG3-r50S1Q',
    title: 'Rockstar',
    artist: 'White 2115',
  },
  {
    url: 'https://www.youtube.com/watch?v=JnA8LTv0RN4',
    title: 'BÓL',
    artist: 'Otsochodzi',
  },
  {
    url: 'https://www.youtube.com/watch?v=pWMmGSvokJ8',
    title: 'Tango',
    artist: 'Mata',
  },
  {
    url: 'https://www.youtube.com/watch?v=pM5XogpX1JA',
    title: 'Fukk Sleep',
    artist: 'A$AP Rocky feat. FKA twigs',
  },
  {
    url: 'https://www.youtube.com/watch?v=H58vbez_m4E',
    title: 'Not Like Us',
    artist: 'Kendrick Lamar',
  },
  {
    url: 'https://www.youtube.com/watch?v=qugEXDXF0Ok',
    title: 'Straight Outta CrackHouse',
    artist: 'BANDURA, ISIAH, DIVIX, MACIAS, AMAR',
  },
  {
    url: 'https://www.youtube.com/watch?v=wf9oAfcOqRU',
    title: '1DAY IN PL',
    artist: 'francis, Sobel',
  },
  {
    url: 'https://www.youtube.com/watch?v=oZbo4l0BvwQ',
    title: 'DMT',
    artist: 'Żabson',
  },
  {
    url: 'https://www.youtube.com/watch?v=Z4reQmzuB4M',
    title: 'OUT WEST',
    artist: 'JACKBOYS, Travis Scott feat. Young Thug',
  },
  {
    url: 'https://www.youtube.com/watch?v=0c1wRHRJNUs',
    title: 'Tak to leciało!',
    artist: 'Otsochodzi feat. Taco Hemingway',
  },
  {
    url: 'https://www.youtube.com/watch?v=CvBfHwUxHIk',
    title: 'Umbrella',
    artist: 'Rihanna feat. JAY-Z',
  },
  {
    url: 'https://www.youtube.com/watch?v=6LabALciaCk',
    title: "Hate Bein' Sober",
    artist: 'Chief Keef',
  },
  {
    url: 'https://www.youtube.com/watch?v=C7vyMHd-CWQ',
    title: 'OSTATNI RAZ',
    artist: 'Sentino',
  },
  {
    url: 'https://www.youtube.com/watch?v=oaiUE30loOk',
    title: 'Sexualna',
    artist: 'Mirami',
  },
  {
    url: 'https://www.youtube.com/watch?v=frDdGgbabiY',
    title: 'FREAKY',
    artist: 'Fagata x Mata',
  },
  {
    url: 'https://www.youtube.com/watch?v=krJ0X7Lm5E8',
    title: 'CALIFORNIA LOVE',
    artist: 'White 2115, VVSimon, Palar',
  },
  {
    url: 'https://www.youtube.com/watch?v=riuYG7C-UN4',
    title: 'TRAPOLLO',
    artist: 'Żabson',
  },
  {
    url: 'https://www.youtube.com/watch?v=U0CGsw6h60k',
    title: "What's My Name?",
    artist: 'Rihanna feat. Drake',
  },
  {
    url: 'https://www.youtube.com/watch?v=B5YNiCfWC3A',
    title: 'Swimming Pools (Drank)',
    artist: 'Kendrick Lamar',
  },
  {
    url: 'https://www.youtube.com/watch?v=AgplMs4JNLc',
    title: 'BABY?',
    artist: 'Kaptur feat. Fagata',
  },
  {
    url: 'https://www.youtube.com/watch?v=88_iSSp5kXM',
    title: 'Sexy Bitch',
    artist: 'David Guetta feat. Akon',
  },
  {
    url: 'https://www.youtube.com/watch?v=oGpo9uwbW1k',
    title: '10 Minutes',
    artist: 'INNA',
  },
  {
    url: 'https://www.youtube.com/watch?v=VQpvzhXPD_8',
    title: 'Czarne Chmury',
    artist: 'Otsochodzi',
  },
  {
    url: 'https://www.youtube.com/watch?v=6ONRf7h3Mdk',
    title: 'SICKO MODE',
    artist: 'Travis Scott feat. Drake',
  },
  {
    url: 'https://www.youtube.com/watch?v=aDP-naN-z1g',
    title: '7 5 0',
    artist: 'Malik Montana feat. Milonair, Bonez MC',
  },
  {
    url: 'https://www.youtube.com/watch?v=m3tLCwv1MNI',
    title: '@',
    artist: 'chillwagon',
  },
  {
    url: 'https://www.youtube.com/watch?v=ofEt_7sxr4I',
    title: 'SKANDAL',
    artist: 'Sentino',
  },
  {
    url: 'https://www.youtube.com/watch?v=bESGLojNYSo',
    title: 'Poker Face',
    artist: 'Lady Gaga',
  },
  {
    url: 'https://www.youtube.com/watch?v=rPSXipbz1gI',
    title: 'ZA KOGO MNIE MASZ?',
    artist: 'Sobel',
  },
  {
    url: 'https://www.youtube.com/watch?v=jn6ZnlgfnO4',
    title: 'dopóki się nie znüdzisz',
    artist: 'MIÜ feat. Zalia',
  },
  {
    url: 'https://www.youtube.com/watch?v=CxPc1Q3-0zc',
    title: 'Low',
    artist: 'Flo Rida feat. T-Pain',
  },
  {
    url: 'https://www.youtube.com/watch?v=V05WD6v5Tqs',
    title: 'City Boy :*',
    artist: 'Bedoes 2115',
  },
  {
    url: 'https://www.youtube.com/watch?v=2a8PgqWrc_4',
    title: 'STARGAZING',
    artist: 'Travis Scott',
  },
  {
    url: 'https://www.youtube.com/watch?v=aD0hAJKWv88',
    title: 'PALMA DE MALLORCA',
    artist: 'Mata',
  },
  {
    url: 'https://www.youtube.com/watch?v=YoA3497UQeY',
    title: 'Wehikuł Czasu - To Byłby Cud',
    artist: 'Dżem',
  },
  {
    url: 'https://www.youtube.com/watch?v=T2s8Y_tLUz0',
    title: '8:08',
    artist: 'Sobel feat. Malik Montana, Oskar83',
  },
  {
    url: 'https://www.youtube.com/watch?v=sy7HTezsNZk',
    title: 'Starships',
    artist: 'Nicki Minaj',
  },
  {
    url: 'https://www.youtube.com/watch?v=u3EHCi_4n58',
    title: 'A nie pamiętasz jak?',
    artist: 'SB Maffija',
  },
  {
    url: 'https://www.youtube.com/watch?v=5EpyN_6dqyk',
    title: 'Timeless',
    artist: 'The Weeknd, Playboi Carti',
  },
  {
    url: 'https://www.youtube.com/watch?v=rrQXgr_a1X8',
    title: 'Freaky Like Me',
    artist: 'Madcon feat. Ameerah',
  },
  {
    url: 'https://www.youtube.com/watch?v=l_AS1FWcLYI',
    title: 'Na co komu dziś',
    artist: 'Lady Pank',
  },
  {
    url: 'https://www.youtube.com/watch?v=tDcUgQ5J928',
    title: 'Różowe Diamenty',
    artist: 'Young Leosia',
  },
  {
    url: 'https://www.youtube.com/watch?v=30teAlsWsGU',
    title: 'Lady Gaga (zejdź w dół)',
    artist: 'White 2115',
  },
]
