<div align="center">

# <img src="outputs/PageHop/128.png" width="42" align="top" alt=""> 路小跳 · PageHop

[![自动测试](https://github.com/ritajie/PageHop/actions/workflows/tests.yml/badge.svg?branch=main)](https://github.com/ritajie/PageHop/actions/workflows/tests.yml)
[![MIT](https://img.shields.io/badge/license-MIT-176c61)](LICENSE)

**简体中文** | [English](README.en.md)

「路小跳」是一款浏览器扩展。为浏览器装上路小跳，在任意网页跳跃玩耍。 **[在线试玩](https://ritajie.github.io/PageHop/demo.html)** · **[如何安装](https://ritajie.github.io/PageHop/#install)**

<picture><img src="web/assets/google-demo-macbook.webp" width="800" alt="路小跳在 Google 搜索页跳跃捉虫"></picture>

</div>

## 怎么玩？

- 用 <kbd>↑</kbd> <kbd>↓</kbd> <kbd>←</kbd> <kbd>→</kbd> 控制方向。

- 空中再按一次 <kbd>↑</kbd> 就能二段跳。

- 小虫只看前方，进食时不会被靠近的路小跳打扰。大多数小虫会转身逃开，在文字边缘还会回头张望。放屁虫会朝正面靠近的路小跳喷气，看到叹号就起跳躲开。

- 马蜂在正面 350 像素内发现路小跳就会悬停瞄准。即使你继续靠近，它也会连射毒针。

- 母蚜和蟑螂爬到文字边缘时，起飞、折返、跳下的概率各为 1/3。跳下后，如果正下方没有文字或图标接住它们，就会立即起飞，避免落水。

- 蟑螂通常爬行，偶尔短途飞行。碰到它会先弹起翻身，装死 2 秒，起身后速度翻倍、触须向前。4 秒内再次碰到就能消灭它。每只蟑螂最多装死两次。即使两次都没追上，第三次有效命中也能消灭它。

- 按 <kbd>Option</kbd>（或 <kbd>Alt</kbd>）发射子弹。

- 单击路小跳或小虫可暂停。点击顶部的地球图标切换语言，按任一方向键即可收起弹窗并执行对应动作。

- 路小跳在场时，按 <kbd>R</kbd> 重开本局，恢复网页上的文字和图标。连续五分钟没操作游戏，路小跳会冒出气泡提醒你，左右移动就能收起。

- 落水后，按 <kbd>Enter</kbd> 或 <kbd>R</kbd>、点击「复活」或点击扩展图标都能立即复活。薄荷绿外框消失时，路小跳会自动复活。

- 落水后点击「停止」或在游戏中按 <kbd>Esc</kbd> 退出，被吃掉的字就回来了。

## 如何更新？

手动安装的路小跳会在点击工具栏图标后检查更新，断网也能玩。看到暂停卡片或复活按钮上的小红点，点击房子，再点官网的「更新」。旧版没有红点也可以直接打开[更新引导](https://ritajie.github.io/PageHop/#update)。商店版由浏览器更新。

## 使用统计

官网、在线试玩和手动安装的扩展默认向 PostHog（欧盟）发送使用统计，不提供统计开关。访问、下载点击和游戏启动时会统计浏览器、主版本和系统，并根据 IP 估算地区。Firefox 手动版需浏览器授权才能上报，地区统计需另获位置数据授权。统计不包含所在网页地址、输入或分数。商店版和独立的离线试玩页面不含埋点。 [隐私政策](https://ritajie.github.io/PageHop/privacy.html)
