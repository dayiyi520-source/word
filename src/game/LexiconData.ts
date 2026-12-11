import {
  BannerTokenFunc,
  BossWaveSpec,
  DynamicComboMatch,
  GrammarRole,
  LongSentenceSpec,
  SemanticTone,
  ShieldWeaknessKind,
  SlotTile,
  TileRole,
  WordPosTag,
  WordTileKind,
} from './types';

export interface EnemyWordTemplate {
  text: string;
  kind: WordTileKind;
  mutatedText?: string;
  damage: number;
  shieldValue: number;
  rewardAmmo: string[];
}

export const ENEMY_WORD_POOL: EnemyWordTemplate[] = [
  // High-risk time pressure (Shreddable!)
  { text: '顺便', kind: 'high_risk', damage: 14, shieldValue: 0, rewardAmmo: ['不改', '。'] },
  { text: '五分钟', kind: 'high_risk', damage: 16, shieldValue: 0, rewardAmmo: ['再说', '？'] },
  { text: '务必', kind: 'high_risk', damage: 18, shieldValue: 0, rewardAmmo: ['已读', '？'] },
  { text: '今晚', kind: 'high_risk', damage: 18, shieldValue: 0, rewardAmmo: ['下班', '。'] },
  { text: '马上', kind: 'high_risk', damage: 15, shieldValue: 0, rewardAmmo: ['乱回', '！'] },
  { text: '加急', kind: 'high_risk', damage: 17, shieldValue: 0, mutatedText: '加薪', rewardAmmo: ['拉屎', '中'] },
  { text: '通宵', kind: 'high_risk', damage: 22, shieldValue: 0, rewardAmmo: ['离职', '！！！'] },
  { text: '凌晨', kind: 'high_risk', damage: 20, shieldValue: 0, rewardAmmo: ['发疯', '！！！'] },

  // Pie-shield & Jargon (Mutable!)
  { text: '大饼', kind: 'pie_shield', mutatedText: '大屎', damage: 14, shieldValue: 18, rewardAmmo: ['大屎', '好饱'] },
  { text: '画大饼', kind: 'pie_shield', mutatedText: '画大霉', damage: 16, shieldValue: 22, rewardAmmo: ['好饱', '！'] },
  { text: '福报', kind: 'pie_shield', mutatedText: '祸报', damage: 15, shieldValue: 18, rewardAmmo: ['带薪', '中'] },
  { text: '赋能', kind: 'pie_shield', mutatedText: '负能', damage: 13, shieldValue: 16, rewardAmmo: ['赋能', '。'] },
  { text: '抓手', kind: 'pie_shield', mutatedText: '剁手', damage: 13, shieldValue: 16, rewardAmmo: ['抓手', '？'] },
  { text: '闭环', kind: 'pie_shield', mutatedText: '闭嘴', damage: 14, shieldValue: 18, rewardAmmo: ['闭嘴', '。'] },
  { text: '对齐', kind: 'pie_shield', mutatedText: '躺平', damage: 12, shieldValue: 15, rewardAmmo: ['摆烂', '吧'] },
  { text: '狼性', kind: 'pie_shield', mutatedText: '牛马', damage: 15, shieldValue: 16, rewardAmmo: ['牛马', '！'] },

  // Blame-shifting & normal
  { text: '甩锅', kind: 'normal', damage: 16, shieldValue: 0, rewardAmmo: ['甩锅', '归你'] },
  { text: '全责', kind: 'normal', damage: 18, shieldValue: 0, rewardAmmo: ['归你', '！'] },
  { text: '复盘', kind: 'normal', mutatedText: '翻盘', damage: 13, shieldValue: 0, rewardAmmo: ['不改', '。'] },
  { text: '催', kind: 'high_risk', damage: 15, shieldValue: 0, rewardAmmo: ['已读', '乱回'] },
  { text: '颗粒度', kind: 'normal', damage: 14, shieldValue: 10, rewardAmmo: ['念经', '？'] },
  { text: '周报', kind: 'normal', damage: 14, shieldValue: 0, rewardAmmo: ['摸鱼', '中'] },
  { text: 'OKR', kind: 'normal', damage: 15, shieldValue: 10, rewardAmmo: ['不干了', '！！！'] },
  { text: '@所有人', kind: 'high_risk', damage: 19, shieldValue: 0, rewardAmmo: ['工牌', '起飞'] },
];

