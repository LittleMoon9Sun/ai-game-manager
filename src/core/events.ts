import events from '../content/events.json'
import { amount } from './amount'
import { earn, has, random, record, type Game } from './state'
import { rates } from './economy'
import { reveal } from './reveal'
export const letters = Object.fromEntries(events.map((e) => [e.id, e]))
const durations: Record<string, number> = {
  Y01: 45,
  Y03: 12,
  Y04: 40,
  Y05: 35,
  Y06: 25,
  Y08: 18,
  Y09: 20,
  Y10: 15,
  R_F1: 22,
  R_F2: 22,
  R_F3: 15,
  R_F4: 20,
  R_F5: 14,
  R_B2: 18,
  R_B3: 10,
  R_B4: 14,
  R_B5: 10,
}
export function deliver(s: Game) {
  const fast = has(s, 'R2')
  s.mail = fast && random(s) < 0.32 ? 'red' : 'yellow'
  s.expires = s.elapsed + 16
  s.next =
    s.elapsed + (fast ? 34 : 46) + Math.floor(random(s) * (fast ? 25 : 31))
}
function award(s: Game, n: number) {
  if (!s.awards.includes(n)) s.awards.push(n)
}
export function openMail(s: Game) {
  if (!s.mail || s.elapsed >= s.expires) return
  const red = s.mail === 'red'
  let roll = random(s) * 100
  let id = events.find(
    (e) => e.id.startsWith(red ? 'R' : 'Y') && (roll -= e.weight) < 0,
  )!.id
  if (s.expires - s.elapsed < 0.5) award(s, 15)
  s.mail = ''
  s.opened++
  s.idle = 0
  const { base, live } = rates(s)
  if (id === 'Y10' && s.owned[5] < 5) id = 'Y06'
  if (
    (id === 'Y05' && !s.owned[3]) ||
    (id === 'Y06' && !s.owned[4]) ||
    (id === 'Y09' && !s.owned[5])
  )
    id = 'Y01'
  if (id === 'Y07' && !s.owned[5]) id = 'Y02'
  if ((id === 'Y08' && !s.owned[3]) || (id === 'Y01' && !base)) id = 'Y03'
  if (id === 'Y03' && s.total.lt(1)) id = 'Y02'
  if (id === 'R_F4' && !s.owned[8]) id = 'R_F1'
  if (id === 'R_B5' && s.depth < 3) id = 'R_B2'
  const bad = id.startsWith('R_F')
  if (red) {
    s.red++
    s.bad = bad ? s.bad + 1 : 0
    if (s.bad >= 3) award(s, 16)
  }
  let money = 0
  const item = { ...letters[id] }
  if (id === 'Y04' && !s.owned[2]) {
    money = Math.max(15, 30 * base)
    item.name = '平台补贴'
    item.story = '平台结清了上个月拖欠的推广费。'
  } else if (id === 'Y02')
    money = Math.max(15, Math.min(35 * live, 110 * base + 15))
  else if (id === 'Y07')
    money = Math.max(20, Math.min(45 * live, 130 * base + 20))
  else if (id === 'R_B1') {
    money = Math.min(70 * live, 200 * base)
    for (const key in s.active)
      if (key.startsWith('R_F')) {
        delete s.active[key]
        award(s, 17)
      }
  } else {
    const duration =
      durations[id] *
      (has(s, 'R3') ? (bad ? 0.7 : 1.5) : 1) *
      (bad && has(s, 'P3') ? 0.5 : 1)
    s.active[id] = Math.min(
      s.elapsed + duration * 2,
      (s.active[id] ?? s.elapsed) + duration,
    )
  }
  earn(s, amount(money))
  reveal(s)
  record(s, item.name + ' · ' + item.story)
  return { ...item, money }
}
