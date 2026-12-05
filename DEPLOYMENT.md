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