export const MUTATION_MAP: Record<string, string> = {
  大饼: '大屎',
  画大饼: '画大霉',
  福报: '祸报',
  赋能: '负能',
  抓手: '剁手',
  闭环: '闭嘴',
  对齐: '躺平',
  狼性: '牛马',
  加急: '加薪',
  复盘: '翻盘',
  顺便: '顺便个屁',
  务必: '未必',
  今晚: '明早',
  甩锅: '接锅吧您',
};

export interface AmmoSpec {
  text: string;
  role: TileRole;
  grammarRole: GrammarRole;
  semanticTone: SemanticTone;
  baseDamage: number;
  punctBonus: number;
}

export const AMMO_SPECS: Record<string, AmmoSpec> = {
  // Core formula words
  已读: { text: '已读', role: 'word', grammarRole: 'subject', semanticTone: 'jargon', baseDamage: 10, punctBonus: 0 },
  乱回: { text: '乱回', role: 'word', grammarRole: 'verb', semanticTone: 'jargon', baseDamage: 10, punctBonus: 0 },
  带薪: { text: '带薪', role: 'word', grammarRole: 'subject', semanticTone: 'slacker', baseDamage: 10, punctBonus: 0 },
  拉屎: { text: '拉屎', role: 'word', grammarRole: 'verb', semanticTone: 'slacker', baseDamage: 10, punctBonus: 0 },
  中: { text: '中', role: 'word', grammarRole: 'particle', semanticTone: 'slacker', baseDamage: 10, punctBonus: 0 },
  收到: { text: '收到', role: 'word', grammarRole: 'subject', semanticTone: 'pierce', baseDamage: 10, punctBonus: 0 },
  不改: { text: '不改', role: 'word', grammarRole: 'verb', semanticTone: 'pierce', baseDamage: 10, punctBonus: 0 },
  明天: { text: '明天', role: 'word', grammarRole: 'subject', semanticTone: 'slacker', baseDamage: 10, punctBonus: 0 },
  再说: { text: '再说', role: 'word', grammarRole: 'verb', semanticTone: 'slacker', baseDamage: 10, punctBonus: 0 },
  吧: { text: '吧', role: 'word', grammarRole: 'particle', semanticTone: 'slacker', baseDamage: 10, punctBonus: 0 },
  甩锅: { text: '甩锅', role: 'word', grammarRole: 'subject', semanticTone: 'jargon', baseDamage: 10, punctBonus: 0 },
  归你: { text: '归你', role: 'word', grammarRole: 'verb', semanticTone: 'jargon', baseDamage: 10, punctBonus: 0 },
  离职: { text: '离职', role: 'word', grammarRole: 'verb', semanticTone: 'madness', baseDamage: 14, punctBonus: 0 },
  发疯: { text: '发疯', role: 'word', grammarRole: 'verb', semanticTone: 'madness', baseDamage: 14, punctBonus: 0 },
  不干了: { text: '不干了', role: 'word', grammarRole: 'verb', semanticTone: 'madness', baseDamage: 14, punctBonus: 0 },

  // Punctuation
  '。': { text: '。', role: 'punct', grammarRole: 'punct', semanticTone: 'pierce', baseDamage: 10, punctBonus: 10 },
  '？': { text: '？', role: 'punct', grammarRole: 'punct', semanticTone: 'jargon', baseDamage: 10, punctBonus: 10 },
  '！': { text: '！', role: 'punct', grammarRole: 'punct', semanticTone: 'jargon', baseDamage: 10, punctBonus: 15 },
  '！！！': { text: '！！！', role: 'punct', grammarRole: 'punct', semanticTone: 'madness', baseDamage: 10, punctBonus: 35 },

  // Extra rebellious & mutated ammo (accurate subject/verb/particle tags)
  摸鱼: { text: '摸鱼', role: 'word', grammarRole: 'verb', semanticTone: 'slacker', baseDamage: 10, punctBonus: 0 },
  摆烂: { text: '摆烂', role: 'word', grammarRole: 'verb', semanticTone: 'slacker', baseDamage: 10, punctBonus: 0 },
  下班: { text: '下班', role: 'word', grammarRole: 'subject', semanticTone: 'slacker', baseDamage: 10, punctBonus: 0 },
  打嗝: { text: '打嗝', role: 'word', grammarRole: 'verb', semanticTone: 'slacker', baseDamage: 10, punctBonus: 0 },
  好饱: { text: '好饱', role: 'word', grammarRole: 'subject', semanticTone: 'slacker', baseDamage: 10, punctBonus: 0 },
  咖啡: { text: '咖啡', role: 'word', grammarRole: 'subject', semanticTone: 'slacker', baseDamage: 10, punctBonus: 0 },
  工牌: { text: '工牌', role: 'word', grammarRole: 'subject', semanticTone: 'pierce', baseDamage: 10, punctBonus: 0 },
  起飞: { text: '起飞', role: 'word', grammarRole: 'verb', semanticTone: 'madness', baseDamage: 10, punctBonus: 0 },
  闭嘴: { text: '闭嘴', role: 'word', grammarRole: 'verb', semanticTone: 'pierce', baseDamage: 10, punctBonus: 0 },
  牛马: { text: '牛马', role: 'word', grammarRole: 'subject', semanticTone: 'pierce', baseDamage: 10, punctBonus: 0 },
  念经: { text: '念经', role: 'word', grammarRole: 'verb', semanticTone: 'jargon', baseDamage: 10, punctBonus: 0 },
  赋能: { text: '赋能', role: 'word', grammarRole: 'verb', semanticTone: 'jargon', baseDamage: 10, punctBonus: 0 },
  抓手: { text: '抓手', role: 'word', grammarRole: 'verb', semanticTone: 'jargon', baseDamage: 10, punctBonus: 0 },
  大饼: { text: '大饼', role: 'word', grammarRole: 'subject', semanticTone: 'jargon', baseDamage: 10, punctBonus: 0 },
  大屎: { text: '大屎', role: 'word', grammarRole: 'subject', semanticTone: 'pierce', baseDamage: 12, punctBonus: 0 },
  画大霉: { text: '画大霉', role: 'word', grammarRole: 'verb', semanticTone: 'pierce', baseDamage: 12, punctBonus: 0 },
  祸报: { text: '祸报', role: 'word', grammarRole: 'subject', semanticTone: 'pierce', baseDamage: 12, punctBonus: 0 },
  负能: { text: '负能', role: 'word', grammarRole: 'subject', semanticTone: 'jargon', baseDamage: 11, punctBonus: 0 },
  剁手: { text: '剁手', role: 'word', grammarRole: 'verb', semanticTone: 'madness', baseDamage: 12, punctBonus: 0 },
  躺平: { text: '躺平', role: 'word', grammarRole: 'verb', semanticTone: 'slacker', baseDamage: 11, punctBonus: 0 },
  加薪: { text: '加薪', role: 'word', grammarRole: 'subject', semanticTone: 'slacker', baseDamage: 12, punctBonus: 0 },
  翻盘: { text: '翻盘', role: 'word', grammarRole: 'verb', semanticTone: 'pierce', baseDamage: 12, punctBonus: 0 },
  顺便个屁: { text: '顺便个屁', role: 'word', grammarRole: 'verb', semanticTone: 'madness', baseDamage: 12, punctBonus: 0 },
  未必: { text: '未必', role: 'word', grammarRole: 'particle', semanticTone: 'jargon', baseDamage: 10, punctBonus: 0 },
  明早: { text: '明早', role: 'word', grammarRole: 'subject', semanticTone: 'slacker', baseDamage: 11, punctBonus: 0 },
  接锅吧您: { text: '接锅吧您', role: 'word', grammarRole: 'verb', semanticTone: 'pierce', baseDamage: 13, punctBonus: 0 },
};

