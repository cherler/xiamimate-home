import { readScore, landmarks } from '../assets/card-score.mjs';

export const model = 'MiniMax-M3.1-Flash';

const characters = {
  guard: '宝宝守护计划。爱操心的塔防小队长，先站稳再给同伴挡下一波。邻居加速时容易误以为警报响了。',
  games: '微光游戏。等发车的淘气赛车手，起步前会压低身子，想超车又舍不得撞到人。喜欢和快动作较劲。',
  chaoshengli: '潮生里。端着第一锅鱼丸的小摊主，走得慢，先稳住热汤，再招呼邻居来尝。被催会躲一下。',
  crossborder: '跨境经营。习惯掂量单件利润的掌柜，像一杆秤那样左右衡量，发现算漏了运费会顿住重算。',
  'putian-voice': '莆声。安静收集莆田话的听众，常把耳朵凑过去，再试着学邻居最后一个音的节奏。',
  astrolabe: '投资星仪。爱看组件怎样接力的观察员，会跟着信号从这一端望向另一端，等对方回应才继续。',
  atlas: '虾米看 AI。收藏模型巨像卡牌，得意时倾出一角给人看，听到别人翻牌又会探头。',
  cslab: '虾米 CS 课堂。认真按步骤做实验，一格一格地停顿。队伍乱了会试着把大家的节拍排齐。',
  'model-lab': '虾米模型工坊。喜欢拿预测和实际对照，先试探一下，看到邻居反应再修正幅度，有时猜错了会退回来。',
};

const direction = [
  '你为作品集上的卡片即兴编排默剧。卡片像一起站队的孩子，有自己的习惯，会回应具体邻居。只输出一个 JSON 对象。',
  'cast 按物理相邻顺序排列。每张卡恰好主动一次，演出顺序由你决定。每幕可独演，或邀请紧邻的一张回应。最近演过的组合和意图尽量换掉。',
  '格式 {"scenes":[{"lead":"卡片ID","partner":null,"intent":"端详","line":"短句","ms":2300,"rest":9,"beats":[[20,-1,0,-1,0,0,0],[65,2,-1,2,0,0,0]]}]}。',
  'intent 用一到八个汉字写角色眼下的意图，比如偷听回音、抢先起跑。line 是主角贴合本行的两到八个中文字，可留空。不要写广告或解释。lead 和 partner 必须抄给定的英文 ID；独演的 partner 写 JSON null。',
  '每幕用 2 到 5 个关键拍。每拍七个数：时间百分比、主角靠近、主角升降、主角倾斜、邻居位移、邻居升降、邻居倾斜。时间在 1 到 99 之间递增。其余数在 -3 到 3。开头站直和结尾归位由舞台完成。',
  '正位移和正倾斜都朝主角前方（有邻居时即朝邻居）；同一坐标下邻居的正位移表示让开。负升降表示跳起。单演时后三个数全为零。双人时两者都要有动作，可以让反应错半拍。',
  'ms 是全幕毫秒数 1500 到 3400，rest 是谢幕后停顿的秒数 6 到 16。用有辨识度的力度、停顿或反转，不要把同一组动作换个名字再演。',
].join('\n');

const recess = [
  '另为每幕主角设计一个下课后的独立愿望，作为该幕的 play 字段。它可以离开座位，和邻居以外的孩子玩。',
  '例如 "play":{"kind":"hide","to":"cslab","mood":"shy"}。每个 play 都要有这三个字段。mood 只选 bold、shy、curious 或 playful。',
  'kind 选 visit 串门、hide 躲在别人背后探头、swap 换位、chase 追逐、explore 探索页面。visit 和 hide 的 to 从全班挑另一人，优先跨排。swap 和 chase 找同排另一人。',
  '只有 explore 的 to 从地点中选。logo 是虾米标志，coffee 是咖啡杯，filters 是分类数字，blog、github、about 是导航，footer 是页脚。',
  '同一批尽量不要重复玩法。伙伴可以回访，刚被发现的孩子先害羞一会，体力低的少跑动。play 不影响原本的 partner 和 beats。只用给定 ID，禁止坐标、链接、代码。',
].join('\n');

const guests = [
  '地点也会主动来找卡片。每幕再加一个独立的 guest 字段，例如 "guest":{"from":"blog","mood":"curious"}。from 选一个地点 ID，mood 从以上四种心情选。收件人就是本幕 lead。',
  'logo 是调皮的小虾，喜欢和速度快的孩子比一比。coffee 会带杯热饮慰问累了的孩子。filters 是爱点名的分类班长。blog 是四处送信的纸飞机。github 喜欢敲代码、对暗号。about 慢热，会先探头再靠近。footer 慢悠悠地巡夜。',
  '同一批让不同的访客出发。可让刚被串门的地点回访，也可以自由结伴，guest 和 play 各自独立。最近课间中 greet 表示有地点去找过卡片。',
].join('\n');

export async function compose(stage, key, { signal, repair = '' } = {}) {
  const response = await fetch('https://api.minimax.cn/v1/chat/completions', {
    method: 'POST', redirect: 'error', signal: signal || AbortSignal.timeout(22000),
    headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model, reasoning_effort: 'low', reasoning_split: true, max_completion_tokens: 2600,
      messages: [
        { role: 'system', content: [direction, stage.recess && recess, stage.recess?.guests && guests].filter(Boolean).join('\n') },
        { role: 'user', content: JSON.stringify({
          cast: stage.cast, 队形: stage.axis === 'row' ? '从左到右' : '从上到下',
          角色: Object.fromEntries(stage.cast.map(id => [id, characters[id]])),
          可邀请的邻居: Object.fromEntries(stage.cast.map((id, i) => [id, stage.cast.filter((_, j) => Math.abs(j - i) === 1)])),
          最近演过: stage.recent.map(({ lead, partner, intent }) => [lead, partner, intent]),
          ...(stage.recess ? {
            全班: Object.fromEntries(Object.entries(characters).map(([id, role]) => [id, role.split('。')[0]])),
            地点: landmarks, 体力上限为四: Object.fromEntries(stage.cast.map((id, i) => [id, stage.recess.energy[i]])),
            最近课间: stage.recess.recent,
          } : {}),
          ...(repair ? { 格式复核: '请重新编排完整 JSON。尤其检查 ' + repair + '。各 lead 恰好一次，partner 只能选其邻居或 null。' } : {}),
        }) },
      ],
    }),
  });
  if (!response.ok) throw new Error('upstream_http_' + response.status);
  const reply = await response.json();
  if (reply.base_resp?.status_code || (reply.model && reply.model !== model) || reply.choices?.[0]?.finish_reason !== 'stop') throw new Error('upstream_incomplete');
  const message = reply.choices?.[0]?.message?.content;
  if (typeof message !== 'string') throw new Error('upstream_empty');
  const json = message.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  let value;
  try { value = JSON.parse(json); } catch { throw new Error('upstream_format'); }
  return readScore(value, stage.cast, reason => { throw new Error('upstream_score_' + reason); });
}
