import shop from '../content/shop.json'
import { has, synergies, type Game, type Item } from './state'
const thresholds = [
  0, 0, 30, 300, 3000, 32000, 350000, 4200000, 6e7, 8.5e8, 12e9,
]
const required: Record<string, (s: Game) => boolean> = {
  C1: (s) => s.clicks >= 10,
  C2: (s) => has(s, 'C1') && !!s.owned[2],
  C3: (s) => has(s, 'C2') && !!s.owned[4],
  C4: (s) => has(s, 'C3') && s.depth >= 2,
  R1: (s) => !!s.owned[6],
  R2: (s) => has(s, 'R1') && s.depth >= 2,
  R3: (s) => has(s, 'R2') && s.opened >= 3,
  R4: (s) => has(s, 'R1') && s.depth >= 4,
  E01: (s) => s.owned[10] >= 3 && s.depth >= 5,
  E02: (s) => has(s, 'E01'),
  E03: (s) => has(s, 'E02'),
  X1: (s) => s.continued,
  X2: (s) => has(s, 'X1') && s.owned[10] >= 10,
  X3: (s) => has(s, 'X2') && s.depth >= 8,
}
export function eligible(s: Game, item: Item) {
  const { id } = item
  if (id.startsWith('L')) {
    const [line, tier] = id.slice(1).split('_').map(Number)
    if (!tier)
      return (
        line === 1 || (s.owned[line - 1] > 0 && s.total.gte(thresholds[line]))
      )
    return (
      s.owned[line] >= [0, 1, 5, 15, 25][tier] &&
      (tier === 1 || has(s, 'L' + line + '_0' + (tier - 1))) &&
      (tier !== 4 || s.owned[8] > 0)
    )
  }
  if (id.startsWith('S')) {
    const [a, b, , , minA, minB] = synergies[+id[1] - 1]
    return s.owned[a] >= minA && s.owned[b] >= minB
  }
  return required[id]?.(s) ?? false
}
// Skip blocked branches without losing their place when the prerequisites arrive.
export function teaser(s: Game) {
  const pending = shop.filter(
    (x) => x.order <= 65 && !s.unlocked.includes(x.id) && !has(s, x.id),
  )
  const finale = pending.find((x) => x.id.startsWith('E') && eligible(s, x))
  if (finale) return finale
  if (has(s, 'E03'))
    return s.continued
      ? (pending.find((x) => x.id.startsWith('X')) ??
          pending.find((x) => eligible(s, x)))
      : undefined
  if (has(s, 'E01') && !s.unlocked.includes('E03'))
    return pending.find((x) => x.id.startsWith('E'))
  return (
    pending.find((x) => eligible(s, x)) ??
    pending.find((x) => {
      if (x.rate) return !!s.owned[+x.id.slice(1) - 1]
      if (x.id.startsWith('L')) {
        const [line, tier] = x.id.split('_')
        return (
          s.unlocked.includes(line) &&
          (+tier === 1 || has(s, line + '_0' + (+tier - 1))) &&
          (x.id !== 'L2_04' || s.owned[8])
        )
      }
      if (x.id.startsWith('S')) return s.owned[synergies[+x.id[1] - 1][1]] > 0
      if (x.id.startsWith('R'))
        return (
          s.owned[6] && (x.id === 'R1' || has(s, x.id === 'R3' ? 'R2' : 'R1'))
        )
      if (x.id === 'E01') return s.owned[10] > 0
      if (x.id.startsWith('C'))
        return (
          x.id === 'C1' ||
          (has(s, 'C' + (+x.id[1] - 1)) && !!s.owned[[0, 1, 2, 4, 6][+x.id[1]]])
        )
      return false
    })
  )
}
export function reveal(s: Game) {
  const item = teaser(s)
  if (item && eligible(s, item)) {
    s.unlocked.push(item.id)
    return item
  }
}
export function skipTeaser(s: Game) {
  const item = teaser(s)
  if (!item || eligible(s, item)) return reveal(s)
  const next = shop.find(
    (x) => x.rate && !s.unlocked.includes(x.id) && s.owned[+x.id.slice(1) - 1],
  )
  return next ?? item
}
