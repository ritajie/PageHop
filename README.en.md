<div align="center">

# <img src="outputs/PageHop/128.png" width="42" align="top" alt=""> PageHop · 路小跳

[![Tests](https://github.com/ritajie/PageHop/actions/workflows/tests.yml/badge.svg?branch=main)](https://github.com/ritajie/PageHop/actions/workflows/tests.yml)
[![MIT](https://img.shields.io/badge/license-MIT-176c61)](LICENSE)

[简体中文](README.md) | **English**

PageHop is a browser extension that lets you jump and play on any web page. **[Play online](https://ritajie.github.io/PageHop/demo.html)** · **[How to install](https://ritajie.github.io/PageHop/#install)**

<picture><img src="web/assets/google-demo-macbook.webp" width="800" alt="PageHop jumps and catches bugs on Google"></picture>

</div>

## How to play

- Use <kbd>↑</kbd> <kbd>↓</kbd> <kbd>←</kbd> <kbd>→</kbd> to move.

- Press <kbd>↑</kbd> again in midair to double jump.

- Bugs only look ahead and ignore nearby movement while eating. Most turn away as PageHop approaches and glance back at the edge of a line. Bombardier beetles spray gas when approached head-on. Jump when you see the exclamation mark to dodge the blast.

- Hornets hover and aim when PageHop comes within 350 pixels in front of them. They keep firing stingers even as you move closer.

- At the edge of a line, aphid mothers and cockroaches have an equal chance of taking off, turning back, or jumping down. If they jump and there's no text or icon directly below, they take flight immediately to avoid the water.

- Cockroaches usually crawl, with occasional short flights. Touch one to knock it into a short upward bounce and flip, stunning it for 2 seconds. It wakes up at twice the speed with its antennae pointing forward. Touch it again within 4 seconds to defeat it. Each cockroach can play dead only twice. Even if it escapes both times, the third hit defeats it.

- Press <kbd>Option</kbd> (or <kbd>Alt</kbd>) to shoot.

- Click PageHop or a bug to pause. Click the globe to switch languages. Press any arrow key to close the menu and move, jump, or drop immediately.

- While PageHop is on screen, press <kbd>R</kbd> to restart and restore the page’s text and icons. After five minutes without game input, PageHop shows a reminder. Move left or right to dismiss it.

- Fell in the water? Press <kbd>Enter</kbd> or <kbd>R</kbd>, click **Revive**, or click the toolbar icon to respawn immediately. PageHop respawns automatically when the mint green outline disappears.

- Click **Stop** after a fall or press <kbd>Esc</kbd> during play to quit and bring back every missing letter.

## How to update

Manual installs check for updates after you click the toolbar icon. You can still play offline. When a red dot appears on the pause card or revive bar, click the house and choose **Update** on the homepage. Older builds can use the [update guide](https://ritajie.github.io/PageHop/#update) directly. Your browser updates store installs.

## Usage statistics

The website, online demo and manual extension send usage statistics to PostHog (EU) by default, with no in-app switch. Visits, download clicks and game starts include browser, major version and operating system. PostHog estimates location from IP. Manual Firefox builds require browser permission for statistics and separate permission for location data. Events exclude the host page URL, input and scores. Store builds and the standalone offline playground have no analytics. [Privacy policy](https://ritajie.github.io/PageHop/privacy.html)
