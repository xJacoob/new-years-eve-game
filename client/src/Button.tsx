import type { ButtonHTMLAttributes } from 'react'

export function Button({
  primary,
  danger,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { primary?: boolean; danger?: boolean }) {
  return (
    <button
      type="button"
      {...props}
      className={`min-w-20 rounded-lg px-5 py-3 text-lg font-bold disabled:opacity-40 ${
        primary ? 'bg-emerald-600' : danger ? 'bg-red-700' : 'bg-slate-600'
      }`}
    />
  )
}

export function SmallButton(props: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      {...props}
      className="shrink-0 rounded bg-slate-600 px-3 py-1 text-base font-bold disabled:opacity-40"
    />
  )
}