export function getAmmoSpec(text: string): AmmoSpec {
  const known = AMMO_SPECS[text];
  if (known) return known;
  const isPunct = ['。', '？', '！', '！！！'].includes(text);
  return {
    text,
    role: isPunct ? 'punct' : 'word',
    grammarRole: isPunct ? 'punct' : 'verb',
    semanticTone: text === '！！！' ? 'madness' : isPunct ? 'jargon' : 'pierce',
    baseDamage: 10,
    punctBonus: text === '！！！' ? 35 : text === '！' ? 15 : isPunct ? 10 : 0,
  };
}

export const FALLBACK_BASIC_AMMO: string[] = [
  '收到',
  '不改',
  '。',
  '明天',
  '再说',
  '吧',
  '已读',
  '乱回',
  '？',
  '带薪',
  '拉屎',
  '中',
  '甩锅',
  '归你',
  '！',
  '摸鱼',
];

export const STAGE_AMMO_DECK: Record<number, string[]> = {
  1: ['顺便', '大饼', '五分钟'],
  2: ['画大饼', '福报', '大饼', '赋能', '抓手', '顺便', '五分钟', '加急'],
  3: ['五分钟', '务必', '马上', '全责', '顺便', '今晚', '大饼', '闭环'],
  4: ['对齐', '闭环', '狼性', '顺便', '五分钟', '马上', '大饼', '福报'],
  5: ['通宵', '凌晨', '务必', '马上', '全责', 'OKR', '画大饼', '周报'],
  6: ['甩锅', '大饼', '通宵', '凌晨', '务必', '马上', '全责', '对齐', '闭环', 'OKR', '@所有人'],
  7: ['甩锅', '全责', '复盘', '闭环', '顺便', '马上'],
  8: ['对齐', '颗粒度', 'OKR', '闭环', '五分钟', '周报'],
  9: ['@所有人', '通宵', '凌晨', '务必', '马上', '催'],
  10: ['带薪', '拉屎', '摸鱼', '福报', '大饼', '顺便'],
  11: ['赋能', '抓手', '狼性', '对齐', '闭环', '颗粒度'],
  12: ['甩锅', '大饼', '通宵', '对齐', '闭环', 'OKR', '@所有人', '全责', '颗粒度'],
  999: [
    '顺便', '大饼', '画大饼', '福报', '五分钟', '加急', '对齐', '闭环', '赋能',
    '甩锅', '通宵', '凌晨', '全责', 'OKR', '@所有人', '颗粒度', '周报', '狼性'
  ],
};

