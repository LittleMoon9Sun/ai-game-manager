// 战绩图片：用 Canvas 在浏览器里画出来。不联网、不上传，只用游戏里已有的素材。
export type CardData = {
  total: string
  perSecond: string
  rate: number // 每秒上架款数的数值，只用来决定称号和评语
  minutes: number
  depth: number
  worlds: number
  owned: boolean[] // 第 1～10 条产线是否已拥有（决定画哪些设备，防剧透）
  assetV: number
}
const W = 1080
const H = 1350
function load(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const im = new Image()
    im.onload = () => resolve(im)
    im.onerror = () => reject(new Error('素材加载失败：' + src))
    im.src = src
  })
}
function rr(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath()
  c.moveTo(x + r, y)
  c.arcTo(x + w, y, x + w, y + h, r)
  c.arcTo(x + w, y + h, x, y + h, r)
  c.arcTo(x, y + h, x, y, r)
  c.arcTo(x, y, x + w, y, r)
  c.closePath()
}
function fit(c: CanvasRenderingContext2D, text: string, max: number, size: number, font: string) {
  let s = size
  c.font = `800 ${s}px ${font}`
  while (c.measureText(text).width > max && s > 24) {
    s -= 2
    c.font = `800 ${s}px ${font}`
  }
  return s
}
// 称号与评语：按每秒上架款数分 10 个阶段。阶段下限是「每秒款数」。
export const VERDICTS: { min: number; title: string; text: string }[] = [
  { min: 0, title: '新建文件夹 (3)', text: '公司目前由一个文件夹和一个愿望组成。放心，大厂也是这么开始的。' },
  { min: 1, title: '回车键受害者', text: '一秒一款，已经比全世界任何游戏公司都快。他们做一款要三年，你做一款只要一次回车。' },
  { min: 10, title: '六块八大亨', text: '每款六块八，九成的人秒退。剩下那一成还在找退款按钮。' },
  { min: 100, title: '请输入文本', text: '广告里的「请输入文本」你都懒得删，评论区还夸你有先锋艺术感。' },
  { min: 1e3, title: '小周的噩梦', text: '小周喝水的速度，已经追不上你上架的速度。他决定先续杯。' },
  { min: 1e4, title: '首富的对手', text: '你赚钱比世界首富还快。区别是他的钱能买火箭，你的钱只能买更多连点器。' },
  { min: 1e6, title: '商店的天灾', text: '商店取消了翻页键，因为翻不完。又取消了客服，因为客服辞职了。' },
  { min: 1e8, title: '梦中上架人', text: '你的头环正在别人的梦里上架游戏。没人同意，也没人退款，毕竟他们还没醒。' },
  { min: 1e12, title: '外星客服', text: '外星人给你留了差评：椅子坐不上去。你回复：已读，下一款。' },
  { min: 1e18, title: '宇宙批发商', text: '数字长到念不出口了。恭喜你，把数钱数到手抽筋，升级成了数钱数到宇宙热寂。' },
]
export function verdict(rate: number) {
  let hit = VERDICTS[0]
  for (const v of VERDICTS) if (rate >= v.min) hit = v
  return hit
}
// 把一段文字按宽度折成最多 maxLines 行；超出的用省略号收尾（正常不会触发）
function wrap(c: CanvasRenderingContext2D, text: string, max: number, maxLines: number) {
  const lines: string[] = []
  let cur = ''
  for (const ch of text) {
    if (c.measureText(cur + ch).width > max && cur) {
      lines.push(cur)
      cur = ch
    } else cur += ch
  }
  if (cur) lines.push(cur)
  if (lines.length > maxLines) {
    const keep = lines.slice(0, maxLines)
    keep[maxLines - 1] = keep[maxLines - 1].slice(0, -1) + '…'
    return keep
  }
  return lines
}
// 统计项：没开套娃、没造宇宙就不显示，避免剧透。单独导出便于测试。
export function cardStats(d: Pick<CardData, 'total' | 'perSecond' | 'minutes' | 'depth' | 'worlds'>) {
  const stats: [string, string, string][] = [
    ['累计上架', d.total, '款'],
    ['每秒上架', d.perSecond, '款'],
  ]
  if (d.depth > 0) stats.push(['套娃层数', String(d.depth), '层'])
  if (d.worlds > 0) stats.push(['人造小宇宙', String(d.worlds), '个'])
  stats.push(['经营时间', String(d.minutes), '分钟'])
  return stats
}
export async function drawCard(d: CardData): Promise<HTMLCanvasElement> {
  const v = '?v=' + d.assetV
  const cv = document.createElement('canvas')
  cv.width = W
  cv.height = H
  const c = cv.getContext('2d')!
  const font = '"Microsoft YaHei", "PingFang SC", "Noto Sans SC", sans-serif'
  const room = await load('/assets/bg/room.png' + v)

  // 底色与房间图（像素风放大，不做平滑）
  c.fillStyle = '#141528'
  c.fillRect(0, 0, W, H)
  c.imageSmoothingEnabled = false
  const sceneY = 210
  const sceneH = 450
  // 按比例裁切，不拉伸背景
  const cropH = (sceneH / W) * room.width
  c.drawImage(room, 0, (room.height - cropH) / 2, room.width, cropH, 0, sceneY, W, sceneH)
  c.fillStyle = '#14152855'
  c.fillRect(0, sceneY, W, sceneH)

  // 已拥有设备的小图，排成 5 列 2 行。没买的不画，避免剧透。
  c.imageSmoothingEnabled = true
  c.imageSmoothingQuality = 'high'
  const ids = d.owned.map((o, i) => (o ? i + 1 : 0)).filter(Boolean)
  const imgs = await Promise.all(ids.map((n) => load(`/assets/lines/L${n}/0.png${v}`)))
  const cols = 5
  const cell = 196
  const size = 140
  const gx = (W - cols * cell) / 2
  imgs.forEach((im, k) => {
    const col = k % cols
    const row = Math.floor(k / cols)
    const x = gx + col * cell
    const y = sceneY + 50 + row * 195
    c.save()
    c.shadowColor = '#141528'
    c.shadowBlur = 10
    c.shadowOffsetY = 4
    c.drawImage(im, x + (cell - size) / 2, y, size, size)
    c.restore()
  })

  // 顶部标题
  const grad = c.createLinearGradient(0, 0, 0, sceneY)
  grad.addColorStop(0, '#25233d')
  grad.addColorStop(1, '#141528')
  c.fillStyle = grad
  c.fillRect(0, 0, W, sceneY)
  c.textAlign = 'center'
  c.fillStyle = '#ffe396'
  c.font = `800 76px ${font}`
  c.fillText('AI 游戏经理', W / 2, 98)
  c.fillStyle = '#bebad6'
  c.font = `500 30px ${font}`
  c.fillText('我的垃圾游戏小作坊', W / 2, 148)
  c.strokeStyle = '#565379'
  c.lineWidth = 4
  c.beginPath()
  c.moveTo(120, 180)
  c.lineTo(W - 120, 180)
  c.stroke()

  // 房间边框
  c.strokeStyle = '#100f20'
  c.lineWidth = 8
  c.strokeRect(0, sceneY, W, sceneH)

  // 数据区
  const stats = cardStats(d)

  const top = sceneY + sceneH + 20
  const boxH = 352
  c.fillStyle = '#25233d'
  rr(c, 40, top, W - 80, boxH, 22)
  c.fill()
  c.strokeStyle = '#565379'
  c.lineWidth = 4
  rr(c, 40, top, W - 80, boxH, 22)
  c.stroke()

  const big = stats.slice(0, 2)
  const small = stats.slice(2)
  const bigH = 96
  big.forEach(([label, value, unit], i) => {
    const y = top + 20 + i * (bigH + 6)
    // 标签和数字共用同一条基线，左右才对得齐
    const baseline = y + 78
    c.textAlign = 'left'
    c.fillStyle = '#bebad6'
    c.font = `700 34px ${font}`
    c.fillText(label, 80, baseline)
    c.textAlign = 'right'
    const text = value
    const size = fit(c, text, 640, 66, font)
    c.fillStyle = '#9bf7c8'
    c.font = `800 ${size}px ${font}`
    c.fillText(text, W - 160, baseline)
    c.fillStyle = '#ffe396'
    c.font = `700 34px ${font}`
    c.textAlign = 'left'
    c.fillText(unit, W - 148, baseline)
  })
  const rowY = top + 20 + 2 * (bigH + 6) + 4
  const n = small.length
  const gap = 20
  const bw = Math.min(300, (W - 160 - gap * (n - 1)) / n)
  small.forEach(([label, value, unit], i) => {
    const x = (W - (n * bw + (n - 1) * gap)) / 2 + i * (bw + gap)
    c.fillStyle = '#100f20'
    rr(c, x, rowY, bw, 100, 14)
    c.fill()
    c.textAlign = 'center'
    c.fillStyle = '#bebad6'
    c.font = `600 24px ${font}`
    c.fillText(label, x + bw / 2, rowY + 32)
    c.fillStyle = '#ffe396'
    c.font = `800 42px ${font}`
    c.fillText(value + ' ' + unit, x + bw / 2, rowY + 80)
  })

  // 称号与评语
  const vd = verdict(d.rate)
  const vy = top + boxH + 18
  const vh = 1296 - vy
  c.fillStyle = '#100f20'
  rr(c, 40, vy, W - 80, vh, 22)
  c.fill()
  c.strokeStyle = '#ffe396'
  c.lineWidth = 3
  rr(c, 40, vy, W - 80, vh, 22)
  c.stroke()
  c.textAlign = 'center'
  c.fillStyle = '#ffe396'
  c.font = `800 44px ${font}`
  c.font = `500 30px ${font}`
  const lines = wrap(c, vd.text, W - 180, 3)
  const lh = 44
  const block = 44 + 26 + lines.length * lh
  const y0 = vy + (vh - block) / 2
  c.fillStyle = '#ffe396'
  c.font = `800 44px ${font}`
  c.fillText('「' + vd.title + '」', W / 2, y0 + 40)
  c.fillStyle = '#fffbe8'
  c.font = `500 30px ${font}`
  lines.forEach((ln, i) => c.fillText(ln, W / 2, y0 + 100 + i * lh))

  c.textAlign = 'center'
  c.fillStyle = '#7f7ba0'
  c.font = `500 22px ${font}`
  c.fillText('虚构作品 · 数字仅为游戏内虚拟数值', W / 2, H - 14)
  return cv
}
