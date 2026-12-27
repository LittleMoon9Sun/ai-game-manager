import { describe, expect, it } from 'vitest'
import { decode } from '../src/core/save'
import { fresh } from '../src/core/state'
describe('旧存档兼容', () => {
  it('缺少新字段的存档仍可读取，并补上默认值', () => {
    const old: Record<string, unknown> = JSON.parse(JSON.stringify(fresh(5)))
    delete old.doneSeen
    delete old.depthSeen
    const s = decode(JSON.stringify(old))
    expect(s.doneSeen).toBe(0)
    expect(s.depthSeen).toBe(false)
  })
  it('字段写成非法数字仍被拒绝', () => {
    const bad = JSON.parse(JSON.stringify(fresh(5)))
    bad.doneSeen = -1
    expect(() => decode(JSON.stringify(bad))).toThrow()
  })
})
