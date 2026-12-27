import Decimal from 'decimal.js'
Decimal.set({ precision: 24, toExpPos: 18 })
export const amount = (n: Decimal.Value) => new Decimal(n)
export type Unit = '中文' | 'English' | '科学记数'
const cn =
  '个 万 亿 兆 京 垓 秭 穰 沟 涧 正 载 极 恒河沙 阿僧祇 那由他 不可思议 无量大数'.split(
    ' ',
  )
const en =
  'one K M B T Qa Qi Sx Sp Oc No Dc UDc DDc TDc QaDc QiDc SxDc SpDc OcDc NoDc Vg'.split(
    ' ',
  )
export function format(
  n: Decimal.Value,
  unit: Unit = '中文',
  round: Decimal.Rounding = Decimal.ROUND_HALF_UP,
) {
  const x = amount(n).toSD(4, round)
  if (x.isZero()) return '0'
  const step = unit === '中文' ? 4 : 3
  const index = Math.floor(x.e / step)
  const table = unit === '中文' ? cn : en
  if (unit === '科学记数' || index >= table.length || x.e < -3)
    return x.toExponential().replace('+', '')
  if (index < 1) return x.toString()
  return x.div('1e' + index * step).toString() + ' ' + table[index]
}
