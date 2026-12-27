// 把 dist/ 打成一个单文件 HTML：代码、样式、全部图片都内嵌，双击就能玩。
// 用法：npm run build 之后运行 node scripts/make-offline.mjs
// 输出：release/AI游戏经理.html
import { readFileSync, writeFileSync, mkdirSync, readdirSync, statSync } from 'node:fs'
import { join, extname } from 'node:path'
import { fileURLToPath } from 'node:url'

const dist = fileURLToPath(new URL('../dist/', import.meta.url))
const out = fileURLToPath(new URL('../release/', import.meta.url))

function walk(dir) {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n)
    return statSync(p).isDirectory() ? walk(p) : [p]
  })
}

// 1 所有 PNG 转成 data: 地址，键是页面里用到的路径（/assets/...png）
const pngs = {}
for (const f of walk(join(dist, 'assets'))) {
  if (extname(f) !== '.png') continue
  const rel = '/' + f.slice(dist.length).replaceAll('\\', '/')
  pngs[rel] = 'data:image/png;base64,' + readFileSync(f).toString('base64')
}

let html = readFileSync(join(dist, 'index.html'), 'utf8')
const jsName = html.match(/src="\/assets\/(index-[^"]+\.js)"/)[1]
const cssName = html.match(/href="\/assets\/(index-[^"]+\.css)"/)[1]
let js = readFileSync(join(dist, 'assets', jsName), 'utf8')
let css = readFileSync(join(dist, 'assets', cssName), 'utf8')

// 2 CSS：url(/assets/xxx.png?v=3) 直接换成 data:
css = css.replace(/url\((['"]?)(\/assets\/[^)'"?]+\.png)(\?v=\d+)?\1\)/g, (m, q, p) => {
  if (!pngs[p]) throw new Error('CSS 引用了不存在的图片 ' + p)
  return 'url(' + pngs[p] + ')'
})

// 3 JS：运行时拼出来的路径，统一走一个查表函数。
//   构建后的 JS 里有 "/assets/"+e+".png?v="+Ei 这种写法，改成查表。
const table = 'window.__ASSETS__=' + JSON.stringify(pngs) + ';'
const before = js
js = js.replace(/"\/assets\/"\+(\w+)\+"\.png\?v="\+(\w+)/g, '(window.__ASSETS__["/assets/"+$1+".png"])')
// 战绩图的 load('/assets/..png'+v) 写法：`"/assets/bg/room.png"+t` 和 `/assets/lines/L${K}/0.png${t}`
js = js.replace(/"(\/assets\/[^"]+\.png)"\+(\w+)/g, '(window.__ASSETS__["$1"])')
js = js.replace(/`(\/assets\/[^`]*?)\.png\$\{(\w+)\}`/g, '(window.__ASSETS__[`$1.png`])')
// 页面里直接写死的 <img src="/assets/...png">
js = js.replace(/src="(\/assets\/[^"?]+\.png)"/g, (m, p) => {
  if (!pngs[p]) throw new Error('JS 引用了不存在的图片 ' + p)
  return 'src="' + pngs[p] + '"'
})
if (js === before) throw new Error('JS 没有被改写，构建产物的写法可能变了')

// 4 index.html：去掉外链，内嵌样式和脚本；图标和页面里写死的图片也内嵌
html = html
  .replace(/<link rel="icon"[^>]*>/, '<link rel="icon" href="' + pngs['/assets/shop/L1.png'] + '" />')
  .replace(/<link rel="stylesheet"[^>]*>/, '<style>' + css + '</style>')
  .replace(/<script type="module"[^>]*><\/script>/, '')
  .replace(/src="(\/assets\/[^"?]+\.png)(\?v=\d+)?"/g, (m, p) => 'src="' + pngs[p] + '"')
// 脚本放在 body 末尾，且不用 type=module，这样 file:// 下不会触发跨域限制
const safeJs = js.replaceAll('</script', '<\\/script')
html = html.replace('</body>', '<script>' + table + '</script>\n<script type="module">' + safeJs + '</script>\n</body>')

const notice = `<!--
AI Game Manager / AI 游戏经理

Source code: MIT License. Artwork (AI-assisted) and in-game text: All rights reserved.
源代码为 MIT 许可；美术图片（AI 辅助生成）与游戏文案保留所有权利。

This file bundles decimal.js:

The MIT Licence.

Copyright (c) 2025 Michael Mclaughlin

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
-->
`
html = html.replace('<!doctype html>', '<!doctype html>\n' + notice)
if (!html.includes('Michael Mclaughlin')) throw new Error('没有写入 decimal.js 版权声明')
mkdirSync(out, { recursive: true })
writeFileSync(join(out, 'AI游戏经理.html'), html)
console.log('已生成 release/AI游戏经理.html', (html.length / 1048576).toFixed(2), 'MB，内嵌图片', Object.keys(pngs).length, '张')
