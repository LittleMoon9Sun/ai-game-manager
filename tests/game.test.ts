import 'fake-indexeddb/auto'
import { expect, test } from 'vitest'
import { amount, format } from '../src/core/amount'
import { advance, offline } from '../src/core/advance'
import { byId, fresh, has } from '../src/core/state'
import { buy, deepen, price, publish, quote, rates } from '../src/core/economy'
import { reveal, teaser } from '../src/core/reveal'
import { connect, Saves } from '../src/core/save'
import { validateContent } from '../src/core/story'
import { openMail } from '../src/core/events'
test('发布、首购和唯一预告', () => {
  validateContent()
  const s = fresh()
  expect(teaser(s)?.id).toBe('L1_01')
  for (let i = 0; i < 15; i++) publish(s)
  expect(buy(s, byId.L1)).toBe(true)
  expect([+s.bank, +s.total, teaser(s)?.id]).toEqual([0, 15, 'L2'])
  expect(price(byId.L1, 0, 10).toNumber()).toBe(305)
  s.bank = amount(305)
  s.owned[1] = 0
  expect(quote(s, byId.L1, 0).k).toBe(10)
  s.owned[1] = 10
  s.owned[2] = 5
  s.owned[3] = 1
  s.bought = ['S1', 'L1_01', 'L1_02', 'L2_01', 'L2_02']
  expect(rates(s).base).toBe(83)
})
test('大数', () => {
  for (const [e, u] of [
    [4, '万'],
    [8, '亿'],
    [12, '兆'],
    [16, '京'],
    [20, '垓'],
    [24, '秭'],
    [28, '穰'],
    [32, '沟'],
    [36, '涧'],
    [68, '无量大数'],
  ] as const)
    expect(format('1e' + e)).toBe('1 ' + u)
  expect(format(amount('1e8000').div('1e7999'))).toBe('10')
})
test('两小时离线、倍率到期与存档互斥', async () => {
  const db = await connect(),
    a = new Saves(db, 'a'),
    b = new Saves(db, 'b')
  const s = (await a.claim())!
  s.owned[1] = 2500
  s.saved = 1000
  s.active.Y01 = 10
  expect(+offline(s, 7201000).gain).toBe(3600000)
  expect(+offline(s, 7201000).gain).toBe(0)
  s.active.Y01 = 2
  advance(s, 5)
  expect(+s.bank).toBe(3608000)
  await a.write(s)
  expect(await b.claim()).toBeNull()
  expect(+(await b.claim(true))!.bank).toBe(3608000)
  expect(await a.write(s)).toBe(false)
  db.close()
})
for (const mode of ['常点', '偶尔', '无大奖', '挂机'])
  test(
    '一小时模拟 ' + mode,
    () => {
      const s = fresh(27)
      let finish = 0
      for (let i = 0; i < 3600; i++) {
        advance(s, 1)
        if (i < 45) for (let j = 0; j < 3; j++) publish(s)
        if (mode === '常点') publish(s)
        if (
          s.mail &&
          (mode === '常点' ||
            (mode === '偶尔' && i % 30 === 0) ||
            (mode === '无大奖' && i % 45 === 0))
        ) {
          if (mode === '无大奖') s.seed = 1
          openMail(s)
        }
        if (
          i > 60 &&
          i % (mode === '常点' ? 15 : mode === '挂机' ? 40 : 35) !== 0
        )
          continue
        reveal(s)
        for (let j = 0; j < 12; j++) {
          if (s.depth < 5 && deepen(s)) continue
          const options = s.unlocked
            .map((id) => byId[id])
            .filter((x) => !has(s, x.id) && quote(s, x, 1).cost.lte(s.bank))
          const option = options.sort(
            (a, b) => Number(!!a.rate) - Number(!!b.rate) || b.order - a.order,
          )[0]
          if (!option) break
          buy(s, option)
        }
        if (!finish && has(s, 'E03')) finish = i
      }
      console.log(mode, finish, s.owned, s.depth)
      expect(finish).toBeGreaterThan(0)
    },
    20000,
  )
