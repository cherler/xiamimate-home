// Optional direction for a particular card. Membership and order always come
// from the gallery. Both the browser and MiniMax use the same temperament.
const portraits = {
  'runner': {
    prop: '海风飞板',
    trait: 'skater', nature: 'bold', favorite: 'chase', friend: 'games', place: 'logo',
    bio: '踩着飞板沿厦门海岸追风。起跑前压低重心，看到空隙就腾空滑过，落地才回头看伙伴跟上没有。',
  },
  'cards': {
    prop: '信使鸮星卡',
    trait: 'messenger', nature: 'playful', favorite: 'visit', friend: 'chess', place: 'blog',
    bio: '爱卖关子的信使鸮。先歪头偷瞄，再把牌藏一下，等对方靠近才亮牌。常找星弈旅团切磋，也会给急着跑的一路疾行捎信。别人犹豫就等一拍，拒绝就收牌。',
  },
  'chess': {
    prop: '三星棋子',
    trait: 'strategist', nature: 'curious', favorite: 'swap', friend: 'cards', place: 'filters',
    bio: '带队布阵的棋手。先看两边的空位，犹豫一下再一步落定，喜欢邀请邻座换位，被拒绝就换个布局。',
  },
  'guard': {
    prop: '守护塔',
    trait: 'guardian', nature: 'bold', favorite: 'chase', friend: 'games', place: 'logo',
    bio: '爱操心的塔防小队长，先站稳再给同伴挡下一波。邻居加速时容易误以为警报响了。',
  },
  'games': {
    prop: '漂移赛车',
    trait: 'rascal', nature: 'playful', favorite: 'visit', friend: 'cslab', place: 'coffee',
    bio: '等发车的淘气赛车手，起步前会压低身子，想超车又舍不得撞到人。喜欢和快动作较劲。',
  },
  'chaoshengli': {
    prop: '一碗鱼丸',
    trait: 'host', nature: 'shy', favorite: 'hide', friend: 'putian-voice', place: 'coffee',
    bio: '端着第一锅鱼丸的小摊主，走得慢，先稳住热汤，再招呼邻居来尝。被催会躲一下。',
  },
  'crossborder': {
    prop: '跨境包裹',
    trait: 'weigher', nature: 'curious', favorite: 'swap', friend: 'astrolabe', place: 'filters',
    bio: '习惯掂量单件利润的掌柜，像一杆秤那样左右衡量，发现算漏了运费会顿住重算。',
  },
  'putian-voice': {
    prop: '录音话筒',
    trait: 'echo', nature: 'shy', favorite: 'hide', friend: 'chaoshengli', place: 'blog',
    bio: '安静收集莆田话的听众，常把耳朵凑过去，再试着学邻居最后一个音的节奏。',
  },
  'astrolabe': {
    prop: '星环仪',
    trait: 'observer', nature: 'curious', favorite: 'explore', friend: 'model-lab', place: 'footer',
    bio: '爱看组件怎样接力的观察员，会跟着信号从这一端望向另一端，等对方回应才继续。',
  },
  'atlas': {
    prop: '巨像藏卡',
    trait: 'collector', nature: 'playful', favorite: 'swap', friend: 'model-lab', place: 'github',
    bio: '收藏模型巨像卡牌，得意时倾出一角给人看，听到别人翻牌又会探头。',
  },
  'cslab': {
    prop: '二叉树',
    trait: 'organizer', nature: 'bold', favorite: 'visit', friend: 'guard', place: 'filters',
    bio: '认真按步骤做实验，一格一格地停顿。队伍乱了会试着把大家的节拍排齐。',
  },
  'model-lab': {
    prop: '预测折线图',
    trait: 'forecaster', nature: 'curious', favorite: 'explore', friend: 'atlas', place: 'about',
    bio: '喜欢拿预测和实际对照，先试探一下，看到邻居反应再修正幅度，有时猜错了会退回来。',
  },
};

const temperaments = [
  { nature: 'shy', favorite: 'hide', place: 'coffee', bio: '慢热，先从同伴背后探头，看到回应才靠近。' },
  { nature: 'curious', favorite: 'explore', place: 'blog', bio: '好奇，喜欢独自找线索，再回去告诉邻居。' },
  { nature: 'playful', favorite: 'visit', place: 'logo', bio: '淘气，爱找同伴玩，见对方迟疑会先停一下。' },
  { nature: 'bold', favorite: 'swap', place: 'filters', bio: '果断，喜欢招呼伙伴换座，没得到回应就让开。' },
];

export function character(id) {
  if (Object.hasOwn(portraits, id)) return portraits[id];
  // Keep a newcomer recognizable across reordering, filtering and reloads.
  let seed = 0;
  for (const letter of id) seed = (Math.imul(seed, 31) + letter.charCodeAt(0)) >>> 0;
  const traits = temperaments[seed % temperaments.length];
  return { ...traits, trait: traits.nature === 'playful' ? 'rascal' : 'newcomer',
    reach: .78 + (seed % 37) / 100, lift: .85 + (seed % 41) / 100, lean: .55 + (seed % 59) / 100 };
}
