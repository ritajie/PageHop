# PageHop · 路小跳

[![自动测试](https://github.com/ritajie/PageHop/actions/workflows/tests.yml/badge.svg?branch=main)](https://github.com/ritajie/PageHop/actions/workflows/tests.yml)
[![MIT](https://img.shields.io/badge/license-MIT-176c61)](LICENSE)

路小跳让网站图标长出手脚，从正文跳上标题。小虫也在字里行间溜达。趁它还没把字啃完，跳过去拍掉它！

**[在线试玩](https://pagehop.orange-flute-6729.chatgpt.site/) · [下载最新版](https://github.com/ritajie/PageHop/releases/latest/download/PageHop-Demo.zip) · [隐私政策](https://ritajie.github.io/PageHop/privacy.html)**

![练习场中的文字跳台和角色](outputs/store/gameplay-1280x800.jpg)

<details>
<summary>查看暂停卡片</summary>

![单击路小跳暂停游戏并显示停止按钮](outputs/store/card-1280x800.jpg)

</details>

## 试玩与加载

[在线试玩](https://pagehop.orange-flute-6729.chatgpt.site/) 使用 Google 搜索 `test` 的静态示例，无需安装。提交搜索会在新标签页打开真实的 Google 结果。用方向键移动，连按两次空格跳到上一层。落水后按 R 复活。

要在普通网页上玩，请使用 Chrome 105 或更新版本。

1. [下载 PageHop-Demo.zip](https://github.com/ritajie/PageHop/releases/latest/download/PageHop-Demo.zip) 并解压到固定目录。
2. 打开 `chrome://extensions/`，启用「开发者模式」，点击「加载已解压的扩展程序」。
3. 选择解压后的 `PageHop` 文件夹。使用源码时选择 [outputs/PageHop](outputs/PageHop/)。
4. 刷新已打开的网页，点击工具栏里的路小跳图标。更新文件后请重新加载扩展并刷新网页。

## 操作

点击工具栏图标即可开始、重置或复活。路小跳出现、重置或复活时，游戏会接管键盘焦点。重新点击输入框后，方向键等按键会交还给网页。Chrome 内部页面和其他受限页面无法运行。

开局出现一只小虫，之后每过 60 秒新增一只，八种小虫等概率登场。清空所有小虫后会很快补上一只，下一只在 60 秒后出现。幼蚜也计入同屏 20 只的上限，满员时跳过本次刷新。

靠近时，爬虫通常会掉头躲开，飞虫会拐弯绕走。沿文字爬行的小虫走到行尾时大多会折返。偶尔从边缘跳出时，母蚜会展翅起飞，幼蚜和其他爬虫会往下落。小虫吃完一个字或图标需要约 30 秒。同一个字或图标一次只能由一只小虫啃食，蚂蚁搬走的字也不会被其他小虫吃掉。

蚂蚁找到可以搬走的字时，有 50% 的概率花 3 秒把它背起来。跳到字上，就能跟着蚂蚁的脚步上下晃动，搭一段顺风车。走约 5 秒后，蚂蚁会慢下来，把字轻轻放在身旁，再转身离开。中途击落或拖走蚂蚁，字会直接掉下去。字落地后会成为本局的永久平台，不会随时间回到原处。

绿色母蚜每隔 18～24 秒准备产仔。如果正在进食，它会先吃完，再溜达一会儿才产仔。每次生下一只幼蚜后，母蚜会走两步再飞走。两边都走不开时，它会原地停 1 秒再起飞。幼蚜只会爬行和啃食，不会长大或繁殖。

当心橙色脑袋、黄条纹的放屁虫！正面连续冲刺会被它一次次喷气弹开，离得太近时它会立刻喷气。看到叹号就起跳躲避，绕到背后再拍它。

红黑条纹的胡蜂（马蜂）一看到路小跳进入正面 350 像素内，就会悬停瞄准。即使正在吃东西，它也会立刻松口起飞。红色叹号出现 0.8 秒后，它会射出第一根毒针，冲进 60 像素内会让它提前出针。

胡蜂每隔约 0.4 秒射一针，连射 5 针后飞走，冷却 3 秒。冷却结束时，如果路小跳仍在 350 像素内，它就会折返瞄准，再来一轮。否则它会继续巡飞，只留意前方。

毒针沿浅弧线飞行，命中会把路小跳弹开。想靠近胡蜂，趁它进食时从背后接近，或跳过它绕到另一侧。子弹和毒针会互相穿过。

从任何方向碰到小虫都能把它拍翻。拍落或拖走小虫时，没吃完的字或图标立即恢复，已经吃完的会留下缺口。

路小跳落水后，小虫仍会继续活动、啃字。这时点击工具栏图标或按 R，路小跳会重新落到页面上，保留小虫、得分和缺口。路小跳在场时，按 R 或点击工具栏图标会重置本局并恢复文字。

| 操作 | 效果 |
| --- | --- |
| ← → 或 A D | 左右移动 |
| ↑、W 或空格 | 跳跃，空中再按一次可二段跳 |
| ↓ 或 S | 穿过脚下平台 |
| ⌥ Option（其他键盘用 Alt） | 向前发射像素弹，按住连发，可击落小虫或暂时隐藏文字 |
| P / R | 显示平台 / 重置或复活 |
| 拖动路小跳 | 调整位置，松手后恢复重力 |
| 拖动小虫 | 把小虫挪到别处，爬虫松手后落到文字或图标上，飞虫从新位置继续飞 |
| 单击路小跳或小虫 | 暂停游戏，打开卡片后可选择「停止游戏」退出 |
| 单击卡片右上角的 × | 收起卡片，继续游戏 |
| 单击卡片右上角的 GitHub 图标 | 在新标签页打开项目仓库 |
| Esc | 先关闭卡片，没有卡片时退出游戏 |

退出游戏后，页面文字和图标会恢复。

单跳高度固定为 72 像素，所有网页一致。在最高点再跳一次，最多能升高约 144 像素。

游戏和试玩页支持简体中文和英语。优先使用浏览器的界面语言和语言偏好，没有匹配时再使用浏览器提供的系统语言信息，仍无法匹配时显示中文。扩展名称和工具栏使用浏览器内置的语言选择机制。

## 项目结构

保留原有的扩展目录，已加载的本地扩展无需重新选择路径。

| 路径 | 用途 |
| --- | --- |
| `outputs/PageHop/` | 可直接加载的扩展源码和图标 |
| `web/index.html` | 在线搜索结果示例，使用扩展目录中的脚本和图标 |
| `outputs/试玩.html` | 与扩展共用游戏代码的独立练习场 |
| `outputs/store/` | 商店文案、隐私政策、宣传素材和发布清单 |
| `outputs/stores/<版本>/` | 五家商店的上传文件，按版本生成，不纳入 Git |
| `tests/` | 覆盖跳跃、捉虫、拖拽、暂停与继续、文字恢复和工具栏启动 |
| `scripts/package.py` | 从同一份源码生成各商店清单、扩展包和试玩包 |

`worker.js` 响应工具栏点击并在当前标签页执行打包的 `game.js` 和 `start.js`。`game.js` 管理页面布局、输入、动画和退出清理。练习场和测试不会进入商店包。只有 360 的外层 ZIP 包含商店说明和图片。

## 检查与打包

在仓库根目录使用 Node.js 18+、Python 3.9+、OpenSSL 和 Make，无需下载项目依赖。

```sh
make check
make package
```

`make check` 包含未启用状态的回归测试：后台初始化只能注册工具栏点击监听，不能启动定时器、注册页面或标签页监听、自动注入脚本、建立连接或发起网络请求；加载游戏定义也不能提前创建界面、观察器或动画。测试同时覆盖 `chrome` / `browser` API 和 Promise 延迟执行，并用故意引入错误的样例验证拦截能力。GitHub Actions 会在推送和拉取请求时运行这些检查。

这些单元测试守住按需启动的行为约束，不代表对实际 CPU 或内存数值的保证。浏览器版本、设备或架构发生较大变化时，仍需做真实浏览器的性能对照测试。

在已配置 360 签名的 Mac 上执行 `make stores`，即可生成五家商店的全部上传包。详情见[五家商店的发布清单](outputs/store/发布清单.md)。

- `outputs/stores/<版本>/` 包含 Chrome 和 Edge 共用的 ZIP、Firefox 专用 ZIP、Safari 在线转换包，以及仅由 `make stores` 生成的 360 材料包。
- `outputs/PageHop-<版本>-store.zip` 保留原发布路径，内容与 Chrome 和 Edge 共用包相同。
- `outputs/PageHop-Demo.zip` 用于本地分发，包含扩展文件夹、练习场和安装说明。

版本取自 manifest.json。新增运行文件时同步更新打包白名单及测试。提交前阅读[发布清单](outputs/store/发布清单.md)和[隐私政策](outputs/store/privacy.html)。

## 自动化与发布

[GitHub Actions](.github/workflows/tests.yml) 在推送和拉取请求时运行 `make check`。推送至 `main` 且测试通过后，GitHub Pages 会更新试玩镜像和隐私政策。主试玩域名由 ChatGPT Sites 独立托管，修改网页或游戏后需将同一份 Pages 构建产物另行部署到 Sites。

发布新版本时，先更新 manifest.json 的版本和安装说明，提交并推送到 main。然后在对应提交上执行以下命令。

```sh
tag="v$(node -p "require('./outputs/PageHop/manifest.json').version")"
git tag "$tag"
git push origin "$tag"
```

标签必须与扩展版本一致，例如 `v0.12.0`。测试和打包通过后，工作流创建 [GitHub Release](https://github.com/ritajie/PageHop/releases)，附带试玩包与 Chrome、Edge 共用包。五家商店分别手动提交。

## 许可

[MIT](LICENSE) · Copyright © 2026 Deer Lu (ritajie)
