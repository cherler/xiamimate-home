import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const base = fileURLToPath(new URL('../', import.meta.url));
const entries = {
  crossborder: ['跨境经营', '计算工具、商品资料与本地导出可继续使用。'],
  stocks: ['虾米看股', 'Pages 使用虚构公司与演示数据，不提供真实行情、云端研究库或后台提醒。原真实公司地址不会映射成虚构公司。'],
  atlas: ['虾米看 AI', '模型地图、来源证据与更新记录可继续浏览。'],
  cslab: ['虾米 CS 课堂', '交互实验、算法卡牌与本地学习进度可继续使用。展示版不提供在线 AI 学伴和跨设备同步。'],
  'model-lab': ['虾米模型工坊', '案例结果、评估证据和方法说明可继续浏览。展示版不执行实时问 AI、Agent 和需求对话。'],
  extension: ['跨境采集助手', '前往公开项目查看安装方式。'],
  services: ['在线服务说明', '应用入口由 GitHub Pages 托管。首页卡片的小动作由北京 ECS 上的 MiniMax 中转编排，可以在筛选栏暂停。'],
  feedback: ['问题与建议', '请通过邮箱联系，或在对应公开项目的 GitHub Issues 中反馈。'],
  privacy: ['隐私说明', '开启卡片小动作时，首页把可见作品的编号、排列方向、近期演过的计划和主角编号发送到北京 ECS。中转使用公开作品设定和演出记录向 MiniMax 编排动作，保存可复用的计划与当日调用次数。来源 IP 在服务内存中短时用于限流。访问托管站点仍会产生托管商的基础访问日志。进入各应用后，以对应应用的数据说明为准。'],
  terms: ['使用说明', '主页六个应用当前版本的原创代码采用 PolyForm Noncommercial 1.0.0，允许许可范围内的个人与其他非商业使用；商业使用需另行授权。具体范围见<a href="../about/#license">源码使用许可</a>及各版本所附条款。第三方内容沿用原许可，既有历史版本授权不被追溯撤销。'],
};
function html(title, text, legacy = '', prefix = '../') {
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} · 虾米伙伴</title><style>body{margin:0;background:#f7fbfb;color:#152b34;font:16px/1.8 system-ui,sans-serif}main{max-width:740px;margin:10vh auto;padding:32px}h1{font-size:30px}a{color:#087b76}nav{display:flex;gap:24px;flex-wrap:wrap}.notice{border-left:4px solid #087b76;padding:16px 24px;background:white;margin:28px 0}small{color:#52656e}a[hidden]{display:none}</style></head><body data-legacy-path="${legacy}"><main><a href="${prefix}">虾米伙伴 · AI 应用实验室</a><h1>${title}</h1><div class="notice"><p>${text}</p><p>各应用已迁移到 GitHub Pages。需要完整服务时，可参考仓库文档在本机运行。</p></div><nav><a data-migration-entry hidden>前往应用展示版</a><a href="${prefix}">查看全部作品</a><a href="mailto:cherler2011@gmail.com">联系作者</a></nav><p><small>原服务数据不会因打开此页自动迁移到浏览器。如需处理原账号或数据，请联系作者。</small></p></main><script type="module" src="${prefix}migration.js"></script></body></html>`;
}
for (const [path, [title, text]] of Object.entries(entries)) {
  await mkdir(base + path, { recursive: true });
  await writeFile(base + path + '/index.html', html(title, text, '/' + path + '/'));
}
// Root absolute script/home paths are intentional on the custom-domain 404 page,
// including old deep paths such as /cslab/cards/ and /atlas/model/… .
await writeFile(base + '404.html', html('页面已迁移或不存在', '旧应用地址可通过下方入口继续访问；原后台接口不再由此静态站提供。', '', '/'));
await writeFile(base + '.nojekyll', '');
