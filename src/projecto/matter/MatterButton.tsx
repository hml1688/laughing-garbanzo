import type { ButtonHTMLAttributes, ReactNode } from 'react'

type MatterButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  children: ReactNode
  size?: 'md' | 'lg' | 'icon'
  active?: boolean
}

export function MatterButton({
  children,
  className = '',
  size = 'md',
  active = false,
  type = 'button',
  ...props
}: MatterButtonProps) {
  return (
    <span className={`projecto-matter-button-shell ${className}`}>
      <button
        className={`projecto-matter-button projecto-matter-button-${size}${active ? ' is-active' : ''}`}
        type={type}
        {...props}
      >
        {children}
      </button>
    </span>
  )
}