export const FALLBACK_QUIPS: string[] = [
  '“虽然完全没逻辑，但老板CPU直接烧干了！”',
  '“工位自言自语+1，周边同事纷纷戴上降噪耳机。”',
  '“字不惊人死不休，靠纯正疯感逼退三米！”',
  '“语义已碎成二维码，甲方扫完当场沉默。”',
  '“只要我发疯够快，PUA就追不上我的脑回路！”',
];

export const GARBLED_GLYPHS = ['▓▒░', '※§╬', '¤ØΨ', '╳@#', '∆≈≠'];

export const WORKPLACE_LONG_SENTENCES: LongSentenceSpec[] = [
  {
    fullText: '这个很简单，你今晚顺便加班搞定！',
    tokens: ['这', '个', '很', '简', '单', '，', '你', '今', '晚', '顺', '便', '加', '班', '搞', '定', '！'],
    keywords: ['你', '搞', '定'],
    chatTag: '崔主管 · 工作大群',
  },
  {
    fullText: '你先按这个跑一版，明天再对齐！',
    tokens: ['你', '先', '按', '这', '个', '跑', '一', '版', '，', '明', '天', '再', '对', '齐', '！'],
    keywords: ['你', '先', '跑'],
    chatTag: '崔主管 · @所有人',
  },
  {
    fullText: '周末不强制，大家自愿支持一下！',
    tokens: ['周', '末', '不', '强', '制', '，', '大', '家', '自', '愿', '支', '持', '一', '下', '！'],
    keywords: ['不', '自', '愿'],
    chatTag: '部门群 · 老板',
  },
  {
    fullText: '这是锻炼你，年轻人不要只看钱！',
    tokens: ['这', '是', '锻', '炼', '你', '，', '年', '轻', '人', '不', '要', '只', '看', '钱', '！'],
    keywords: ['钱', '要', '看'],
    chatTag: '老板私聊',
  },
  {
    fullText: '收到请回复，今晚务必不准下班！',
    tokens: ['收', '到', '请', '回', '复', '，', '今', '晚', '务', '必', '不', '准', '下', '班', '！'],
    keywords: ['下', '班', '准'],
    chatTag: '项目应急群 · @所有人',
  },
  {
    fullText: '就改一点点，很快的根本不麻烦！',
    tokens: ['就', '改', '一', '点', '点', '，', '很', '快', '的', '根', '本', '不', '麻', '烦', '！'],
    keywords: ['不', '改'],
    chatTag: '甲方对接群',
  },
  {
    fullText: '能者多劳嘛，帮我顺手全做完吧！',
    tokens: ['能', '者', '多', '劳', '嘛', '，', '帮', '我', '顺', '手', '全', '做', '完', '吧', '！'],
    keywords: ['帮', '做', '完'],
    chatTag: '崔主管 · 老板私聊',
  },
  {
    fullText: '再开半小时，大家别急着下班走！',
    tokens: ['再', '开', '半', '小', '时', '，', '大', '家', '别', '急', '着', '下', '班', '走', '！'],
    keywords: ['别', '走', '下', '班'],
    chatTag: '周会通知群',
  },
  {
    fullText: '大家辛苦顶一下，年底发大红包！',
    tokens: ['大', '家', '辛', '苦', '顶', '一', '下', '，', '年', '底', '发', '大', '红', '包', '！'],
    keywords: ['发', '红', '包'],
    chatTag: '公司全员群 · 老板',
  },
  {
    fullText: '需求不急的，明早八点前发我就行！',
    tokens: ['需', '求', '不', '急', '的', '，', '明', '早', '八', '点', '前', '发', '我', '就', '行', '！'],
    keywords: ['不', '急', '发'],
    chatTag: '产品需求群 · @你',
  },
  {
    fullText: '我们是一家人，别老计较加班费！',
    tokens: ['我', '们', '是', '一', '家', '人', '，', '别', '老', '计', '较', '加', '班', '费', '！'],
    keywords: ['费', '加', '班'],
    chatTag: '部门团建群 · 老板',
  },
  {
    fullText: '五分钟出个方案，应该不难吧？',
    tokens: ['五', '分', '钟', '出', '个', '方', '案', '，', '应', '该', '不', '难', '吧', '？'],
    keywords: ['不', '难', '出'],
    chatTag: '崔主管 · @你',
  },
  {
    fullText: '想想办法，今天怎么也得赶赶进度！',
    tokens: ['想', '想', '办', '法', '，', '今', '天', '怎', '么', '也', '得', '赶', '赶', '进', '度', '！'],
    keywords: ['赶', '想', '办'],
    chatTag: '崔主管 · 工作大群',
  },
  {
    fullText: '改改细节，这个方案再磨磨就能过！',
    tokens: ['改', '改', '细', '节', '，', '这', '个', '方', '案', '再', '磨', '磨', '就', '能', '过', '！'],
    keywords: ['改', '磨', '过'],
    chatTag: '甲方对接群 · @你',
  },
];

