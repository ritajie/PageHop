# PageHop 独立浏览器回归

在仓库根目录执行。**默认回归仅在本机运行无窗口浏览器。拖放与真实菜单、工具栏点击留给独立云端桌面。** 云端未连接时保留受阻记录，不接管本机鼠标，也不要求人工拖放。日常网页检查仍用内置浏览器。扩展回归可以启动独立测试浏览器，或为 Chrome、Edge、Firefox 新建临时配置。测试页只含虚构文字、表单和链接，不加载游戏代码。脚本不会连接正在使用的浏览器，结束时删除本次创建的临时配置。

## 选命令

| 需要验证 | 命令 | 结果 |
| --- | --- | --- |
| 首次准备或驱动缺失 | `make regression-setup` | 将固定版本 Playwright Core 放在 `work/regression-tools/`，不改产品依赖 |
| 工作区、本地安装包、离线和升级 | `make regression` | 自动检查、打包、无窗口 Chrome、Edge、Firefox、解压加载、重启验证和本轮清单 |
| 独立 Linux 云电脑上验证原生安装 | `make regression-cloud` | 在专用虚拟屏幕内运行 Chrome 和 Edge。不会从本机发起远程任务 |
| 再加正式站下载与 PostHog | `make regression-live` | 已包含 `make regression` 的本地检查。云端桌面单独运行。会产生真实统计，执行前核对部署与本地构建一致 |
| 独立 Chrome for Testing | `PAGEHOP_BROWSERS=chromium make regression` | 只跑独立 Chromium 内核，不计为 Chrome 或 Edge 商店安装 |
| 仅指定某些浏览器 | `PAGEHOP_BROWSERS=chrome,firefox make regression` | 可选 chrome、msedge、firefox、chromium。线上统计只用列表里第一个 Chromium 内核浏览器，Chrome 和 Edge 各自核对正式下载和升级 |
| 升级包自检 | `PYTHONPATH=. python3 tests/regression_old.py` | 从本地 Git 重建旧版，检查版本、目录和固定 ID |

脚本打印 `work/regression/<本轮>/checklist.md`。每个任务有独立日志和 JSON，截图与清单同目录。任务失败会使回归命令失败。缺少浏览器等条件标受阻，其他任务继续。需要把受阻或未核对也算作非零退出时设置 `PAGEHOP_STRICT=1`。即使命令成功，仍要看每项结果并补完 [九层清单](regression.md)。

## 环境准备

- 本机运行 `make regression` 和 `make regression-live` 不会启动 Swift 辅助程序，也不需要 macOS 辅助功能权限。即使旧环境里仍有 `PAGEHOP_NATIVE_DRAG=1`，普通回归也不会切换到前台。严格模式会对缺少云端实测的拖放行返回非零状态。
- 需要 Node.js 18+、npm、Python 3.9+、Make、OpenSSL 和完整 Git 历史。Chrome 和 Edge 使用系统中已安装的近期稳定版。若缺少 Extensions 调试命令，更新独立测试浏览器再测。浏览器调试只用当前子进程的私有管道。
- Chrome for Testing 单独安装可用 `node work/regression-tools/node_modules/playwright-core/cli.js install chromium`。在本机与云端都可用。不要用浏览器的无扩展 shell 代替完整内核。
- Firefox 需要 140+。脚本依次查找 `PAGEHOP_FIREFOX` 指定的可执行文件、`work/firefox-browser/Firefox.app/Contents/MacOS/firefox`、系统 Firefox 和 PATH。可使用 Mozilla 官方安装包，核对下载校验值和应用签名后解压，或直接指定已有 Firefox 可执行文件。面板点击依赖 Firefox 内置 Marionette，仅测试进程允许访问浏览器界面并仅通过回环地址连接。
- 本地用例不需要访问正式站。Chrome 和 Edge 在各自进程中限制联网并拦截版本和统计请求。Firefox 使用本机拒绝代理。断网检查只改变测试上下文，不改变系统网络、代理或 VPN。
- 完整运行默认等待输入框空闲 61 秒。开发调试可设 `PAGEHOP_IDLE_SECONDS=0 PAGEHOP_FIREFOX_IDLE=0`，此时不能勾选 G01。

## 结果分别怎么判

