'use client'

import Image from 'next/image'
import { useEffect, useRef, useState } from 'react'
import { AnimatedLogo } from '@/components/ui/AnimatedLogo'
import { cityBuildings, cityKeyframesCss, tramKeyframesCss } from './loaderScene'

/** sessionStorage key. Must match the inline script in app/layout.tsx. */
const STORAGE_KEY = 'loaderSeen'
/** Minimum time the loader stays up, measured from navigation start (3 tram bounces). */
const MIN_MS = 1500
/** Seconds the logo takes to write itself: 2 s sped up 1.125x (the full-length original is about 5.6 s) */
const LOGO_WRITE_S = 2 / 1.125
/** Safety cap: start the swipe even if something never finishes loading. */
const MAX_MS = 8000

type Phase = 'loading' | 'wiping' | 'done'

/**
 * First-visit loader. Shows the bouncing tram until the page, fonts and a
 * minimum time are done, then a purple panel swipes left to right across the
 * screen. The panel fully covers the screen at the 50% mark of the swipe, which
 * is exactly when the loader layer hides itself (see loader-screen-hide in
 * globals.css), so the page is revealed by the panel's trailing edge.
 *
 * Shown once per browser tab session. The inline script in app/layout.tsx adds
 * `loader-seen` to <html> before first paint when the flag already exists, which
 * hides this component with CSS so repeat visits never flash it.
 */
export function Loader() {
  const [phase, setPhase] = useState<Phase>('loading')
  // Set by the logo when it has finished writing, so the swipe never cuts it off
  const logoDone = useRef<() => void>(() => {})

  useEffect(() => {
    // Already shown this session: CSS has hidden it, so just unmount.
    if (document.documentElement.classList.contains('loader-seen')) {
      setPhase('done')
      return
    }

    let cancelled = false
    const startWipe = () => {
      // Only from 'loading': the 8 second safety cap must not restart a swipe that already finished
      if (!cancelled) setPhase((p) => (p === 'loading' ? 'wiping' : p))
    }

    const windowLoaded =
      document.readyState === 'complete'
        ? Promise.resolve()
        : new Promise<void>((resolve) =>
            window.addEventListener('load', () => resolve(), { once: true })
          )
    const fontsReady = document.fonts ? document.fonts.ready : Promise.resolve()

    // performance.now() counts from navigation start, which is about when the
    // server-rendered loader first painted.
    // The logo finishes writing before the swipe starts. With reduced motion it is already finished.
    const logoWritten = new Promise<void>((resolve) => {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) resolve()
      else logoDone.current = resolve
    })
    const elapsed = performance.now()
    const minWait = new Promise<void>((resolve) =>
      setTimeout(resolve, Math.max(0, MIN_MS - elapsed))
    )

    Promise.all([windowLoaded, fontsReady, minWait, logoWritten]).then(startWipe)
    const cap = setTimeout(startWipe, Math.max(0, MAX_MS - elapsed))

    return () => {
      cancelled = true
      clearTimeout(cap)
    }
  }, [])

  // Halfway through the swipe the page starts to show, so the reveal animations begin then
  useEffect(() => {
    if (phase !== 'wiping') return
    const t = setTimeout(() => document.documentElement.classList.add('loader-revealed'), 500)
    return () => clearTimeout(t)
  }, [phase])
  function handleAnimationEnd(e: React.AnimationEvent<HTMLDivElement>) {
    // The tram loops forever and never fires this; the screen-hide animation
    // also ends here, so only react to the swipe (or the reduced-motion fade).
    if (e.animationName !== 'loader-wipe' && e.animationName !== 'loader-fade') return
    try {
      sessionStorage.setItem(STORAGE_KEY, '1')
    } catch {
      // Storage can be blocked (private mode). The loader just shows again next time.
    }
    document.documentElement.classList.add('loader-seen')
    setPhase('done')
  }

  if (phase === 'done') return null

  const wiping = phase === 'wiping'

  return (
    <div className="site-loader" aria-hidden="true" onAnimationEnd={handleAnimationEnd}>
      {/* Lavender screen with tram, wordmark and tagline */}
      <div className={`loader-screen${wiping ? ' is-wiping' : ''}`}>
        <div className="flex flex-col items-center">
          {/* Keyframes for the city and the tram are generated from loaderScene.ts */}
          <style>{`${cityKeyframesCss()}\n${tramKeyframesCss()}`}</style>

          {/* Scene: hand-drawn city (behind) and the tram (in front) */}
          <div className="loader-scene">
            {cityBuildings.map((building) => (
              <div
                key={building.id}
                className="city-building"
                style={{ ...building.initialStyle, animationName: building.animation }}
              >
                <Image src={building.src} alt="" fill priority className="object-contain" />
              </div>
            ))}
            <div className="loader-tram">
              <Image src="/images/loader/tram.png" alt="" fill priority className="object-contain" />
            </div>
          </div>

          {/* 179px wide as before. 48px above it, or 4vh if that is larger. */}
          <AnimatedLogo
            trigger="inview"
            duration={LOGO_WRITE_S}
            onComplete={() => logoDone.current()}
            className="mt-[max(48px,4vh)] w-[179px]"
          />
          <p className="text-body mt-4 whitespace-nowrap text-[var(--color-black)]">
            Product Designer | UI Engineer
          </p>
        </div>
      </div>

      {/* Purple swipe panel */}
      <div className={`loader-panel${wiping ? ' is-wiping' : ''}`} />
    </div>
  )
}
