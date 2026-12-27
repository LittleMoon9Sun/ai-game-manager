import { test, expect } from 'vitest'
import { amount } from '../src/core/amount'
import { advance } from '../src/core/advance'
import { buy, deepen, rates, restart } from '../src/core/economy'
import { openMail } from '../src/core/events'
import { teaser, reveal } from '../src/core/reveal'
import { decode } from '../src/core/save'
import { byId, fresh } from '../src/core/state'

test('事件到期、奖励领取与进度恢复', () => {
  const game = fresh()
  game.owned[1] = 1
  advance(game, 45)
  expect(game.mail).toBe('yellow')
  expect(openMail(game)).toBeDefined()
  expect(openMail(game)).toBeUndefined()
  advance(game, 46)
  expect(Object.keys(game.active)).toHaveLength(0)
  expect(decode(JSON.stringify(game)).unlocked).toEqual(game.unlocked)
})
test('隐藏跳过键及其后续效果', () => {
  const game = fresh()
  game.owned[3] = 1
  game.bank = amount(5000)
  game.unlocked.push('L3', 'L3_01')
  expect(buy(game, byId.L3_01)).toBe(true)
  expect(rates(game).base).toBe(16)
  expect(buy(game, byId.L3_01)).toBe(false)
})
test('主线结局和永久声望', () => {
  const game = fresh()
  game.owned[6] = game.owned[10] = 10
  game.total = game.life = game.bank = amount('1e30')
  for (let i = 0; i < 8; i++) deepen(game)
  for (const id of ['E01', 'E02', 'E03']) {
    if (!game.unlocked.includes(id)) reveal(game)
    expect(buy(game, byId[id])).toBe(true)
  }
  expect(teaser(game)).toBeUndefined()
  game.continued = true
  for (const id of ['X1', 'X2', 'X3']) {
    if (!game.unlocked.includes(id)) reveal(game)
    expect(buy(game, byId[id])).toBe(true)
  }
  restart(game)
  expect(game.runs).toBe(1)
  expect(game.points).toBeGreaterThan(0)
  expect(game.bank.isZero()).toBe(true)
})
