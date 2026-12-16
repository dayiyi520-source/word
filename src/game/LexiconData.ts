import {
  BannerTokenFunc,
  BossVisualId,
  BossWaveSpec,
  DynamicComboKind,
  DynamicComboMatch,
  GrammarRole,
  LongSentenceSpec,
  SemanticTone,
  ShieldWeaknessKind,
  SlotTile,
  SpeakerSide,
  SyntaxRuleMode,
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

export const TUTORIAL_SENTENCE: LongSentenceSpec = {
  fullText: '这个很简单，你今晚顺便加班搞定！',
  tokens: ['这', '个', '很', '简', '单', '，', '你', '今', '晚', '顺', '便', '加', '班', '搞', '定', '！'],
  keywords: ['你', '搞', '定'],
  chatTag: '崔主管 · 新手教学',
  lengthTier: 'medium',
  topicTags: ['rush'],
};

export const TUTORIAL_WAVE2_SENTENCE: LongSentenceSpec = {
  fullText: '画个大饼不谈钱，你先干！',
  tokens: ['画', '个', '大', '饼', '不', '谈', '钱', '，', '你', '先', '干', '！'],
  keywords: ['饼', '你', '干'],
  chatTag: '画饼总监 · 实战教学',
  lengthTier: 'short',
  topicTags: ['pie'],
};

export const WORKPLACE_LONG_SENTENCES: LongSentenceSpec[] = [
  // =========================================================================
  // SHORT TIER (8-10 tokens): Easy mode ("轻松" · 专注学会 切→排→甩)
  // =========================================================================
  {
    fullText: '很简单，你今晚搞定！',
    tokens: ['很', '简', '单', '，', '你', '今', '晚', '搞', '定', '！'],
    keywords: ['你', '搞'],
    chatTag: '画饼总监 · 私聊',
    lengthTier: 'short',
    topicTags: ['pie'],
  },
  {
    fullText: '先跑一版，明天对齐！',
    tokens: ['先', '跑', '一', '版', '，', '明', '天', '对', '齐', '！'],
    keywords: ['跑', '齐'],
    chatTag: '画饼总监 · @你',
    lengthTier: 'short',
    topicTags: ['pie', 'rush'],
  },
  {
    fullText: '画个大饼，年底发钱！',
    tokens: ['画', '个', '大', '饼', '，', '年', '底', '发', '钱', '！'],
    keywords: ['大', '饼', '钱'],
    chatTag: '画饼总监 · 部门群',
    lengthTier: 'short',
    topicTags: ['pie'],
  },
  {
    fullText: '别看钱，这是锻炼你！',
    tokens: ['别', '看', '钱', '，', '这', '是', '锻', '炼', '你', '！'],
    keywords: ['钱', '你'],
    chatTag: '老板私聊',
    lengthTier: 'short',
    topicTags: ['pie'],
  },
  {
    fullText: '改一点，五分钟就好！',
    tokens: ['改', '一', '点', '，', '五', '分', '钟', '就', '好', '！'],
    keywords: ['改', '五'],
    chatTag: '甲方对接群',
    lengthTier: 'short',
    topicTags: ['pie', 'rush'],
  },
  {
    fullText: '加把劲，明年升职你！',
    tokens: ['加', '把', '劲', '，', '明', '年', '升', '职', '你', '！'],
    keywords: ['升', '你'],
    chatTag: '画饼总监 · 团建群',
    lengthTier: 'short',
    topicTags: ['pie'],
  },
  {
    fullText: '收到回，今晚别走！',
    tokens: ['收', '到', '回', '，', '今', '晚', '别', '走', '！'],
    keywords: ['走', '回'],
    chatTag: '应急通知群',
    lengthTier: 'short',
    topicTags: ['pie', 'rush'],
  },
  {
    fullText: '这锅大，你先背着！',
    tokens: ['这', '锅', '大', '，', '你', '先', '背', '着', '！'],
    keywords: ['锅', '你'],
    chatTag: '工作大群',
    lengthTier: 'short',
    topicTags: ['pie', 'blame'],
  },
  {
    fullText: '多做事，期权会翻倍！',
    tokens: ['多', '做', '事', '，', '期', '权', '会', '翻', '倍', '！'],
    keywords: ['期', '倍'],
    chatTag: '画饼大会群',
    lengthTier: 'short',
    topicTags: ['pie'],
  },
  {
    fullText: '加个班，应该不难吧？',
    tokens: ['加', '个', '班', '，', '应', '该', '不', '难', '吧', '？'],
    keywords: ['班', '不'],
    chatTag: '部门群 · @你',
    lengthTier: 'short',
    topicTags: ['pie', 'rush'],
  },
  {
    fullText: '画饼归画饼，活你干！',
    tokens: ['画', '饼', '归', '画', '饼', '，', '活', '你', '干', '！'],
    keywords: ['饼', '你', '干'],
    chatTag: '画饼总监 · 晨会',
    lengthTier: 'short',
    topicTags: ['pie'],
  },
  {
    fullText: '期权很香，你别问钱！',
    tokens: ['期', '权', '很', '香', '，', '你', '别', '问', '钱', '！'],
    keywords: ['期', '钱', '你'],
    chatTag: '画饼总监 · 私聊',
    lengthTier: 'short',
    topicTags: ['pie'],
  },
  {
    fullText: '锅归你们，功劳归我！',
    tokens: ['锅', '归', '你', '们', '，', '功', '劳', '归', '我', '！'],
    keywords: ['锅', '我', '你'],
    chatTag: '甩锅副总 · 群聊',
    lengthTier: 'short',
    topicTags: ['blame', 'pie'],
  },
  {
    fullText: '五分钟，马上发我啊！',
    tokens: ['五', '分', '钟', '，', '马', '上', '发', '我', '啊', '！'],
    keywords: ['发', '我'],
    chatTag: '崔主管 · 急催',
    lengthTier: 'short',
    topicTags: ['rush', 'pie'],
  },
  {
    fullText: '别想跑，这事问你呢？',
    tokens: ['别', '想', '跑', '，', '这', '事', '问', '你', '呢', '？'],
    keywords: ['跑', '你', '？'],
    chatTag: '甩锅副总 · @你',
    lengthTier: 'short',
    topicTags: ['blame', 'pie'],
  },
  {
    fullText: '升职加薪，明年再谈！',
    tokens: ['升', '职', '加', '薪', '，', '明', '年', '再', '谈', '！'],
    keywords: ['薪', '年'],
    chatTag: '画饼总监 · 年会',
    lengthTier: 'short',
    topicTags: ['pie'],
  },
  {
    fullText: '再改一版，我马上要！',
    tokens: ['再', '改', '一', '版', '，', '我', '马', '上', '要', '！'],
    keywords: ['改', '要'],
    chatTag: '甲方对接群',
    lengthTier: 'short',
    topicTags: ['rush', 'pie'],
  },

  // =========================================================================
  // MEDIUM TIER (12-16 tokens): Normal mode ("普通" · 看弱点选句式)
  // =========================================================================
  {
    fullText: '这个很简单，你今晚顺便加班搞定！',
    tokens: ['这', '个', '很', '简', '单', '，', '你', '今', '晚', '顺', '便', '加', '班', '搞', '定', '！'],
    keywords: ['你', '搞', '定'],
    chatTag: '崔主管 · 工作大群',
    lengthTier: 'medium',
    topicTags: ['rush', 'blame'],
  },
  {
    fullText: '你先按这个跑一版，明天再对齐！',
    tokens: ['你', '先', '按', '这', '个', '跑', '一', '版', '，', '明', '天', '再', '对', '齐', '！'],
    keywords: ['你', '先', '跑'],
    chatTag: '崔主管 · @所有人',
    lengthTier: 'medium',
    topicTags: ['rush', 'pie'],
  },
  {
    fullText: '周末不强制，大家自愿支持一下！',
    tokens: ['周', '末', '不', '强', '制', '，', '大', '家', '自', '愿', '支', '持', '一', '下', '！'],
    keywords: ['不', '自', '愿'],
    chatTag: '部门群 · 老板',
    lengthTier: 'medium',
    topicTags: ['pie', 'blame'],
  },
  {
    fullText: '这是锻炼你，年轻人不要只看钱！',
    tokens: ['这', '是', '锻', '炼', '你', '，', '年', '轻', '人', '不', '要', '只', '看', '钱', '！'],
    keywords: ['钱', '要', '看'],
    chatTag: '画饼总监 · 私聊',
    lengthTier: 'medium',
    topicTags: ['pie'],
  },
  {
    fullText: '收到请回复，今晚务必不准下班！',
    tokens: ['收', '到', '请', '回', '复', '，', '今', '晚', '务', '必', '不', '准', '下', '班', '！'],
    keywords: ['下', '班', '准'],
    chatTag: '崔主管 · 急催群',
    lengthTier: 'medium',
    topicTags: ['rush'],
  },
  {
    fullText: '就改一点点，很快的根本不麻烦！',
    tokens: ['就', '改', '一', '点', '点', '，', '很', '快', '的', '根', '本', '不', '麻', '烦', '！'],
    keywords: ['不', '改'],
    chatTag: '甲方对接群',
    lengthTier: 'medium',
    topicTags: ['rush', 'blame'],
  },
  {
    fullText: '能者多劳嘛，帮我顺手全做完吧！',
    tokens: ['能', '者', '多', '劳', '嘛', '，', '帮', '我', '顺', '手', '全', '做', '完', '吧', '！'],
    keywords: ['帮', '做', '完'],
    chatTag: '甩锅副总 · 私聊',
    lengthTier: 'medium',
    topicTags: ['blame'],
  },
  {
    fullText: '再开半小时，大家别急着下班走！',
    tokens: ['再', '开', '半', '小', '时', '，', '大', '家', '别', '急', '着', '下', '班', '走', '！'],
    keywords: ['别', '走', '下', '班'],
    chatTag: '周会通知群',
    lengthTier: 'medium',
    topicTags: ['rush', 'pie'],
  },
  {
    fullText: '大家辛苦顶一下，年底发大红包！',
    tokens: ['大', '家', '辛', '苦', '顶', '一', '下', '，', '年', '底', '发', '大', '红', '包', '！'],
    keywords: ['发', '红', '包'],
    chatTag: '画饼总监 · 全员群',
    lengthTier: 'medium',
    topicTags: ['pie'],
  },
  {
    fullText: '需求不急的，明早八点前发我就行！',
    tokens: ['需', '求', '不', '急', '的', '，', '明', '早', '八', '点', '前', '发', '我', '就', '行', '！'],
    keywords: ['不', '急', '发'],
    chatTag: '崔主管 · @你',
    lengthTier: 'medium',
    topicTags: ['rush'],
  },
  {
    fullText: '我们是一家人，别老计较加班费！',
    tokens: ['我', '们', '是', '一', '家', '人', '，', '别', '老', '计', '较', '加', '班', '费', '！'],
    keywords: ['费', '加', '班'],
    chatTag: '画饼总监 · 团建群',
    lengthTier: 'medium',
    topicTags: ['pie', 'blame'],
  },
  {
    fullText: '五分钟出个方案，应该不难吧？',
    tokens: ['五', '分', '钟', '出', '个', '方', '案', '，', '应', '该', '不', '难', '吧', '？'],
    keywords: ['不', '难', '出'],
    chatTag: '崔主管 · @你',
    lengthTier: 'medium',
    topicTags: ['rush', 'blame'],
  },
  {
    fullText: '想想办法，今天怎么也得赶赶进度！',
    tokens: ['想', '想', '办', '法', '，', '今', '天', '怎', '么', '也', '得', '赶', '赶', '进', '度', '！'],
    keywords: ['赶', '想', '办'],
    chatTag: '崔主管 · 工作大群',
    lengthTier: 'medium',
    topicTags: ['rush'],
  },
  {
    fullText: '这事本来归你，怎么还问起我了？',
    tokens: ['这', '事', '本', '来', '归', '你', '，', '怎', '么', '还', '问', '起', '我', '了', '？'],
    keywords: ['归', '你', '我'],
    chatTag: '甩锅副总 · @你',
    lengthTier: 'medium',
    topicTags: ['blame'],
  },
  {
    fullText: '他只管提意见，具体活还得你干！',
    tokens: ['他', '只', '管', '提', '意', '见', '，', '具', '体', '活', '还', '得', '你', '干', '！'],
    keywords: ['他', '你', '干'],
    chatTag: '甩锅副总 · 对齐群',
    lengthTier: 'medium',
    topicTags: ['blame'],
  },
  {
    fullText: '明年给你画大饼，期权分你一成！',
    tokens: ['明', '年', '给', '你', '画', '大', '饼', '，', '期', '权', '分', '你', '一', '成', '！'],
    keywords: ['大', '饼', '期'],
    chatTag: '画饼总监 · 大饼会',
    lengthTier: 'medium',
    topicTags: ['pie'],
  },
  {
    fullText: '消息怎么不回，你跑哪儿摸鱼去了？',
    tokens: ['消', '息', '怎', '么', '不', '回', '，', '你', '跑', '哪', '儿', '摸', '鱼', '去', '了', '？'],
    keywords: ['不', '跑', '？'],
    chatTag: '崔主管 · 连环@你',
    lengthTier: 'medium',
    topicTags: ['rush', 'holiday_shift'],
  },
  {
    fullText: '客户催命连环问，你赶紧改改发来！',
    tokens: ['客', '户', '催', '命', '连', '环', '问', '，', '你', '赶', '紧', '改', '改', '发', '来', '！'],
    keywords: ['改', '你', '发'],
    chatTag: '崔主管 · 急件群',
    lengthTier: 'medium',
    topicTags: ['rush'],
  },
  {
    fullText: '方案反复打回来，到底谁在负责改？',
    tokens: ['方', '案', '反', '复', '打', '回', '来', '，', '到', '底', '谁', '在', '负', '责', '改', '？'],
    keywords: ['谁', '改', '？'],
    chatTag: '甩锅副总 · 复盘群',
    lengthTier: 'medium',
    topicTags: ['blame', 'kpi_season'],
  },
  {
    fullText: '问题全出在你们组，快写反思报告！',
    tokens: ['问', '题', '全', '出', '在', '你', '们', '组', '，', '快', '写', '反', '思', '报', '告', '！'],
    keywords: ['你', '写', '题'],
    chatTag: '甩锅副总 · 批评会',
    lengthTier: 'medium',
    topicTags: ['blame'],
  },
  {
    fullText: '工资暂且先不涨，年底直接分股份！',
    tokens: ['工', '资', '暂', '且', '先', '不', '涨', '，', '年', '底', '直', '接', '分', '股', '份', '！'],
    keywords: ['资', '不', '分'],
    chatTag: '画饼总监 · 宣讲会',
    lengthTier: 'medium',
    topicTags: ['pie'],
  },
  {
    fullText: '部门颗粒度对齐，今晚加班跑通它！',
    tokens: ['部', '门', '颗', '粒', '度', '对', '齐', '，', '今', '晚', '加', '班', '跑', '通', '它', '！'],
    keywords: ['班', '跑', '齐'],
    chatTag: '画饼总监 · 闭环群',
    lengthTier: 'medium',
    topicTags: ['pie', 'rush'],
  },
  {
    fullText: '考评指标没达标，周末顺便补补课！',
    tokens: ['考', '评', '指', '标', '没', '达', '标', '，', '周', '末', '顺', '便', '补', '补', '课', '！'],
    keywords: ['末', '补', '标'],
    chatTag: '冷面HR · 考评群',
    lengthTier: 'medium',
    topicTags: ['kpi_season', 'rush'],
  },
  {
    fullText: '绩效末位要约谈，你主动挑挑毛病！',
    tokens: ['绩', '效', '末', '位', '要', '约', '谈', '，', '你', '主', '动', '挑', '挑', '毛', '病', '！'],
    keywords: ['你', '挑', '效'],
    chatTag: '冷面HR · 考核季',
    lengthTier: 'medium',
    topicTags: ['kpi_season', 'blame'],
  },
  {
    fullText: '中秋国庆调休班，大家轮流值值班！',
    tokens: ['中', '秋', '国', '庆', '调', '休', '班', '，', '大', '家', '轮', '流', '值', '值', '班', '！'],
    keywords: ['休', '值', '班'],
    chatTag: '行政通知 · 调休群',
    lengthTier: 'medium',
    topicTags: ['holiday_shift'],
  },
  {
    fullText: '节前需求全上线，今晚大家别想睡！',
    tokens: ['节', '前', '需', '求', '全', '上', '线', '，', '今', '晚', '大', '家', '别', '想', '睡', '！'],
    keywords: ['节', '睡', '晚'],
    chatTag: '催命老板 · 上线群',
    lengthTier: 'medium',
    topicTags: ['holiday_shift', 'rush'],
  },
  {
    fullText: '我只管定个方向，具体细节谁来做？',
    tokens: ['我', '只', '管', '定', '个', '方', '向', '，', '具', '体', '细', '节', '谁', '来', '做', '？'],
    keywords: ['我', '谁', '做'],
    chatTag: '甩锅副总 · 站会',
    lengthTier: 'medium',
    topicTags: ['blame'],
  },
  {
    fullText: '这事本来挺简单，怎么拖到还没交？',
    tokens: ['这', '事', '本', '来', '挺', '简', '单', '，', '怎', '么', '拖', '到', '还', '没', '交', '？'],
    keywords: ['事', '交', '？'],
    chatTag: '崔主管 · 进度群',
    lengthTier: 'medium',
    topicTags: ['rush', 'blame'],
  },

  // =========================================================================
  // LONG TIER (16-20 tokens): Hard mode ("困难" · 限制下优化决策)
  // =========================================================================
  {
    fullText: '公司结构优化，建议你体面签字今天走！',
    tokens: ['公', '司', '结', '构', '优', '化', '，', '建', '议', '你', '体', '面', '签', '字', '今', '天', '走', '！'],
    keywords: ['签', '走', '优'],
    chatTag: '冷面HR · 会议室约谈',
    lengthTier: 'long',
    topicTags: ['layoff'],
  },
  {
    fullText: '业务线调整砍掉，这个月没有绩效奖金了！',
    tokens: ['业', '务', '线', '调', '整', '砍', '掉', '，', '这', '个', '月', '没', '有', '绩', '效', '奖', '金', '了', '！'],
    keywords: ['砍', '奖', '金'],
    chatTag: '冷面HR · 通知书',
    lengthTier: 'long',
    topicTags: ['layoff'],
  },
  {
    fullText: '主动离职更好看，赔偿金按最低标准算！',
    tokens: ['主', '动', '离', '职', '更', '好', '看', '，', '赔', '偿', '金', '按', '最', '低', '标', '准', '算', '！'],
    keywords: ['赔', '离', '职'],
    chatTag: '冷面HR · 谈话录音',
    lengthTier: 'long',
    topicTags: ['layoff'],
  },
  {
    fullText: '不是你能力不行，是团队现在不需要这岗！',
    tokens: ['不', '是', '你', '能', '力', '不', '行', '，', '是', '团', '队', '现', '在', '不', '需', '要', '这', '岗', '！'],
    keywords: ['不', '岗', '你'],
    chatTag: '冷面HR · 温柔一刀',
    lengthTier: 'long',
    topicTags: ['layoff', 'blame'],
  },
  {
    fullText: '五点五十临时加需求，今晚不搞定别想走！',
    tokens: ['五', '点', '五', '十', '临', '时', '加', '需', '求', '，', '今', '晚', '不', '搞', '定', '别', '想', '走', '！'],
    keywords: ['走', '搞', '不'],
    chatTag: '催命老板 · 周五五点半',
    lengthTier: 'long',
    topicTags: ['friday', 'rush'],
  },
  {
    fullText: '周末不强制加班，但周一早上九点必须交！',
    tokens: ['周', '末', '不', '强', '制', '加', '班', '，', '但', '周', '一', '早', '上', '九', '点', '必', '须', '交', '！'],
    keywords: ['不', '交', '班'],
    chatTag: '催命老板 · 周五突袭',
    lengthTier: 'long',
    topicTags: ['friday'],
  },
  {
    fullText: '才六点急着走干嘛，再开两小时复盘对齐！',
    tokens: ['才', '六', '点', '急', '着', '走', '干', '嘛', '，', '再', '开', '两', '小', '时', '复', '盘', '对', '齐', '！'],
    keywords: ['走', '开', '盘'],
    chatTag: '催命老板 · 会议室',
    lengthTier: 'long',
    topicTags: ['friday', 'rush'],
  },
  {
    fullText: '年底利润全拿去研发，明年给大家画大饼！',
    tokens: ['年', '底', '利', '润', '全', '拿', '去', '研', '发', '，', '明', '年', '给', '大', '家', '画', '大', '饼', '！'],
    keywords: ['大', '饼', '研'],
    chatTag: '画饼总监 · 全员大会',
    lengthTier: 'long',
    topicTags: ['pie'],
  },
  {
    fullText: '公司期权将来翻十倍，年轻人别总看工资！',
    tokens: ['公', '司', '期', '权', '将', '来', '翻', '十', '倍', '，', '年', '轻', '人', '别', '总', '看', '工', '资', '！'],
    keywords: ['期', '倍', '资'],
    chatTag: '画饼总监 · 展望会',
    lengthTier: 'long',
    topicTags: ['pie'],
  },
  {
    fullText: '发你消息十分钟不回，现在立刻重新改！',
    tokens: ['发', '你', '消', '息', '十', '分', '钟', '不', '回', '，', '现', '在', '立', '刻', '重', '新', '改', '！'],
    keywords: ['改', '不', '回'],
    chatTag: '崔主管 · 连环@你',
    lengthTier: 'long',
    topicTags: ['rush'],
  },
  {
    fullText: '当初我早就提醒过，怎么还是出问题背锅？',
    tokens: ['当', '初', '我', '早', '就', '提', '醒', '过', '，', '怎', '么', '还', '是', '出', '问', '题', '背', '锅', '？'],
    keywords: ['锅', '我', '？'],
    chatTag: '甩锅副总 · 复盘会',
    lengthTier: 'long',
    topicTags: ['blame', 'layoff'],
  },
  {
    fullText: '大家都是一个团队，出了事你先主动担责！',
    tokens: ['大', '家', '都', '是', '一', '个', '团', '队', '，', '出', '了', '事', '你', '先', '主', '动', '担', '责', '！'],
    keywords: ['你', '责', '队'],
    chatTag: '甩锅副总 · 全员群',
    lengthTier: 'long',
    topicTags: ['blame', 'friday'],
  },
  // =========================================================================
  // SEASONAL / MONTHLY LIMITED-TIME ROTATION SENTENCES (kpi_season / holiday_shift)
  // =========================================================================
  {
    fullText: '本月绩效强制末位，你先把汇报改完美！',
    tokens: ['本', '月', '绩', '效', '强', '制', '末', '位', '，', '你', '先', '把', '汇', '报', '改', '完', '美', '！'],
    keywords: ['绩', '效', '改'],
    chatTag: '考评委员会 · 绩效季',
    lengthTier: 'long',
    topicTags: ['kpi_season'],
  },
  {
    fullText: '绩效还没定，大家这周全力冲刺！',
    tokens: ['绩', '效', '还', '没', '定', '，', '大', '家', '这', '周', '全', '力', '冲', '刺', '！'],
    keywords: ['绩', '效', '冲'],
    chatTag: '冷面HR · 考核提醒',
    lengthTier: 'medium',
    topicTags: ['kpi_season'],
  },
  {
    fullText: '名额有限要对齐，你今年先让一让！',
    tokens: ['名', '额', '有', '限', '要', '对', '齐', '，', '你', '今', '年', '先', '让', '一', '让', '！'],
    keywords: ['名', '让', '你'],
    chatTag: '冷面HR · 绩效面谈',
    lengthTier: 'medium',
    topicTags: ['kpi_season', 'layoff'],
  },
  {
    fullText: '节前先连上七天班，放假记得保持开机！',
    tokens: ['节', '前', '先', '连', '上', '七', '天', '班', '，', '放', '假', '记', '得', '保', '持', '开', '机', '！'],
    keywords: ['假', '班', '开'],
    chatTag: '催命老板 · 调休通知',
    lengthTier: 'long',
    topicTags: ['holiday_shift', 'friday'],
  },
  {
    fullText: '调休排班先顶上，节后给你多放假！',
    tokens: ['调', '休', '排', '班', '先', '顶', '上', '，', '节', '后', '给', '你', '多', '放', '假', '！'],
    keywords: ['调', '休', '假'],
    chatTag: '行政通知 · 节前群',
    lengthTier: 'medium',
    topicTags: ['holiday_shift'],
  },
  {
    fullText: '假日值班别推辞，随时接听电话！',
    tokens: ['假', '日', '值', '班', '别', '推', '辞', '，', '随', '时', '接', '听', '电', '话', '！'],
    keywords: ['班', '假', '别'],
    chatTag: '催命老板 · 假日群',
    lengthTier: 'medium',
    topicTags: ['holiday_shift', 'rush'],
  },
  {
    fullText: '才五点半急着下班干嘛，再改三版才准走！',
    tokens: ['才', '五', '点', '半', '急', '着', '下', '班', '干', '嘛', '，', '再', '改', '三', '版', '才', '准', '走', '！'],
    keywords: ['改', '走', '班'],
    chatTag: '催命老板 · 周五五点半',
    lengthTier: 'long',
    topicTags: ['friday', 'rush'],
  },
  {
    fullText: '周五下班前突然加需求，到底谁去顶一顶？',
    tokens: ['周', '五', '下', '班', '前', '突', '然', '加', '需', '求', '，', '到', '底', '谁', '去', '顶', '一', '顶', '？'],
    keywords: ['谁', '顶', '？'],
    chatTag: '催命老板 · 临时群',
    lengthTier: 'long',
    topicTags: ['friday', 'blame'],
  },
  {
    fullText: '五点四十发新任务，今晚大家别急着走！',
    tokens: ['五', '点', '四', '十', '发', '新', '任', '务', '，', '今', '晚', '大', '家', '别', '急', '着', '走', '！'],
    keywords: ['走', '发', '晚'],
    chatTag: '催命老板 · @所有人',
    lengthTier: 'long',
    topicTags: ['friday'],
  },
  {
    fullText: '公司大饼画得这么圆，你怎么还不感激我？',
    tokens: ['公', '司', '大', '饼', '画', '得', '这', '么', '圆', '，', '你', '怎', '么', '还', '不', '感', '激', '我', '？'],
    keywords: ['饼', '你', '？'],
    chatTag: '画饼总监 · 全员群',
    lengthTier: 'long',
    topicTags: ['pie', 'blame'],
  },
  {
    fullText: '明年期权绝对翻十倍，现在别跟我提加薪！',
    tokens: ['明', '年', '期', '权', '绝', '对', '翻', '十', '倍', '，', '现', '在', '别', '跟', '我', '提', '加', '薪', '！'],
    keywords: ['薪', '我', '期'],
    chatTag: '画饼总监 · 谈心室',
    lengthTier: 'long',
    topicTags: ['pie', 'layoff'],
  },
  {
    fullText: '线上问题刚炸开锅，你们赶紧背锅去抢修！',
    tokens: ['线', '上', '问', '题', '刚', '炸', '开', '锅', '，', '你', '们', '赶', '紧', '背', '锅', '去', '抢', '修', '！'],
    keywords: ['锅', '你', '修'],
    chatTag: '甩锅副总 · 紧急群',
    lengthTier: 'long',
    topicTags: ['blame', 'rush'],
  },
  {
    fullText: '方案拍板的时候没我，出锅怎么全甩给我？',
    tokens: ['方', '案', '拍', '板', '的', '时', '候', '没', '我', '，', '出', '锅', '怎', '么', '全', '甩', '给', '我', '？'],
    keywords: ['锅', '我', '？'],
    chatTag: '甩锅副总 · 复盘大会',
    lengthTier: 'long',
    topicTags: ['blame'],
  },
  {
    fullText: '老板消息连环催三遍，你再不回要扣绩效！',
    tokens: ['老', '板', '消', '息', '连', '环', '催', '三', '遍', '，', '你', '再', '不', '回', '要', '扣', '绩', '效', '！'],
    keywords: ['催', '你', '效'],
    chatTag: '崔主管 · 急催警报',
    lengthTier: 'long',
    topicTags: ['rush', 'kpi_season'],
  },
  {
    fullText: '五分钟改完发我看看，客户马上就要对齐！',
    tokens: ['五', '分', '钟', '改', '完', '发', '我', '看', '看', '，', '客', '户', '马', '上', '就', '要', '对', '齐', '！'],
    keywords: ['改', '看', '我'],
    chatTag: '崔主管 · 对接群',
    lengthTier: 'long',
    topicTags: ['rush'],
  },
  {
    fullText: '年底业务收缩要裁员，你的赔偿只能谈折！',
    tokens: ['年', '底', '业', '务', '收', '缩', '要', '裁', '员', '，', '你', '的', '赔', '偿', '只', '能', '谈', '折', '！'],
    keywords: ['赔', '裁', '你'],
    chatTag: '冷面HR · 优化面谈',
    lengthTier: 'long',
    topicTags: ['layoff'],
  },
  {
    fullText: '今天谈完马上办手续，工牌电脑全部交出！',
    tokens: ['今', '天', '谈', '完', '马', '上', '办', '手', '续', '，', '工', '牌', '电', '脑', '全', '部', '交', '出', '！'],
    keywords: ['牌', '交', '办'],
    chatTag: '冷面HR · 离职通道',
    lengthTier: 'long',
    topicTags: ['layoff'],
  },
  {
    fullText: '绩效打C没有年终奖，你还得留下来顶岗！',
    tokens: ['绩', '效', '打', 'C', '没', '有', '年', '终', '奖', '，', '你', '还', '得', '留', '下', '来', '顶', '岗', '！'],
    keywords: ['奖', '顶', '你'],
    chatTag: '冷面HR · 绩效通告',
    lengthTier: 'long',
    topicTags: ['kpi_season', 'layoff'],
  },
  {
    fullText: '调休补班连轴转十天，放假还要随时回信！',
    tokens: ['调', '休', '补', '班', '连', '轴', '转', '十', '天', '，', '放', '假', '还', '要', '随', '时', '回', '信', '！'],
    keywords: ['休', '班', '假'],
    chatTag: '催命老板 · 调休大群',
    lengthTier: 'long',
    topicTags: ['holiday_shift', 'friday'],
  },
  {
    fullText: '调休补班连上十天，谁还敢请年假？',
    tokens: ['调', '休', '补', '班', '连', '上', '十', '天', '，', '谁', '还', '敢', '请', '年', '假', '？'],
    keywords: ['休', '谁', '假'],
    chatTag: '行政通知 · 调休群',
    lengthTier: 'medium',
    topicTags: ['holiday_shift', 'blame'],
  },
  {
    fullText: '假期随时在线，不回消息算旷工！',
    tokens: ['假', '期', '随', '时', '在', '线', '，', '不', '回', '消', '息', '算', '旷', '工', '！'],
    keywords: ['假', '回', '算'],
    chatTag: '催命老板 · 假日群',
    lengthTier: 'medium',
    topicTags: ['holiday_shift', 'rush'],
  },
  {
    fullText: '调休不够周末凑，大家自愿加班吧！',
    tokens: ['调', '休', '不', '够', '周', '末', '凑', '，', '大', '家', '自', '愿', '加', '班', '吧', '！'],
    keywords: ['调', '休', '班'],
    chatTag: '行政通知 · 周末群',
    lengthTier: 'medium',
    topicTags: ['holiday_shift'],
  },
  {
    fullText: '节假日工资没有，先给你补半天调休！',
    tokens: ['节', '假', '日', '工', '资', '没', '有', '，', '先', '给', '你', '补', '半', '天', '调', '休', '！'],
    keywords: ['资', '假', '休'],
    chatTag: '催命老板 · 调休核算',
    lengthTier: 'long',
    topicTags: ['holiday_shift', 'pie'],
  },
  {
    fullText: '放假名义七天，剩下五天全靠调休补！',
    tokens: ['放', '假', '名', '义', '七', '天', '，', '剩', '下', '五', '天', '全', '靠', '调', '休', '补', '！'],
    keywords: ['假', '调', '休'],
    chatTag: '行政通知 · 排班表',
    lengthTier: 'long',
    topicTags: ['holiday_shift'],
  },
  {
    fullText: '绩效排名垫底，今天你看着办吧！',
    tokens: ['绩', '效', '排', '名', '垫', '底', '，', '今', '天', '你', '看', '着', '办', '吧', '！'],
    keywords: ['绩', '你', '办'],
    chatTag: '冷面HR · 绩效预警',
    lengthTier: 'medium',
    topicTags: ['kpi_season', 'layoff'],
  },
  {
    fullText: '这季度绩效分布，到底谁去拿末位？',
    tokens: ['这', '季', '度', '绩', '效', '分', '布', '，', '到', '底', '谁', '去', '拿', '末', '位', '？'],
    keywords: ['绩', '效', '谁'],
    chatTag: '冷面HR · 考核讨论',
    lengthTier: 'medium',
    topicTags: ['kpi_season', 'blame'],
  },
  {
    fullText: '年终奖看考核，现在给我加倍拼命干！',
    tokens: ['年', '终', '奖', '看', '考', '核', '，', '现', '在', '给', '我', '加', '倍', '拼', '命', '干', '！'],
    keywords: ['奖', '考', '干'],
    chatTag: '画饼总监 · 冲刺会',
    lengthTier: 'long',
    topicTags: ['kpi_season', 'pie'],
  },
  {
    fullText: '工作翻倍薪资不变，绩效打分才拿优秀！',
    tokens: ['工', '作', '翻', '倍', '薪', '资', '不', '变', '，', '绩', '效', '打', '分', '才', '拿', '优', '秀', '！'],
    keywords: ['薪', '绩', '效'],
    chatTag: '冷面HR · 绩效季',
    lengthTier: 'long',
    topicTags: ['kpi_season'],
  },
  {
    fullText: '周末群里盯紧点，老板随时发新活！',
    tokens: ['周', '末', '群', '里', '盯', '紧', '点', '，', '老', '板', '随', '时', '发', '新', '活', '！'],
    keywords: ['周', '活', '发'],
    chatTag: '催命老板 · 周末前',
    lengthTier: 'medium',
    topicTags: ['friday', 'rush'],
  },
  {
    fullText: '刚到下班急什么，再陪老板聊会！',
    tokens: ['刚', '到', '下', '班', '急', '什', '么', '，', '再', '陪', '老', '板', '聊', '会', '！'],
    keywords: ['班', '聊', '板'],
    chatTag: '催命老板 · 五点半',
    lengthTier: 'medium',
    topicTags: ['friday'],
  },
  {
    fullText: '周五六点开周会，讲不完谁也别想走！',
    tokens: ['周', '五', '六', '点', '开', '周', '会', '，', '讲', '不', '完', '谁', '也', '别', '想', '走', '！'],
    keywords: ['走', '谁', '不'],
    chatTag: '催命老板 · 会议室',
    lengthTier: 'long',
    topicTags: ['friday'],
  },
  {
    fullText: '五点五十发十页需求，今晚你先改一版！',
    tokens: ['五', '点', '五', '十', '发', '十', '页', '需', '求', '，', '今', '晚', '你', '先', '改', '一', '版', '！'],
    keywords: ['改', '你', '晚'],
    chatTag: '催命老板 · 五点半',
    lengthTier: 'long',
    topicTags: ['friday', 'rush'],
  },
  {
    fullText: '赔偿按最低基数发，你不签明天也得走！',
    tokens: ['赔', '偿', '按', '最', '低', '基', '数', '发', '，', '你', '不', '签', '明', '天', '也', '得', '走', '！'],
    keywords: ['赔', '签', '你'],
    chatTag: '冷面HR · 谈判室',
    lengthTier: 'long',
    topicTags: ['layoff'],
  },
  {
    fullText: '部门整体优化裁撤，你这岗位没预算了！',
    tokens: ['部', '门', '整', '体', '优', '化', '裁', '撤', '，', '你', '这', '岗', '位', '没', '预', '算', '了', '！'],
    keywords: ['岗', '你', '裁'],
    chatTag: '冷面HR · 约谈',
    lengthTier: 'long',
    topicTags: ['layoff', 'kpi_season'],
  },
  {
    fullText: '降本增效停发补贴，受不了你自己走！',
    tokens: ['降', '本', '增', '效', '停', '发', '补', '贴', '，', '受', '不', '了', '你', '自', '己', '走', '！'],
    keywords: ['走', '你', '效'],
    chatTag: '冷面HR · 通告',
    lengthTier: 'long',
    topicTags: ['layoff', 'blame'],
  },
];

const PUNCT_SET = new Set(['，', '。', '！', '？', '！！！']);

const SUB_CHAR_SET = new Set([
  '你', '我', '他', '她', '们', '大', '家', '人', '年', '轻', '钱',
  '周', '末', '今', '晚', '明', '天', '早', '点', '半', '小', '时',
  '五', '分', '钟', '八', '六', '九', '十', '两', '这', '个', '一', '版',
  '红', '包', '需', '求', '方', '案', '班', '费', '手', '者', '劳',
  '细', '节', '办', '法', '进', '度', '底', '前', '的', '了', '嘛',
  '吧', '根', '本', '活', '饼', '锅', '事', '期', '权', '公', '司',
  '岗', '位', '团', '队', '业', '务', '线', '月', '绩', '效', '奖',
  '金', '赔', '偿', '标', '准', '工', '资', '消', '息', '问', '题',
  '责', '利', '润', '意', '见', '考', '核', '末', '名', '调', '休',
  '节', '假', '日', '值', '电', '话', '笔', '账', '谁', '客', '户',
  '报', '告', '股', '份', '部', '门', '指', '毛', '病', '组', '线',
  '老', '板', '牌', '脑', '功', '课', 'C', '任', '信',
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

export interface CompoundResonanceResult {
  labels: string[];
  damageMult: number;
  bonusDamage: number;
}

export function evaluateCompoundResonance(
  slots: (SlotTile | null)[],
  combo: DynamicComboMatch | null
): CompoundResonanceResult {
  const filled = slots.filter((t): t is SlotTile => t !== null);
  if (filled.length === 0 || !combo || combo.kind === 'normal_counter') {
    return { labels: [], damageMult: 1.0, bonusDamage: 0 };
  }

  const labels: string[] = [];
  let mult = 1.0;
  let bonusDamage = 0;

  const goldCount = filled.filter((t) => t.isKeyword).length;
  const subCount = filled.filter((t) => t.posTag === 'SUB').length;
  const verbCount = filled.filter((t) => t.posTag === 'VERB').length;
  const punctCount = filled.filter((t) => t.isPunct).length;

  // 1. 4+ slot full-lock compound sentence
  if (filled.length >= 4) {
    labels.push('满槽复合×1.22');
    mult *= 1.22;
    bonusDamage += 16;
  }

  // 2. Dual-gold resonance
  if (goldCount >= 2) {
    labels.push('双金共鸣×1.25');
    mult *= 1.25;
    bonusDamage += 20;
  }

  // 3. Double-verb or dual-punct burst
  if (subCount >= 1 && verbCount >= 2 && punctCount >= 1) {
    labels.push('双动连击×1.18');
    mult *= 1.18;
    bonusDamage += 14;
  } else if (punctCount >= 2) {
    labels.push('连珠重标×1.15');
    mult *= 1.15;
    bonusDamage += 12;
  }

  return {
    labels,
    damageMult: Math.round(mult * 100) / 100,
    bonusDamage,
  };
}

export function getCompoundResonanceNextHint(
  slots: (SlotTile | null)[],
  combo: DynamicComboMatch | null
): string | null {
  const filled = slots.filter((t): t is SlotTile => t !== null);
  if (filled.length === 0 || !combo || combo.kind === 'normal_counter') return null;

  const goldCount = filled.filter((t) => t.isKeyword).length;
  const subCount = filled.filter((t) => t.posTag === 'SUB').length;
  const verbCount = filled.filter((t) => t.posTag === 'VERB').length;
  const punctCount = filled.filter((t) => t.isPunct).length;

  if (goldCount === 1) return '+1金→双金×1.25';
  if (filled.length === 3) return '+1词→满槽×1.22';
  if (subCount >= 1 && verbCount === 1 && punctCount >= 1) return '+1动→双动×1.18';
  return null;
}

export const SPEAKER_SIDE_TILES: Array<{
  text: string;
  posTag: WordPosTag;
  speakerSide: SpeakerSide;
  isPunct?: boolean;
}> = [
  { text: '我', posTag: 'SUB', speakerSide: 'self' },
  { text: '老板', posTag: 'SUB', speakerSide: 'boss' },
  { text: '？', posTag: 'PUNCT', speakerSide: 'neutral', isPunct: true },
  { text: '！', posTag: 'PUNCT', speakerSide: 'neutral', isPunct: true },
];

export function classifySpeakerSide(ch: string, isBossSentenceSource = false): SpeakerSide {
  if (ch === '我' || ch === '咱' || ch === '咱们') return 'self';
  if (ch === '老板' || ch === '你' || ch === '他' || ch === '主管' || ch === '领导') return isBossSentenceSource ? 'self' : 'boss';
  return 'neutral';
}

function evaluateSpeakerSideCombo(
  filled: SlotTile[],
  mode: SyntaxRuleMode
): DynamicComboMatch | null {
  if (mode === 'easy_formal') return null;

  const sideTokens = filled.filter((t) => t.speakerSide === 'self' || t.speakerSide === 'boss');
  if (sideTokens.length === 0 || sideTokens.length > 1) return null;

  const side = sideTokens[0].speakerSide;
  const hasAction = filled.some((t) => t.posTag === 'VERB' && t.speakerSide !== 'boss');
  const hasTone = filled.some((t) => t.posTag === 'PUNCT');
  if (!hasAction || !hasTone) return null;

  if (side === 'boss') {
    return {
      kind: 'mirror_reversal',
      title: '镜像反杀',
      effectLabel: '矛头=老板 + 动 + 标 · 高伤破盾反转',
      color: '#E83E4C',
      accentColor: '#FEE2E2',
      icon: 'bolt',
      bonusDamage: 32,
      damageMult: 1.45,
      shieldBonusDamage: 36,
      repeatCount: 0,
      interruptBanner: true,
      slowArenaSec: 2.5,
      healEndurance: 0,
      shakePower: 12,
    };
  } else {
    return {
      kind: 'self_abasement',
      title: '认命摆烂',
      effectLabel: '矛头=我 + 动 + 标 · 回血减压 + 降速',
      color: '#16A34A',
      accentColor: '#DCFCE7',
      icon: 'coffee',
      bonusDamage: 14,
      damageMult: 1.15,
      shieldBonusDamage: 16,
      repeatCount: 0,
      interruptBanner: false,
      slowArenaSec: 3.0,
      healEndurance: 8,
      shakePower: 7,
    };
  }
}

export function evaluateSentenceCombo(
  slots: (SlotTile | null)[],
  ruleMode: SyntaxRuleMode | boolean = 'hard_all'
): DynamicComboMatch | null {
  const mode: SyntaxRuleMode =
    typeof ruleMode === 'boolean' ? (ruleMode ? 'easy_formal' : 'hard_all') : ruleMode;

  const filled = slots.filter((t): t is SlotTile => t !== null);
  if (filled.length === 0) return null;

  const sideCombo = evaluateSpeakerSideCombo(filled, mode);
  if (sideCombo) return sideCombo;

  const allowThree = mode === 'normal_three' || mode === 'hard_all';
  const allowSlacker = mode === 'hard_all';

  // 1. Check 连环暴击: same VERB repeated >= 2 times + exclamation mark '！' (Normal & Hard)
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
  if (allowThree && maxVerbRepeat >= 2 && hasExclamation) {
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

  const hasOrderedAfterStart = (tagA: WordPosTag, tagB: WordPosTag): boolean => {
    const idxA = posSeq.indexOf(tagA, 1);
    if (idxA === -1) return false;
    return posSeq.indexOf(tagB, idxA + 1) !== -1;
  };

  // 2. Check 正装怼人: 主 + 动 + 标 (All difficulties)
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

  // 3. Check 反问扎心: 标 + 主 + 动 (Normal & Hard)
  if (allowThree && firstPos === 'PUNCT' && hasOrderedAfterStart('SUB', 'VERB')) {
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

  // 4. Check 摆烂回击: 动 + 主 + 标 (Hard only!)
  if (allowSlacker && firstPos === 'VERB' && hasOrderedAfterStart('SUB', 'PUNCT')) {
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

  // 5. Base fallback with rule-openness aware guidance
  let nextHint =
    mode === 'easy_formal'
      ? '本档仅开正装句：按【主→动→标】拼句'
      : mode === 'normal_three'
      ? '未成句 · 试试 正装 / 反问 / 同动×2+！'
      : '未成句(刮痧) · 凑四大句式+复合词伤翻倍';

  if (mode === 'easy_formal') {
    if (!posSeq.includes('SUB')) {
      nextHint = '先点蓝色【主】字（如「你」）';
    } else if (firstPos === 'SUB' && !posSeq.includes('VERB')) {
      nextHint = '再点橙色【动】字（如「搞」）';
    } else if (firstPos === 'SUB' && posSeq.includes('VERB') && !posSeq.includes('PUNCT')) {
      nextHint = '最后点紫色【标】「！」成句';
    } else if (firstPos !== 'SUB') {
      nextHint = '轻松仅开正装句：退回先放【主】字';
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
    } else if (allowSlacker && firstPos === 'VERB' && !posSeq.includes('SUB')) {
      nextHint = '再点 主 + 标 → 摆烂回击';
    } else if (allowSlacker && firstPos === 'VERB' && posSeq.includes('SUB') && !posSeq.includes('PUNCT')) {
      nextHint = '再点 标 → 摆烂回击';
    } else if (!allowSlacker && firstPos === 'VERB' && hasOrderedAfterStart('SUB', 'PUNCT')) {
      nextHint = '当前开放正装 / 反问 / 叠词三种句式';
    }
  }

  // 5. Flexible Retort Fallback: If player assembled 2+ words (e.g. custom phrasing like "先发红包" or "不加班"), grant a valid counter instead of scraping!
  if (filled.length >= 2) {
    return {
      kind: 'flexible_retort',
      title: '自由回击',
      effectLabel: '顺势反击 · 有效伤害加成',
      color: '#059669',
      accentColor: '#ECFDF5',
      icon: 'bolt',
      bonusDamage: 16 + filled.length * 4,
      damageMult: 1.15,
      shieldBonusDamage: 16,
      repeatCount: 0,
      interruptBanner: false,
      slowArenaSec: 0,
      healEndurance: 4,
      shakePower: 7,
    };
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

export function getWeaknessRiddle(weakness: ShieldWeaknessKind): string {
  switch (weakness) {
    case 'blame':
      return '暗语：口癖总爱把责任往外推…试探他怕哪招';
    case 'retort':
      return '暗语：最怕你一句反问逼他自证…试探他怕哪招';
    case 'madness':
      return '暗语：最嫌你在群里发疯失控…试探他怕哪招';
    case 'slacker':
      return '暗语：最忌讳听到下班走人…试探他怕哪招';
  }
}

export function getWeaknessApproachShort(weakness: ShieldWeaknessKind): string {
  switch (weakness) {
    case 'blame':
      return '甩锅(主+动+标)';
    case 'retort':
      return '反问(？/标+主+动)';
    case 'madness':
      return '发疯(！/叠词)';
    case 'slacker':
      return '摸鱼(动+主+标)';
  }
}

export function mapComboToWeaknessKind(kind: DynamicComboKind): ShieldWeaknessKind | null {
  switch (kind) {
    case 'formal_pierce':
    case 'flexible_retort':
    case 'mirror_reversal':
      return 'blame';
    case 'inverted_retort':
      return 'retort';
    case 'madness_repeat':
      return 'madness';
    case 'slacker_chill':
    case 'self_abasement':
      return 'slacker';
    default:
      return null;
  }
}

export const WEAKNESS_TELL_QUOTES: Record<ShieldWeaknessKind, string[]> = {
  blame: [
    '“这事从头到尾不是我经手，谁负责的自己站出来！”',
    '“大方向我拍过板了，落地翻车纯粹是下面执行不行！”',
    '“别往管理层头上扯，先反省是不是你自己没对齐！”',
  ],
  retort: [
    '“按我说的流程跑就行，少在群里问这问那！”',
    '“你是在质疑我的专业判断？执行力都去哪了？”',
    '“不要总反问为什么，先干完再说！”',
  ],
  madness: [
    '“在工作群里发什么感叹号！注意你的情绪稳定！”',
    '“成年人要体面沟通，大喊大叫解决不了任何需求！”',
    '“把标点收一收，冷静复盘才像个成熟职场人！”',
  ],
  slacker: [
    '“才几点就想着下班走人？一点拼搏精神都没有！”',
    '“整天算加班费和调休，公司没亏待过你吧！”',
    '“准点跑路还想拿年终奖？今天需求必须过夜！”',
  ],
};

export const WEAKNESS_BLUFF_QUOTES: string[] = [
  '“哼，就这？隔靴搔痒，吓唬谁呢！”',
  '“这套话术对我免疫，再猜猜我怕什么！”',
  '“没戳到点子上，接着改需求吧你！”',
];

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
      filled.some((t) => ['你', '改', '搞', '做', '完', '发', '跑', '顶', '帮', '归', '背', '担'].includes(t.text))
    );
  }
  if (weakness === 'madness') {
    return (
      combo?.kind === 'madness_repeat' ||
      filled.some((t) => t.text === '！' || t.text === '！！！')
    );
  }
  return (
    combo?.kind === 'slacker_chill' ||
    filled.some((t) => ['不', '走', '下', '班', '钱', '嘛', '吧', '睡', '赔'].includes(t.text))
  );
}

export function getWeaknessProgressHint(
  weakness: ShieldWeaknessKind,
  combo: DynamicComboMatch | null,
  filled: SlotTile[],
  revealed = true
): { hit: boolean; hint: string } {
  const hit = checkShieldWeakness(weakness, combo, filled);
  if (hit) {
    return { hit: true, hint: revealed ? '已命中弱点 ×1.55' : '识破隐藏弱点！×1.55' };
  }
  if (!revealed) {
    return { hit: false, hint: '识破线索：观察老板口癖试探出招' };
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

export const BOSS_ARCHETYPES: Record<
  BossVisualId,
  BossWaveSpec & { quotes: string[] }
> = {
  director_pie: {
    visualId: 'director_pie',
    bossName: '画饼总监',
    statusHint: '疯狂画饼充能中！',
    maxShield: 100,
    weaknessKind: 'retort',
    weaknessTag: '怕反问',
    quotes: [
      '“今年好好干，明年给你画张更大的饼！”',
      '“先别谈涨薪，公司期权将来翻十倍！”',
      '“年轻人要看长远，格局打开一点嘛！”',
      '“这单做成，年底给你升高级专员！”',
    ],
  },
  supervisor_cui: {
    visualId: 'supervisor_cui',
    bossName: '崔主管',
    statusHint: '正在夺命连环催！',
    maxShield: 100,
    weaknessKind: 'madness',
    weaknessTag: '怕发疯',
    quotes: [
      '“在吗？那个表五分钟能出吧？急用！”',
      '“发你消息怎么不回？在线等，马上要！”',
      '“客户催了三遍了，现在立刻马上改完！”',
      '“先按这个跑一版，十分钟后开会对齐！”',
    ],
  },
  vp_blame: {
    visualId: 'vp_blame',
    bossName: '甩锅副总',
    statusHint: '推责护盾已拉满！',
    maxShield: 100,
    weaknessKind: 'blame',
    weaknessTag: '怕甩锅',
    quotes: [
      '“当初我早就提醒过，怎么还是没防住？”',
      '“这事虽然是我定的，但执行问题在你们！”',
      '“我只看结果，过程你自己去和隔壁对齐！”',
      '“大家都是一个团队，有问题先各自反思！”',
    ],
  },
  ceo_friday: {
    visualId: 'ceo_friday',
    bossName: '催命老板',
    statusHint: '周五高压狂轰中！',
    maxShield: 100,
    weaknessKind: 'slacker',
    weaknessTag: '怕摸鱼',
    quotes: [
      '“五点半急什么？临时加个需求今晚搞定！”',
      '“周末不强制加班，但周一早上必须交！”',
      '“才六点就想走？大家再留半小时头脑风暴！”',
      '“五点五十发个新需求，辛苦周末顺便看下！”',
    ],
  },
  hr_layoff: {
    visualId: 'hr_layoff',
    bossName: '冷面HR',
    statusHint: '单方面沟通优化中…',
    maxShield: 120,
    weaknessKind: 'slacker',
    weaknessTag: '怕摸鱼',
    quotes: [
      '“公司结构调整，今天沟通一下体面毕业！”',
      '“不是你不够优秀，是业务线暂时不需要了。”',
      '“主动提离职简历更好看，今天把字签了吧！”',
      '“补偿方案已经很人性化了，别让彼此难看。”',
    ],
  },
};

export const BOSS_WAVES: BossWaveSpec[] = [
  { ...BOSS_ARCHETYPES.supervisor_cui, maxShield: 100, weaknessKind: 'blame', weaknessTag: '怕甩锅' },
  { ...BOSS_ARCHETYPES.director_pie, maxShield: 125, weaknessKind: 'retort', weaknessTag: '怕反问' },
  { ...BOSS_ARCHETYPES.vp_blame, maxShield: 155, weaknessKind: 'madness', weaknessTag: '怕发疯' },
  { ...BOSS_ARCHETYPES.ceo_friday, maxShield: 185, weaknessKind: 'slacker', weaknessTag: '怕摸鱼' },
  { ...BOSS_ARCHETYPES.hr_layoff, maxShield: 210, weaknessKind: 'retort', weaknessTag: '怕反问' },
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

export const BOSS_FLUSTERED_QUOTES: string[] = [
  '“你、你别过来…怎么这也能对上？！”',
  '“等、等一下，你听我解释…咳！”',
  '“这不合规程！你、你别胡乱引用！”',
  '“额…我刚才好像口误了，不算！”',
];

export const BOSS_PRESSING_QUOTES: string[] = [
  '“我都替你着急了，就这点心理承受能力？”',
  '“快撑不住了吧？要不要直接写辞职信？”',
  '“才这点压力就顶不住？明天怎么带团队！”',
  '“别硬撑了，现在的年轻人真是一届不如一届！”',
];


