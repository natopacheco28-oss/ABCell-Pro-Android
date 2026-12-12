import type { ReactNode } from 'react'

interface MotionSurfaceProps {
  children: ReactNode
  className?: string
}

/**
 * Superficie con movimiento sutil y raro (skill Emil Kowalski):
 * solo transform + opacity, 160 ms ease-out. Sin will-change permanente.
 */
export function MotionSurface({ children, className = '' }: MotionSurfaceProps) {
  return <div className={`motion-surface ${className}`}>{children}</div>
}
