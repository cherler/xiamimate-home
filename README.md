# 虾米伙伴 · 静态作品入口

首页展示九个精选作品。[全部作品](https://xiamimate.com/#works)收录《一路疾行》《星弈旅团》《星契对决》《宝宝守护计划》《潮生里》和微光游戏。其他应用涵盖经营测算、方言翻译、投资研究、模型巨像卡册、计算机学习和数据建模。每张封面卡片用一个小图示展示项目里可以做的事。[访问虾米伙伴](https://xiamimate.com/)。主站由 GitHub Pages 托管，原 [Pages 项目地址](https://cherler.github.io/xiamimate-home/) 会转向自定义域名。

这是独立的静态站点。仓库已包含发布文件，直接预览无需安装依赖。修改首页脚本或样式后，运行 `node scripts/build-home.mjs` 更新发布文件和缓存版本。详见[首页资源与首访复验](DEPLOYMENT.md#首页资源与首访复验)。

## 预览

在本目录运行：

```sh
python3 -m http.server 8769 --bind 127.0.0.1 --directory .
```

然后打开 <http://127.0.0.1:8769/>。只把本目录作为服务器根目录，不要发布工作区的上级目录。

首页与关于页的页眉、页脚统一提供“博客、GitHub、关于”三个导航入口。应用体验及源码链接在首页卡片中，源码与素材的使用许可见关于页。博客入口指向 [JayHai 的小站](https://jayhai.cn/)，在新窗口打开，不计入应用卡片。

“关于”页靠前提供邮箱和主站 GitHub Issues：邮件需在邮件应用中发送，Issue 保存在对应 GitHub 仓库；本站没有反馈表单或独立收集后台。

首页、关于页、应用导航和赞赏弹窗随系统的浅色／深色外观自动切换。修改系统外观后，已打开的页面即时响应，无需刷新；未指定深色偏好时使用浅色。主题由 CSS `prefers-color-scheme` 控制，禁用 JavaScript 也有效，不保存用户设置。应用封面保留原色，赞赏二维码保持白底与原图像素。各独立应用的主题由对应项目维护。

## 应用入口

| 应用 | 在线体验 | 公开仓库 |
| --- | --- | --- |
| 一路疾行 | [厦门跑酷](https://xiamimate.com/runner/) | [游玩说明](runner/PLAY.txt) |
| 宝宝守护计划 | [八章免费在线玩](https://xiamimate.com/guard/) · [玩家问卷](https://xiamimate.com/guard/#survey) | 游戏内容许可见 [说明](guard/game-license.txt) |
| 星契对决 | [免费玩英雄卡牌对战](https://xiamimate.com/cards/) | 独立源工程私有，个人游玩免费，商业化须取得[书面授权](cards/LICENSING.md) |
| 星弈旅团 | [免费试玩](https://xiamimate.com/chess/) · [角色演武](https://xiamimate.com/chess/#roles) | 独立源工程私有，个人游玩免费，商业化须取得[书面授权](chess/LICENSING.md) |
| 潮生里 | [免费进入鹭湾](https://xiamimate.com/chaoshengli/) | [个人免费，商业使用须事先取得书面授权](chaoshengli/game-license.txt) |
| 微光游戏 | [GitHub Pages](https://cherler.github.io/xiamimate-game-agent-lab/) | [源码](https://github.com/cherler/xiamimate-game-agent-lab) |
| 虾米跨境 | [GitHub Pages](https://cherler.github.io/xiamimate-crossborder/) | [源码](https://github.com/cherler/xiamimate-crossborder) |
| 莆声 | [莆田话与普通话翻译台](https://cherler.github.io/putian-voice/) | [源码](https://github.com/cherler/putian-voice) |
| 投资星仪 | [3D 协作展厅](https://cherler.github.io/xiamimate-stock-lab/construct/) | [同仓维护源码](https://github.com/cherler/xiamimate-stock-lab/tree/main/apps/agent-construct) |
| AI 诸神 | [GitHub Pages](https://cherler.github.io/xiamimate-ai-atlas/) | [源码](https://github.com/cherler/xiamimate-ai-atlas) |
| 虾米CS课堂 | [GitHub Pages](https://cherler.github.io/xiamimate-cs-lab/) | [源码](https://github.com/cherler/xiamimate-cs-lab) |
| 虾米模型工坊 | [GitHub Pages](https://cherler.github.io/xiamimate-model-lab/) | [源码](https://github.com/cherler/xiamimate-model-lab) |

游戏、实用工具、研究与建模、交互学习四类筛选覆盖全部作品。禁用 JavaScript 时也可切换精选与全部，直接打开作品。「实用工具」收录虾米跨境和莆声。莆声可进行方言互译，也可在本机保存与回听常用句，云端翻译需自备服务密钥。

股票入口明确标注“演示数据”，不表示提供实时行情。模型工坊介绍为九类业务案例与 AI Agent 工作流说明。微光游戏提供十款浏览器小游戏，无需登录；单人进度与纪录保存在当前浏览器，部分玩法支持好友房。

## 应用许可

关于页许可清单中的六个应用已为当前版本的原创代码声明 **PolyForm Noncommercial 1.0.0**。许可范围内的个人与其他非商业使用依条款进行，商业使用需另行授权。每个项目的 `LICENSE`、`NOTICE` 与 `LICENSING.md` 说明具体条款、第三方范围和历史版本。宝宝守护计划、潮生里的试玩内容分别按各自的许可说明使用。主站使用“源码公开”的表述，不把非商业许可称为 OSI 开源许可。

[查看网站许可说明](https://xiamimate.com/about/#license)。第三方内容的原许可，以及已经授出的历史版本许可，不被本次修改撤销。

## 文件与维护

- `index.html` 包含完整首页和应用入口，禁用 JavaScript 后仍可阅读和导航。
- `about/index.html`：整体介绍、联系与反馈、源码使用许可；应用功能介绍集中在首页卡片。
- `assets/site.css`：共享页眉页脚与关于页样式，支持窄屏和键盘焦点。
- `assets/home.css` 和 `assets/home.js` 控制首页布局、卡片悬浮与触摸反馈，以及按用途筛选。
- `assets/entry.mjs` 先接通筛选、菜单和赞赏弹窗。`assets/arrival.mjs` 与完整互动脚本共用一次开场。网络慢时，由当前能看到的卡片先露出一件随身物品。完整互动就绪后可以立即拖动，开场不会重播。
- `assets/card-scenes.js` 负责安排互动。`assets/rhythm.mjs` 根据屏幕上实际相邻的位置、体力和最近参与情况选择角色，从动作结束时开始计时。`assets/card-acting.mjs` 把节拍转成动作和视线。`assets/card-score.mjs` 供浏览器和服务端共同校验提议。
- `assets/playmates.mjs` 按角色偏好、体力和最近的玩伴选择活动。`assets/roam.mjs` 记录各自的坐标，测量空隙并处理拖动。`assets/playground.mjs` 规划路线和表情。
- `assets/perception.mjs` 判断落点和视线，`assets/minds.mjs` 保留未完成的愿望，`assets/relationships.mjs` 让同伴记住谁送过咖啡、谁刚来捣乱。记忆只在当前页面短期保留，刷新后清空。可在电脑上将微光游戏往潮生里轻拖两次，或送两次咖啡，观察反应。Esc 可归位。
- `assets/crossroads.mjs` 判断路旁谁想招手。`assets/detour.mjs` 在脚落地前复查空间，保留已走完的路段。看到小手招呼时，留意行走者的眼神。闲逛时它可能转身，已有回访约定时会继续往前。手机上的卡片只在原行转身。换位和虾龙巡游保持原路线。
- 纸飞机折好后会先递到两张卡片之间。对方摆手摇头，送飞机的小家伙会把机头垂下来。要是另一位伙伴举手，它就转身朝那边扔。没人接，它就把飞机收回口袋。接住飞机的人这时才决定自己留下、扔回去，还是传给附近想玩的伙伴。每次最多飞两段。按 Esc、切换分类、点击或滚动都能中断接力。
- 接力结束后再看一眼。要是潮生里替小队长接住了飞机，微光会先让小队长歇一会儿，找机会送给潮生里一颗心。要是三人接力，最后拿到飞机的孩子会记着还给上一棒。换座后仍然认得对方，暂时找不到就等一等。每次刷新都从头认识。
- `assets/stories.mjs` 处理眼前邻座发起的纸飞机接力，`assets/flight.mjs` 负责飞机、爱心和视线。离线时角色也能按本地偏好玩。把咖啡杯拖到「潮生里」的插画上，看看同屏的「莆声」会不会收到一颗爱心。
- 想让旁观者参与，可以在开场时把鼠标放在旁边一张卡上，稍停再移到空白处。它有机会举手要下一棒。仍在操作的卡片不参与。浏览器只在当前页面短暂记得最近看过的卡片，不发送浏览轨迹。
- [添加新应用](DEPLOYMENT.md#增加应用卡片)时，卡片数量和角色名单随首页模板变化。运行 `node --test scripts/*.test.mjs director/tests.mjs` 检查扩展、角色互动、移动范围与服务端协议。详见[验收记录](WORLD.md)。
- `assets/patrol.mjs` 根据标志和卡片的位置规划虾龙的巡游路线，沿脊线传递转弯动作。`assets/jade-dragon.mjs` 用 Canvas 绘制虾须、龙角、身躯和扇尾。运行 `node --test scripts/patrol.test.mjs` 检查起落坐标和骨节长度。
- `assets/characters.mjs` 统一定义性格与行为偏好。`director/` 从已部署的首页读取角色，提供 MiniMax 客户端和 ECS 中转。`node --test director/tests.mjs` 可在本机验证协议、缓存和计次。
- `assets/card-previews.css` 绘制各卡片标签上的功能示意。图示与短句在对应的 HTML 卡片中配对。
- 把鼠标停在空闲的封面上，看看它藏着什么。《一路疾行》会翻飞板，《潮生里》会端出一碗鱼丸。把鼠标移到空白处，留意谁先伸手。黄手摸走东西，停下来欣赏。失主发现口袋空了，才伸出绿手来抢。下次再见面，它可能会提前把宝贝护住。手机上也会自动演，点一下仍然直接进入作品。
- `assets/covers/` 保存应用封面。虾米跨境、CS 课堂和模型工坊使用 ImageGen 生成的 1080×515 WebP 插图。莆声沿用翻译台的海岸图。潮生里使用第一章实机街景，宝宝守护计划复用 `guard/kingdom.webp` 王国地图。`atlas-giants.webp` 取自虾米看 AI 的模型巨像卡册封面。
- `assets/site.js` 处理点击菜单外部或按 Escape 关闭应用导航。
- `assets/support.css`、`assets/support.js`：首页与关于页的咖啡赞赏弹窗，CSS 控制弹窗开关与微信／支付宝切换，脚本补充 Escape 关闭、焦点约束与返回。
- `assets/support/`：站点所有者提供的原图与用于网页的无损 WebP 码面图。`wechat-code.webp` 保留原图 x=300、y=150 起的 740×740 区域；`alipay-code.webp` 保留 x=260、y=725 起的 660×660 区域。码面与留白像素不变，两张页面资源合计约 147 KiB；原图仅留作核对，不在页面加载。
- `assets/brand-mark.svg`：虾米伙伴矢量标志，以深绿色轮廓和青绿色尾部表现简洁的虾形；`brand-mark.png` 是透明背景的 512px 导出图。
- `assets/favicon.svg`、`assets/favicon-32.png`、`assets/apple-touch-icon.png`：浏览器与手机收藏图标，使用浅色底保证深色标签页中的辨识度。首页和关于页的图标引用使用版本号，更新时同步替换。
- `assets/fonts/`：本地 Geist 字体及随字体分发的原始 `OFL.txt`。
- `DEPLOYMENT.md`：GitHub Pages 与域名切换说明。

入口与介绍写在 HTML 内；修改应用地址时，同步更新首页卡片、顶部应用菜单和关于页。所有页面资源采用相对地址，兼容域名根目录和 `/xiamimate-home/` 项目路径。

## 功能边界

本站只负责作品展示、导航和联系，不提供登录、积分、云端同步、AI 对话、在线训练、客户数据上传或 Agent 执行。各应用的使用范围以其页面说明为准。

首页通过 `https://api.xiamimate.com/api/home/cards/plan` 获取角色愿望。请求包含队形、作品编号、最近的提议与主角编号、角色体力档位、场地类型和最近三次来往。浏览器随下次请求附带最多四条互动结果，例如谁借过谁的道具、谁没有回应。中转生成新愿望时将这些信息交给 MiniMax。页面不上传指针、坐标、完整关系表、链接或截图。字体、图片和导航均由静态站提供。

鼠标移入卡片或用键盘聚焦链接时，标签会演示一个项目动作，例如回听方言或遍历二叉树。触屏默认显示动作说明，一次点按即可进入应用。系统选择减少动态效果时，封面和图示保持静止。网站不需要 Cookie 或本地存储。

首页精选九件作品，首排依次是《一路疾行》《星契对决》和《星弈旅团》。虾米模型工坊仍可从[全部作品](https://xiamimate.com/#works)、[研究与建模](https://xiamimate.com/#works/research)或页眉菜单进入。

首页打开后，可以留意封面上的小动静。《星契对决》的信使鸮会把牌角探出来，《星弈旅团》有时悬着棋子看它一眼，有时照常落子。没等到回应，信使鸮就把牌收好。刚参与过的伙伴更可能休息一会儿。看作品、切换分类和点击链接时，访客的操作优先。

如果信使鸮刚看过《一路疾行》压低飞板，过一会儿，它可能偷偷把自己的星卡也压低一头。被发现了，赶快藏好。对方也跟着晃一下，它就更有胆量去玩。更多时候，瞄一眼就各忙各的了。`assets/mimicry.mjs` 只记得刚才看过谁做了什么，最多记 24 秒。`assets/imitation.mjs` 让每个角色用自己的物件学那一下。

标志里的小虾偶尔会舒展成一条青绿色的龙。它会在卡片旁悬停，和卡片对视，再转身游回原处。桌面上也可以用鼠标拖住标志带它巡游，松手时它会在落点盘回小虾。点击龙头可以回首页。龙身和尾巴经过其他入口时，下面的按钮仍然能点。

MiniMax 每次最多提出两个愿望，也可以留空。比如信使鸮想找棋手玩，`assets/wishes.mjs` 会先看棋手还在不在旁边、双方有没有精神。它可能走过去，也可能只探个头、等一等，或者打消念头。`assets/motives.mjs` 处理同伴的回应，`assets/anticipation.mjs` 控制物件、触须、热气和视线。

如果信使鸮真的拿过棋子，下次靠近时，棋手可能先把棋子护好。玩笑也可能被误会，受过照顾的孩子有时会给对方送回一颗心。这些记忆只对当时的伙伴有效，过一会儿就会淡去。打断一次伸手不会留下偷拿的记忆。

访客闲下来时，Logo、咖啡杯、分类按钮、博客、GitHub、关于和页脚标志也会主动去找卡片。浏览器根据空隙、体力和最近发生的事安排串门、躲猫猫、换座、追逐或探索。接口离线时，角色仍会按各自的偏好活动。

通常只有一个角色离座，双人换座和追逐时例外。串门后回到出发位置，换座后各自留在新位置。移动的是原来的网页元素，链接和按钮跟着走。鼠标指向走动的角色时，它会停下来方便点击。桌面端可用鼠标拖放，移动至少 7 像素才算拖动，松手后角色会休息 30 秒。手机保留滑动浏览，只有两张上下相邻的卡片都完整可见时才允许换位。

按 Escape 可以让大家归位。筛选栏右侧的开关可以暂停并归位。切换分类、改变窗口尺寸或刷新也会恢复默认布局。坐标只保存在当前页面的内存中。系统要求减少动态效果时，首页跳过开场、走动和编排请求。

中转采用 MiniMax-M3.1-Flash。相同队形可共享已验证的愿望。线上首页不限每日调用次数。[查看首页微型世界的验收记录](WORLD.md)。把鼠标停在“卡片小动作”开关上，可以看到模型名称和生成或缓存状态。

仅发布本静态目录；无需复制原项目源码、环境变量、后端、运营台或下载包。本仓库没有额外声明项目许可证；随字体保留的许可文件仅适用于相应字体。

## 自愿支持

首页与关于页的页眉在“关于”右侧提供“请我喝杯咖啡”入口，首次打开默认展示微信赞赏，可切换支付宝。首页通常先下载首排封面，再预加载两张无损 WebP 二维码。鼠标移入、键盘聚焦或直接打开弹窗都会提前加载。关于页沿用低优先级预加载。

入口指向页面内的 `#support`。即使脚本延迟或禁用，CSS 弹窗与原生单选项也能完成打开、切换和关闭，不跳转到图片。脚本就绪后增加 Escape 关闭、背景不可交互、焦点约束与关闭后返回入口；底层切换仍由原生单选项完成。更换图片时核对二维码留白、像素完整性和扫码结果。

本站只展示收款图片，不发起支付、不读取交易记录，也不判断付款是否成功。实际收款人、金额、适用场景与到账状态以微信／支付宝为准。二维码仅用于本站所有者接收自愿支持，不是供其他项目复用的示例收款信息。

2026-12-10：投资类入口收拢到「投资星仪」，使用实际 3D 场景截图作为封面。首页不再单列「虾米看股」，从星仪顶部的「虾米看股 ↗」跳转进入。研究筛选包含三项。公开展厅提供协作机理动画和已公开历史样例；本机 Agent 的任务与账户资料不会上传。
