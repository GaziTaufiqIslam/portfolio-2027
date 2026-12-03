/**
 * Site-wide reveal animations. Styles live in app/reveal.css.
 *
 * - Everything in the first screen reveals in reading order, once the page is ready.
 * - Everything else reveals the first time it scrolls into view (IntersectionObserver).
 *
 * Elements opt in with data-reveal (see reveal.css). The logo, the navbar, sticky or fixed
 * elements and dialogs are never animated, even if marked.
 */

type El = HTMLElement

const BLOCK_MS = 700
const IMAGE_MS = 1100
/** Delay between neighbours in a data-reveal-group, and the most a list can add up to */
const GROUP_STEP_MS = 80
const GROUP_MAX_MS = 400
/** First screen: elements start 100ms apart, but the whole sequence is squeezed into 400ms */
const LOAD_STEP_MS = 100
const LOAD_SPAN_MS = 400
/** Wait this long after the page is ready before the first screen starts */
const READY_DELAY_MS = 150
/** An image waits for its decode, but never longer than this */
const DECODE_WAIT_MS = 600
/** How much of an element must be on screen to reveal it while scrolling */
const VISIBLE_SHARE = 0.15

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))
const isImage = (el: El) => el.dataset.reveal === 'image'

/** Never animated: the logo, the navbar, dialogs, and anything fixed or sticky */
function isExcluded(el: El) {
  if (el.closest('[data-gazi-logo], body > header, [role="dialog"], dialog')) return true
  const position = getComputedStyle(el).position
  return position === 'fixed' || position === 'sticky'
}

/** Is any of it inside the first screen? (The bottom 10% counts as not yet, like the scroll trigger.) */
function inFirstScreen(el: El) {
  const r = el.getBoundingClientRect()
  if (r.width === 0 && r.height === 0) return false // display:none: it reveals when it appears on screen
  return r.top < window.innerHeight * 0.9 && r.bottom > 0
}

/**
 * Sets how far the picture inside an image box must be zoomed so that, tilted, it still covers the
 * whole box: (cos a + ratio * sin a) * 1.02, never below 1.05. Very wide or tall boxes use a gentler
 * 2.5deg tilt. Recomputed whenever the box is resized, until the image has revealed.
 */
function watchImageBox(box: El, observers: Map<El, ResizeObserver>) {
  const update = () => {
    const w = box.offsetWidth // layout size: not affected by any transform
    const h = box.offsetHeight
    if (!w || !h) return
    const ratio = Math.max(w, h) / Math.min(w, h)
    const deg = ratio > 2 ? 2.5 : 5
    const a = (deg * Math.PI) / 180
    const scale = Math.max(1.05, (Math.cos(a) + ratio * Math.sin(a)) * 1.02)
    box.style.setProperty('--reveal-angle', `${deg}deg`)
    box.style.setProperty('--reveal-scale', scale.toFixed(4))
  }
  update()
  if (typeof ResizeObserver !== 'undefined') {
    const observer = new ResizeObserver(update)
    observer.observe(box)
    observers.set(box, observer)
  }
}

