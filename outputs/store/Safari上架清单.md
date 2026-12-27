# PageHop · 路小跳｜Mac App Store 上架清单

2026-12-23 对照苹果公开文档与本地 0.12.2 版核对。建议首发只选 macOS，当前玩法依赖方向键和 Option 键。iPhone、iPad 版留到触屏操作验证后再评估。

## 1. 先定账号和发行地区

- [ ] 用开了双重认证的 Apple 账户加入 [Apple Developer Program](https://developer.apple.com/programs/enroll/)。标准年费 99 美元，以当地结算金额为准。个人注册会公开法定姓名作为销售商名称。组织注册通常需要法人实体、签约授权、邓白氏编码、工作邮箱和公开网站。
- [ ] 检查会员、协议及创建 App 的权限。确定价格和首发地区。收费发行还需处理付费协议、税务和银行资料。
- [ ] **中国大陆**。PageHop 的主要功能是游戏。苹果要求在中国大陆发行的游戏提供国家新闻出版署批准文号、ISBN 核发单或批复及最新营业执照副本等。另核实 ICP 备案号是否适用并完成当地合规声明。若资质尚未备齐，建议首发暂不勾选中国大陆，仍可提供简体中文。选择 Safari 扩展分类不会自动豁免游戏要求。[地区要求](https://developer.apple.com/help/app-store-connect/reference/app-information/app-information/) · [中国大陆合规声明](https://developer.apple.com/help/app-store-connect/manage-compliance-information/view-china-mainland-compliance-information/)
- [ ] **其他地区**。按苹果要求申报 [欧盟 DSA 交易者身份](https://developer.apple.com/help/app-store-connect/manage-compliance-information/manage-european-union-digital-services-act-trader-requirements/)。即使不在欧盟发行也要声明。若以交易者身份在欧盟发行，需验证并公开地址、电话、邮箱。若选越南，另核对游戏许可。

## 2. 创建 App 和转换构建

1. 在 [App Store Connect](https://appstoreconnect.apple.com/) 的「App → ＋ → 新建 App」选择 macOS。主语言可用简体中文。注册或选择唯一的 Bundle ID，例如 `io.github.ritajie.PageHop`，SKU 可用 `PAGEHOP-MAC-001`。两个值均为建议，尚未注册或占用核验。
2. 打开「用户和访问 → Xcode Cloud → Safari Web Extension Packager → Upload」。上传 `outputs/stores/0.12.2/PageHop-0.12.2-safari.zip`。根目录应直接包含 manifest.json。手动安装包 `Install-PageHop-Safari.zip` 多一层目录，不用于此处。源码改动后运行 `make package`，按 manifest 版本取新的 Safari 包。
3. 在线转换无需本机 Xcode，会使用会员每月包含的 25 小时 Xcode Cloud 额度。检查转换报告、生成的 macOS App 版本和构建号、启用引导、语言、图标和权限提示。最终送审要在 App 版本页选择生成的构建。[苹果打包指南](https://developer.apple.com/documentation/safariservices/packaging-and-distributing-safari-web-extensions-with-app-store-connect)

本地已通过 `make check`，且现有 Safari ZIP 与当前源码生成结果逐字节一致。清单声明 Safari 17.2 起，使用后台脚本和 `activeTab`、`scripting`、`storage` 三项权限。尚未验证苹果转换结果和 Safari 实机行为。

## 3. 送审前补齐材料

| 项目 | 当前情况与下一步 |
| --- | --- |
| 隐私政策 | [中英文隐私政策](https://ritajie.github.io/PageHop/privacy.html) 已验证公开可访问。填入 App Store Connect，并检查转换后的 App 内是否有易找的直达链接。扩展目前只有 GitHub 入口，建议在暂停卡片补「隐私政策 / Privacy Policy」。见[审核指南 5.1.1(i)](https://developer.apple.com/app-store/review/guidelines/#privacy)。 |
| 支持网址 | [官网](https://ritajie.github.io/PageHop/) 可访问，目前没有直接列出支持邮箱。可在官网加支持区，写明真实公开邮箱、如何启用、网页授权、退出和常见问题，按当地要求补充联系方式。上线验证后再填 Support URL。 |
| App 图标 | ZIP 内扩展图标最大 128 × 128。先看转换预览，建议另备 1024 × 1024 高清方形图稿，检查 Finder、TestFlight 和商品页显示。可参考[现有矢量角色](../../web/assets/hop.svg)。 |
| Mac 截图 | [旧游戏图](gameplay-1280x800.jpg)和[旧暂停图](card-1280x800.jpg)均写着 J 发射，现版是 Option，菜单也有变化。建议重拍实际 Safari 构建，依次展示文字跳跃、捉虫、暂停与退出。用自有示例网页，避免个人信息。苹果接受 1–10 张 JPG 或 PNG，可选 1280 × 800、1440 × 900、2560 × 1600 或 2880 × 1800。[截图规格](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications/) |
| 商店资料 | 确认名称可用、分类与子分类、版权人、内容权利和年龄分级。按实际玩法评估卡通射击、虫子攻击等内容。按构建回答加密出口合规问题。版权可参考 [LICENSE](../../LICENSE) 的 2026 Deer Lu，提交前由权利人确认。 |
| App 隐私 | 文字、按键、分数在本机处理，扩展只持久保存语言。取网站图标会请求站点或第三方服务器，设置了 no-referrer，仍可能传递 IP、请求头及浏览器凭据。核对最终 App、扩展及合作方是否接收并保留超出实时服务需要的数据，再决定能否选择“不收集数据”。[苹果的数据收集定义](https://developer.apple.com/app-store/app-privacy-details/) |
| 审核联系人 | 准备姓名、可接听的国际格式电话和邮箱，填审核专用字段。无需测试账号。另填下方审核备注。[版本字段说明](https://developer.apple.com/help/app-store-connect/reference/app-information/platform-version-information/) |

## 4. 商品页草稿

| 字段 | 简体中文 | English |
| --- | --- | --- |
| 名称 | PageHop · 路小跳 | PageHop |
| 副标题 | 在网页的字里行间跳跃捉虫 | Jump between words in Safari |
| 关键词 | 网页游戏,平台跳跃,像素游戏,休闲游戏,二段跳,捉小虫 | platformer,arcade,pixel,keyboard,bugs,double jump,casual,browser |

**简体中文介绍**

打开一篇文章，从正文跳上标题，赶在小虫吃掉文字之前抓住它们。路小跳是一款 Mac 上的 Safari 扩展，能把当前网页的文字和图标变成落脚点。

在 Safari 设置中启用扩展，打开普通网页，点击工具栏上的路小跳图标开始。用左右方向键移动，按 ↑ 跳跃，在空中再按一次就能二段跳。按 Option 发射，也可以用鼠标拖动角色。

单击角色或小虫暂停，切换简体中文或英语。选择「停止游戏」退出，被吃掉的字就会回来。无需注册，没有广告。Safari 内部页面等受限地址无法使用，文字较少的页面可能缺少落脚点。

**English description**

Jump from a paragraph to a headline and catch the bugs before they eat the words. PageHop is a Safari extension for Mac that turns text and icons on the current page into platforms.

Enable PageHop in Safari Settings, open a regular webpage, and click the toolbar icon to play. Move with the left and right arrow keys. Press Up to jump and press it again in midair for a double jump. Press Option to shoot, or drag your character with the mouse.

Click your character or a bug to pause and switch between English and Simplified Chinese. Choose Stop game to quit and restore the missing text. No account or ads. Safari restricts extensions on some pages, and pages with little text may offer few places to land.

## 5. TestFlight 实测和审核备注

- [ ] 在当前正式版 Safari 上安装并启用转换后的构建。新开网页确认不会自启。拒绝后再允许访问当前网站，验证点击工具栏图标才启动。确认不要求永久访问所有网站，不遮挡 Safari 或系统控件。[审核指南 4.4、4.4.2](https://developer.apple.com/app-store/review/guidelines/#extensions)
- [ ] 验证移动、二段跳、Option 发射、拖动、暂停、语言切换、重置和落水复活。输入框内打字、中文输入法和系统快捷键应正常。暂停时按 Esc 收卡，再按 Esc 退出，核对文字与图标恢复。
- [ ] 断网或图标加载失败时检查角色回退。验证隐私政策、支持链接可达。按下方步骤复测后，再选择构建、核对定价与地区、选择发布方式并送审。

**App Review Notes**

No sign-in or purchase is required to play. Enable PageHop in Safari → Settings → Extensions on Mac. Open https://example.com/ in Safari and click PageHop in the toolbar. Allow access to this site if prompted. The game runs on the webpage. Use Left and Right to move, Up to jump, and Option to shoot. Click the character to pause, then select Stop game to exit and restore the page.

The extension uses activeTab and scripting to run bundled scripts on the current page after a toolbar click. It uses storage for the language preference. Page layout, game controls, and scores are processed locally. Safari may load the site's icon as the character image.
