import { has, record, random, type Game } from './state'
import { rates } from './economy'
import news from '../content/news.json'
import awards from '../content/awards.json'
import events from '../content/events.json'
import shop from '../content/shop.json'
export function validateContent() {
  const ids = new Set(shop.map((x) => x.id))
  if (
    ids.size !== 67 ||
    new Set(shop.map((x) => x.order)).size !== 67 ||
    news.length !== 26 ||
    awards.length !== 20
  )
    throw Error('请检查商店、消息或奖状编号')
  for (const row of shop)
    for (const key of row.requirement.match(/[LCRSEX]\d+(?:_\d+)?/g) ?? []) {
      if (!ids.has(key)) throw Error('缺少前置项目 ' + key)
    }
  for (const prefix of ['Y', 'R']) {
    const pool = events.filter((x) => x.id.startsWith(prefix))
    if (
      new Set(pool.map((x) => x.id)).size !== 10 ||
      pool.reduce((sum, e) => sum + e.weight, 0) !== 100
    )
      throw Error('请检查来信概率')
  }
}
export function updateStory(s: Game) {
  const l = s.owned,
    b = (id: string) => has(s, id),
    r = rates(s)
  const conditions = [
    false,
    s.total.gte(1),
    l[1],
    b('C1'),
    l[2],
    b('L2_02'),
    s.opened > s.red,
    l[3],
    b('L3_01'),
    l[4],
    b('S2'),
    l[5],
    b('L5_02'),
    r.base >= 10000,
    l[6],
    s.depth && b('R1'),
    b('R2'),
    l[7],
    l[8],
    b('L2_04'),
    l[9],
    l[10],
    b('S7'),
    b('E01'),
    b('E03'),
    s.runs,
  ]
  let headline = ''
  conditions.forEach((ok, i) => {
    if (ok && !s.seen.includes(i)) {
      s.seen.push(i)
      headline = news[i].first
      record(s, headline)
    }
  })
  const earned = [
    s.allClicks,
    l[1] && s.idle >= 60,
    s.allClicks >= 300,
    l[2] >= 25,
    b('L3_03'),
    b('L4_03'),
    b('L5_03'),
    s.depth,
    Object.keys(s.active).filter((id) => !id.startsWith('R_F')).length >= 2,
    s.red,
    l[8] && s.total.gte(1e8),
    b('L2_04'),
    l[10] && r.parts[1] >= r.base * 0.6,
    b('E03'),
    false,
    false,
    false,
    l[2] === 1 && l[6],
    s.runs,
    s.life.gte(1e20),
  ]
  earned.forEach((ok, i) => {
    if (ok && !s.awards.includes(i + 1)) s.awards.push(i + 1)
  })
  return headline
}
export function repeatNews(s: Game, current = '') {
  // 已解锁的每条剧情，首次播报和日常播报都可以被抽到，所以开局也有两条可换
  const fill = (x: string) => x.replace('{已上架款数}', String(s.total.floor()))
  const pool = s.seen
    .flatMap((i) => [news[i].first, news[i].next])
    .map(fill)
    .filter((x) => x !== current)
  if (!pool.length) return current || news[0].first
  return pool[Math.floor(random(s, 'newsSeed') * pool.length)]
}
