import { useMemo } from 'react'
import { motion } from 'framer-motion'

type TextShimmerProps = {
  children: string
  className?: string
  duration?: number
  spread?: number
}

export function TextShimmer({ children, className = '', duration = 2, spread = 2 }: TextShimmerProps) {
  const dynamicSpread = useMemo(() => children.length * spread, [children, spread])

  return (
    <motion.span
      className={`projecto-text-shimmer ${className}`}
      initial={{ backgroundPosition: '100% center' }}
      animate={{ backgroundPosition: '0% center' }}
      transition={{ repeat: Infinity, duration, ease: 'linear' }}
      style={
        {
          '--spread': `${dynamicSpread}px`,
        } as React.CSSProperties
      }
    >
      {children}
    </motion.span>
  )
}
