'use client'
import { useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { initReveal } from '@/lib/reveal'

/** Starts the reveal animations on first load and again after every page change. Renders nothing. */
export function RevealInit() {
  const pathname = usePathname()
  useEffect(() => initReveal(), [pathname])
  return null
}
