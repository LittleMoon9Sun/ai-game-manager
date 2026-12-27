// 用 Web Audio 现场合成音效，不依赖音频文件。每种音效有最短间隔，避免连点时刷屏。
type Sound = 'click' | 'buy' | 'coin' | 'mail' | 'ui' | 'bad'

const key = 'ai-manager.mute'
const gap: Record<Sound, number> = {
  click: 90,
  buy: 120,
  coin: 120,
  mail: 400,
  ui: 120,
  bad: 400,
}
const last: Partial<Record<Sound, number>> = {}
let ctx: AudioContext | undefined
let muted = localStorage.getItem(key) === '1'

function context() {
  if (!ctx) {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext
    if (!Ctor) return undefined
    ctx = new Ctor()
  }
  if (ctx.state === 'suspended') void ctx.resume()
  return ctx
}

function tone(
  c: AudioContext,
  at: number,
  freq: number,
  length: number,
  volume: number,
  type: OscillatorType = 'square',
  slide = 0,
) {
  const osc = c.createOscillator()
  const gain = c.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, at)
  if (slide) osc.frequency.exponentialRampToValueAtTime(slide, at + length)
  gain.gain.setValueAtTime(volume, at)
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length)
  osc.connect(gain).connect(c.destination)
  osc.start(at)
  osc.stop(at + length + 0.02)
}

export function play(name: Sound) {
  if (muted) return
  const now = performance.now()
  if (now - (last[name] ?? -1e9) < gap[name]) return
  last[name] = now
  const c = context()
  if (!c) return
  const t = c.currentTime
  if (name === 'click') tone(c, t, 520, 0.06, 0.16, 'square', 300)
  else if (name === 'bad') {
    tone(c, t, 220, 0.18, 0.16, 'sawtooth', 110)
    tone(c, t + 0.16, 160, 0.22, 0.16, 'sawtooth', 80)
  } else if (name === 'ui') tone(c, t, 380, 0.05, 0.12, 'triangle')
  else if (name === 'buy') {
    tone(c, t, 440, 0.08, 0.18)
    tone(c, t + 0.07, 660, 0.12, 0.18)
  } else if (name === 'coin') {
    tone(c, t, 880, 0.07, 0.15)
    tone(c, t + 0.06, 1320, 0.16, 0.15)
  } else {
    tone(c, t, 660, 0.1, 0.16, 'triangle')
    tone(c, t + 0.12, 880, 0.14, 0.16, 'triangle')
  }
}

export const isMuted = () => muted
export function toggle() {
  muted = !muted
  localStorage.setItem(key, muted ? '1' : '0')
  if (!muted) play('ui')
}

// 浏览器要求先有用户操作才能出声，第一次点击时提前创建并唤醒。
window.addEventListener('pointerdown', () => void context(), { once: true })