const PUNCT_SET = new Set(['，', '。', '！', '？', '！！！']);

const SUB_CHAR_SET = new Set([
  '你', '我', '他', '她', '们', '大', '家', '人', '年', '轻', '钱',
  '周', '末', '今', '晚', '明', '天', '早', '点', '半', '小', '时',
  '五', '分', '钟', '八', '这', '个', '一', '版', '红', '包', '需',
  '求', '方', '案', '班', '费', '手', '者', '劳', '细', '节', '办',
  '法', '进', '度', '底', '前', '的', '了', '嘛', '吧', '根', '本',
]);

const CONNECTOR_CHAR_SET = new Set([
  '，', '。', '？', '顺', '便', '再', '就', '并', '但', '而', '只', '嘛', '的', '呢',
]);

export function classifyCharPos(ch: string): WordPosTag {
  if (PUNCT_SET.has(ch)) return 'PUNCT';
  if (SUB_CHAR_SET.has(ch)) return 'SUB';
  return 'VERB';
}

export function classifyTokenFunc(ch: string): BannerTokenFunc | undefined {
  if (ch === '！' || ch === '！！！') return 'blast';
  if (ch === '不') return 'freeze';
  if (CONNECTOR_CHAR_SET.has(ch)) return 'connector';
  return undefined;
}

