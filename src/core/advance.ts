import { deliver } from './events'
import { earn, has, type Game } from './state'
import { amount } from './amount'
import { rates } from './economy'
import { eligible, teaser, reveal } from './reveal'
export function advance(s: Game, seconds: number) {
  if (seconds <= 0 || !Number.isFinite(seconds)) return
  const prior = teaser(s)
  const wasReady = prior && eligible(s, prior)
  const end = s.elapsed + seconds
  s.idle += seconds
  while (s.elapsed < end) {
    const stop = Math.min(end, s.next, ...Object.values(s.active))
    if (stop > s.elapsed)
      earn(
        s,
        amount(rates(s).live)
          .times(Math.round((stop - s.elapsed) * 1e6))
          .div(1e6),
      )
    s.elapsed = stop
    for (const id in s.active) if (s.active[id] <= stop) delete s.active[id]
    if (s.expires <= stop) s.mail = ''
    if (s.next <= stop) deliver(s)
  }
  if (!wasReady) reveal(s)
}
export function offline(s: Game, now: number) {
  const seconds = s.saved ? Math.max(0, (now - s.saved) / 1000) : 0
  s.saved = Math.max(now, s.saved)
  const night = has(s, 'P4')
  const counted = Math.min(seconds, (night ? 12 : 8) * 3600)
  const gain = amount(rates(s).base)
    .mul(counted)
    .mul(night ? 0.85 : 0.5)
  if (seconds >= 16) {
    s.active = {}
    s.mail = ''
    s.idle = 0
  } else {
    for (const id in s.active) {
      s.active[id] -= seconds
      if (s.active[id] <= s.elapsed) delete s.active[id]
    }
    s.expires = Math.max(0, s.expires - seconds)
    if (s.expires <= s.elapsed) s.mail = ''
  }
  earn(s, gain)
  if (seconds >= 60) reveal(s)
  return { seconds, counted, gain }
}
