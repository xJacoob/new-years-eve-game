export function ConnectionBadge({ connected }: { connected: boolean }) {
  return (
    <p className={connected ? 'text-emerald-400' : 'text-amber-400'} role="status">
      {connected ? '● Połączono' : '○ Łączenie z serwerem…'}
    </p>
  )
}