/** Finds the elements on the page and animates them. Returns a cleanup for route changes. */
export function initReveal(): () => void {
  const html = document.documentElement
  // Set by the inline script in <head>. Missing with reduced motion or if that script never ran.
  if (!html.classList.contains('js-reveal')) return () => {}
  html.classList.add('reveal-ready')

  let dead = false
  const timers: number[] = []
  const resizers = new Map<El, ResizeObserver>()
  const running = new Set<El>()
  let io: IntersectionObserver | undefined
  let loaderWatch: MutationObserver | undefined
  let removeEndCheck: (() => void) | undefined

  function finish(el: El) {
    running.delete(el)
    el.dataset.revealState = 'done' // nothing in reveal.css applies any more
    el.style.removeProperty('--reveal-delay')
    el.style.removeProperty('--reveal-angle')
    el.style.removeProperty('--reveal-scale')
    resizers.get(el)?.disconnect()
    resizers.delete(el)
  }

  async function reveal(el: El, delay: number) {
    if (dead || el.dataset.revealState) return
    el.dataset.revealState = 'pending' // claimed: still hidden
    if (isImage(el)) {
      // Never animate an empty box: wait for the picture to decode
      const img = el.querySelector('img')
      if (img) await Promise.race([img.decode().catch(() => {}), wait(DECODE_WAIT_MS)])
      if (dead) return
    }
    el.style.setProperty('--reveal-delay', `${delay}ms`)
    el.dataset.revealState = 'in'
    running.add(el)
    timers.push(window.setTimeout(() => finish(el), delay + (isImage(el) ? IMAGE_MS : BLOCK_MS) + 120))
  }

  /** The page is ready: fonts loaded and, on the first visit, the loader has uncovered the page */
  function whenReady(run: () => void) {
    const start = async () => {
      await Promise.race([document.fonts ? document.fonts.ready : Promise.resolve(), wait(800)])
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      await wait(READY_DELAY_MS)
      if (!dead) run()
    }
    const uncovered = () =>
      html.classList.contains('loader-seen') || html.classList.contains('loader-revealed')
    if (uncovered()) {
      void start()
      return
    }
    loaderWatch = new MutationObserver(() => {
      if (!uncovered()) return
      loaderWatch?.disconnect()
      void start()
    })
    loaderWatch.observe(html, { attributes: true, attributeFilter: ['class'] })
  }

  const all = Array.from(document.querySelectorAll<El>('[data-reveal]:not([data-reveal-state])'))
  const items: El[] = []
  for (const el of all) {
    if (isExcluded(el)) el.dataset.revealState = 'done'
    else items.push(el)
  }
  items.filter(isImage).forEach((box) => watchImageBox(box, resizers))

  whenReady(() => {
    // The first screen, in reading order (document order)
    const firstScreen = items.filter(inFirstScreen)
    const rest = items.filter((el) => !firstScreen.includes(el))
    const step = firstScreen.length > 1 ? Math.min(LOAD_STEP_MS, LOAD_SPAN_MS / (firstScreen.length - 1)) : 0
    firstScreen.forEach((el, i) => void reveal(el, Math.round(i * step)))

    if (!rest.length) return
    if (typeof IntersectionObserver === 'undefined') {
      rest.forEach((el) => void reveal(el, 0))
      return
    }
    // Fine-grained thresholds so tall elements (taller than the screen) still trigger
    const thresholds = Array.from({ length: 21 }, (_, i) => i / 20)
    const waiting = new Set(rest)
    /** Reveals elements that arrived together. Neighbours stagger, in order, inside their group. */
    const revealBatch = (batch: El[]) => {
      batch.sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))
      const counts = new Map<Element, number>()
      for (const el of batch) {
        waiting.delete(el)
        io?.unobserve(el)
        const group = el.parentElement?.closest('[data-reveal-group]') ?? null
        const index = group ? (counts.get(group) ?? 0) : 0
        if (group) counts.set(group, index + 1)
        void reveal(el, Math.min(index * GROUP_STEP_MS, GROUP_MAX_MS))
      }
    }
    io = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter(
          (e) =>
            e.isIntersecting &&
            (e.intersectionRatio >= VISIBLE_SHARE ||
              (e.rootBounds != null && e.intersectionRect.height >= e.rootBounds.height * VISIBLE_SHARE))
        )
        if (visible.length) revealBatch(visible.map((e) => e.target as El))
      },
      { threshold: thresholds, rootMargin: '0px 0px -10% 0px' }
    )
    rest.forEach((el) => io?.observe(el))

    // The bottom 10% of the screen does not count for the scroll trigger, so what sits there at the
    // very end of a page (the footer) could never trigger. At the end of the page, reveal whatever
    // is on screen.
    let frame = 0
    const checkEnd = () => {
      frame = 0
      if (!waiting.size) return
      if (window.innerHeight + window.scrollY < document.documentElement.scrollHeight - 2) return
      revealBatch([...waiting].filter((el) => {
        const r = el.getBoundingClientRect()
        return r.top < window.innerHeight && r.bottom > 0
      }))
    }
    const onScrollOrResize = () => {
      if (!frame) frame = requestAnimationFrame(checkEnd)
    }
    window.addEventListener('scroll', onScrollOrResize, { passive: true })
    window.addEventListener('resize', onScrollOrResize)
    removeEndCheck = () => {
      window.removeEventListener('scroll', onScrollOrResize)
      window.removeEventListener('resize', onScrollOrResize)
      cancelAnimationFrame(frame)
    }
    checkEnd() // a page shorter than the screen is already at its end
  })

  return () => {
    dead = true
    io?.disconnect()
    loaderWatch?.disconnect()
    removeEndCheck?.()
    timers.forEach((t) => clearTimeout(t))
    resizers.forEach((observer) => observer.disconnect())
    // Anything mid-animation is simply finished, so nothing is left half-hidden
    running.forEach((el) => finish(el))
    for (const el of items) {
      if (el.dataset.revealState === 'pending') el.dataset.revealState = 'done'
    }
  }
}
