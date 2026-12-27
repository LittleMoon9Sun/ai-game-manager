import { describe, expect, it } from 'vitest'
import { amount } from '../src/core/amount'
import { bonus, restart } from '../src/core/economy'
import { has, fresh } from '../src/core/state'
describe('换马甲重开与永久升级', () => {
  const ended = () => {
    const s = fresh(9)
    s.bought = ['E03']
    s.total = amount('8e13')
    s.life = amount('8e13')
    return s
  }
  it('确认重开时，用本局得到的声望点买选中的永久升级', () => {
    const s = ended()
    const gain = bonus(s)
    expect(gain).toBeGreaterThanOrEqual(3)
    restart(s, ['P1', 'P2'])
    expect(has(s, 'P1') && has(s, 'P2')).toBe(true)
    expect(s.points).toBe(gain - 3)
    expect(s.owned[1]).toBe(1)
    expect(s.owned[2]).toBe(1)
    expect(s.bought).toContain('C1')
    expect(s.unlocked).toContain('L2')
  })
  it('点数不够的永久升级不会被买到，也不会扣出负数', () => {
    const s = ended()
    s.total = amount('5e11')
    s.life = amount('5e11')
    restart(s, ['P5'])
    expect(has(s, 'P5')).toBe(false)
    expect(s.points).toBeGreaterThanOrEqual(0)
  })
  it('没选永久升级时点数保留到下次，且不重复结算', () => {
    const s = ended()
    const gain = bonus(s)
    restart(s, [])
    expect(s.points).toBe(gain)
    expect(s.prestige).toBe(gain)
    expect(s.runs).toBe(1)
  })
  it('未通关不能重开', () => {
    const s = fresh(9)
    s.total = amount('8e13')
    restart(s, ['P1'])
    expect(s.runs).toBe(0)
  })
})