| 证据 | 实际覆盖 | 仍需另测的路径 |
| --- | --- | --- |
| `chrome.json`、`msedge.json` | 解压真实包、检查启用状态与 ID、由浏览器触发扩展动作。验证空闲、普通页注入、重置、跳跃、复活、输入、切语言、双标签、受限页、退出、卸载 | ZIP 路径的原生按钮另见 install.json。商店授权弹窗未覆盖 |
| `install.json` | 本机负责无窗口解压加载。独立桌面另用新配置将 ZIP、解压目录分别拖到管理页，并单测解压加载。ZIP 路径在刷新后的原标签按菜单按钮，新标签按固定图标。每条路径都要重启、再次启动游戏、停用、启用及卸载 | 系统选择文件夹对话框、商店分发。逐条读结果，不能合并为一次安装 |
| `*-delivery.json` | 正式站识别 Chrome 和 Edge，核对未装、解压帮助、下载文件和 SHA-256。使用真实官网和版本文件，核对旧版两个更新链接、停用后切回、安装刚下载的同 ID 新版及清除提示。统计请求在本地拦截 | 独立执行时用下文的 --delivery。商店自动升级不在此列 |
| `firefox.json` | Firefox 临时加载、点击扩展面板、输入与退出、拒绝外网时启动、无可选数据授权时未观察到上报、重启后临时版消失 | 签名商店版、Firefox 实际授权后联网 |
| `*-offline*.png` 和浏览器 JSON | 从 Install 套装解压，用浏览器自身离线状态直接打开 file:// 练习场，检查跳跃、语言、退出、重新开始 | 物理断网、特定地区的运营商网络 |
| `*-old-water.png`、`*-old-guide.png` | 从 Git 提交 `dc7aaa5` 重建 0.12.4，实际安装后检查卡片和落水更新提示、首页消息。用同一目录、同一 ID 加载工作区版本，核对版本、语言和提示清除 | 历史发布原包。本地回归用当前构建的首页与版本响应，正式站另跑 delivery，扩展通信都是真实调用 |
| 商店 ZIP 用例 | 用本地商店构建验证 #store、无手动版本和统计请求、卸载重装 | 商店实际商品、分发、审核和自动升级 |
| `*-live.json` | 在正式站走完教程、下载、校验 SHA-256、启动试玩，再在空白配置加载刚下载的扩展并在普通页启动。只在包与本次构建一致时安装 | HTTP 回执和后台入库分开判断 |

无界面用例在 Chrome 和 Edge 调用浏览器的 `Extensions.triggerAction`，浏览器给当前标签授予 activeTab，扩展自己的 worker 负责注入。没有模拟 worker 或直接调用游戏启动函数。只用开发接口加载的扩展可能随进程退出消失，所以持久化测试单独走管理页的重新加载按钮。

## 无人操作的原生拖放与工具栏

### 独立 Linux 云端桌面

在云端机器的项目目录里运行，建议 Ubuntu 24.04 x86_64，具备 Node.js、Python、Make、Chrome 和 Edge 正式版。项目内的 GitHub Actions 工作流包含依赖安装命令。这里的 `make regression-cloud` 仅负责在当前 Linux 执行机内建一个临时桌面，无法在 Mac 上启动远程机器。

```sh
make regression-setup
make regression-cloud
```

- 使用 Xvfb 创建独立虚拟屏幕，在私有 D-Bus 会话中启动测试浏览器。Xvfb 不监听 TCP。仅用临时浏览器进程的 ID、配置目录与显示器定位窗口。未通过隔离检查时终止，不切换到其他桌面。
- [文件拖放](../scripts/regression_xdnd.py)通过 X11 的 Xdnd 协议交付真实文件路径。[工具栏操作](../scripts/regression_toolbar.py)通过 Linux 辅助功能接口按下菜单和固定按钮。每个浏览器分别测试 ZIP、解压目录拖放和解压加载，合计 6 条。真实 Linux 浏览器首次运行时仍需核验窗口位置、菜单名称与权限。
- 在 `work/regression/desktop-*/install.json` 中确认 `desktop` 为 Xvfb、6 条结果均通过。拖放行应含 Xdnd、可信 drop、正确 ID 和版本。ZIP 路径应分别从扩展菜单和固定图标启动。还要确认退出、重启后再次开局、停用、启用、卸载和截图。只有系统拖放成功提示不算安装成功。
- 对照本地检查日志的 PageHop.zip SHA-256 和云端 `archiveSha256`，另核对工作流提交。只有同一待测版本且包相符，才可把云端证据补进本轮清单。未执行的行保留受阻。Linux 的结果只证明该环境的行为。

### macOS 原生实现的保留范围

已验证的 [Swift 辅助程序](../scripts/regression_drag.swift) 保留给专用测试 Mac。常规命令无法启用该程序。只有用户明确指定某台 Mac 的前台桌面可以使用时，才可单独向 `scripts/regression_install.cjs` 传入输出目录和 `--mac-desktop` 参数。它会占用鼠标，不能作为云端受阻时的自动替代。

