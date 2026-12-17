# 静态主站发布与域名迁移

本仓库只托管公开作品入口，不包含原平台的数据库、账号、密钥或后台代码。原平台私有仓库独立保留。

## 迁移记录 · 2026-11-29

- 已公开发布本仓库并绑定 `xiamimate.com`。
- 阿里云权威解析已核验为下表四条根域名 A 记录与 `www` CNAME；原 TXT 验证记录保持不变，未修改其他域名。
- GitHub 域名检查通过，证书覆盖 `xiamimate.com` 与 `www.xiamimate.com`，已启用强制 HTTPS。
- GitHub 新站 HTTPS 返回正常，主页、关于页、联系方式与脚本均与仓库版本一致；五个应用 Pages 入口均返回正常。浏览器验收了首页、关于页和保留案例参数的模型工坊旧地址说明页。切换初期，仍缓存旧解析的设备可能暂时看到原站；验收同时核对了权威 DNS、公共 DNS 与 GitHub 实际服务。
- 阿里云服务器尚未停止或释放。停止前仍需完成最新数据及配置备份，并核对其它计费资源；网站迁移本身不会取消云资源费用。

## GitHub Pages

- 仓库：`cherler/xiamimate-home`
- 发布方式：Pages → Deploy from a branch → `main` → `/ (root)`。
- 默认网址：`https://cherler.github.io/xiamimate-home/`。
- 自定义域名：`xiamimate.com`；设置后默认网址会转向自定义域名。
- 静态文件直接发布，无需 Node 服务。`node scripts/generate-migrations.mjs` 仅用于更新旧路径说明页。
- 修改后检查：`node scripts/check-migrations.mjs`，并核对主页、关于页、全部应用入口和手机布局。

## 更新作品入口

1. 在 `index.html` 按浏览顺序放置作品卡片。每项有唯一且稳定的 `data-key` 和一个 `data-category`。仅为首页九个精选作品添加 `data-featured`。筛选数量由卡片生成。
2. 执行 `node scripts/sync-menu.mjs`，同步首页和关于页的菜单。运行 `node scripts/sync-menu.mjs --check`、`node --test scripts/*.test.mjs director/tests.mjs` 和 `node scripts/check-migrations.mjs`。
3. 名称、次序、成员或角色设定变化时，先同步编排服务的 `index.html` 和 `assets/characters.mjs`，重启并检查状态。服务按相同清单校验前端请求。
4. 验证 `/`、`/#works`、`/#works/games` 以及关于页菜单。检查小屏、浏览器后退、断网时的动作和站内游戏路径。游戏构建仅在访客打开对应路径后加载。

## 首页资源与首访复验

GitHub Pages 直接发布 `main` 根目录。编辑 `assets/` 下的源脚本或四份源样式后，运行 `node scripts/build-home.mjs`。默认通过 npx 调用固定版本的 esbuild 0.28.2，也可以用 `ESBUILD_BINARY_PATH` 指向本机同版本的可执行文件。将变更过的源文件、生成文件与 `index.html` 一起提交。只修改卡片文字和地址时不用重打包。

- `page.min.css` 合并站点和首页样式，`interaction.min.css` 合并卡片动作和赞赏弹窗样式。保持四份源样式的顺序。关于页仍使用原文件。
- `entry.min.js` 接通入口和本地开场，`world.min.js` 负责拖动、同伴关系和模型愿望。系统要求减少动态效果时跳过后者。所有生成文件由内容摘要更新引用。运行 `node scripts/build-home.mjs --check` 可离线检查源文件与发布文件的摘要是否匹配页面。
- 将 `fetchpriority="high"` 留给首排三张封面，其他封面用 `loading="lazy" fetchpriority="low"`。调整作品顺序时一起检查。访客开始操作前，开场角色按实际可见位置选择。

按 README 启动本地静态服务，在装有 Playwright 和 Chromium 的环境中运行以下检查。可用 `PLAYWRIGHT_MODULE` 指定 Playwright 模块入口，用 `CHROME_CHANNEL=chrome` 指定本机 Chrome。测试均拦截模型请求。

```sh
node scripts/check-arrival.mjs http://127.0.0.1:8769/
RTT=180 KBPS=2400 node scripts/observe-arrival.mjs http://127.0.0.1:8769/ 3
```

