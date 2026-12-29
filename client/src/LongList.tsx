import { useEffect, useRef, useState, type ReactNode } from 'react'

const STEP = 100

/**
 * Długa lista, która rysuje się po kawałku. Kolejne 100 pozycji dochodzi dopiero wtedy, gdy
 * na ekranie pokaże się jej koniec, więc nawet 1700 piosenek nie spowalnia panelu.
 */
export function LongList<T>({ items, children }: { items: T[]; children: (item: T, index: number) => ReactNode }) {
  const [limit, setLimit] = useState(STEP)
  const end = useRef<HTMLLIElement>(null)
  const more = limit < items.length

  useEffect(() => {
    if (!more) return
    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) setLimit((current) => current + STEP)
    })
    observer.observe(end.current!)
    return () => observer.disconnect()
  }, [more, limit])

  return (
    <ul className="flex flex-col">
      {items.slice(0, limit).map(children)}
      {more && (
        <li ref={end} className="py-2 text-soft">
          Wczytuję kolejne…
        </li>
      )}
    </ul>
  )
}
