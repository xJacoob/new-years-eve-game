import { useEffect, useRef, useState } from 'react'
import type { TvState } from '../../../shared/types.ts'
import { crowdMs, HIT_MS, JOY_MS, revealTimes, STRIKE_MS, type Scene } from './director.ts'
import { soundsFor } from './sounds.ts'

/** Głośność efektów. Gdy gra piosenka, tylko cicho jej towarzyszą. */
const LOUD = 0.55
const UNDER_ANSWER = 0.16
const UNDER_ROUND = 0.07

/** Gra dźwięki zdarzeń. Zwraca, czy przeglądarka czeka jeszcze na kliknięcie w oknie telewizora. */
export function useSounds(scene: Scene, state: TvState | null) {
  const context = useRef<AudioContext | null>(null)
  const master = useRef<GainNode | null>(null)
  const [blocked, setBlocked] = useState(true)
  const enabled = state?.sound ?? false

  // Przeglądarka włącza dźwięk dopiero po kliknięciu albo naciśnięciu klawisza w oknie.
  useEffect(() => {
    const unlock = () => {
      if (!context.current) {
        const ctx = new AudioContext()
        const gain = ctx.createGain()
        gain.gain.value = 0
        // Ogranicznik: nakładające się dźwięki nie będą trzeszczeć.
        gain.connect(ctx.createDynamicsCompressor()).connect(ctx.destination)
        context.current = ctx
        master.current = gain
      }
      context.current.resume().then(
        () => setBlocked(false),
        () => {},
      )
    }
    window.addEventListener('pointerdown', unlock)
    window.addEventListener('keydown', unlock)
    return () => {
      window.removeEventListener('pointerdown', unlock)
      window.removeEventListener('keydown', unlock)
      void context.current?.close()
      context.current = null
    }
  }, [])

  const volume = !enabled
    ? 0
    : state?.phase === 'revealed' && state.musicOn
      ? UNDER_ANSWER
      : state?.musicOn
        ? UNDER_ROUND
        : LOUD
  useEffect(() => {
    if (!context.current) return
    master.current!.gain.setTargetAtTime(volume, context.current.currentTime, 0.06)
  }, [volume, blocked])

  // Każde zdarzenie ma własne wyjście. Nowe zdarzenie i pominięcie wyciszają stare razem z nim.
  const { cue } = scene
  useEffect(() => {
    const ctx = context.current
    if (!ctx || ctx.state !== 'running' || !enabled || !cue || cue.at === -Infinity) return
    const bus = ctx.createGain()
    bus.connect(master.current!)
    const players = state?.players ?? []
    // Dźwięki włączone w połowie zdarzenia dołączają w biegu, a nie od początku.
    const elapsed = (performance.now() - cue.at) / 1000
    const start = ctx.currentTime + 0.03 - elapsed
    const cued = soundsFor(cue.event.kind, {
      hit: HIT_MS / 1000,
      joy: JOY_MS / 1000,
      crowd: crowdMs(players.filter((player) => player.thought).length) / 1000,
      strike: STRIKE_MS / 1000,
      reveals: [...revealTimes(players).values()].map((ms) => ms / 1000),
    })
    // Dźwięki finału układamy tuż przed czasem, bo setki naraz przycięłyby obraz.
    const timers = cued
      .filter(({ at }) => at > elapsed - 0.3)
      .map(({ at, play }) =>
        setTimeout(
          () => play(ctx, bus, Math.max(ctx.currentTime, start + at)),
          Math.max(0, (at - elapsed) * 1000 - 120),
        ),
      )
    return () => {
      timers.forEach(clearTimeout)
      bus.gain.setTargetAtTime(0, ctx.currentTime, 0.05)
      setTimeout(() => bus.disconnect(), 400)
    }
  }, [cue, enabled])

  return blocked && enabled
}