export const MENTION_ALL_SENTENCES: LongSentenceSpec[] = [
  {
    fullText: '@全体成员，今晚线上通宵不准睡！',
    tokens: ['今', '晚', '线', '上', '，', '通', '宵', '赶', '工', '不', '准', '睡', '！'],
    keywords: ['不', '睡', '通'],
    chatTag: '@全体成员 · 紧急加急',
    specialKind: 'mention_all',
  },
  {
    fullText: '@全体成员，所有需求五分钟后重改！',
    tokens: ['所', '有', '需', '求', '，', '五', '分', '钟', '全', '重', '改', '！'],
    keywords: ['改', '重', '全'],
    chatTag: '@全体成员 · 老板急催',
    specialKind: 'mention_all',
  },
];

export const RECALL_BOMB_SENTENCES: LongSentenceSpec[] = [
  {
    fullText: '撤回中...刚说的加薪不算数！',
    tokens: ['刚', '说', '的', '加', '薪', '，', '统', '统', '不', '算', '数', '！'],
    keywords: ['加', '薪', '算'],
    chatTag: '老板 · 撤回中',
    specialKind: 'recalling',
  },
  {
    fullText: '撤回中...那个锅全归你背！',
    tokens: ['那', '个', '锅', '，', '今', '天', '全', '部', '归', '你', '背', '！'],
    keywords: ['归', '你', '锅'],
    chatTag: '崔主管 · 撤回中',
    specialKind: 'recalling',
  },
];

