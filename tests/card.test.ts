import { describe, expect, it } from 'vitest'
import { cardStats, verdict, VERDICTS } from '../src/card'
const base = { total: '1', perSecond: '1', minutes: 3 }
describe('战绩图防剧透', () => {
  it('没开套娃、没造宇宙时不显示', () => {
    const names = cardStats({ ...base, depth: 0, worlds: 0 }).map((x) => x[0])
    expect(names).toEqual(['累计上架', '每秒上架', '经营时间'])
  })
  it('只开了套娃，不显示宇宙', () => {
    const names = cardStats({ ...base, depth: 3, worlds: 0 }).map((x) => x[0])
    expect(names).toContain('套娃层数')
    expect(names).not.toContain('人造小宇宙')
  })
  it('都有时全部显示', () => {
    const names = cardStats({ ...base, depth: 5, worlds: 6 }).map((x) => x[0])
    expect(names).toEqual(['累计上架', '每秒上架', '套娃层数', '人造小宇宙', '经营时间'])
  })
  it('评语按每秒款数分 10 个阶段，边界正确', () => {
    expect(VERDICTS.length).toBe(10)
    expect(verdict(0).title).toBe('新建文件夹 (3)')
    expect(verdict(0.99).title).toBe('新建文件夹 (3)')
    expect(verdict(1).title).toBe('回车键受害者')
    expect(verdict(42.4).title).toBe('六块八大亨')
    expect(verdict(533).title).toBe('请输入文本')
    expect(verdict(2.06e4).title).toBe('首富的对手')
    expect(verdict(1.22e6).title).toBe('商店的天灾')
    expect(verdict(2.279e15).title).toBe('外星客服')
    expect(verdict(1e30).title).toBe('宇宙批发商')
  })
  it('阶段下限严格递增，每条评语不超过 45 字', () => {
    for (let i = 1; i < VERDICTS.length; i++) expect(VERDICTS[i].min).toBeGreaterThan(VERDICTS[i - 1].min)
    for (const v of VERDICTS) expect([...v.text].length).toBeLessThanOrEqual(45)
  })
})
