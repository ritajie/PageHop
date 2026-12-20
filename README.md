# PageHop · 路小跳

[![自动测试](https://github.com/ritajie/PageHop/actions/workflows/tests.yml/badge.svg?branch=main)](https://github.com/ritajie/PageHop/actions/workflows/tests.yml)
[![MIT](https://img.shields.io/badge/license-MIT-176c61)](LICENSE)

路小跳让网站图标长出手脚，从正文跳上标题。小虫也在字里行间溜达。趁它还没把字啃完，跳过去拍掉它！

**[在线试玩](https://pagehop.orange-flute-6729.chatgpt.site/) · [下载最新版](https://github.com/ritajie/PageHop/releases/latest/download/PageHop-Demo.zip) · [隐私政策](https://ritajie.github.io/PageHop/privacy.html)**

![练习场中的文字跳台和角色](outputs/store/gameplay-1280x800.jpg)

<details>
<summary>查看划水时间卡片</summary>

![单击路小跳显示计时和停止按钮](outputs/store/card-1280x800.jpg)

</details>

## 试玩与加载

[在线试玩](https://pagehop.orange-flute-6729.chatgpt.site/) 使用 Google 搜索 `test` 的静态示例，无需安装。提交搜索会在新标签页打开真实的 Google 结果。用方向键移动，连按两次空格跳到上一层。落水后按 R 复活。

要在普通网页上玩，请使用 Chrome 105 或更新版本。

1. [下载 PageHop-Demo.zip](https://github.com/ritajie/PageHop/releases/latest/download/PageHop-Demo.zip) 并解压到固定目录。
2. 打开 `chrome://extensions/`，启用「开发者模式」，点击「加载已解压的扩展程序」。
3. 选择解压后的 `PageHop` 文件夹。使用源码时选择 [outputs/PageHop](outputs/PageHop/)。
4. 刷新已打开的网页，点击工具栏里的路小跳图标。更新文件后请重新加载扩展并刷新网页。

## 操作

前台网页连续 60 秒没有键鼠操作时，路小跳会自动出现。也可点击工具栏图标立即开始、重置或复活。路小跳出现、重置或复活时，游戏会接管键盘焦点。重新点击输入框后，方向键等按键会交还给网页。Chrome 内部页面和其他受限页面无法运行。

七种小虫随机登场，每种的出现概率都是 1/7。靠近时，爬虫会掉头躲开，飞虫会拐弯绕走。爬虫在行尾大多会折返，偶尔掉到下一行。小虫选中一个字或图标后，会花约 30 秒把它吃完。

普通小虫一次出现一只。绿色母蚜每隔 18～24 秒准备产仔。如果正在进食，它会先吃完，再溜达一会儿才产仔。每次生下一只幼蚜后，母蚜会走两步再飞走。两边都走不开时，它会原地停 1 秒再起飞。幼蚜只会爬行和啃食，不会长大或繁殖。同屏最多 12 只。

当心橙色脑袋、黄条纹的放屁虫！正面连续冲刺会被它一次次喷气弹开，离得太近时它会立刻喷气。看到叹号就起跳躲避，绕到背后再拍它。

从任何方向碰到小虫都能把它拍翻。拍落或拖走小虫时，没吃完的字或图标立即恢复，已经吃完的会留下缺口。

路小跳落水后，小虫仍会继续活动、啃字。这时点击工具栏图标或按 R，路小跳会重新落到页面上，保留小虫、得分和缺口。路小跳在场时，按 R 或点击工具栏图标会重置本局并恢复文字。

| 操作 | 效果 |
| --- | --- |
| ← → 或 A D | 左右移动 |
| ↑、W 或空格 | 跳跃，空中再按一次可二段跳 |
| ↓ 或 S | 穿过脚下平台 |
| J | 向前发射像素弹，击落小虫或暂时隐藏文字 |
| P / R | 显示平台 / 重置或复活 |
| 拖动路小跳 | 调整位置，松手后恢复重力 |
| 拖动小虫 | 把小虫挪到别处，爬虫松手后落到文字或图标上，飞虫从新位置继续飞 |
| 单击路小跳或小虫 | 查看划水时间或停止游戏 |
| 单击卡片右上角的 × | 收起卡片，继续游戏 |
| 单击卡片左上角的 GitHub 图标 | 在新标签页打开项目仓库 |
| Esc | 先关闭卡片，没有卡片时退出游戏 |

手动启动后立即计时。路小跳因空闲自动出现时，会先用气泡说明来意，直到首次移动鼠标、点击、滚动或按键才开始计时。之后即使不再操作、打开卡片或切换标签页，时间也会继续累计。落水后暂停，复活后接着计时。重置保留累计时间，退出游戏后清零。

游戏和试玩页支持简体中文和英语。优先使用浏览器的界面语言和语言偏好，没有匹配时再使用浏览器提供的系统语言信息，仍无法匹配时显示中文。扩展名称、工具栏和选项页使用 Chrome 内置的语言选择机制。

## 自动启动

右键点击扩展图标，选择「选项」，取消勾选「空闲 60 秒后自动启动」。也可在扩展管理页的「PageHop · 路小跳」详情里打开扩展选项。

开关默认开启，仅在本机保存。关闭后立即停止各网页的空闲检测，正在玩的游戏不受影响。重新开启后从头计时。停止游戏会清除本次游戏状态并恢复文字。独立练习场不受扩展开关控制。

## 项目结构

保留原有的扩展目录，已加载的本地扩展无需重新选择路径。

| 路径 | 用途 |
| --- | --- |
| `outputs/PageHop/` | 可直接加载的扩展源码和图标 |
| `web/index.html` | 在线搜索结果示例，使用扩展目录中的脚本和图标 |
| `outputs/试玩.html` | 与扩展共用游戏代码的独立练习场 |
| `outputs/store/` | 商店文案、隐私政策、宣传素材和发布清单 |
| `tests/` | 覆盖跳跃、捉虫、拖拽、计时、文字恢复、自动启动和工具栏 |
| `scripts/package.py` | 校验清单、图标和包内文件，构建两种 ZIP |

`idle.js` 处理空闲计时。`worker.js` 响应工具栏点击并在当前标签页执行打包的 `game.js` 和 `start.js`。`game.js` 管理页面布局、输入、动画和退出清理。练习场、测试与商店材料均不进入商店上传包。

## 检查与打包

在仓库根目录使用 Node.js 18+、Python 3.9+ 和 Make，无需下载项目依赖。

```sh
make check
make package
```

- `outputs/PageHop-<版本>-store.zip` 用于 Chrome 应用商店，根目录直接是 manifest.json 和扩展文件。
- `outputs/PageHop-Demo.zip` 用于本地分发，包含扩展文件夹、练习场和安装说明。

版本取自 manifest.json。新增运行文件时同步更新打包白名单及测试。提交前阅读[发布清单](outputs/store/发布清单.md)和[隐私政策](outputs/store/privacy.html)。

## 自动化与发布

[GitHub Actions](.github/workflows/tests.yml) 在推送和拉取请求时运行 `make check`。推送至 `main` 且测试通过后，GitHub Pages 会更新试玩镜像和隐私政策。主试玩域名由 ChatGPT Sites 独立托管，修改网页或游戏后需将同一份 Pages 构建产物另行部署到 Sites。

发布新版本时，先更新 manifest.json 的版本和安装说明、发布清单，提交并推送到 main。然后在对应提交上执行以下命令。

```sh
tag="v$(node -p "require('./outputs/PageHop/manifest.json').version")"
git tag "$tag"
git push origin "$tag"
```

标签必须与扩展版本一致，例如 `v0.12.0`。测试和打包通过后，工作流创建 [GitHub Release](https://github.com/ritajie/PageHop/releases)，附带试玩包与商店包。Chrome 应用商店仍需手动提交。

## 许可

[MIT](LICENSE) · Copyright © 2026 Deer Lu (ritajie)
