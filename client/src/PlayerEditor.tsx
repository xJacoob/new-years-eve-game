import { useState, type FormEvent } from 'react'
import type { PublicPlayer } from '../../shared/types.ts'
import { SmallButton } from './Button.tsx'

/** Poprawianie punktów i usuwanie gracza. Rozwija się w panelu pod imieniem. */
export function PlayerEditor(props: {
  player: PublicPlayer
  disabled: boolean
  /** Różnica względem obecnych punktów, np. -40. */
  onAdjust: (points: number) => void
  onRemove: () => void
}) {
  const { player, disabled } = props
  const [score, setScore] = useState(String(player.score))
  const [removing, setRemoving] = useState(false)
  const valid = /^-?\d{1,6}$/.test(score.trim())

  function submit(event: FormEvent) {
    event.preventDefault()
    if (valid) props.onAdjust(Number(score) - player.score)
  }

  if (removing) {
    return (
      <div className="flex w-full flex-wrap items-center gap-2 text-base">
        <span className="w-full">Usunąć gracza {player.name} razem z punktami?</span>
        <SmallButton disabled={disabled} onClick={props.onRemove}>
          Tak, usuń
        </SmallButton>
        <SmallButton onClick={() => setRemoving(false)}>Anuluj</SmallButton>
      </div>
    )
  }
  return (
    <form onSubmit={submit} className="flex w-full flex-wrap items-center gap-2 text-base">
      <label className="flex items-center gap-2">
        Punkty
        <input
          value={score}
          onChange={(event) => setScore(event.target.value)}
          inputMode="numeric"
          autoFocus
          className="w-24 rounded border border-slate-500 bg-slate-900 px-2 py-1 tabular-nums"
        />
      </label>
      <SmallButton type="submit" disabled={disabled || !valid}>
        Zapisz
      </SmallButton>
      <SmallButton onClick={() => setRemoving(true)}>Usuń gracza</SmallButton>
    </form>
  )
}
