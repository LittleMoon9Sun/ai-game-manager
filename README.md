# AI 游戏经理

> AI 游戏太多了？
> 那就再做一个，专做 AI 游戏的。

你对 AI 许了个愿：**「帮我做个能赚钱的游戏，不要有 bug。」**
它给你一个压缩包。你连解压都懒得，直接上架。

九个人秒退，第十个人没找到退款按钮。
**净赚一块钱。**

然后呢？手点酸了，装连点器。连点器卡住了，请小周。小周嫌累，拿两升大水瓶把回车键压死，你下班。
接着 AI 自己接管了公司，事情就再也拦不住了。

一款像素风搞笑放置小游戏，**半小时到一小时**能玩到结局。纯前端，单机，不充值，不联网，不收集任何数据。

*A tiny pixel idle game about shipping AI-generated junk. One click = one game. Pure front-end, offline, no purchases, no data collection.*

> 小周已下班，水瓶还在加班。

## 怎么玩

**最省事：** 去 [Releases](../../releases) 下载 `AI-Game-Manager.zip`，解压，双击里面的 `AI游戏经理.html`，用浏览器打开。不用装东西，不用联网。

第一次进去会问你要不要过新手教程。建议过，一分钟。

**想自己折腾：**

```bash
npm install
npm run dev      # 本地开发
npm test         # 跑测试
npm run release  # 生成单文件版 release/AI游戏经理.html（图片全内嵌）
```

## 存档去哪了

存在你**当前这个浏览器、当前这个文件路径**下，不上传，也不会同步。

- 换浏览器，或者把文件挪到别的文件夹再打开：看不到原来的进度。
- 清了浏览器的网站数据：存档就没了。
- 想换设备继续玩：游戏里点「存档」→「导出存档」，到新地方「从文件读档」。

手机上直接打开本地 html 文件，各家浏览器表现不一（微信、iOS 文件预览常常不跑脚本）。想在手机上玩，用电脑端或者自己部署到网站上更稳。

## 许可 / License

本仓库的内容按下表分别授权。

| 内容 | 位置 | 授权方式 |
| --- | --- | --- |
| 源代码 | `src/`（不含 `src/content/`）、`tests/`、`scripts/`、构建配置 | MIT 许可证，见 [LICENSE](LICENSE) |
| 美术图片（AI 辅助生成） | `public/assets/` | 保留所有权利 |
| 游戏文案、笑话与剧情 | `src/content/` | 保留所有权利 |
| 第三方依赖 | 见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) | 各自的许可证 |

对于「保留所有权利」的内容：允许在游戏中查看与游玩；未经许可，不得提取、再分发，或用于其他作品。

Source code is licensed under the MIT License. Artwork (AI-assisted) and in-game text are All Rights Reserved. See [LICENSE](LICENSE) for the exact scope.

## 来源说明

玩法灵感来自 Orteil 的《Cookie Clicker》以及放置类游戏这一类型。本项目没有使用该游戏的代码、文字或美术。游戏中的美术由 AI 辅助生成。

## 声明 / Disclaimer

这是一款虚构的单机讽刺小游戏。其中的人物、公司、平台和事件均为虚构，如有雷同纯属巧合，不针对任何真实的个人、企业或玩家群体。游戏中的「元」「款」均为虚拟数值，不能兑换真实财物；游戏不含充值与抽奖，不联网，不收集个人信息。

This is a fictional single-player satire. All people, companies, platforms and events are fictional. In-game currency has no real-world value. The game does not connect to the network and does not collect personal data.
