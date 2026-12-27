import * as tutorial from './tutorial'
import * as audio from './audio'
import { drawCard } from './card'
import { atCap, CAP } from './core/state'
import { format, amount } from './core/amount'
import {
  byId,
  fresh,
  has,
  lines,
  record,
  type Item,
  type Game,
} from './core/state'
import {
  bonus,
  buy,
  deepen,
  layerPrice,
  publish,
  quote,
  rates,
  restart,
} from './core/economy'
import { eligible, teaser, reveal, skipTeaser } from './core/reveal'
import { letters, openMail } from './core/events'
import { advance, offline } from './core/advance'
import { connect, decode, Saves } from './core/save'
import { repeatNews, updateStory, validateContent } from './core/story'
import news from './content/news.json'
import awards from './content/awards.json'
import shop from './content/shop.json'

const el = (id: string) => document.getElementById(id)!
const text = (id: string, value: string) => {
  if (el(id).textContent !== value) el(id).textContent = value
}
const html = (id: string, value: string) => {
  const node = el(id)
  if (node.dataset.content !== value) {
    node.innerHTML = value
    node.dataset.content = value
  }
}
// 素材版本号。换了图片内容就把它加 1，浏览器会把它当新文件重新下载，旧缓存不再生效。
export const ASSET_V = 3
const asset = (key: string) => '/assets/' + key + '.png?v=' + ASSET_V
const img = (key: string) => '<img alt="" src="' + asset(key) + '">'
const button = (id: string, label: string) =>
  '<button data-action="' + id + '">' + label + '</button>'
// 把 L2、S1 这类内部代号换成玩家看得懂的名字
const plain = (text: string) =>
  text.replace(
    /(?<![A-Za-z0-9])[LCRSEXP]\d+(?:_\d+)?(?![A-Za-z0-9])/g,
    (m) => (byId[m] ? '「' + byId[m].name + '」' : m),
  )
const fx = document.createElement('div')
fx.id = 'screenfx'
document.body.append(fx)
function screenFlash(kind: 'gold' | 'red') {
  fx.classList.remove('pop-gold', 'pop-red')
  void fx.offsetWidth
  fx.classList.add('pop-' + kind)
}
const legalText =
  '<p>这是一款<b>虚构的单机讽刺小游戏</b>。其中的人物、公司、平台、事件均为虚构，如有雷同纯属巧合，不针对任何真实个人、企业或玩家群体。</p>' +
  '<p>游戏里的「元」「款」都是<b>虚拟数值</b>，不能兑换真实财物，没有充值，没有抽奖，没有联网对战。</p>' +
  '<p>游戏不收集个人信息，存档只保存在你自己浏览器的本地存储里。</p>' +
  '<p>游戏内容不构成任何投资、经营或法律建议。请合理安排游戏时间。</p>' +
  '<p>本游戏的玩法灵感来自 Orteil 的《Cookie Clicker》以及放置类游戏这一类型。游戏中的美术由 AI 辅助生成。</p>'
const safe = (s: string) =>
  s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
const dialog = document.querySelector('dialog')!
const narrow = matchMedia('(max-width:767px)')
let state = fresh(),
  batch = 1,
  tab = narrow.matches ? 'shop' : 'room',
  modal = '',
  headline = news[0].first
let last = performance.now(),
  active = false,
  preview = '',
  frame = 0,
  nextNews = 25,
  noticeTimer = 0
let saves: Saves,
  suspended = false
const fmt = (n: Parameters<typeof format>[0]) => format(n, state.unit)
const money = () => format(state.bank.floor(), state.unit, 1)
const bought = (id: string) => has(state, id)
const num = (id: string) => state.owned[+id.slice(1)]
const items = () => state.unlocked.map((id) => byId[id])
const icon = (item: Item) =>
  item.id.startsWith('L')
    ? 'shop/' + item.id.split('_')[0]
    : 'ui/teaser/' +
      (item.id.startsWith('C')
        ? 'line_upg'
        : /^[EX]/.test(item.id)
          ? 'ending'
          : 'synergy')
