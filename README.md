# PageHop · 网页跳跳

一个使用原生 JavaScript 和 Canvas 的 Chrome Manifest V3 扩展。网页文字和图标会变成跳台，网站图标则变成可以跑跳、收集金币的小人。

## 试玩与加载

直接打开 [试玩页](outputs/试玩.html) 即可体验。要在实际网页上使用，在 `chrome://extensions/` 开启开发者模式，选择“加载已解压的扩展程序”，指向 [outputs/PageHop](outputs/PageHop/)。支持 Chrome 105 及以上。更新后重新加载扩展并刷新已有标签页。

前台网页连续 60 秒没有键鼠操作时，小人会自动出现。也可点击工具栏图标立即开始、重置或复活。输入框聚焦时大多数游戏快捷键会让给网页。Chrome 内部页面和其他受限页面无法运行。

| 操作 | 效果 |
| --- | --- |
| ← → 或 A D | 左右移动 |
| ↑、W 或空格 | 跳跃，空中再按一次可二段跳 |
| ↓ 或 S | 穿过脚下平台 |
| J | 向前发射像素弹，暂时隐藏击中的文字 |
| P / R | 显示平台 / 重置或复活 |
| 拖动小人 | 调整位置，松手后恢复重力 |
| 单击小人 | 查看累计操作时间或停止游戏 |
| Esc | 先关闭卡片，没有卡片时退出游戏 |

停止游戏会清除本次游戏状态并恢复文字。空闲检测仍然有效。若要长期停用，可在 Chrome 中禁用扩展或限制其网站访问范围。

## 项目结构

保留原有的扩展目录，已加载的本地扩展无需重新选择路径。

| 路径 | 用途 |
| --- | --- |
| `outputs/PageHop/` | 可直接加载的扩展源码和图标 |
| `outputs/试玩.html` | 与扩展共用游戏代码的独立练习场 |
| `outputs/store/` | 商店文案、隐私政策、宣传素材和发布清单 |
| `tests/` | 使用 Node.js 模拟计时、跳跃和工具栏点击 |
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
