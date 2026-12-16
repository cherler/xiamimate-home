import { cardIds, characters } from './roster.mjs';
import { character } from '../assets/characters.mjs';
import { landmarks, readScore, readWishes } from '../assets/card-score.mjs';

export const model = 'MiniMax-M3.1-Flash';

const direction = (props, relaxed, motives) => [
  '你为作品集上的卡片即兴编排默剧。卡片像一起站队的孩子，有自己的习惯，会回应具体邻居。只输出一个 JSON 对象。',
  relaxed ? 'cast 是此刻可以互相看见的一小群邻居。只选一位有动机的主角，其他人可以安静。可附一条不同主角的备选，现场最多演其中一条。优先用很小的动作，允许独处。参考最近的互动，避免总找同一个伙伴。' :
  'cast 按物理相邻顺序排列。每张卡恰好主动一次，演出顺序由你决定。每幕可独演，或邀请紧邻的一张回应。最近演过的组合和意图尽量换掉。',
  '格式 {"scenes":[{"lead":"卡片ID","partner":null,' + (props ? '"prop":"show",' : '') +
    (motives ? '"motive":"practice",' : '') +
    '"intent":"端详","line":"短句","ms":2300,"rest":9,"beats":[[20,-1,0,-1,0,0,0],[65,2,-1,2,0,0,0]]}]}。',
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

const guests = relaxed => [
  relaxed ? '只有地点特别想来时才写 guest，例如 "guest":{"from":"blog","mood":"curious"}。收件人是 lead。' :
  '地点也会主动来找卡片。每幕再加一个独立的 guest 字段，例如 "guest":{"from":"blog","mood":"curious"}。from 选一个地点 ID，mood 从以上四种心情选。收件人就是本幕 lead。',
  'logo 是调皮的小虾，喜欢和速度快的孩子比一比。coffee 会带杯热饮慰问累了的孩子。filters 是爱点名的分类班长。blog 是四处送信的纸飞机。github 喜欢敲代码、对暗号。about 慢热，会先探头再靠近。footer 慢悠悠地巡夜。',
  '同一批让不同的访客出发。可让刚被串门的地点回访，也可以自由结伴，guest 和 play 各自独立。最近课间中 greet 表示有地点去找过卡片。',
].join('\n');

const responsive = relaxed => [
  '每幕多写 gesture，选与 intent 相符的一个动作。dash 蓄力冲刺，shield 站稳挡住，peek 躲开再探头，listen 侧耳，balance 找平衡，echo 慢半拍模仿。没有合适的就省略。仍要为角色编写不同的 beats。',
  relaxed ? '可另提一个以后想去的地方，play 从该主角的可选玩法复制一个对象并加 mood，例如 "play":{"kind":"visit","to":"games","mood":"curious"}。不想外出时省略。play 和 guest 最多选一个。' :
  '只要该主角的可选玩法非空，本幕必须写 play，与 guest 互相独立。play 的格式示例为 "play":{"kind":"visit","to":"games","mood":"curious"}。从该主角的可选玩法中复制一个对象，并在对象内加入 mood。不要输出数组，不可以 guest 代替 play。可选玩法为空才省略 play。',
  'visit 拜访、hide 躲藏、chase 追逐、swap 换位、explore 探索。不同角色尽量选不同玩法。',
  '紧凑场地内只有 swap 可以完整换位。visit 只能隔空招手，hide 在座位探头，chase 演成你躲我追。给动作配合适的台词，不声称已经抵达。宽敞场地可走动。',
  'guest.from 只从在场访客中选，列表为空则省略 guest。play.mood、guest.mood 只用 bold、shy、curious 或 playful。只用提供的 ID，禁止坐标、链接、代码。',
  '执行反馈中的 scene 是节拍表演，其他是愿望。done 才表示按原计划完成，adapted 改了演法，redirected 实际去了 actual，deferred 受阻，interrupted 中断，caught 被撞见，skipped 没演。受阻时换可行动作，不要重复安排刚刚失败的邀请。',
].join('\n');

const paperDirection = relaxed => [
  relaxed ? '只有想用纸飞机时才给该主角加一个 "story"。不要同时用 prop。' :
  '再为纸飞机邻座中的每位发起者在其对应幕里各写一个独立的 "story" 对象。现场只会选一条，和 partner、play 无关。按性格分配不同的回应和结局。不要在 line 中预告飞机剧情。',
  'story 只有以下字段。to 从 lead 的纸飞机邻座中选。reply 选 accept 点头、relent 先摇头又改主意、decline 明确拒绝。end 选 keep 留下、return 还给发起人、pass 传给第三人。',
  'decline 时 end 必须是 keep。可加 join 让发起者的另一邻座举手接替，无人接替由发起者收回。pass 时必须写 join，选 to 的另一邻座。其他情况不要写 join。三人不能重复。',
  '优先满足本次纸飞机要求。接替或转交时从可行的三人配合中按该 lead 选择完整 story 对象。反馈里 paper 的 owner 是最终拿到飞机的人，中断时没有 owner。',
].join('\n');

function paperChoices(ids, relaxed) {
  const seats = Object.fromEntries(ids.map((id, i) => [id, ids.filter((_, j) => Math.abs(j - i) === 1)]));
  if (relaxed) return { 纸飞机邻座: seats, 纸飞机要求: '可以省略。两人时不写 join 或 pass。' };
  if (ids.length === 2) return { 纸飞机邻座: seats,
    纸飞机要求: '两人各写一条 story。一人发起时对方先拒绝后改口，再回传。另一人发起时让对方自己决定是否收下。不能写 join 或 pass。' };
  const [a, b, c] = ids;
  const turns = [a, c].map((end, i) => ({ lead: end,
    story: { to: b, reply: 'accept', end: 'pass', join: i ? a : c } }));
  for (const to of [a, c]) turns.push({ lead: b,
    story: { to, reply: 'decline', end: 'keep', join: to === a ? c : a } });
  return { 纸飞机邻座: seats, 可行的三人配合: turns,
    纸飞机要求: '三个 lead 各写一条 story。选一条拒绝接替、一条接力转交，保留这两条的 join。余下的 lead 让对方先犹豫再改口（reply 为 relent，end 自选 keep 或 return，不写 join）。由你决定谁接替、往哪边传、谁会回传。' };
}

const propDirection = relaxed => [
  relaxed ? '平时不必亮宝。只有动作需要物品时才写 prop，省略时用眼神或姿态表达，不在台词里预告道具。' :
  '随身物品是每幕可选的道具。给每幕一个不同的字符串字段 prop，写在 partner 之后。现场视情况采用一部分，眼神和节拍可呼应这个小动作，但不要在台词里许诺演出。',
  'show 从 lead 的插画掏出自己的物品炫耀，独演也行。borrow 由 lead 顺走 partner 的物品，得意一下就被物主夺回。tease 则用 lead 自己的物品逗 partner，被拍回来。',
  '借玩和逗弄必须有相邻 partner。不要选没有随身物品的物主，不要另写物品名称或坐标。这个动作与纸飞机 story 独立。留意最近表演过的 prop，换人或换玩法。',
].join('\n');

const motivation = [
  '先想一件具体的小事，给每幕加一个 "motive" 字段。只写如下英文值之一，写在 intent 之前。',
  'practice 独自摆弄或整理东西，race 蓄势想跑。这两种都可独处。entice 故意露个破绽引人注意，notice 被邻居的东西吸引，care 留意累了的伙伴。这三种要有 partner。',
  '用角色习惯、体力和最近的事决定动机。借玩优先 notice，逗弄优先 entice。只提议后续动作，前面的线索由浏览器演。别用台词解释动作，line 可以为空。',
  '反馈 unanswered 表示没人接茬，主角自己收好了东西。给对方留点时间，暂时换件事做。',
].join('\n');

export function messagesFor(stage, repair = '') {
  const execution = stage.recess?.execution;
  if (execution?.wishes) {
    const situation = {
      在场角色:stage.cast.map((id,i)=>({id,性格:characters[id],体力:stage.recess.energy[i]})),
      场地:execution.mode,最近的心愿:stage.recent,实际经历:execution.outcomes,
      最近来往:stage.recess.recent,
    };
    return [
      {role:'system',content:[
        '你听见几个孩子的心声。只给最想做点什么的孩子一个愿望，最多两人且不能重复。性格不同，体力最高4。愿望可以落空。',
        '只输出 JSON，形如 {"wishes":[{"lead":"本人ID","partner":"同伴ID","want":"company"}]}。ID 必须来自在场角色。',
        '独处时 partner 写 null，want 选 rest 想歇会儿、practice 琢磨自己的东西、explore 想看看别处。',
        '对同伴的愿望必须填另一人的 ID。curiosity 想看看对方在忙什么、company 想待在一起、play 想切磋、care 想照顾、mischief 想捉弄一下。',
        '允许 {"wishes":[]}。根据实际经历判断，刚被冷落或被躲开的孩子可以放弃。不要替同伴决定，也无需总有新愿望。',
        'bond 是已经发生的事。lead 拿过对方的东西 borrowed、玩笑被对方误会 mistaken、照顾过对方 helped，或向对方提防 guarded、退让 withdrew、道谢 thanked。尊重对方的反应，别反复逗同一个人。',
        repair && '请核对每个人的 ID 和愿望是否匹配，只给合法 JSON。',
      ].filter(Boolean).join('\n')},
      {role:'user',content:JSON.stringify(situation)},
    ];
  }
  const relaxed = execution?.relaxed;
  const paper = execution?.paper;
  const items = execution?.props && Object.fromEntries(stage.cast.filter(id => character(id).prop)
    .map(id => [id, character(id).prop]));
  const owner = items && Object.keys(items)[0];
  const messages = [
    { role: 'system', content: [direction(!!owner && !relaxed, relaxed, execution?.motives), !execution && stage.recess && recess,
      stage.recess?.guests && guests(relaxed), execution && responsive(relaxed),
      paper && paperDirection(relaxed), owner && propDirection(relaxed), execution?.motives && motivation].filter(Boolean).join('\n') },
    { role: 'user', content: JSON.stringify({
      cast: stage.cast, 队形: stage.axis === 'row' ? '从左到右' : '从上到下',
      角色: Object.fromEntries(stage.cast.map(id => [id, characters[id]])),
      可邀请的邻居: Object.fromEntries(stage.cast.map((id, i) => [id, stage.cast.filter((_, j) => Math.abs(j - i) === 1)])),
      最近演过: stage.recent.map(({ lead, partner, intent }) => [lead, partner, intent]),
      ...(stage.recess ? {
        ...(!execution && { 全班: Object.fromEntries(Object.entries(characters).map(([id, role]) => [id, role.split('。')[0]])),
          地点: landmarks }),
        体力上限为四: Object.fromEntries(stage.cast.map((id, i) => [id, stage.recess.energy[i]])),
        最近课间: stage.recess.recent,
      } : {}),
      ...(execution && {
        场地: execution.mode === 'compact' ? '紧凑' : '宽敞',
        可选玩法: Object.fromEntries(stage.cast.map((id, i) => [id,
          execution.options[i].map(([kind, to]) => ({ kind, to }))])),
        在场访客: execution.visitors, 执行反馈: execution.outcomes,
        ...(paper && paperChoices(paper, relaxed)),
        ...(owner && { 随身物品: items, 道具要求: relaxed ? '可选，独演只能用 show。' : stage.cast.length > 1
          ? '每幕写 prop，同一批尽量不重复。安排一人借玩 borrow，另一人逗弄 tease，独演时亮宝 show。轮换谁先出手，不必都找中间那位。'
          : '独演写 "prop":"show"，亮出自己的物品。' }),
      }),
      ...(repair ? { 格式复核: '请重新编排完整 JSON。尤其检查 ' + repair +
        (relaxed ? '。只选一位 lead' : '。各 lead 恰好一次') + '，partner 只能选其邻居或 null。' } : {}),
    }) },
  ];
  return messages;
}

export async function compose(stage, key, { signal, repair = '' } = {}) {
  const response = await fetch('https://api.minimax.cn/v1/chat/completions', {
    method: 'POST', redirect: 'error', signal: signal || AbortSignal.timeout(22000),
    headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model, reasoning_effort: 'low', reasoning_split: true, max_completion_tokens: 2600,
      messages: messagesFor(stage, repair),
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
  const reject = reason => { throw new Error('upstream_score_' + reason); };
  if (stage.recess?.execution?.wishes) return readWishes(value,stage.cast,reject);
  return readScore(value, stage.cast, cardIds, reject,
    stage.recess?.execution?.paper, stage.recess?.execution?.relaxed);
}
