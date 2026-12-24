import type { ButtonHTMLAttributes } from 'react'

export function Button({
  primary,
  danger,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { primary?: boolean; danger?: boolean }) {
  const look = primary
    ? 'bg-gold text-night'
    : danger
      ? 'bg-[#c3202c] text-cream'
      : 'bg-[#2b3c9e] text-cream'
  return (
    <button
      type="button"
      {...props}
      className={`min-w-14 rounded-lg px-4 py-2.5 text-xl font-extrabold enabled:hover:brightness-115 disabled:opacity-35 ${look}`}
    />
  )
}

export function SmallButton(props: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      {...props}
      className="shrink-0 rounded bg-[#2b3c9e] px-3 py-1 text-base font-extrabold text-cream enabled:hover:brightness-115 disabled:opacity-35 aria-pressed:bg-gold aria-pressed:text-night"
    />
  )
}
