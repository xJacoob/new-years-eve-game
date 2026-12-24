export type Accessory =
  | 'cylinder'
  | 'okulary 2027'
  | 'czapeczka'
  | 'słuchawki'
  | 'mucha'
  | 'kokarda'
  | 'gwiazdki'
  | 'melonik'
  | 'boa'

export type Look = {
  color: string
  /** Kolor napisu na pulpicie. Na jasnych tłach ciemny, żeby imię było czytelne. */
  ink: 'light' | 'dark'
  accessory: Accessory
  hair: { style: 'spikes' | 'curls' | 'bun'; color: string } | null
}

/** Dziewięć postaci. Kolejność tak dobrana, żeby sąsiedzi mocno się różnili. */
const LOOKS: Look[] = [
  { color: '#e5383b', ink: 'light', accessory: 'cylinder', hair: null },
  { color: '#2492e0', ink: 'light', accessory: 'okulary 2027', hair: { style: 'spikes', color: '#5a3418' } },
  { color: '#f7be1c', ink: 'dark', accessory: 'czapeczka', hair: null },
  { color: '#8347dc', ink: 'light', accessory: 'słuchawki', hair: { style: 'curls', color: '#f0c64a' } },
  { color: '#23a052', ink: 'light', accessory: 'mucha', hair: { style: 'spikes', color: '#c8451f' } },
  { color: '#f060ab', ink: 'dark', accessory: 'kokarda', hair: { style: 'bun', color: '#3a2116' } },
  { color: '#f47a1c', ink: 'dark', accessory: 'gwiazdki', hair: { style: 'curls', color: '#1d1a24' } },
  { color: '#0f9d97', ink: 'light', accessory: 'melonik', hair: null },
  { color: '#b4dc35', ink: 'dark', accessory: 'boa', hair: { style: 'bun', color: '#a8482a' } },
]

/** Wygląd zależy od stałego numeru pulpitu, więc nie zmienia się razem z rankingiem. */
export const lookOf = (seat: number) => LOOKS[seat % LOOKS.length]!