export function evaluateSentenceCombo(
  slots: (SlotTile | null)[],
  tutorialOnlyFormal = false
): DynamicComboMatch | null {
  const filled = slots.filter((t): t is SlotTile => t !== null);
  if (filled.length === 0) return null;

  // 1. Check 连环暴击: same VERB repeated >= 2 times + exclamation mark '！'
  const verbCounts = new Map<string, number>();
  let maxVerbRepeat = 0;
  for (const t of filled) {
    if (t.posTag === 'VERB') {
      const next = (verbCounts.get(t.text) ?? 0) + 1;
      verbCounts.set(t.text, next);
      if (next > maxVerbRepeat) maxVerbRepeat = next;
    }
  }
  const hasExclamation = filled.some((t) => t.text === '！' || t.text === '！！！');
  if (!tutorialOnlyFormal && maxVerbRepeat >= 2 && hasExclamation) {
    return {
      kind: 'madness_repeat',
      title: `连环暴击 ×${maxVerbRepeat}`,
      effectLabel: '叠词狂轰 · 暴击加伤 + 强震',
      color: '#EC4899',
      accentColor: '#FCE7F3',
      icon: 'burst',
      bonusDamage: 20 * maxVerbRepeat,
      damageMult: 1.25 + (maxVerbRepeat - 2) * 0.35,
      shieldBonusDamage: 14 * maxVerbRepeat,
      repeatCount: maxVerbRepeat,
      interruptBanner: false,
      slowArenaSec: 0,
      healEndurance: 0,
      shakePower: 10 + maxVerbRepeat * 3,
    };
  }

  const posSeq = filled.map((t) => t.posTag);
  const firstPos = posSeq[0];

  // Helper: check if tagA appears at idx >= 1 and tagB appears strictly after tagA
  const hasOrderedAfterStart = (tagA: WordPosTag, tagB: WordPosTag): boolean => {
    const idxA = posSeq.indexOf(tagA, 1);
    if (idxA === -1) return false;
    return posSeq.indexOf(tagB, idxA + 1) !== -1;
  };

  // 2. Check 正装怼人: 主 + 动 + 标
  if (firstPos === 'SUB' && hasOrderedAfterStart('VERB', 'PUNCT')) {
    return {
      kind: 'formal_pierce',
      title: '正装怼人',
      effectLabel: '主+动+标 · 稳定高伤破盾',
      color: '#0284C7',
      accentColor: '#E0F2FE',
      icon: 'shield',
      bonusDamage: 26,
      damageMult: 1.3,
      shieldBonusDamage: 28,
      repeatCount: 0,
      interruptBanner: false,
      slowArenaSec: 0,
      healEndurance: 0,
      shakePower: 9,
    };
  }

  // 3. Check 反问扎心: 标 + 主 + 动
  if (!tutorialOnlyFormal && firstPos === 'PUNCT' && hasOrderedAfterStart('SUB', 'VERB')) {
    return {
      kind: 'inverted_retort',
      title: '反问扎心',
      effectLabel: '标+主+动 · 反问打断 + 额外破盾',
      color: '#7C3AED',
      accentColor: '#F3E8FF',
      icon: 'bolt',
      bonusDamage: 24,
      damageMult: 1.28,
      shieldBonusDamage: 34,
      repeatCount: 0,
      interruptBanner: true,
      slowArenaSec: 2.0,
      healEndurance: 0,
      shakePower: 10,
    };
  }

  // 4. Check 摆烂回击: 动 + 主 + 标
  if (!tutorialOnlyFormal && firstPos === 'VERB' && hasOrderedAfterStart('SUB', 'PUNCT')) {
    return {
      kind: 'slacker_chill',
      title: '摆烂回击',
      effectLabel: '动+主+标 · 回血减压 + 全场降速',
      color: '#16A34A',
      accentColor: '#DCFCE7',
      icon: 'coffee',
      bonusDamage: 18,
      damageMult: 1.2,
      shieldBonusDamage: 20,
      repeatCount: 0,
      interruptBanner: false,
      slowArenaSec: 3.2,
      healEndurance: 8,
      shakePower: 8,
    };
  }

  // 5. Base fallback: never blocks firing, but clearly low scratch damage ("未成句 · 刮痧")
  let nextHint = tutorialOnlyFormal
    ? '按【主 → 动 → 标】点选成句'
    : '未成句(刮痧) · 凑招式伤翻倍';
  if (tutorialOnlyFormal) {
    if (!posSeq.includes('SUB')) {
      nextHint = '先点蓝色【主】字（如「你」）';
    } else if (firstPos === 'SUB' && !posSeq.includes('VERB')) {
      nextHint = '再点橙色【动】字（如「搞」）';
    } else if (firstPos === 'SUB' && posSeq.includes('VERB') && !posSeq.includes('PUNCT')) {
      nextHint = '最后点紫色【标】「！」成句';
    } else if (firstPos !== 'SUB') {
      nextHint = '点下方槽位退回，先放【主】字';
    }
  } else {
    if (firstPos === 'SUB' && !posSeq.includes('VERB')) {
      nextHint = '再点 动 + 标 → 正装怼人';
    } else if (firstPos === 'SUB' && posSeq.includes('VERB') && !posSeq.includes('PUNCT')) {
      nextHint = '再点 标 → 正装怼人';
    } else if (firstPos === 'PUNCT' && !posSeq.includes('SUB')) {
      nextHint = '再点 主 + 动 → 反问扎心';
    } else if (firstPos === 'PUNCT' && posSeq.includes('SUB') && !posSeq.includes('VERB')) {
      nextHint = '再点 动 → 反问扎心';
    } else if (firstPos === 'VERB' && maxVerbRepeat >= 2 && !hasExclamation) {
      nextHint = '再点「！」→ 连环暴击';
    } else if (firstPos === 'VERB' && !posSeq.includes('SUB')) {
      nextHint = '再点 主 + 标 → 摆烂回击';
    } else if (firstPos === 'VERB' && posSeq.includes('SUB') && !posSeq.includes('PUNCT')) {
      nextHint = '再点 标 → 摆烂回击';
    }
  }

  return {
    kind: 'normal_counter',
    title: '未成句·刮痧',
    effectLabel: nextHint,
    color: '#64748B',
    accentColor: '#F1F5F9',
    icon: 'sparkle',
    bonusDamage: 0,
    damageMult: 0.45,
    shieldBonusDamage: 0,
    repeatCount: 0,
    interruptBanner: false,
    slowArenaSec: 0,
    healEndurance: 0,
    shakePower: 3,
  };
}

