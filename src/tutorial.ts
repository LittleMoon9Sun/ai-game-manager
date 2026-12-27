import type { Game } from './core/state'

const key = 'ai-manager.tutorial'
const hole = document.createElement('div')
const guide = document.createElement('aside')
hole.id = 'spotlight'
guide.id = 'guide'
guide.setAttribute('aria-live', 'polite')
guide.hidden = hole.hidden = true
document.body.append(hole, guide)

let step = 0
let target: HTMLElement | null = null
const selectors = ['', 'h1', '#publish', '[data-item="L1"]', '#shop', '#mail button', '#broadcast', '#teaser']

export function shouldAsk(s: Game) {
  return !step && !localStorage.getItem(key) && s.life.isZero() && !s.runs
}
export const running = () => step > 0 || !!spot
// 一次性聚光：灰掉其他区域，只高亮一个目标，玩家点了它才结束。
let spot: { selector: string; html: string } | null = null
export function spotlight(selector: string, html: string) {
  if (step) return
  spot = { selector, html }
}
export function spotDone(node: HTMLElement | null) {
  if (!spot) return
  if (node && node.closest(spot.selector)) endSpot()
}
function endSpot() {
  spot = null
  guide.hidden = hole.hidden = true
  document.querySelectorAll<HTMLElement>('[data-guide-blocked]').forEach((node) => {
    node.inert = false
    delete node.dataset.guideBlocked
  })
  target = null
}
function runSpot() {
  if (!spot) return
  const next = document.querySelector<HTMLElement>(spot.selector)
  if (!next || next.hidden || !next.offsetParent) {
    guide.hidden = hole.hidden = true
    return
  }
  const inDialog = !!document.querySelector('dialog[open]')
  guide.hidden = hole.hidden = inDialog
  if (inDialog) return
  target = next
  const content = '<p>' + spot.html + '</p>'
  if (guide.dataset.step !== content) {
    guide.innerHTML = content
    guide.dataset.step = content
  }
  document.querySelectorAll<HTMLButtonElement>('.shell button').forEach((node) => {
    node.inert = node !== target && !target!.contains(node)
    node.toggleAttribute('data-guide-blocked', node.inert)
  })
  position()
}
export function begin() {
  step = 1
}
export function finish() {
  step = 0
  localStorage.setItem(key, 'done')
  guide.hidden = hole.hidden = true
  document.querySelectorAll<HTMLElement>('[data-guide-blocked]').forEach(node => {
    node.inert = false
    delete node.dataset.guideBlocked
  })
  target = null
}
export function completed(action: string) {
  if (step === 1 && action === 'intro') step = 2
  if (step === 4 && action === 'shopintro') step = 5
  if (step === 5 && action === 'mail') step = 6
  if (step === 6 && action === 'headline') step = 7
  if (step === 7 && action === 'teaser') finish()
}

function position() {
  if (!target || guide.hidden) return
  const box = target.getBoundingClientRect()
  Object.assign(hole.style, {
    left: box.left + 'px', top: box.top + 'px',
    width: box.width + 'px', height: box.height + 'px',
  })
  // 目标太高（例如整列商店）时，说明卡贴在屏幕底部，避免盖住目标上沿
  const top = box.height > innerHeight * 0.6
    ? innerHeight - guide.offsetHeight - 8
    : box.bottom + guide.offsetHeight + 16 < innerHeight
      ? box.bottom + 12 : Math.max(4, box.top - guide.offsetHeight - 12)
  guide.style.top = top + 'px'
}
window.addEventListener('resize', position)
document.addEventListener('scroll', position, true)

export function guidePlayer(s: Game) {
  if (!step) return runSpot()
  if (step === 2 && s.bank.gte(15)) step = 3
  if (step === 3 && s.owned[1]) step = 4
  const inDialog = !!document.querySelector('dialog[open]')
  guide.hidden = hole.hidden = inDialog
  if (inDialog) return
  if (step === 5 || step === 7) {
    document.getElementById('teaser')!.hidden = step === 5
    const mail = document.getElementById('mail')!
    mail.hidden = step === 7
    if (step === 5 && !s.mail && !mail.firstChild) {
      mail.innerHTML = '<button data-action="sample"><img src="/assets/ui/mail_yellow.png" alt="">打开示范信</button>'
      delete mail.dataset.content
    }
  }
  const next = document.querySelector<HTMLElement>(selectors[step])
  if (!next) return
  if (next !== target) {
    target = next
    target.scrollIntoView({block:'nearest'})
  }
  const messages = [
    '',
    '<b>AI 大时代到了。</b>现在谁都能让 AI 一晚上写出一个游戏，商店里每天<b>井喷</b>出成千上万款 AI 游戏，大多数点开就是黑框。你也是其中一个开发者，今晚打算批量上架一批赚钱。<br>你发现了一个漏洞：玩家要找半天才找得到退款按钮，所以<b>平均每上架 1 款游戏，就有 1 元没被退回，落进你的口袋。</b>',
    '<b>点橙色的「直接上架」。</b>每点一下，就上架一款，<b>账户余额 +1 元</b>。攒够 <b>15 元</b>就能买第一件设备，还差 <b>' + Math.max(0, 15 - s.bank.floor().toNumber()) + '</b> 下。',
    '<b>买下「连点器」</b>（15 元）。它会自己替你上架，你不用一直点。手机上先点商品，再点「买下」。',
    '这一整列是<b>商店</b>，分两种东西：<br>' +
      '<b>商品</b>（下半部分的设备）：<b>可以反复买</b>，买得越多越贵，每台每秒自动上架若干款。<br>' +
      '<b>升级</b>（上半部分）：<b>每项只能买一次</b>，自己不产出，但能让某类设备<b>翻倍</b>，或让设备之间互相加成。<br>' +
      '每件东西都有一段<b>背景故事</b>，鼠标放上去（手机上点一下）就能读到。',
    '<b>点开这封信。</b>黄信是平台给的奖励，红信有风险，但<b>只在 16 秒内有效</b>，不点就飞走了。信里会写发生了什么事、给你什么效果。这封是示范，<b>不计入收益</b>。',
    '页面最上面这一条是<b>头条快讯</b>。你做的每一步，游戏里的人都会议论几句。<b>点一下就换一条</b>，大多数笑点都藏在这里。',
    '最后看这里：<b>「下一步风向」</b>是<b>下一项升级的解锁条件</b>。商店每次只露出一项，它会告诉你<b>还差什么才能解锁</b>，例如买几台某种设备、累计上架多少款。条件凑齐后点一下揭晓，新升级就会出现在升级区。教程到此结束。',
  ]
  const buttons = step === 1 ? '<button data-action="intro">开工</button>'
    : step === 4 ? '<button data-action="shopintro">知道了</button>'
    : step === 6 ? '<button data-action="headline">知道了</button>' : ''
  const content = '<span class="count">' + step + ' / 7</span><p>' + messages[step] + '</p>' +
    (buttons ? '<div>' + buttons + '</div>' : '')
  if (guide.dataset.step !== content) {
    guide.innerHTML = content
    guide.dataset.step = content
  }
  document.querySelectorAll<HTMLButtonElement>('.shell button').forEach(node => {
    node.inert = node !== target
    node.toggleAttribute('data-guide-blocked', node.inert)
  })
  position()
}