第一项主动延迟或阻断互动脚本，检查暂停、键盘、筛选、触屏和静态入口。第二项输出每次首访与缓存访问的逐帧计时和资源记录。横向比较时，两版应使用相同的压缩与缓存设置。普通 Python 静态服务可以检查功能，[测量记录](WORLD.md#l22-首屏生命感与加载)使用支持 gzip 和缓存的静态服务。

验证角色互动时，先在本机运行 `node scripts/check-stories.mjs http://127.0.0.1:8769/`，用固定随机数复查几次具体相遇。再用 `WORLD_SEED=977 MODES=fast,slow,offline,empty,reused node scripts/observe-world.mjs http://127.0.0.1:8769/ 75` 观察不同应答下的活动和停顿。两个脚本都拦截模型请求。前一项用于检查动作衔接和中断，出现频率以后一项的完整访问为准。

## 首页卡片的 MiniMax 中转

首页继续由 Pages 发布。北京 ECS 的 `xiamimate-home-cards.service` 使用现有 MiniMax 凭据和 `/opt/xiamimate-llm/node`，监听 `127.0.0.1:7863`。Nginx 仅将 API 域名下的 `/api/home/cards/` 转给该服务。在该 ECS 的仓库副本中运行 `python3 ops/ecs/install-director.py` 可安装或更新服务，并校验 Nginx 配置。

密钥由 systemd 从服务器上的 `/etc/chaoshengli-npc/model.env` 读取。可在 `/etc/xiamimate-home-cards.env` 设置 `CARD_DAILY_LIMIT` 或单独的 `MINIMAX_API_KEY`，重启该服务后生效。额度及已校验的计划保存在 `/var/lib/xiamimate-home-cards/director-state.json`，部署会保留该文件。[查看模型配置状态与当日调用次数](https://api.xiamimate.com/api/home/cards/status)。

线上首页单独设置 `CARD_DAILY_LIMIT=unlimited`，取消公共日次数和单地址五分钟次数限制，保留同队形合并、同地址单路生成、全站两路并发和故障退避。无需给访客发放口令。上游按实际用量计费。不限次数时 `unlimited` 为真，`dailyLimit` 和 `remaining` 均为 null，`usedToday` 仍按北京时间累计实际调用，含格式修复。可将该值改为非负整数恢复限额，0 表示仅使用缓存，未设置时默认 48。

### 当前首页的愿望与互动结果

请求带 `recess.execution.wishes: true`。相同队形、相同场地的并发请求合并。`wishes/compact/` 与 `wishes/wide/` 分别存放窄屏和宽屏结果，和旧节拍缓存隔离。新愿望可共享六小时。上游暂不可用或额度用尽时，可复用七天内该队形的愿望。没有合适的愿望时，浏览器仍可按本地偏好活动。

1. 先更新中转的首页、角色清单、协议校验与生成逻辑，重启后确认状态。保留旧接口路径和旧客户端请求支持。运行 `node --test director/tests.mjs`，验证两种模式的缓存与返回值互不混用。
2. 再发布 Pages。新响应的 `wishes` 有零至两项，每项只包含 `lead`、`partner` 和 `want`。空数组是有效的留白。响应只会在当前活动休息完毕后被考虑，浏览器重新核对屏幕上的人和位置。若 `reused` 返回的非空批次已经出现在本轮请求的最近提议里，页面不会把旧愿望再次排队。
3. 首页的 `.application-gallery` 在酝酿时给出 `data-want`、`data-cue` 和 `data-starter`。本地的纸飞机活动使用 `data-story-source="local"`，接力后的回礼为 `memory`。观察 `card-outcome` 事件，`wish` 描述等待、放弃、休息、打断、无人回应或实现，`bond` 描述真实互动和重逢。等待可以先于最终结果出现，空数组没有虚构的当事人。关系引发的反应可查 `data-cause`，护物为 `guard`，退让为 `shrink`，回礼为 `thanks`。
4. 运行[自然度对照与复验](WORLD.md#l19-至-l21-由角色自己决定)。测试脚本只接受本地静态页，拦截模型请求。真实服务单独验证。

### 旧版页面的兼容协议（至 L18）

课间编排和主动拜访与原有节拍共用请求和每日额度。带 `recess.execution` 的请求按紧凑或宽敞场地使用 `execution/compact/` 或 `execution/wide/` 缓存。旧页面继续使用 `guests/`、`yard/` 或原节拍缓存。体力、可选玩法和执行结果不创建单独的缓存。服务会优先选择与可行动作相符的未看过的方案。只有新生成时，模型才能读到当次反馈。

浏览器在布局变化后复核实际位置和可用空间，不上传坐标。`gesture` 选择动作特征，`play` 提供玩法、目的地和心情，`guest` 提供来访角色和心情。先更新 ECS 的角色名单和服务，再推送 Pages。

有两到三位可见邻座时，`recess.execution.paper` 提供按实际座次排列的编号。服务按场地、座次、队形与本批角色使用独立的 `paper/` 缓存。每幕可另提一份 `story`，由 `lead` 邀请 `to`，`reply` 决定回应，`end` 决定去向，`join` 指定接替者或第三棒。每批最多选一条。个别提议无效时保留其他表演。

L17 页面在请求中附带 `recess.execution.relaxed: true`，缓存加 `relaxed/` 前缀。每次只选一个提议，模型给的 `rest` 按完整秒数计算。模型返回、切回页面和下一次活动到期都不能抢占休息。未带该字段的旧客户端依然按每位主角各一幕校验。

L18 同时启用 `recess.execution.motives`，对应缓存以 `motives/relaxed/` 开头。模型可指定 `practice`、`entice`、`notice`、`care`、`race`。缺省或无效值交给浏览器按已校验的动作和现场判断。双人提议无人接茬时回传 `skipped` 和 `unanswered`，出发前被访客打断则回传 `interrupted`。两种情况都不记录道具交接。更新中转后先确认旧客户端可用，再检查新页面能收到动机，且断网时仍可独立启动。

查看 `.application-gallery` 的 `data-story-source`。`minimax` 是本次服务应答，`replay` 是随站保存的历史提议，`local` 是本地活动。等候服务应答时，若刚好轮到纸飞机，可在 `assets/stories.mjs` 中挑选相同队形和座次的历史提议。`data-replay` 可查原计划编号。更新回放时仅摘取已校验应答中的计划编号、队形、邻座、发起人和提议。

监听同一元素上的 `card-outcome` 事件可检查结局。纸飞机记录的 `kind` 为 `paper`，`done` 表示与提议相符，`adapted` 表示临时收下，`owner` 是最后的持有者。`interrupted` 没有持有者。未选中的提议不计为演出。首次待送的接力结果可在四条反馈中保留一席。

回礼期间，`.application-gallery` 的 `data-story-source` 为 `memory`，`data-story` 是 `thanks` 或 `return`，`data-from` 和 `data-to` 是实际参与者。浏览器在当前页面里记住拒绝方向 90 秒，回礼最多等两分钟，对帮手的偏好在三分钟内淡去。已出手的回礼被打断就结束。服务仍只接收原有的可行选项和编排反馈，`owner` 记录原接力收尾时的持有者。后续本地回礼不产生新的 `card-outcome` 或编排请求。

### 增加应用卡片

招牌道具可选。在 `assets/characters.mjs` 写入该作品的 `prop` 名称，在 `assets/prop-art.mjs` 以相同作品编号绘制小图，并在 `assets/props.mjs` 配置物品动作。未配置的卡片仍能参与常规表演。无需从游戏包加载资源。

观察 `.prop-play` 的 `data-kind`、`data-owner`、`data-lead` 与 `data-source`，可核对玩法、物主、发起人和来源。当前首页由浏览器决定是否拿道具，来源为 `wish`、`local` 或 `hover`。旧页面仍支持 `recess.execution.props`、`props/` 缓存前缀与 `scene` 回执。

沿用 `index.html` 的 `article.app-card` 模板，填写唯一且稳定的 `data-key`、现有 `data-category`、纯文本 `h2.card-title`、对应封面与链接。按上方「更新作品入口」同步首页与关于页的菜单。筛选数量、角色名单和行动资格从卡片读取。键用小写英文字母开头，只含小写字母、数字和连字符，最长 48 字符，不与页面地点重名。新卡根据键得到固定的初始习惯。要为它写专属性格，只需补充 `assets/characters.mjs`。添加、删除、调序或修改角色后，运行 `node --test scripts/*.test.mjs director/tests.mjs`，将安装脚本列出的文件同步到 ECS 并重启服务。仅更新 Pages 时，新增角色可在浏览器独立活动，涉及它的模型请求要等服务端名单同步才能通过。

## 阿里云 DNS

先完成 Pages 发布与 GitHub 自定义域名绑定，再修改 DNS。只调整网站记录，保留邮箱、域名验证及其他子域名记录。

| 主机记录 | 类型 | 记录值 |
| --- | --- | --- |
| `@` | A | `185.199.108.153` |
| `@` | A | `185.199.109.153` |
| `@` | A | `185.199.110.153` |
| `@` | A | `185.199.111.153` |
| `www` | CNAME | `cherler.github.io` |

用上述四条替换根域名原有的网站 A 记录，不要把旧服务器 IP 与新记录混用。若有根域名 AAAA 记录，也应移除旧服务器的记录或按 GitHub 官方文档配置；本次初查未发现 AAAA。TTL 可设为控制台允许的较短值（例如 600 秒）。

GitHub Pages 的域名检查和 HTTPS 证书签发完成后启用 Enforce HTTPS。证书准备可能需要等待；不要在此之前停止旧服务器。参考：[GitHub 域名配置](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site)。

## 停用服务器前的验收

1. `xiamimate.com` 和 `www.xiamimate.com` 在 HTTPS 下打开新主站，证书有效，解析不再指向旧服务器。
2. 五个应用从主站直接进入各自 Pages；静态展示可独立使用。
3. `/about` 提供邮箱与 GitHub 联系方式。旧应用地址展示迁移说明；模型 hash 与 CS 实验参数可通过说明页继续打开。股票旧真实公司 ID 不转成演示公司 ID。
4. 保存服务器独有的数据库、文件与部署配置；确认原账号、积分和用户数据的处理方式。备份不应进入本公开仓库。
5. 确认停用范围后，再处理云实例、自动续费和其他计费资源。停止实例不代表云盘、快照等自动停止计费。

Pages 不支持原后台 API，也不会迁移不同域名下的浏览器本地数据。`404.html` 为已知旧路径提供应用入口，其它未知路径保留不存在提示。原 AI 和完整在线服务入口进入说明页，不自动跳回 Pages，避免循环。
