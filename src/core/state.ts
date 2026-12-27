import shop from '../content/shop.json'
import { amount, type Unit } from './amount'
export type Item = (typeof shop)[number]
export const lines = shop.filter((x) => x.rate)
export const byId = Object.fromEntries(shop.map((x) => [x.id, x]))
export const synergies = [
  [1, 2, 0.25, 0.15, 10, 5],
  [2, 4, 0.3, 0.2, 10, 5],
  [5, 6, 0.6, 0.25, 10, 3],
  [2, 7, 1, 0.25, 15, 3],
  [2, 8, 1.8, 0.25, 18, 3],
  [3, 9, 1.5, 0.25, 15, 3],
  [2, 10, 6, 0.35, 25, 3],
]
export function fresh(seed = 1) {
  return {
    version: 1,
    revision: 0,
    saved: 0,
    bank: amount(0),
    total: amount(0),
    life: amount(0),
    owned: Array<number>(11).fill(0),
    unlocked: ['L1'],
    bought: [] as string[],
    depth: 0,
    clicks: 0,
    allClicks: 0,
    opened: 0,
    red: 0,
    bad: 0,
    prestige: 0,
    points: 0,
    runs: 0,
    continued: false,
    elapsed: 0,
    idle: 0,
    next: 45,
    mail: '',
    expires: 0,
    active: {} as Record<string, number>,
    seed,
    newsSeed: seed + 1,
    seen: [0],
    awards: [] as number[],
    unit: '中文' as Unit,
    reduce: false,
    depthSeen: false,
    doneSeen: 0,
    log: [] as string[],
  }
}
export type Game = ReturnType<typeof fresh>
export const has = (s: Game, id: string) => s.bought.includes(id)
// 所有金额和每秒产量的硬上限。正常通关只有 10^13 量级，这个上限远在人类可达范围之外，
// 只用来防止无限挂机、导入异常存档后数字溢出。
export const CAP_NUMBER = 1e45
export const CAP = amount(CAP_NUMBER)
export const atCap = (s: Game) => s.total.gte(CAP)
export function earn(s: Game, value: ReturnType<typeof amount>) {
  s.bank = s.bank.plus(value).clamp(0, CAP)
  s.total = s.total.plus(value).clamp(0, CAP)
  s.life = s.life.plus(value).clamp(0, CAP)
}
export function random(s: Game, key: 'seed' | 'newsSeed' = 'seed') {
  s[key] = (Math.imul(s[key], 1664525) + 1013904223) >>> 0
  return s[key] / 4294967296
}
export function record(s: Game, text: string) {
  s.log.unshift(text)
  s.log.length = Math.min(50, s.log.length)
}