export function getShieldWeaknessCondition(weakness: ShieldWeaknessKind): string {
  switch (weakness) {
    case 'blame':
      return '含「你/搞/改」或 主+动+标';
    case 'retort':
      return '含「？」或 标+主+动';
    case 'madness':
      return '含「！」或 同动×2+！';
    case 'slacker':
      return '含「不/走/下/班/钱」或 动+主+标';
  }
}

export function checkShieldWeakness(
  weakness: ShieldWeaknessKind,
  combo: DynamicComboMatch | null,
  filled: SlotTile[]
): boolean {
  if (weakness === 'retort') {
    return combo?.kind === 'inverted_retort' || filled.some((t) => t.text === '？');
  }
  if (weakness === 'blame') {
    return (
      combo?.kind === 'formal_pierce' ||
      filled.some((t) => ['你', '改', '搞', '做', '完', '发', '跑', '顶', '帮', '归', '背'].includes(t.text))
    );
  }
  if (weakness === 'madness') {
    return (
      combo?.kind === 'madness_repeat' ||
      filled.some((t) => t.text === '！' || t.text === '！！！')
    );
  }
  // 'slacker'
  return (
    combo?.kind === 'slacker_chill' ||
    filled.some((t) => ['不', '走', '下', '班', '钱', '嘛', '吧', '睡'].includes(t.text))
  );
}

export function getWeaknessProgressHint(
  weakness: ShieldWeaknessKind,
  combo: DynamicComboMatch | null,
  filled: SlotTile[]
): { hit: boolean; hint: string } {
  const hit = checkShieldWeakness(weakness, combo, filled);
  if (hit) {
    return { hit: true, hint: '已命中弱点 ×1.65' };
  }
  switch (weakness) {
    case 'blame':
      return { hit: false, hint: '差「你/搞」或 主+动+标' };
    case 'retort':
      return { hit: false, hint: '差「？」或 标+主+动' };
    case 'madness':
      return { hit: false, hint: '差「！」或 同动+！' };
    case 'slacker':
      return { hit: false, hint: '差「不/走/下/班」或 动+主+标' };
  }
}

export const BOSS_WAVES: BossWaveSpec[] = [
  { bossName: '崔主管', statusHint: '正在疯狂派活…', maxShield: 100, weaknessKind: 'blame', weaknessTag: '怕甩锅' },
  { bossName: '崔主管', statusHint: '画饼充能中！', maxShield: 120, weaknessKind: 'retort', weaknessTag: '怕反问' },
  { bossName: '画饼总监', statusHint: 'Deadline 催命！', maxShield: 145, weaknessKind: 'madness', weaknessTag: '怕发疯' },
  { bossName: 'OKR判官', statusHint: '需求反复横跳！', maxShield: 170, weaknessKind: 'slacker', weaknessTag: '怕摸鱼' },
  { bossName: '催命老板', statusHint: '高压话术狂轰！', maxShield: 200, weaknessKind: 'retort', weaknessTag: '怕反问' },
];

export const BOSS_DISPATCH_QUOTES: string[] = [
  '“这个很简单，今晚顺便搞定！”',
  '“先按这个跑一版，明天对齐！”',
  '“周末不强制，大家自愿支持！”',
  '“年轻人多锻炼，别只盯着钱！”',
  '“五分钟能出吧？等着用呢！”',
  '“我们是一家人，别谈加班费！”',
  '“客户说就改一点，很快不麻烦！”',
  '“能者多劳嘛，顺手全做完吧！”',
  '“大家辛苦顶一下，年底发红包！”',
  '“再拉长半小时会，别急着走！”',
];

export const BOSS_HIT_QUOTES: string[] = [
  '“喂！你别断章取义啊！！”',
  '“我不是那个意思！！”',
  '“怎么把话原封不动甩回来了？！”',
  '“咳…你这字是跟谁学的？！”',
];

