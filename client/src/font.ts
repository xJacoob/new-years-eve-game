import latin from '@fontsource-variable/sofia-sans-extra-condensed/files/sofia-sans-extra-condensed-latin-wght-normal.woff2'
import latinExt from '@fontsource-variable/sofia-sans-extra-condensed/files/sofia-sans-extra-condensed-latin-ext-wght-normal.woff2'

// Czcionka wspólna dla wszystkich ekranów. Osobny plik, żeby telefony nie pobierały sceny 3D.

export const FAMILY = 'Sofia Sans Extra Condensed'

/**
 * Płótno nie czeka na czcionkę, tylko rysuje zastępczą, dlatego scena czeka na tę obietnicę.
 * Ładujemy ją z kodu, a nie z pliku CSS, bo apostrof w nazwie folderu projektu psuje tam adres.
 * Polskie litery są w drugim pliku.
 */
export const fontReady: Promise<unknown> = Promise.all(
  [
    [latin, 'U+0000-00FF, U+2000-206F, U+2122, U+2212'],
    [latinExt, 'U+0100-02BA, U+1E00-1E9F, U+20A0-20C0'],
  ].map(async ([url, unicodeRange]) => {
    const face = new FontFace(FAMILY, `url("${url}")`, { weight: '1 1000', unicodeRange })
    document.fonts.add(await face.load())
  }),
).catch(() => {}) // bez czcionki wszystko i tak ma się pokazać
