import { amount } from './amount'
import {
  byId,
  CAP_NUMBER,
  earn,
  has,
  lines,
  synergies,
  fresh,
  type Item,
  type Game,
} from './state'
import { reveal } from './reveal'
const powers = new Map<number, ReturnType<typeof amount>>()
function power(n: number) {
  if (!powers.has(n)) {
    if (powers.size > 4096) powers.clear()
    powers.set(n, amount('1.15').pow(n))
  }
  return powers.get(n)!
}
export function price(item: Item, n = 0, k = 1) {
  if (!item.rate) return amount(item.price)
  return power(n).times(item.price).times(power(k).minus(1)).div(0.15).ceil()
}
export function quote(s: Game, item: Item, batch: number) {
  const n = item.rate ? s.owned[+item.id.slice(1)] : 0
  let k = item.rate ? Math.min(batch, 1e6 - n) : 1
  if (item.rate && batch === 0) {
    let high = 1e6 - n
    while (k < high) {
      let mid = Math.ceil((high + k) / 2)
      if (price(item, n, mid).lte(s.bank)) k = mid
      else high = mid - 1
    }
  }
  return { k, cost: price(item, n, k || 1) }
}
export function rates(s: Game) {
  const owns = (id: string) => has(s, id)
  const raw = lines.map((line, i) => {
    let v = line.rate * s.owned[i + 1]
    for (const [t, f] of [2, 2, 2.5, 3].entries())
      if (owns(line.id + '_0' + (t + 1))) v *= f
    return v
  })
  synergies.forEach(([a, b, x, y], i) => {
    if (owns('S' + (i + 1))) {
      raw[a - 1] *= 1 + x * s.owned[b]
      raw[b - 1] *= 1 + y * Math.floor(s.owned[a] / 5)
    }
  })
  if (owns('R4')) {
    raw[0] *= 1 + s.depth
    raw[2] *= 1 + s.depth
  }
  let scale = (owns('R1') ? 1.85 : 1.5) ** s.depth * (1 + 0.2 * s.prestige)
  for (const [id, f] of Object.entries({
    R4: 1.6,
    E01: 1.8,
    E02: 2,
    E03: 2,
    X1: 3,
    X2: 4,
    X3: 5,
    P5: 2,
  }))
    if (owns(id)) scale *= f
  const parts = raw.map((x) => x * scale)
  const base = parts.reduce((a, b) => a + b, 0)
  let live = base,
    clickFactor = 1
  if (s.active.Y04) live += 4 * parts[1]
  for (const id of Object.keys(s.active)) {
    live *= globalBoost[id] ?? 1
    clickFactor *= clickBoost[id] ?? 1
  }
  const click =
    ((owns('C1') ? 3 : 1) +
      (owns('C2') ? 0.012 * (owns('C4') ? live : base) : 0)) *
    (owns('C3') ? 2 : 1) *
    clickFactor
  const cap = (x: number) =>
    Number.isNaN(x) ? 0 : Math.min(x, CAP_NUMBER)
  return {
    parts: parts.map(cap),
    base: cap(base),
    live: cap(live),
    click: cap(click),
  }
}
const globalBoost: Record<string, number> = {
  Y01: 2.5,
  Y05: 2.2,
  Y06: 3,
  Y08: 2,
  Y09: 4,
  Y10: 6,
  R_F1: 0.5,
  R_F3: 0.4,
  R_F4: 0.5,
  R_F5: 0.35,
  R_B2: 4.5,
  R_B4: 5.5,
  R_B5: 7,
}
const clickBoost: Record<string, number> = {
  Y03: 12,
  Y08: 5,
  R_F2: 0.2,
  R_B3: 22,
  R_B5: 12,
}
export function publish(s: Game) {
  const gain = rates(s).click
  earn(s, amount(gain))
  s.clicks++
  s.allClicks++
  s.idle = 0
  reveal(s)
  return gain
}
export function buy(s: Game, item: Item, batch = 1) {
  if (
    !s.unlocked.includes(item.id) ||
    has(s, item.id) ||
    ![0, 1, 10, 100].includes(batch)
  )
    return false
  const { cost, k } = quote(s, item, batch)
  if (k === 0 || s.bank.lt(cost)) return false
  s.bank = s.bank.minus(cost)
  if (item.rate) s.owned[+item.id.slice(1)] += k
  else s.bought.push(item.id)
  s.idle = 0
  reveal(s)
  return true
}
export const layerPrice = (s: Game) =>
  amount(3500000).mul(amount(11.5).pow(s.depth)).ceil()
export function deepen(s: Game) {
  const cost = layerPrice(s)
  if (!s.owned[6] || s.depth >= 64 || s.bank.lt(cost)) return false
  s.bank = s.bank.minus(cost)
  s.depth++
  s.idle = 0
  reveal(s)
  return true
}
export const bonus = (s: Game) =>
  Math.max(
    0,
    Math.min(
      Number.MAX_SAFE_INTEGER,
      s.total.div(5e11).cbrt().floor().toNumber(),
    ) - s.prestige,
  )
// cart：玩家在重开面板里选好的永久升级 id。确认重开时，用「已有点数 + 本局新得点数」一起结算。
export function restart(s: Game, cart: string[] = []) {
  if (!has(s, 'E03')) return
  const gain = bonus(s)
  const next = fresh(s.seed)
  Object.assign(next, {
    revision: s.revision,
    saved: s.saved,
    life: s.life,
    prestige: s.prestige + gain,
    points: s.points + gain,
    runs: s.runs + 1,
    awards: s.awards,
    allClicks: s.allClicks,
    reduce: s.reduce,
    unit: s.unit,
    depthSeen: s.depthSeen,
    doneSeen: s.doneSeen,
    bought: s.bought.filter((id) => id.startsWith('P')),
  })
  for (const id of cart) {
    const p = byId[id]
    if (p && id.startsWith('P') && !has(next, id) && p.price <= next.points) {
      next.points -= p.price
      next.bought.push(id)
    }
  }
  if (has(next, 'P1')) {
    next.owned[1] = 1
    next.bought.push('C1')
  }
  if (has(next, 'P2')) {
    next.owned[2] = 1
    next.unlocked.push('L2')
  }
  Object.assign(s, next)
}
