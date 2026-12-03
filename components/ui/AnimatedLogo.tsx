'use client'
import { useEffect, useRef, type CSSProperties } from 'react'
import GaziTaufiqLogo from '@/lib/gazi-taufiq-logo.mjs'

/**
 * The "Gazi Taufiq" handwriting logo. It writes itself once, then settles into the original
 * artwork. `lib/gazi-taufiq-logo.mjs` holds the stroke data and the player, and must not be edited.
 *
 * The box takes the logo's own proportions (179 : 64), so nothing jumps while it loads. Set the
 * width with `className` or `style`. Visitors who prefer reduced motion see the finished logo.
 */
interface AnimatedLogoProps {
  /** `inview` writes when the logo scrolls into view, `load` writes straight away */
  trigger?: 'load' | 'inview' | 'manual'
  /** Seconds the whole writing takes. The original timing is about 5.6 s. */
  duration?: number
  /** Seconds to wait before the writing starts */
  delay?: number
  className?: string
  style?: CSSProperties
  /** Shown when JavaScript is off */
  fallbackSrc?: string
  /** Called when the writing has finished (not called when reduced motion is on) */
  onComplete?: () => void
}

export function AnimatedLogo({
  trigger = 'inview',
  duration,
  delay = 0,
  className,
  style,
  fallbackSrc,
  onComplete,
}: AnimatedLogoProps) {
  const ref = useRef<HTMLDivElement>(null)
  const done = useRef(onComplete)
  done.current = onComplete

  useEffect(() => {
    if (!ref.current) return
    const logo = GaziTaufiqLogo.mount(ref.current, {
      trigger,
      duration,
      delay,
      onComplete: () => done.current?.(),
    })
    return () => logo.destroy()
  }, [trigger, duration, delay])

  return (
    <div ref={ref} className={className} style={{ aspectRatio: '179 / 64', ...style }}>
      {fallbackSrc && (
        <noscript>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={fallbackSrc} alt="Gazi Taufiq" style={{ width: '100%' }} />
        </noscript>
      )}
    </div>
  )
}
