import { ConnectionBadge } from '../ConnectionBadge.tsx'
import { useSocket } from '../useSocket.ts'

export function Phone() {
  const { connected } = useSocket('/')

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-3xl font-bold">Jaka to piosenka?</h1>
      <p className="text-slate-300">Ekran gracza. Dołączanie pojawi się w etapie 2.</p>
      <ConnectionBadge connected={connected} />
    </main>
  )
}