Swift 6 和 AppKit 通过文件 URL 启动系统拖放。目标位置在管理页上方内容区，Edge 下方空白可能只收到 dragenter。先确认测试进程、指针及可信文件 dragover，再松手。未确认悬停且没有提交安装时最多重试一次。ZIP 路径使用 macOS 辅助功能按下原生菜单和固定按钮。整个过程使用新的临时配置。

**为什么不能用网页事件模拟拖放？** [Chromium 安装器](https://github.com/chromium/chromium/blob/main/chrome/browser/extensions/api/developer_private/developer_private_functions.cc#L1067-L1141) 要从[系统拖放会话](https://github.com/chromium/chromium/blob/main/content/browser/web_contents/web_contents_view_mac.mm#L371-L373)取文件路径。[调试协议的拖放事件](https://github.com/chromium/chromium/blob/main/content/browser/devtools/protocol/input_handler.cc#L1587-L1650)会让页面收到事件，但在本机 Chrome 返回 `No dragged path`，Edge 没有注册。这发生在安装 ZIP 之前。改用 [AppKit 原生拖放](https://developer.apple.com/documentation/appkit/nsdraggingsession) 后两款浏览器都能接收文件。

## 单独核对正式下载与升级

```sh
RUN=$(mktemp -d work/regression/delivery-XXXXXXXX)
node scripts/regression_browser.cjs "$RUN" chrome --delivery
node scripts/regression_browser.cjs "$RUN" msedge --delivery
```

本项只允许官网目录下的 GET、本机测试页和本地拦截的统计请求。旧包来自 Git，最新包直接下载并先比对哈希。测试停用状态时关闭 Playwright 对官网标签强制保持焦点的设置，否则切回时浏览器不会触发可见性变化。升级驱动时核对主会话接口和页面真实的隐藏、显示状态。不要手工派发事件来代替切换标签。

## 用 PostHog 核对 N04

正常线上回归会产生 12 条业务事件，首页访问、下载和试玩点击各一次，试玩访问一次，试玩与手动扩展各一次启动、重开、复活、结束。记录测试时段，不把这些事件当作自然流量。浏览器切页会使回执不完整，重试可沿用同一 UUID。用本轮请求编号核对，不能用当天总数代替。

1. 先看 `events.json` 和 `*-live.json`。前者只保留事件编号、临时编号、事件名、渠道和可选版本，不保存令牌、整份请求、正文或输入。核对发出数量、响应和拒绝状态。
2. 在 Codex 中使用已连接的 PostHog。确认项目与 PageHop 的现有配置相符，在该项目用 `execute-sql` 执行本轮 `posthog.sql`。查询只匹配本轮编号。若暂时为空或只有部分结果，等几分钟再读，按需刷新查询缓存，不重复跑线上游戏。
3. 将五列结果按原顺序保存为本轮 `results.json`，格式是二维 JSON 数组，不含表头。列为 UUID、临时编号、事件名、渠道、版本。空版本用 JSON null。执行下面的命令，然后把核对结果和链接填入清单。确认没有漏报、重复、额外事件和字段错配。

```sh
python3 scripts/regression_posthog.py "$RUN/events.json" --results "$RUN/results.json" > "$RUN/ingestion.json"
```

无人值守环境可选用项目限定的只读凭据，将 `PAGEHOP_POSTHOG_PROJECT_ID` 与 `PAGEHOP_POSTHOG_READ_KEY` 注入回归进程。限欧盟项目和 query:read 权限。工具最多等待 5 分钟，凭据不会传给浏览器。没有只读凭据时只生成 SQL 并标待核对，Codex 连接器仍可独立完成步骤 2–3。不要把密钥写进聊天、仓库或报告。

## GitHub Actions 入口

[PageHop browser regression](../.github/workflows/browser-regression.yml) 仅允许手动触发。工作流进入默认分支后，可从 Actions 选择它并运行。Ubuntu 作业负责 Chrome 和 Edge 虚拟桌面，macOS 作业以无窗口模式检查 Chrome for Testing 和 Firefox。只保存云端测试生成的日志和截图，保留 7 天。不会部署 Pages、发布版本或向正式 PostHog 发送业务事件。

推送代码不会自动运行这套云端测试。核对本轮工作流的提交、运行结果和安装报告后，才能记录云端测试通过。云端运行不可用时不得借用本机桌面。Safari 临时扩展需要独立 macOS 测试账户和系统认证，360 需要支持 MV3 的目标浏览器。国内连通性需要指定地区的测试机，普通云端机器不能替代。