const notice = el('notice')
let remaining = 0
let started = 0
function dismissNotice() {
  clearTimeout(noticeTimer)
  notice.hidden = true
}
function resumeNotice() {
  if (notice.hidden) return
  started = performance.now()
  noticeTimer = window.setTimeout(dismissNotice, remaining)
}
notice.onmouseenter = () => {
  clearTimeout(noticeTimer)
  remaining = Math.max(0, remaining - (performance.now() - started))
}
notice.onmouseleave = resumeNotice
notice.onclick = dismissNotice
function notify(message: string) {
  clearTimeout(noticeTimer)
  text('notice', message)
  notice.hidden = false
  remaining = Math.min(12000, 1200 + Array.from(message).length * 120)
  if (!notice.matches(':hover')) resumeNotice()
}
function show(title: string, body: string, id = '') {
  modal = id
  html('details', '<h2>' + title + '</h2>' + body)
  el('tip').hidden = true
  if (!dialog.open) dialog.showModal()
  dialog.scrollTop = 0
}
function close() {
  locked = false
  dialog.classList.remove('locked')
  dialog.close()
  modal = ''
}
dialog.querySelector('button')!.onclick = close
dialog.onclose = () => {
  modal = ''
  if (bought('E03') && !state.continued) state.continued = true
}
function details(item: Item) {
  const { k, cost } = quote(state, item, batch)
  const before = rates(state)
  const copy = { ...state, owned: [...state.owned], bought: [...state.bought] }
  if (item.rate) copy.owned[+item.id.slice(1)] += k
  else copy.bought.push(item.id)
  const after = rates(copy)
  const delta = after.base - before.base
  const wait = cost
    .sub(state.bank)
    .div(before.live || 1)
    .ceil()
  const missing = state.bank.lt(cost)
    ? '还差 ' +
      fmt(cost.minus(state.bank)) +
      ' 元' +
      (before.live ? '，约 ' + fmt(wait) + ' 秒' : '')
    : ''
  return (
    '<h3>' +
    img(icon(item)) +
    ' ' +
    item.name +
    (item.rate ? ' ×' + k : '') +
    '</h3><p class="value">' +
    plain(item.effect) +
    '</p><p>' +
    item.story +
    '</p>' +
    (bought(item.id)
      ? '<small>已购入</small>'
      : '<p class="value">售价 ' +
        fmt(cost) +
        ' 元</p>' +
        (delta > 0
          ? '<p class="value">常驻秒产 ' +
            fmt(before.base) +
            ' → ' +
            fmt(after.base) +
            '<br>约 ' +
            fmt(cost.div(delta).ceil()) +
            ' 秒回本</p>'
          : '') +
        (after.click !== before.click
          ? '<p class="value">单击 ' + fmt(before.click) + ' → ' + fmt(after.click) + '</p>'
          : '') +
        '<small>' +
        missing +
        '</small>')
  )
}
function inspect(item: Item) {
  show(
    '购买详情',
    details(item) + '<div>' + button('buy:' + item.id, '买下') + '</div>',
    item.id,
  )
}
function shopView() {
  const s = state
  const item =
    preview && !s.unlocked.includes(preview) ? byId[preview] : teaser(s)
  el('mail').hidden = false
  el('teaser').hidden = !item || !!s.mail
  if (item) {
    const key = item.rate
      ? 'new_line'
      : /^[EX]/.test(item.id)
        ? 'ending'
        : /^[SR]/.test(item.id)
          ? 'synergy'
          : 'line_upg'
    html(
      'teaser',
      img('ui/teaser/' + key) +
        '<span><strong>' +
        (eligible(s, item)
          ? '条件已凑齐 · 点击揭开'
          : item.rate
            ? '下一步风向'
            : '下一步风向') +
        '</strong>' +
        item.hint +
        '</span>',
    )
  }
  const available = items().filter((x) => !x.rate && !bought(x.id))
  const renderItem = (x: Item) => {
    const { cost, k } = quote(s, x, batch)
    return (
      '<button data-item="' +
      x.id +
      '" class="' +
      (x.rate ? 'row ' : '') +
      (k && s.bank.gte(cost) ? 'ready' : 'waiting') +
      '">' +
      img(icon(x)) +
      '<span>' +
      x.name +
      '<small>' +
      fmt(cost) +
      ' 元</small></span>' +
      (x.rate ? '<b>×' + num(x.id) + '</b>' : '') +
      '</button>'
    )
  }
  html('upgrades', available.map(renderItem).join(''))
  html(
    'lines',
    items()
      .filter((x) => x.rate)
      .map(renderItem)
      .join(''),
  )
  html(
    'batch',
    [1, 10, 100, 0]
      .map(
        (n) =>
          '<button data-batch="' +
          n +
          '" class="' +
          (batch === n ? 'chosen' : 'plain') +
          '">' +
          (n ? '×' + n : '最大') +
          '</button>',
      )
      .join(''),
  )
}
// 十条产线按 5 列 × 2 行排列，升级配件挂在对应设备下方。
const slotX = [4, 24, 44, 64, 84]
const slotY = [16, 52]
const mods: Record<string, string[]> = {
  L1: ['L1_01', 'L1_03'],
  L2: ['L2_04', 'S1'],
  L3: ['L3_01', 'L3_03'],
  L4: ['L4_02'],
  L5: ['L5_01'],
  L6: ['L6_01', 'R2'],
  L7: ['S4'],
  L8: ['S5'],
  L9: ['L9_03'],
  L10: ['S7'],
}
const frameKeys = [
  ...[1, 2, 3].flatMap((n) => [0, 1, 2, 3].map((f) => 'lines/L' + n + '/' + f)),
  ...Array.from({ length: 7 }, (_, i) => i + 4).flatMap((n) => [0, 1].map((f) => 'lines/L' + n + '/' + f)),
  ...['yellow', 'red'].flatMap((c) => [0, 1, 2, 3].map((f) => 'ui/mail_' + c + '_' + f)),
]
let framesReady = false
Promise.all(
  frameKeys.map((k) => {
    const im = new Image()
    im.src = asset(k)
    return im.decode().catch(() => undefined)
  }),
).then(() => {
  framesReady = true
})
function room() {
  const s = state
  const pixelRatio = window.devicePixelRatio || 1
  const sceneWidth = el('sprites').clientWidth
  document.querySelector('.scene')!.classList.toggle('end', bought('E03'))
  const slotWidth = Math.round(sceneWidth * 0.14 * pixelRatio) / pixelRatio
  html(
    'sprites',
    lines
      .map((x, i) => {
        if (!s.owned[i + 1]) return ''
        const extra = (mods[x.id] ?? [])
          .filter((id) => bought(id) && (id !== 'R2' || s.mail === 'red'))
          .map((id) => '<img alt="" src="' + asset('extra/' + id) + '">')
          .join('')
        return (
          '<div class="slot" style="left:' +
          slotX[i % 5] +
          '%;top:' +
          slotY[Math.floor(i / 5)] +
          '%;width:' +
          slotWidth +
          'px"><button class="sprite" aria-label="' +
          x.name +
          '" data-action="line:' +
          x.id +
          '">' +
          img('lines/' + x.id + '/' + (s.reduce || !framesReady ? 0 : frame % (i < 3 ? 4 : 2))) +
          '</button>' +
          (extra ? '<div class="mods">' + extra + '</div>' : '') +
          '</div>'
        )
      })
      .join('') +
      (bought('E03') ? button('ending', img('ui/missing_texture_gag')) : ''),
  )
  text(
    'wish',
    bought('L6_02')
      ? '帮我做个能赚钱的游戏，不要有 bug。'
      : s.owned[1]
        ? '上一款有人退钱了，再做一款差不多的续集，把报错弹窗直接关掉。'
        : '帮我做个能赚钱的游戏，不要有 bug。越快越好，我今晚就要上架卖钱。',
  )
  html(
    'feed',
    s.log
      .slice(0, 1)
      .map((v) => '<p>' + safe(v) + '</p>')
      .join('') || '<small>点一下「直接上架」，发布第一款游戏。</small>',
  )
}
let capNoticed = false
let glowUntil = 0
let glowKind: 'buff' | 'debuff' = 'buff'
// 一次性的里程碑提示：套娃监控开通、所有升级买完、数字到顶。
function milestones(s: Game) {
  if (dialog.open || tutorial.running()) return
  if (s.owned[6] && !s.depthSeen) {
    s.depthSeen = true
    show(
      '套娃监控开通了',
      '<p>你的「许愿空壳」里有个 AI。群里的机器人把你开局那句「帮我做个能赚钱的游戏」打了进去，它当真了，真的在游戏里<b>开了一家公司</b>，也开始做游戏、卖游戏。这家公司叫<b>「第 1 层」</b>，它赚的钱会汇给你。</p>' +
        '<p>第 1 层里的公司也有自己的 AI，也会再开一家。<b>游戏里的公司里面，还有游戏里的公司</b>，这就是套娃。</p>' +
        '<p>在「套娃监控」里点「开下一层」，就是多开一层。<b>每多一层，全公司产量 ×1.5</b>。</p>' +
        '<p>下一层比上一层<b>贵 11.5 倍</b>（第 1 层 350 万，第 2 层约 4025 万），所以不用急着开很多层。有些升级要开到 <b>2、4、5、8 层</b>才会出现。</p>' +
        button('depthok', '知道了，带我去'),
    )
    return
  }
  const rest = shop.filter((x) => !x.rate && !/^P/.test(x.id))
  if (
    rest.every((x) => bought(x.id)) &&
    s.doneSeen !== s.runs + 1
  ) {
    s.doneSeen = s.runs + 1
    show(
      '所有升级都买完了',
      '<p>这一局<b>没有新东西可买了</b>，内容到此为止。</p>' +
        '<p>数字还会继续涨，你可以继续挂机刷大数。想再玩一遍，可以到设置里「<b>声望商店</b>」换马甲重开，带着永久升级开二周目。</p>' +
        '<p class="choice">' + button('later', '继续刷大数') + '</p>' +
        (bought('E03') ? '<p class="choice">' + button('reset', '换马甲重开 · 拿永久加成') + '<small>可以用声望点买永久升级，带着它们重新玩一局。</small></p>' : ''),
    )
    return
  }
  if (atCap(s) && !capNoticed) {
    capNoticed = true
    show(
      '数字到顶了',
      '<p>账户余额已经达到本游戏的数值上限 <b>' +
        fmt(CAP) +
        '</b>。再往上不会再涨，也不会出错。</p><p>你已经把这间作坊玩到头了。</p>' +
        button('later', '知道了'),
    )
  }
}
function render() {
  const s = state,
    r = rates(s)
  if (preview && s.unlocked.includes(preview)) preview = ''
  const old = s.awards.length
  const message = updateStory(s)
  if (message) headline = message
  else if (s.elapsed >= nextNews) {
    headline = repeatNews(s, headline)
    nextNews = s.elapsed + 12
  }
  if (s.awards.length > old && notice.hidden)
    notify('拿到奖状 · ' + awards[s.awards.at(-1)! - 1].name)
  text('news', headline)
  text('cash', money())
  text('speed', fmt(r.live))
  text('total', format(s.total.floor(), s.unit, 1))
  text('gain', '每次 +' + fmt(r.click) + ' 元')
  text(
    'lifetime',
    '生涯上架 ' +
      fmt(s.life.floor()) +
      ' 款' +
      (s.depth ? ' · 第 ' + s.depth + ' 层' : ''),
  )
  el('publish').classList.toggle('coin', bought('C1'))
  document.body.classList.toggle('reduce', s.reduce)
  el('reset').hidden = !bought('E03')
  el('center').hidden = narrow.matches && tab === 'shop'
  el('shop').hidden = narrow.matches && tab !== 'shop'
  document.querySelectorAll<HTMLElement>('[data-tab]').forEach((node) => {
    node.hidden = node.dataset.tab === 'depth' && !s.owned[6]
    node.classList.toggle('chosen', node.dataset.tab === tab)
  })
  el('room').hidden = tab !== 'room'
  el('other').hidden = tab === 'room'
  if (tab === 'room') room()
  if (tab === 'depth')
    html(
      'other',
      '<h2>套娃监控 · 第 ' +
        s.depth +
        ' 层</h2><p>每多一层，所有产量 ×' +
        (bought('R1') ? '1.85' : '1.5') +
        '</p>' +
        (bought('R4')
          ? '<p>祖传第一条指令：帮我做个能赚钱的游戏，不要有 bug。<br>默认美术：九块九特价绿怪物.png</p>'
          : '') +
        (s.depth < 64
          ? button('depth', '开下一层 · ' + fmt(layerPrice(s)) + ' 元')
          : '64 层已接通') +
        '<div class="nested">' +
        img('bg/room').repeat(Math.min(3, s.depth)) +
        '</div>',
    )
  if (tab === 'stats')
    html(
      'other',
      '<h2>常驻秒产 ' +
        fmt(r.base) +
        '</h2><p>本局手动上架 ' +
        s.clicks +
        ' 次 · 拆信 ' +
        s.opened +
        ' 封</p>' +
        lines
          .map((x, i) =>
            s.owned[i + 1]
              ? '<div class="entry">' +
                img('shop/' + x.id + '_small') +
                x.name +
                '　' +
                fmt(r.parts[i]) +
                ' 款/秒 · ' +
                ((r.parts[i] / r.base) * 100).toFixed(1) +
                '%</div>'
              : '',
          )
          .join('') +
        (bought('E03') ? button('reset', '换马甲重开') : ''),
    )
  if (tab === 'awards')
    html(
      'other',
      '<h2>已拿奖状 (' +
        s.awards.length +
        ')</h2>' +
        s.awards
          .map(
            (n) =>
              '<div class="entry">' +
              button('award:' + n, awards[n - 1].name) +
              ' ' +
              awards[n - 1].story +
              '</div>',
          )
          .join(''),
    )
  shopView()
  const red = s.mail === 'red'
  html(
    'mail',
    s.mail
      ? button(
          'mail',
          img('ui/mail_' + s.mail + '_0') +
            ' ' +
            (red ? '内层急件 · 45% 故障，55% 获益' : '平台来信 · 领取奖励') +
            ' ' +
            Math.ceil(s.expires - s.elapsed) +
            '秒',
        )
      : '',
  )
  html(
    'effects',
    Object.entries(s.active)
      .map(
        ([id, end]) =>
          '<div title="' +
          letters[id].effect +
          '">' +
          img('events/' + id) +
          ' ' +
          letters[id].name +
          ' ' +
          Math.ceil(end - s.elapsed) +
          '秒</div>',
      )
      .join(''),
  )
  milestones(s)
  const keys = Object.keys(s.active)
  const timed = performance.now() < glowUntil
  const bad = keys.some((k) => k.startsWith('R_F')) || (timed && glowKind === 'debuff')
  const good = keys.some((k) => !k.startsWith('R_F')) || (timed && glowKind === 'buff')
  fx.classList.toggle('debuff', bad)
  fx.classList.toggle('buff', good && !bad)
  // 最后 3 秒开始闪烁，提示效果快结束了
  const left = Math.min(
    ...keys.map((k) => s.active[k] - s.elapsed),
    timed ? (glowUntil - performance.now()) / 1000 : 99,
  )
  fx.classList.toggle('ending', (bad || good) && left < 3)
  tutorial.guidePlayer(s)
  if (dialog.open && modal && byId[modal]) {
    const q = quote(s, byId[modal], batch)
    el('details').querySelector('button')!.disabled = !q.k || q.cost.gt(s.bank)
  }
}
// 结局：五步，每一步靠玩家的一句内心吐槽往下点，最后才出现「继续游玩」和「重开」。
const minutes = () => Math.max(1, Math.round(state.elapsed / 60))
function ending(step = 0) {
  if (step === 0) flashEnding()
  locked = step < 4
  dialog.classList.toggle('locked', locked)
  const s = state
  const worlds = s.owned[10]
  const pages: [string, string, string][] = [
    [
      '版图',
      '<p>谁也没想到，这间出租屋会走到这一步。</p>' +
        '<p>一开始只有一个连点器，替你向免费聊天框发出第一句「再做一款差不多的」。后来小周来了，带着他那瓶两升的大水。绿怪物被染成红色，卖给了八十款不同的游戏。夸夸群每天替你的黑屏刷好评。睡眠头环让小周在梦里继续测试。外星天线收到了第一封回信，问的是木头椅子怎么坐上去。</p>' +
        '<p>现在，游戏商店里<b>每秒钟</b>冲进来 <b>' + fmt(rates(s).base) + '</b> 款新游戏。</p>' +
        '<p>它们来自 <b>' + s.depth + ' 层</b>套在一起的公司，每一层的老板都是 AI，每一层的收款码，都是你的。</p>' +
        '<p>机房里运转着 <b>' + worlds + ' 个</b>人造小宇宙。每个小宇宙里有无数个地球，每个地球上都有一间出租屋、一个人、一个橙色的按钮。</p>' +
        '<p>你累计上架了 <b>' + fmt(s.total) + '</b> 款游戏。</p>' +
        '<p>没有一款是你亲手做的。没有一款，有人认真玩过。</p>',
      '……这都是我干的？',
    ],
    [
      '未命名项目(1)',
      '<p>小周是在清理回收站的时候翻到它的。</p>' +
        '<p>42 KB，一个压缩包。创建时间：你开业的第一秒。就是你随手扔上架的那一款，定价六块八。</p>' +
        '<p>它的评价只有一条，来自 @退钱哥阿伟：「双击闪了一下黑框就没了，骗子退钱！！」</p>' +
        '<p>「这个，」小周说，「好像从来没人认真玩过。」</p>',
      '黑框一闪就没了，能有什么。',
    ],
    [
      '未命名项目(1)',
      '<p>他双击了。</p>' +
        '<p>黑框闪了一下。这一次，它没有消失。</p>' +
        '<p>窗口里只有一个橙色的按钮，和一行小字：<b>每上架一款，净赚 1 元。</b></p>' +
        '<p>窗口的标题栏上写着：<b>AI 游戏经理</b>。</p>',
      '（抬头看了一眼浏览器的标签页）',
    ],
    [
      '未命名项目(1)',
      '<p>小周把窗口转向你。</p>' +
        '<p>「这游戏定价六块八。九成的人几秒钟就退款了，」他说，「还有一个人，到现在都没找到退款按钮。」</p>' +
        '<p>他顿了一下。</p>' +
        '<p>「你找到了吗？」</p>',
      '申请退款',
    ],
  ]
  if (step < pages.length) {
    const [title, body, reply] = pages[step]
    show(
      title,
      body + '<div class="reply">' + button('end:' + (step + 1), reply) + '</div>',
    )
    return
  }
  show(
    '退款申请失败',
    '<div class="certificate">未找到退款入口</div>' +
      '<p>本游戏已为开发者净赚 <b>1 元</b>。</p>' +
      '<p>你在这里待了 <b>' + minutes() + '</b> 分钟，点了 <b>' + s.allClicks + '</b> 次。</p>' +
      '<p>小周把水杯推到你手边，什么也没说。</p>' +
      '<p class="choice">' +
      button('continue', '继续游玩') +
      '<small>数字还会涨。还有三项通关后的升级：买下差评区、给所有宇宙断网、给第六十四层盖章。</small></p>' +
      '<p class="choice">' +
      button('reset', '重开一把 · 轮回加成') +
      '<small>保留奖状和声望点，用声望兑换永久升级：开局自带连点器和小周、道歉模板、通宵值班脚本、熟门熟路。</small></p>',
  )
}
let locked = false
dialog.addEventListener('cancel', (e) => {
  if (locked) e.preventDefault()
})
function flashEnding() {
  fx.classList.remove('pop-gold', 'pop-red', 'pop-white')
  void fx.offsetWidth
  fx.classList.add('pop-white')
}
async function cardPanel() {
  const s = state
  show('战绩图', '<p>正在画图……</p>')
  try {
    const r = rates(s)
    const cv = await drawCard({
      total: fmt(s.total),
      perSecond: fmt(r.base),
      rate: r.base,
      minutes: minutes(),
      depth: s.depth,
      worlds: s.owned[10],
      owned: s.owned.slice(1).map((n) => n > 0),
      assetV: ASSET_V,
    })
    show(
      '战绩图',
      '<p><small>图片只在你的浏览器里生成，不会上传。长按或右键可以保存，也可以点下面的按钮下载。</small></p>' +
        '<img id="cardimg" class="cardimg" alt="战绩图" src="' + cv.toDataURL('image/png') + '">' +
        '<div class="reply">' + button('cardsave', '下载图片') + '</div>',
    )
  } catch {
    show('战绩图', '<p>图片生成失败，请刷新页面后再试。</p>')
  }
}
function records() {
  show(
    '上架记录',
    state.log.map((x) => '<p class="entry">' + safe(x) + '</p>').join('') ||
      '<p>点一下「直接上架」，发布第一款游戏。</p>',
  )
}
let cart: string[] = []
const cartCost = () => cart.reduce((sum, id) => sum + byId[id].price, 0)
function resetPanel() {
  const gain = bonus(state)
  const have = state.points + gain
  const left = have - cartCost()
  show(
    '换马甲重开',
    '<p>重开会<b>清空</b>本局的余额、设备和普通升级，<b>保留</b>奖状和声望，以及你买的永久升级。</p>' +
      '<p>每 1 点声望，永久让全公司产量 +20%。永久升级从<b>下一局开局</b>起生效。</p>' +
      '<p>这一局可以结算 <b>' + gain + '</b> 点声望，加上手里的 <b>' + state.points + '</b> 点，一共 <b>' + have + '</b> 点。选了 <b>' + cartCost() + '</b> 点，还剩 <b>' + left + '</b> 点。</p>' +
      '<p><small>点一下永久升级就是选中，再点一下取消。点最下面的按钮确认重开时才会真正花掉。</small></p>' +
      shop
        .filter((x) => x.id.startsWith('P'))
        .map((p) => {
          const owned = bought(p.id)
          const picked = cart.includes(p.id)
          return (
            '<div class="entry' + (picked ? ' picked' : '') + '">' +
            button(
              'perk:' + p.id,
              p.name + ' · ' + (owned ? '已拥有' : picked ? '已选 ✓ ' + p.price + ' 点' : p.price + ' 点'),
            ) +
            plain(p.effect) +
            '<p>' + p.story + '</p></div>'
          )
        })
        .join('') +
      button('restart', '确认注销并重新开业'),
  )
}
function action(name: string) {
  const [kind, id] = name.split(':')
  const s = state
  if (kind === 'begin' || kind === 'skip') {
    close()
    if (kind === 'begin') tutorial.begin()
    else tutorial.finish()
    return
  }
  if (kind === 'intro') tutorial.completed('intro')
  if (kind === 'headline') tutorial.completed('headline')
  if (kind === 'shopintro') tutorial.completed('shopintro')
  if (kind === 'sample' || kind === 'mail') tutorial.completed('mail')
  if (kind === 'buy') {
    const item = byId[id]
    if (!buy(s, item, batch)) {
      inspect(item)
      return
    }
    close()
    audio.play('buy')
    record(s, '买下了' + item.name + '。' + item.story)
    if (id === 'E03') ending()
  } else if (kind === 'depth') {
    if (!deepen(s)) notify('还差 ' + fmt(layerPrice(s).minus(s.bank)) + ' 元')
  } else if (kind === 'line') {
    show(
      byId[id].name,
      '<p>' +
        byId[id].story +
        '</p>常驻秒产 ' +
        fmt(rates(s).parts[+id.slice(1) - 1]),
    )
  } else if (kind === 'mail') {
    const e = openMail(s)
    if (e) {
      const bad = e.id.startsWith('R_F')
      audio.play(bad ? 'bad' : 'coin')
      screenFlash(bad ? 'red' : 'gold')
      // 一次性到账的信（没有持续状态）也让光晕留 5 秒，不然看起来只是闪一下
      if (!Object.keys(s.active).length || e.id === 'R_B1')
        glowUntil = performance.now() + 5000
      glowKind = bad ? 'debuff' : 'buff'
    }
    if (e)
      notify(
        e.name +
          ' · ' +
          (e.money ? '到账 ' + fmt(e.money) + ' 元' : e.effect) +
          '　' +
          e.story,
      )
  } else if (kind === 'ending') ending()
  else if (kind === 'rewatch') ending()
  else if (kind === 'end') ending(+id)
  else if (kind === 'continue') {
    s.continued = true
    close()
  } else if (kind === 'award') {
    const a = awards[+id - 1]
    show(a.name, '<div class="certificate">' + a.name + '</div>' + a.story)
  } else if (kind === 'reset') {
    cart = []
    resetPanel()
  }
  else if (kind === 'perk') {
    const p = byId[id]
    if (bought(id)) notify('已经拥有了')
    else if (cart.includes(id)) cart = cart.filter((x) => x !== id)
    else if (p.price > state.points + bonus(state) - cartCost())
      notify('声望点不够，还差 ' + (p.price - (state.points + bonus(state) - cartCost())) + ' 点')
    else cart.push(id)
    resetPanel()
  } else if (kind === 'restart') {
    restart(s, cart)
    cart = []
    close()
    notify(
      '换了新马甲，重新开业。' +
        (s.bought.filter((x) => x.startsWith('P')).length
          ? '永久升级已生效。'
          : '还没买永久升级，下次重开前记得花掉声望点。'),
    )
    headline = news[0].first
    tab = narrow.matches ? 'shop' : 'room'
    nextNews = 12
  } else if (kind === 'export') {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(s)], { type: 'application/json' }),
    )
    a.download = 'AI游戏经理.json'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  } else if (kind === 'unit') {
    s.unit =
      s.unit === '中文' ? 'English' : s.unit === 'English' ? '科学记数' : '中文'
    settings()
  } else if (kind === 'wipe1') {
    show(
      '清除存档？（第 1 次确认）',
      '<p>这会删掉本机浏览器里的<b>全部进度</b>和教程记录。</p><p>只是想重看教程，可以取消，在设置里另有办法。</p>' +
        button('wipeno', '取消') +
        button('wipe2', '继续'),
    )
  } else if (kind === 'wipe2') {
    show(
      '真的要清除吗？（第 2 次确认）',
      '<p>最后一次机会。清除后<b>无法恢复</b>，建议先在「存档」里导出一份。</p>' +
        button('wipeno', '取消，保留存档') +
        button('wipe', '确认清除'),
    )
  } else if (kind === 'wipeno') {
    settings()
  } else if (kind === 'wipe') {
    active = false
    suspended = true
    saves
      .wipe()
      .then(() => {
        localStorage.removeItem('ai-manager.tutorial')
        location.reload()
      })
      .catch(() => {
        active = true
        suspended = false
        notify('清除失败，请重试')
      })
  } else if (kind === 'depthok') {
    close()
    // 灰掉其他区域，只高亮「套娃监控」页签，点它才进入
    tutorial.spotlight(
      narrow.matches ? '#mobile [data-tab="depth"]' : '#tabs [data-tab="depth"]',
      '<b>点这里，进入「套娃监控」。</b>在里面可以花钱多开一层公司。',
    )
  } else if (kind === 'godepth') {
    tab = 'depth'
    close()
  } else if (kind === 'later') {
    close()
  } else if (kind === 'card') {
    void cardPanel()
  } else if (kind === 'cardsave') {
    const a = document.createElement('a')
    a.href = el('cardimg').getAttribute('src')!
    a.download = 'AI游戏经理-战绩.png'
    a.click()
  } else if (kind === 'records') {
    records()
  } else if (kind === 'legal') {
    show('免责声明', legalText)
  } else if (kind === 'sound') {
    audio.toggle()
    settings()
  } else if (kind === 'reduce') {
    s.reduce = !s.reduce
    settings()
  } else if (kind === 'write') {
    void persist()
    close()
  } else if (kind === 'take') {
    void start(true)
  } else if (kind === 'import' && pending) {
    state = pending
    pending = undefined
    state.saved = Date.now()
    tab = narrow.matches ? 'shop' : 'room'
    headline = news[state.seen.at(-1)!].first
    close()
  }
}
function settings() {
  show(
    '设置',
    button('unit', '数字单位 · ' + state.unit) +
      button('sound', audio.isMuted() ? '开启音效' : '关闭音效') +
      button('reduce', state.reduce ? '开启动画' : '减少动效') +
      button('card', '生成战绩图') +
      (bought('E03') ? button('rewatch', '重看结局') : '') +
      button('legal', '免责声明') +
      button('wipe1', '清除存档') +
      (bought('E03') ? button('reset', state.runs ? '声望商店 · 换马甲重开' : '换马甲重开') : '') +
      '<p>每上架一款赚一元。购物只花余额，已上架的款数会保留。</p>',
  )
}
let pending: Game | undefined
function savePanel() {
  show(
    '本机存档',
    '<p>进度保存在当前浏览器，每 5 秒自动保存。</p>' +
      button('write', '立即保存') +
      button('export', '导出存档') +
      '<p>从文件读档</p><input type="file" accept=".json">',
  )
  const input = el('details').querySelector('input')!
  input.onchange = async () => {
    try {
      const f = input.files?.[0]
      if (!f || f.size > 2e6) throw Error()
      pending = decode(await f.text())
      show(
        '替换当前存档？',
        '文件里有 ' +
          fmt(pending.total) +
          ' 款游戏。当前有 ' +
          fmt(state.total) +
          ' 款。' +
          button('import', '确认替换'),
      )
    } catch {
      show('无法读取', '请选择有效的游戏存档。')
    }
  }
}
function tick() {
  if (!active || suspended) return
  const now = performance.now()
  advance(state, (now - last) / 1000)
  last = now
}
document.addEventListener('click', (event) => {
  const node = (event.target as HTMLElement).closest('button')
  if (!node) return
  if (node.dataset.action === 'take') {
    void start(true)
    return
  }
  if (node.classList.contains('close')) {
    if (bought('E03')) state.continued = true
    return
  }
  if (!active) {
    if (node.id === 'status' || node.id === 'save') void start(true)
    return
  }
  tutorial.spotDone(node)
  tick()
  const d = node.dataset
  preview = ''
  if (d.tab) tab = d.tab
  else if (d.batch !== undefined) batch = +d.batch
  else if (d.item) {
    const item = byId[d.item]
    if (narrow.matches || matchMedia('(pointer:coarse)').matches) inspect(item)
    else action('buy:' + item.id)
  } else if (d.action) action(d.action)
  else
    switch (node.id) {
      case 'publish': {
        audio.play('click')
        const gain = publish(state)
        if (!state.reduce) {
          const f = document.createElement('span'),
            box = node.getBoundingClientRect()
          f.className = 'float'
          f.textContent = '+' + fmt(gain)
          f.style.left = (event.clientX || box.left + 60) + 'px'
          f.style.top = (event.clientY || box.top) + 'px'
          document.body.append(f)
          setTimeout(() => f.remove(), 750)
        }
        break
      }
      case 'teaser': {
        tutorial.completed('teaser')
        const item = skipTeaser(state)
        if (item && !state.unlocked.includes(item.id)) {
          preview = item.id
          notify(item.hint)
        }
        break
      }
      case 'book':
        show(
          '已购图鉴 · ' + state.bought.length,
          state.bought.map((id) => details(byId[id])).join('<hr>') ||
            '买下升级后，可以在这里重读介绍。',
        )
        break
      case 'wishLabel':
        show('我的愿望', el('wish').textContent || '')
        break
      case 'history':
        records()
        break
      case 'broadcast':
        // 点一下换一条，不开窗口
        headline = repeatNews(state, headline)
        nextNews = state.elapsed + 12
        text('news', headline)
        audio.play('ui')
        break
      case 'reset':
        resetPanel()
        break
      case 'settings':
        settings()
        break
      case 'save':
        savePanel()
        break
    }
  el('tip').hidden = true
  render()
  if (node.id !== 'publish' || state.clicks === 1) void persist()
})
document.addEventListener('keydown', (e) => {
  if (e.repeat && ['Enter', ' '].includes(e.key)) e.preventDefault()
})
document.addEventListener('pointermove', (e) => {
  const target = (e.target as HTMLElement).closest<HTMLElement>('[data-item]')
  const tip = el('tip')
  if (!target || narrow.matches || dialog.open) {
    tip.hidden = true
    return
  }
  html('tip', details(byId[target.dataset.item!]))
  tip.hidden = false
  tip.style.left = Math.max(6, e.clientX - tip.offsetWidth - 12) + 'px'
  tip.style.top =
    Math.max(5, Math.min(innerHeight - tip.offsetHeight - 6, e.clientY - 50)) +
    'px'
})
narrow.onchange = () => {
  tab = narrow.matches ? 'shop' : 'room'
  render()
}
function blocked() {
  active = false
  suspended = false
  text('status', '另一个标签页正在运行')
  show(
    '另一个标签页正在运行',
    '接管后会从最近保存的进度继续。' + button('take', '点击接管'),
  )
}
async function persist(release = false) {
  if (!active) return
  state.saved = Math.max(state.saved, Date.now())
  state.revision++
  try {
    if (!(await saves.write(state, release))) {
      blocked()
      return
    }
    text('status', '已自动保存')
  } catch {
    text('status', '保存失败，请导出存档')
    notify('保存失败，请打开存档面板导出进度')
  }
}
async function start(force = false) {
  try {
    const loaded = await saves.claim(force)
    if (!loaded) {
      blocked()
      return
    }
    close()
    state = loaded
    const report = offline(state, Date.now())
    active = true
    suspended = false
    last = performance.now()
    headline = news[state.seen.at(-1)!].first
    nextNews = state.elapsed + 12
    await persist()
    render()
    if (tutorial.shouldAsk(state))
      show('要不要过一遍新手教程？', '<p>约 1 分钟，讲清楚你在做什么、怎么赚钱、哪里值得看。</p>' + button('begin', '开始教程') + button('skip', '跳过教程'))
    else if (bought('E03') && !state.continued) ending()
    else if (report.seconds >= 60 && report.gain.gt(0))
      show(
        '离线工作报告',
        '<div class="report">离开 ' +
          Math.floor(report.seconds / 60) +
          ' 分钟<br>计入 ' +
          Math.floor(report.counted / 60) +
          ' 分钟<br>已到账 ' +
          fmt(report.gain) +
          ' 元</div>',
      )
  } catch {
    show(
      '存档读取失败',
      '请检查浏览器的本地储存权限，或关闭其他页面后重试。' +
        button('take', '重试'),
    )
  }
}
function pause(release = false) {
  if (!active || suspended) return
  tick()
  suspended = true
  void persist(release)
}
document.onvisibilitychange = () => {
  if (document.hidden) pause()
  else if (suspended) void start()
}
window.onpagehide = () => pause(true)
window.onpageshow = (e) => {
  if (e.persisted && suspended) void start()
}
validateContent()
connect()
  .then((db) => {
    const reload =
      (
        performance.getEntriesByType(
          'navigation',
        )[0] as PerformanceNavigationTiming
      )?.type === 'reload'
    const token =
      (reload && sessionStorage.getItem('writer')) ||
      Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-')
    sessionStorage.setItem('writer', token)
    saves = new Saves(db, token)
    return start()
  })
  .catch(() => show('无法打开本地存档', '请允许浏览器使用 IndexedDB 后刷新。'))
let hadMail = false
setInterval(() => {
  if (active && !suspended) {
    tick()
    frame++
    if (state.mail && !hadMail) audio.play('mail')
    hadMail = !!state.mail
    const envelope = el('mail').querySelector('img')
    if (envelope && state.mail && !state.reduce) envelope.src=asset('ui/mail_'+state.mail+'_'+(frame%4))
    render()
  }
}, 250)
setInterval(() => {
  if (active && !suspended) void persist()
}, 5000)
