export function ConnectionBadge({ connected }: { connected: boolean }) {
  return (
    <p className={connected ? 'text-soft' : 'font-bold text-gold'} role="status">
      {connected ? '● Połączono' : '○ Łączenie z serwerem…'}
    </p>
  )
}
