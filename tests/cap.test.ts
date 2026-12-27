import { describe, expect, it } from 'vitest'
import { amount } from '../src/core/amount'
import { CAP_NUMBER, earn, fresh } from '../src/core/state'
import { rates } from '../src/core/economy'

describe('数值上限', () => {
  it('余额和累计不会超过上限', () => {
    const s = fresh(1)
    earn(s, amount('1e60'))
    earn(s, amount('1e60'))
    expect(s.bank.toNumber()).toBe(CAP_NUMBER)
    expect(s.total.toNumber()).toBe(CAP_NUMBER)
  })
  it('异常大的设备数量不会让产量溢出', () => {
    const s = fresh(1)
    s.owned[10] = 1e6
    s.depth = 64
    expect(rates(s).base).toBeLessThanOrEqual(CAP_NUMBER)
    expect(Number.isFinite(rates(s).live)).toBe(true)
  })
})