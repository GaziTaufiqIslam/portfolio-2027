const missing = new Set<string>()

/** Plays a short sound effect. Stays quiet if the file is missing or the browser blocks audio. */
export function playSound(src: string, volume = 0.8) {
  if (missing.has(src)) return
  try {
    const audio = new Audio(src)
    audio.volume = volume
    audio.addEventListener('error', () => missing.add(src), { once: true })
    audio.play().catch(() => {})
  } catch {
    // no audio support
  }
}

// ─── Pools of sound variations ───────────────────────────────────────────────

/** One preloaded element per file. Each play uses a clone of it, so sounds can overlap. */
const preloaded = new Map<string, HTMLAudioElement>()
/** The last file played from each pool, so the same variation never plays twice in a row */
const lastPlayed = new WeakMap<readonly string[], string>()

/** Starts loading every file in the pool once. Safe to call again: files already loaded are skipped. */
export function preloadSounds(pool: readonly string[]) {
  if (typeof Audio === 'undefined') return
  for (const src of pool) {
    if (preloaded.has(src) || missing.has(src)) continue
    try {
      const audio = new Audio()
      audio.preload = 'auto'
      audio.addEventListener('error', () => missing.add(src), { once: true })
      audio.src = src
      audio.load()
      preloaded.set(src, audio)
    } catch {
      // no audio support
    }
  }
}

/**
 * Plays one random file from the pool, never the one that played last from the same pool.
 * Overlaps freely: each call plays its own clone, so a new sound never cuts off an earlier one.
 */
export function playRandom(pool: readonly string[], volume = 0.8) {
  const usable = pool.filter((src) => !missing.has(src))
  if (!usable.length) return
  const last = lastPlayed.get(pool)
  const choices = usable.length > 1 ? usable.filter((src) => src !== last) : usable
  const src = choices[Math.floor(Math.random() * choices.length)]
  lastPlayed.set(pool, src)
  try {
    preloadSounds([src]) // no-op once preloaded; covers a play before the preload ran
    const audio = preloaded.get(src)!.cloneNode(true) as HTMLAudioElement
    audio.volume = volume
    audio.play().catch(() => {})
  } catch {
    // no audio support
  }
}
