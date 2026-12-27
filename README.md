# AI 游戏经理 / AI Game Manager

一款像素风的搞笑放置小游戏：你对着 AI 许了个愿，把半成品直接上架卖钱，然后事情越来越离谱。单局约 30～60 分钟。纯前端、单机、无充值、不联网，进度只保存在你自己的浏览器里。

A small pixel-style incremental (idle) game about shipping AI-generated junk games. Pure front-end, single-player, offline, no purchases. Progress is stored only in your own browser.

## 怎么玩 / How to play

- 下载 Releases 里的 `AI游戏经理.zip`，解压后用浏览器双击 `AI游戏经理.html`。
- 或者自己构建：

```bash
npm install
npm run dev      # 本地开发
npm test         # 测试
npm run release  # 生成 release/AI游戏经理.html（单文件，内嵌全部图片）
```

存档在「当前浏览器 + 当前文件路径」下，换浏览器或挪动文件会看不到进度。想迁移请用游戏里的「导出存档 / 从文件读档」。

## 许可 / License

- **源代码**：MIT，见 [LICENSE](LICENSE)。
- **美术图片**（`public/assets/`，AI 辅助生成）和**游戏文案**（`src/content/`）：**保留所有权利**，可以游玩，但未经许可不得提取、再分发或用于其他作品。
- 第三方依赖的许可声明见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。

玩法灵感来自 Orteil 的《Cookie Clicker》以及放置类游戏这一类型，没有使用其任何代码、文字或美术。

## 声明 / Disclaimer

这是一款虚构的单机讽刺小游戏。其中的人物、公司、平台、事件均为虚构，如有雷同纯属巧合，不针对任何真实个人、企业或玩家群体。游戏里的「元」「款」都是虚拟数值，不能兑换真实财物。

This is a fictional single-player satire. All people, companies, platforms and events are fictional. In-game currency has no real-world value.