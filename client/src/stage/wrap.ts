/** Najdłuższy wyraz bez dzielenia. Bez tego jedno długie słowo zmniejszyłoby cały napis. */
const LONGEST_WORD = 14

/** Dzieli zdanie na wiersze. `measure` podaje szerokość tekstu w aktualnej czcionce. */
export function wrap(text: string, width: number, measure: (text: string) => number) {
  const words = text.split(' ').flatMap((word) => {
    const letters = Array.from(word)
    const parts: string[] = []
    while (letters.length > 0) parts.push(letters.splice(0, LONGEST_WORD).join(''))
    return parts
  })
  const lines: string[] = []
  let line = ''
  for (const word of words) {
    const longer = line ? `${line} ${word}` : word
    if (line && measure(longer) > width) {
      lines.push(line)
      line = word
    } else {
      line = longer
    }
  }
  return line ? [...lines, line] : lines
}
