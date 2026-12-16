import {
  BannerTokenFunc,
  BossVisualId,
  BossWaveSpec,
  DynamicComboKind,
  DynamicComboMatch,
  FiredQuoteRecord,
  GrammarRole,
  HotwordCodexSpec,
  LongSentenceSpec,
  RunPerkSpec,
  SemanticTone,
  ShieldWeaknessKind,
  SlotTile,
  SpeakerSide,
  SpearheadPersonaSummary,
  SyntaxRuleMode,
  TileRole,
  WordPosTag,
  WordTileKind,
} from './types';

export const RUN_PERK_POOL: RunPerkSpec[] = [
  {
    id: 'boss_overkill',
    title: '反杀加码',
    archetype: '反杀流',
    desc: '【老板】反杀系伤害 +22%，破盾更狠！',
    shortTag: '反杀+22%',
    icon: 'burst',
    paperBg: '#FFF1F2',
    accentColor: '#E11D48',
    inkColor: '#881337',
  },
  {
    id: 'taichi_zen',
    title: '带薪回血',
    archetype: '苟住流',
    desc: '【我·苟住】额外回 +8 忍耐度，再多充 +6 反骨',
    shortTag: '苟住+8血',
    icon: 'coffee',
    paperBg: '#F0F9FF',
    accentColor: '#0284C7',
    inkColor: '#0C4A6E',
  },
  {
    id: 'fast_gild',
    title: '快刀镀金',
    archetype: '切字流',
    desc: '每张卡片切 2 字即触发动词镀金，切字降速更久',
    shortTag: '2刀镀金',
    icon: 'scissors',
    paperBg: '#FEFCE8',
    accentColor: '#D97706',
    inkColor: '#78350F',
  },
  {
    id: 'hotword_crit',
    title: '热词暴击',
    archetype: '热词流',
    desc: '双字热词（加班/画饼等）额外 +16 伤并 +8 反骨',
    shortTag: '热词+16伤',
    icon: 'flame',
    paperBg: '#FFF7ED',
    accentColor: '#EA580C',
    inkColor: '#7C2D12',
  },
  {
    id: 'tone_master',
    title: '重锤反问',
    archetype: '语气流',
    desc: '【？】多控场减速 1.2s，【！】破盾伤害 +18%',
    shortTag: '语气强化',
    icon: 'bolt',
    paperBg: '#F5F3FF',
    accentColor: '#7C3AED',
    inkColor: '#4C1D95',
  },
  {
    id: 'rebel_surge',
    title: '反骨狂飙',
    archetype: '暴走流',
    desc: '所有反骨充能 +30%，更快触发摸鱼全金爆发',
    shortTag: '充能+30%',
    icon: 'siren',
    paperBg: '#FDF2F8',
    accentColor: '#DB2777',
    inkColor: '#831843',
  },
  {
    id: 'thick_skin',
    title: '职场厚脸皮',
    archetype: '生存流',
    desc: '立刻回 +20 忍耐度，且话术压底扣血 -25%',
    shortTag: '减伤25%',
    icon: 'shield',
    paperBg: '#ECFDF5',
    accentColor: '#059669',
    inkColor: '#064E3B',
  },
  {
    id: 'weakness_snipe',
    title: '专戳痛处',
    archetype: '精准流',
    desc: '命中 Boss 弱点额外 +20% 伤害并回 +5 忍耐',
    shortTag: '弱点+20%',
    icon: 'sparkle',
    paperBg: '#FFFBEB',
    accentColor: '#B45309',
    inkColor: '#78350F',
  },
];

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
  keywords: ['加', '搞', '定'],
  chatTag: '崔主管 · 新手教学',
  lengthTier: 'medium',
  topicTags: ['rush'],
};

export const TUTORIAL_WAVE2_SENTENCE: LongSentenceSpec = {
  fullText: '画个大饼不谈钱，你先干！',
  tokens: ['画', '个', '大', '饼', '不', '谈', '钱', '，', '你', '先', '干', '！'],
  keywords: ['画', '饼', '干'],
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
  // === 扩展高能职场话术库（覆盖全部 11 话题 × 三档长度，强动词可反杀/可太极） ===
  {
    fullText: '先垫付发票，下季度统一报销！',
    tokens: ['先', '垫', '付', '发', '票', '，', '下', '季', '度', '报', '！'],
    keywords: ['垫', '报'],
    chatTag: '财务群 · 报销通知',
    lengthTier: 'short',
    topicTags: ['pie', 'annual_bonus_negotiation'],
  },
  {
    fullText: '给我调一版五彩斑斓的黑！',
    tokens: ['给', '我', '调', '五', '彩', '斑', '斓', '黑', '！'],
    keywords: ['调', '黑'],
    chatTag: '画饼总监 · 审美指导',
    lengthTier: 'short',
    topicTags: ['rush', 'pie'],
  },
  {
    fullText: '周末团建算福利，别提调休！',
    tokens: ['周', '末', '团', '建', '算', '福', '利', '，', '别', '休', '！'],
    keywords: ['休', '算'],
    chatTag: '行政群 · 团建接龙',
    lengthTier: 'short',
    topicTags: ['friday', 'holiday_shift'],
  },
  {
    fullText: '这需求很简单，AI十分钟就写完！',
    tokens: ['需', '求', '简', '单', '，', '十', '分', '钟', '写', '完', '！'],
    keywords: ['写', '完'],
    chatTag: '崔主管 · 降维催活',
    lengthTier: 'short',
    topicTags: ['rush', 'eleven_eleven_rush'],
  },
  {
    fullText: '口头表扬一次，年终奖明年补！',
    tokens: ['口', '头', '夸', '一', '次', '，', '奖', '金', '明', '年', '补', '！'],
    keywords: ['补', '夸'],
    chatTag: '画饼总监 · 激励会',
    lengthTier: 'short',
    topicTags: ['pie', 'annual_bonus_negotiation'],
  },
  {
    fullText: '别问为什么，先对齐颗粒度！',
    tokens: ['别', '问', '为', '啥', '，', '先', '对', '齐', '颗', '粒', '度', '！'],
    keywords: ['问', '齐'],
    chatTag: '甩锅副总 · 战略会',
    lengthTier: 'short',
    topicTags: ['blame', 'mid_year_review'],
  },
  {
    fullText: '试用期先降薪，转正看你表现！',
    tokens: ['试', '用', '期', '降', '薪', '，', '转', '正', '看', '表', '现', '！'],
    keywords: ['降', '薪'],
    chatTag: '冷面HR · 入职谈薪',
    lengthTier: 'short',
    topicTags: ['graduation_job_hunt', 'pie'],
  },
  {
    fullText: '下班前把周报凑满三千字交！',
    tokens: ['下', '班', '前', '周', '报', '凑', '满', '三', '千', '字', '交', '！'],
    keywords: ['交', '凑'],
    chatTag: '崔主管 · 周五例行',
    lengthTier: 'short',
    topicTags: ['friday', 'kpi_season'],
  },
  {
    fullText: '大家要有狼性，别老盯着下班点！',
    tokens: ['大', '家', '要', '有', '狼', '性', '，', '别', '盯', '下', '班', '点', '！'],
    keywords: ['盯', '班'],
    chatTag: '催命老板 · 鸡血群',
    lengthTier: 'medium',
    topicTags: ['friday', 'pie'],
  },
  {
    fullText: '你先找个抓手，把底层逻辑闭环！',
    tokens: ['你', '先', '找', '抓', '手', '，', '把', '底', '层', '逻', '辑', '闭', '环', '！'],
    keywords: ['找', '闭'],
    chatTag: '甩锅副总 · 黑话赋能',
    lengthTier: 'medium',
    topicTags: ['blame', 'mid_year_review'],
  },
  {
    fullText: '大促通宵保底，公司请喝一杯奶茶！',
    tokens: ['大', '促', '通', '宵', '保', '底', '，', '公', '司', '请', '喝', '奶', '茶', '！'],
    keywords: ['保', '喝', '请'],
    chatTag: '催命老板 · 双十一动员',
    lengthTier: 'medium',
    topicTags: ['eleven_eleven_rush', 'pie'],
  },
  {
    fullText: '国庆排你值三天班，工资按平时算！',
    tokens: ['国', '庆', '排', '你', '值', '三', '天', '，', '工', '资', '平', '时', '算', '！'],
    keywords: ['值', '算', '排'],
    chatTag: '行政群 · 排班表',
    lengthTier: 'medium',
    topicTags: ['holiday_shift', 'blame'],
  },
  {
    fullText: '这次绩效打C不是你差，是名额不够！',
    tokens: ['绩', '效', '打', 'C', '不', '是', '你', '差', '，', '是', '名', '额', '少', '！'],
    keywords: ['打', '少', '不'],
    chatTag: '冷面HR · 绩效面谈',
    lengthTier: 'medium',
    topicTags: ['kpi_season', 'layoff'],
  },
  {
    fullText: '甲方爸爸又要改回第一版，今晚重做！',
    tokens: ['甲', '方', '又', '要', '改', '回', '初', '版', '，', '今', '晚', '重', '做', '！'],
    keywords: ['改', '重', '做'],
    chatTag: '崔主管 · 紧急返工',
    lengthTier: 'medium',
    topicTags: ['rush', 'friday'],
  },
  {
    fullText: '先上车后补票，合同明年再签吧！',
    tokens: ['先', '上', '车', '后', '补', '票', '，', '合', '同', '明', '年', '签', '！'],
    keywords: ['签', '补'],
    chatTag: '画饼总监 · 合作群',
    lengthTier: 'medium',
    topicTags: ['pie', 'graduation_job_hunt'],
  },
  {
    fullText: '年终奖折成内部消费券，赶紧领吧！',
    tokens: ['年', '终', '奖', '折', '消', '费', '券', '，', '你', '赶', '紧', '领', '！'],
    keywords: ['折', '领'],
    chatTag: '催命老板 · 福利发放',
    lengthTier: 'medium',
    topicTags: ['annual_bonus_negotiation', 'pie'],
  },
  {
    fullText: '年中复盘你要主动反思，别甩锅客观！',
    tokens: ['年', '中', '复', '盘', '你', '多', '反', '思', '，', '别', '甩', '锅', '客', '观', '！'],
    keywords: ['甩', '反', '思'],
    chatTag: '甩锅副总 · 复盘会',
    lengthTier: 'medium',
    topicTags: ['mid_year_review', 'blame'],
  },
  {
    fullText: '应届生别谈薪资，我教你本事就够赚！',
    tokens: ['应', '届', '生', '别', '谈', '薪', '，', '我', '教', '你', '本', '事', '赚', '！'],
    keywords: ['谈', '教', '赚'],
    chatTag: '画饼总监 · 校招宣讲',
    lengthTier: 'medium',
    topicTags: ['graduation_job_hunt', 'pie'],
  },
  {
    fullText: '这版设计不够大气，再放大logo试试？',
    tokens: ['这', '版', '不', '够', '大', '气', '，', '再', '放', '大', '试', '试', '？'],
    keywords: ['放', '试', '？'],
    chatTag: '催命老板 · 深夜批注',
    lengthTier: 'medium',
    topicTags: ['rush', 'friday'],
  },
  {
    fullText: '部门预算全砍了，但指标今年要翻倍！',
    tokens: ['部', '门', '预', '算', '全', '砍', '，', '指', '标', '今', '年', '翻', '倍', '！'],
    keywords: ['砍', '翻'],
    chatTag: '甩锅副总 · 年度OKR',
    lengthTier: 'medium',
    topicTags: ['kpi_season', 'mid_year_review'],
  },
  {
    fullText: '春节在家别闲着，随时待命回客户消息！',
    tokens: ['春', '节', '在', '家', '别', '闲', '，', '随', '时', '待', '命', '回', '消', '息', '！'],
    keywords: ['闲', '回'],
    chatTag: '崔主管 · 假期群',
    lengthTier: 'medium',
    topicTags: ['holiday_shift', 'rush'],
  },
  {
    fullText: '你每天准点下班，是不是工作量不饱和？',
    tokens: ['你', '准', '点', '下', '班', '，', '是', '不', '是', '活', '不', '饱', '和', '？'],
    keywords: ['不', '班', '？'],
    chatTag: '冷面HR · 考勤预警',
    lengthTier: 'medium',
    topicTags: ['friday', 'kpi_season'],
  },
  {
    fullText: '大促零点不许回家，全员睡行军床盯盘！',
    tokens: ['零', '点', '不', '许', '回', '家', '，', '全', '员', '睡', '床', '盯', '盘', '！'],
    keywords: ['睡', '盯', '回'],
    chatTag: '催命老板 · 战时指挥',
    lengthTier: 'medium',
    topicTags: ['eleven_eleven_rush', 'rush'],
  },
  {
    fullText: '公司给你赋能成长，你倒计较那点加班费？',
    tokens: ['公', '司', '给', '你', '赋', '能', '，', '你', '计', '较', '加', '班', '费', '？'],
    keywords: ['赋', '计', '？'],
    chatTag: '画饼总监 · 谈心室',
    lengthTier: 'medium',
    topicTags: ['pie', 'annual_bonus_negotiation'],
  },
  {
    fullText: '这项目成了算团队功劳，黄了你全权负责！',
    tokens: ['项', '目', '成', '了', '算', '团', '队', '，', '黄', '了', '你', '全', '权', '背', '锅', '！'],
    keywords: ['背', '算', '黄'],
    chatTag: '甩锅副总 · 权责划分',
    lengthTier: 'long',
    topicTags: ['blame', 'mid_year_review'],
  },
  {
    fullText: '降本增效先停发下午茶，年终奖等上市再分！',
    tokens: ['降', '本', '增', '效', '停', '发', '茶', '，', '年', '终', '奖', '等', '上', '市', '再', '分', '！'],
    keywords: ['停', '分', '等'],
    chatTag: '催命老板 · 全员信',
    lengthTier: 'long',
    topicTags: ['layoff', 'annual_bonus_negotiation', 'pie'],
  },
  {
    fullText: '周五五点五十九拉个对齐会，不准早退请假！',
    tokens: ['五', '点', '五', '十', '九', '拉', '会', '，', '谁', '都', '不', '准', '早', '退', '请', '假', '！'],
    keywords: ['拉', '退', '请'],
    chatTag: '崔主管 · 周五伏击',
    lengthTier: 'long',
    topicTags: ['friday', 'rush'],
  },
  {
    fullText: '试用期差三天不给转正，还想拿补偿做梦吧！',
    tokens: ['试', '用', '差', '三', '天', '不', '转', '正', '，', '想', '拿', '赔', '偿', '你', '做', '梦', '！'],
    keywords: ['转', '赔', '拿'],
    chatTag: '冷面HR · 谈话纪要',
    lengthTier: 'long',
    topicTags: ['graduation_job_hunt', 'layoff'],
  },
  {
    fullText: '双十一通宵连轴转三天，熬不住就是没格局！',
    tokens: ['双', '十', '一', '连', '轴', '转', '三', '天', '，', '熬', '不', '住', '就', '是', '没', '格', '局', '！'],
    keywords: ['熬', '转', '不'],
    chatTag: '催命老板 · 大促督战',
    lengthTier: 'long',
    topicTags: ['eleven_eleven_rush', 'kpi_season'],
  },
  {
    fullText: '绩效强制分布必须垫底一个，你主动扛一下！',
    tokens: ['绩', '效', '强', '制', '垫', '底', '一', '个', '，', '你', '主', '动', '扛', '一', '下', '！'],
    keywords: ['扛', '垫', '强'],
    chatTag: '甩锅副总 · 绩效沟通',
    lengthTier: 'long',
    topicTags: ['kpi_season', 'blame', 'layoff'],
  },
  {
    fullText: '五一调休不算加班费，能为公司值守是你的福报！',
    tokens: ['五', '一', '调', '休', '不', '算', '钱', '，', '值', '守', '是', '你', '的', '福', '报', '！'],
    keywords: ['值', '休', '算'],
    chatTag: '催命老板 · 假期动员',
    lengthTier: 'long',
    topicTags: ['holiday_shift', 'pie'],
  },
  {
    fullText: '你把别人离职留下的活全接了，工资明年再聊！',
    tokens: ['别', '人', '离', '职', '活', '你', '全', '接', '，', '工', '资', '明', '年', '再', '聊', '！'],
    keywords: ['接', '聊', '离'],
    chatTag: '冷面HR · 岗位合并',
    lengthTier: 'long',
    topicTags: ['layoff', 'annual_bonus_negotiation'],
  },
  {
    fullText: '年中述职PPT不够震撼，今晚熬夜重画三十页！',
    tokens: ['年', '中', '述', '职', '不', '震', '撼', '，', '今', '晚', '熬', '夜', '重', '画', '三', '十', '页', '！'],
    keywords: ['画', '熬', '重'],
    chatTag: '画饼总监 · 述职指导',
    lengthTier: 'long',
    topicTags: ['mid_year_review', 'rush'],
  },
  {
    fullText: '公司现在最困难，你自愿降薪两成共克时艰吧！',
    tokens: ['公', '司', '困', '难', '你', '自', '愿', '降', '薪', '，', '一', '起', '共', '克', '时', '艰', '！'],
    keywords: ['降', '薪', '克'],
    chatTag: '催命老板 · 闭门会',
    lengthTier: 'long',
    topicTags: ['layoff', 'annual_bonus_negotiation', 'blame'],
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

// 高频职场双字动词热词：掉落时自动合成为更宽、更有喜剧冲击力的双字词块（如「老板加班！」「老板画饼！」）
export const WORKPLACE_COMPOUND_VERBS: ReadonlySet<string> = new Set([
  '加班', '画饼', '背锅', '甩锅', '改稿', '裁员', '复盘', '对齐', '闭环', '赋能',
  '发钱', '加薪', '降薪', '通宵', '开会', '汇报', '冲刺', '躺平', '摸鱼', '跑路',
  '买单', '兜底', '顶上', '搞定', '重做', '润色', '排期', '上线', '扛住', '请客',
  '签字', '报销', '打卡', '下班', '休假', '放假', '涨薪', '分红', '发奖', '抓紧',
  '落实', '推进', '优化', '内卷', '垫付', '自费', '补班', '值班', '驻场', '出差',
  '加急', '返工', '重写', '拉齐', '梳理', '拆解', '打磨', '跟进', '交付', '补录',
  '签收', '背调', '约谈', '谈钱', '谈薪', '发券', '团建', '干杯', '表演', '宣讲',
  '站台', '抢修', '救火', '收尾', '善后', '抗压', '熬夜', '盯紧', '盯盘', '连麦',
  '上台', '吃饼', '给钱', '结账', '发薪', '涨钱', '停薪', '扣钱', '罚款', '赶工',
  '脑暴', '重改', '全改', '重来', '重画', '重排', '离职', '辞退', '解雇', '辞职',
  '转岗', '待岗', '降级', '降职', '扣薪', '停发', '缓发', '推迟', '延期', '加码',
  '派活', '分担', '承担', '担责', '追责', '问责', '认账', '检讨', '反思', '自查',
  '表态', '站队', '奉献', '牺牲', '吃亏', '吃苦', '拼搏', '奋斗', '突击', '死磕',
  '硬扛', '顶住', '撑住', '稳住', '转正', '晋升', '提拔', '升职', '算账', '对账',
  '结清', '批假', '请假', '调休', '补休', '摆烂', '划水', '干活', '交差', '交稿',
  '过审', '过会', '拍板', '立项', '验收', '封板', '压测', '发版', '联调', '沟通',
  '协调', '同步', '确认', '核对', '核销', '审批', '洗脑', '谈心', '劝退', '买断',
  '赔偿', '仲裁', '举报', '维权', '退群', '加练', '补写', '补发', '补签', '连轴',
  '全删', '砍掉', '划掉', '裁掉', '删掉', '吞掉', '推掉', '扛下', '拿下', '吃下',
  '干完', '做完', '改完', '写完', '跑完', '清零', '归零', '翻倍', '减半', '打折',
  '拖欠', '扣发', '挪用', '克扣', '透支', '压榨', '白干', '白嫖', '贴钱', '倒贴',
]);

export interface MergedBannerTokenSpec {
  text: string;
  isCompound: boolean;
  isKeywordHint: boolean;
}

export function mergeCompoundTokens(
  rawTokens: string[],
  keywords: string[]
): MergedBannerTokenSpec[] {
  const result: MergedBannerTokenSpec[] = [];
  let i = 0;
  while (i < rawTokens.length) {
    if (i + 1 < rawTokens.length) {
      const a = rawTokens[i];
      const b = rawTokens[i + 1];
      const pair = a + b;
      if (
        a !== '不' &&
        b !== '不' &&
        !PUNCT_SET.has(a) &&
        !PUNCT_SET.has(b) &&
        WORKPLACE_COMPOUND_VERBS.has(pair)
      ) {
        result.push({
          text: pair,
          isCompound: true,
          isKeywordHint: keywords.includes(a) || keywords.includes(b) || keywords.includes(pair),
        });
        i += 2;
        continue;
      }
    }
    const ch = rawTokens[i];
    result.push({
      text: ch,
      isCompound: false,
      isKeywordHint: keywords.includes(ch),
    });
    i += 1;
  }
  return result;
}

export function classifyCharPos(ch: string): WordPosTag {
  if (PUNCT_SET.has(ch)) return 'PUNCT';
  if (WORKPLACE_COMPOUND_VERBS.has(ch)) return 'VERB';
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
  {
    fullText: '@全体成员，立刻进会议室脑暴复盘！',
    tokens: ['立', '刻', '进', '会', '议', '室', '，', '脑', '暴', '复', '盘', '到', '明', '早', '！'],
    keywords: ['进', '盘', '暴'],
    chatTag: '@全体成员 · 深夜拉会',
    specialKind: 'mention_all',
  },
  {
    fullText: '@全体成员，本周末取消休息全员冲刺！',
    tokens: ['本', '周', '末', '取', '消', '休', '息', '，', '全', '员', '加', '班', '冲', '刺', '！'],
    keywords: ['消', '休', '冲'],
    chatTag: '@全体成员 · 战时令',
    specialKind: 'mention_all',
  },
  {
    fullText: '@全体成员，看到消息三秒内回复收到！',
    tokens: ['看', '到', '消', '息', '三', '秒', '内', '，', '立', '马', '回', '复', '收', '到', '！'],
    keywords: ['回', '收', '看'],
    chatTag: '@全体成员 · 夺命点名',
    specialKind: 'mention_all',
  },
  {
    fullText: '@全体成员，客户推翻方案全组通宵返工！',
    tokens: ['客', '户', '推', '翻', '方', '案', '，', '全', '组', '通', '宵', '返', '工', '！'],
    keywords: ['翻', '返', '推'],
    chatTag: '@全体成员 · 红色预警',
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
  {
    fullText: '撤回中...其实根本没打算发年终奖！',
    tokens: ['其', '实', '根', '本', '没', '打', '算', '，', '发', '那', '笔', '奖', '金', '！'],
    keywords: ['发', '算', '奖'],
    chatTag: '画饼总监 · 撤回中',
    specialKind: 'recalling',
  },
  {
    fullText: '撤回中...发错群了，下周先优化他！',
    tokens: ['发', '错', '群', '了', '，', '下', '周', '优', '先', '裁', '掉', '他', '！'],
    keywords: ['裁', '发', '错'],
    chatTag: '冷面HR · 撤回中',
    specialKind: 'recalling',
  },
  {
    fullText: '撤回中...刚拍板的锅我可不认账！',
    tokens: ['刚', '拍', '板', '的', '锅', '，', '我', '可', '死', '活', '不', '认', '账', '！'],
    keywords: ['认', '拍', '锅'],
    chatTag: '甩锅副总 · 撤回中',
    specialKind: 'recalling',
  },
  {
    fullText: '撤回中...加班费我顺手划掉了！',
    tokens: ['上', '月', '加', '班', '费', '，', '我', '刚', '顺', '手', '划', '掉', '了', '！'],
    keywords: ['划', '掉', '费'],
    chatTag: '催命老板 · 撤回中',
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

const SELF_SIDE_SET = new Set(['我', '咱', '咱们', '我们', '本人']);
const BOSS_SIDE_SET = new Set(['老板', '你', '他', '主管', '领导', '总监', '甲方', '公司']);

/**
 * 玩家发言视角的矛头归属分类：
 * 入反击句槽后由玩家向老板回怼，故「我/咱」指向自己（self），「老板/你/主管/领导」指向老板（boss）。
 */
export function classifySpeakerSide(ch: string): SpeakerSide {
  if (SELF_SIDE_SET.has(ch)) return 'self';
  if (BOSS_SIDE_SET.has(ch)) return 'boss';
  return 'neutral';
}

/**
 * 矛头机制双系招式数值调参表（所有数值为 [PLACEHOLDER]，待纸面验证与 A/B 实测后定型）
 * - 反杀系（boss）：绝杀反扣 / 灵魂反问 / 重锤破盾
 * - 认命系（self）：带薪摸鱼 / 阴阳反问 / 彻底摆烂
 */
export const SPEAKER_SIDE_TUNING = {
  // === 反杀系（矛头指老板） ===
  mirrorOverkill: {
    // [CALIBRATED v1] 老板 + (金词 或 双动作) + 语气：最高爆发 + 破盾 + 打断（3字金词基础~94 / 弱点~146）
    bonusDamage: 38,
    damageMult: 1.5,
    shieldBonusDamage: 42,
    interruptBanner: true,
    slowArenaSec: 2.2,
    healEndurance: 0,
    rebelEnergyBonus: 6,
    shakePower: 15,
  },
  mirrorQuestion: {
    // [CALIBRATED v1] 老板 + 动作 + ？：偏打断击退 + 全场减速（3字基础~69 / 弱点~107），命中「怕反问 / 怕甩锅」
    bonusDamage: 30,
    damageMult: 1.42,
    shieldBonusDamage: 34,
    interruptBanner: true,
    slowArenaSec: 2.6,
    healEndurance: 0,
    rebelEnergyBonus: 0,
    shakePower: 11,
  },
  mirrorExclaim: {
    // [CALIBRATED v1] 老板 + 动作 + ！/其他：偏高伤强破盾（3字基础~80 / 弱点~124），命中「怕甩锅 / 怕发疯」
    bonusDamage: 36,
    damageMult: 1.5,
    shieldBonusDamage: 40,
    interruptBanner: false,
    slowArenaSec: 1.2,
    healEndurance: 0,
    rebelEnergyBonus: 0,
    shakePower: 13,
  },
  // === 太极/以退为进系（矛头指自己：苟住回血 + 降速 + 蓄反骨） ===
  selfDeluxe: {
    // [CALIBRATED v1] 我 + (金词 或 双动作) + 语气：带薪蓄力（高回忍耐+12 + 3.6s降速 + 反骨+8）
    bonusDamage: 14,
    damageMult: 1.15,
    shieldBonusDamage: 16,
    interruptBanner: false,
    slowArenaSec: 3.6,
    healEndurance: 12,
    rebelEnergyBonus: 8,
    shakePower: 8,
  },
  selfQuestion: {
    // [CALIBRATED v1] 我 + 动作 + ？：装傻反问（回忍耐+6 + 打断降速 + 反骨+3，双中「怕反问 / 怕摸鱼」）
    bonusDamage: 16,
    damageMult: 1.2,
    shieldBonusDamage: 20,
    interruptBanner: true,
    slowArenaSec: 2.6,
    healEndurance: 6,
    rebelEnergyBonus: 3,
    shakePower: 8,
  },
  selfExclaim: {
    // [CALIBRATED v1] 我 + 动作 + ！/其他：以退为进（强回忍耐+10 + 3.2s强降速 + 反骨+4），命中「怕摸鱼」
    bonusDamage: 12,
    damageMult: 1.12,
    shieldBonusDamage: 14,
    interruptBanner: false,
    slowArenaSec: 3.2,
    healEndurance: 10,
    rebelEnergyBonus: 4,
    shakePower: 7,
  },
} as const;

export function getSpeakerSidePreviewHint(
  slots: (SlotTile | null)[],
  _mode: SyntaxRuleMode
): string | null {
  const filled = slots.filter((t): t is SlotTile => t !== null);
  const sideTokens = filled.filter((t) => t.speakerSide === 'self' || t.speakerSide === 'boss');
  const uniqueSides = new Set(sideTokens.map((t) => t.speakerSide));
  if (uniqueSides.size > 1) {
    return '「我」和「老板」矛头冲突（已走词性兜底）';
  }
  if (uniqueSides.size === 1) {
    const hasAction = filled.some((t) => t.posTag === 'VERB' && t.speakerSide !== 'boss' && t.speakerSide !== 'self');
    const hasTone = filled.some((t) => t.posTag === 'PUNCT');
    if (!hasAction) return '还差句子里的橙色【动】字';
    if (!hasTone) return '补个语气：【！】破盾或【？】打断';
    return null;
  }
  return '点「老板」硬刚反杀，或点「我」太极苟住';
}

function evaluateSpeakerSideCombo(
  filled: SlotTile[],
  _mode: SyntaxRuleMode
): DynamicComboMatch | null {
  const sideTokens = filled.filter((t) => t.speakerSide === 'self' || t.speakerSide === 'boss');
  // 同阵营去重（例如「老板 + 你 + 搞 + ！」同属 boss 阵营，视为单一明确矛头，不再误判兜底）
  const uniqueSides = new Set(sideTokens.map((t) => t.speakerSide));
  if (uniqueSides.size !== 1) return null;

  const side = sideTokens[0].speakerSide;
  const actionTokens = filled.filter((t) => t.posTag === 'VERB' && t.speakerSide !== 'boss' && t.speakerSide !== 'self');
  const hasTone = filled.some((t) => t.posTag === 'PUNCT');
  if (actionTokens.length === 0 || !hasTone) return null;

  const hasQuestion = filled.some((t) => t.text === '？');
  const hasPowerBoost =
    actionTokens.length >= 2 || filled.some((t) => t.isKeyword && !t.isFakeGold);

  if (side === 'boss') {
    if (hasPowerBoost) {
      const cfg = SPEAKER_SIDE_TUNING.mirrorOverkill;
      return {
        kind: 'mirror_reversal',
        speakerSide: 'boss',
        title: '反杀·绝杀反扣',
        effectLabel: '反杀系 · 金词/双动爆发 + 破盾打断',
        color: '#D92D3A',
        accentColor: '#FEE2E2',
        icon: 'burst',
        bonusDamage: cfg.bonusDamage,
        damageMult: cfg.damageMult,
        shieldBonusDamage: cfg.shieldBonusDamage,
        repeatCount: 0,
        interruptBanner: cfg.interruptBanner,
        slowArenaSec: cfg.slowArenaSec,
        healEndurance: cfg.healEndurance,
        rebelEnergyBonus: cfg.rebelEnergyBonus,
        shakePower: cfg.shakePower,
      };
    }
    const cfg = hasQuestion ? SPEAKER_SIDE_TUNING.mirrorQuestion : SPEAKER_SIDE_TUNING.mirrorExclaim;
    return {
      kind: 'mirror_reversal',
      speakerSide: 'boss',
      title: hasQuestion ? '反杀·灵魂反问' : '反杀·重锤破盾',
      effectLabel: hasQuestion
        ? '反杀系 · 反问打断 + 击退减速'
        : '反杀系 · 高伤破盾 + 强力反转',
      color: '#E83E4C',
      accentColor: '#FEE2E2',
      icon: hasQuestion ? 'bolt' : 'shield',
      bonusDamage: cfg.bonusDamage,
      damageMult: cfg.damageMult,
      shieldBonusDamage: cfg.shieldBonusDamage,
      repeatCount: 0,
      interruptBanner: cfg.interruptBanner,
      slowArenaSec: cfg.slowArenaSec,
      healEndurance: cfg.healEndurance,
      rebelEnergyBonus: cfg.rebelEnergyBonus,
      shakePower: cfg.shakePower,
    };
  }

  if (hasPowerBoost) {
    const cfg = SPEAKER_SIDE_TUNING.selfDeluxe;
    return {
      kind: 'self_abasement',
      speakerSide: 'self',
      title: '太极·带薪蓄力',
      effectLabel: `以退为进 · 忍耐+${cfg.healEndurance} & 反骨+${cfg.rebelEnergyBonus}`,
      color: '#0369A1',
      accentColor: '#E0F2FE',
      icon: 'coffee',
      bonusDamage: cfg.bonusDamage,
      damageMult: cfg.damageMult,
      shieldBonusDamage: cfg.shieldBonusDamage,
      repeatCount: 0,
      interruptBanner: cfg.interruptBanner,
      slowArenaSec: cfg.slowArenaSec,
      healEndurance: cfg.healEndurance,
      rebelEnergyBonus: cfg.rebelEnergyBonus,
      shakePower: cfg.shakePower,
    };
  }
  const cfg = hasQuestion ? SPEAKER_SIDE_TUNING.selfQuestion : SPEAKER_SIDE_TUNING.selfExclaim;
  return {
    kind: 'self_abasement',
    speakerSide: 'self',
    title: hasQuestion ? '太极·装傻反问' : '太极·以退为进',
    effectLabel: hasQuestion
      ? `以退为进 · 忍耐+${cfg.healEndurance} & 反问打断`
      : `以退为进 · 忍耐+${cfg.healEndurance} & 降速蓄怒`,
    color: '#0284C7',
    accentColor: '#E0F2FE',
    icon: hasQuestion ? 'bolt' : 'coffee',
    bonusDamage: cfg.bonusDamage,
    damageMult: cfg.damageMult,
    shieldBonusDamage: cfg.shieldBonusDamage,
    repeatCount: 0,
    interruptBanner: cfg.interruptBanner,
    slowArenaSec: cfg.slowArenaSec,
    healEndurance: cfg.healEndurance,
    rebelEnergyBonus: cfg.rebelEnergyBonus,
    shakePower: cfg.shakePower,
  };
}

export function evaluateSentenceCombo(
  slots: (SlotTile | null)[],
  ruleMode: SyntaxRuleMode | boolean = 'hard_all'
): DynamicComboMatch | null {
  const mode: SyntaxRuleMode =
    typeof ruleMode === 'boolean' ? (ruleMode ? 'easy_formal' : 'hard_all') : ruleMode;

  const filled = slots.filter((t): t is SlotTile => t !== null);
  if (filled.length === 0) return null;

  const allowThree = mode === 'normal_three' || mode === 'hard_all';
  const allowSlacker = mode === 'hard_all';

  // 1. Check 连环暴击 first so intentional repeated-verb bursts are never hijacked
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

  // 1.5 Preserve explicit inverted retort (标+主+动, e.g. ？+老板+改) for retort weakness & Aha moment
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

  // 1.8 P0 Speaker-Side Intent Combo (镜像反杀 / 认命摆烂) — checked before generic formal/flexible fallback
  const sideCombo = evaluateSpeakerSideCombo(filled, mode);
  if (sideCombo) return sideCombo;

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
      ? '矛头(老板/我) + 句子【动】字 + 语气(！/？)'
      : mode === 'normal_three'
      ? '未成句 · 试试 矛头反杀 / 反问 / 同动×2+！'
      : '未成句(刮痧) · 凑矛头反杀或复合词伤翻倍';

  if (mode === 'easy_formal') {
    if (!posSeq.includes('SUB')) {
      nextHint = '先点下方「老板」反杀或「我」苟住';
    } else if (!posSeq.includes('VERB')) {
      nextHint = '再点句子里的橙色【动】字（如「搞」）';
    } else if (!posSeq.includes('PUNCT')) {
      nextHint = '最后点下方【！】破盾或【？】打断';
    } else if (firstPos !== 'SUB') {
      nextHint = '点已装字退回，按【矛头+动作+语气】拼句';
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
    '“我是做战略赋能的，具体背锅环节你自己兜底！”',
    '“这问题明明在执行层，怎么还能绕回我头上？”',
  ],
  retort: [
    '“按我说的流程跑就行，少在群里问这问那！”',
    '“你是在质疑我的专业判断？执行力都去哪了？”',
    '“不要总反问为什么，先干完再说！”',
    '“闭嘴执行就行，哪来那么多‘为什么’和问号！”',
    '“我定的方案不需要讨论，别拿问题来顶撞我！”',
  ],
  madness: [
    '“在工作群里发什么感叹号！注意你的情绪稳定！”',
    '“成年人要体面沟通，大喊大叫解决不了任何需求！”',
    '“把标点收一收，冷静复盘才像个成熟职场人！”',
    '“声音大就有理了？把那些吓人的感叹号给我撤了！”',
    '“职场最忌讳情绪化发疯，有事不能平心静气加班吗？”',
  ],
  slacker: [
    '“才几点就想着下班走人？一点拼搏精神都没有！”',
    '“整天算加班费和调休，公司没亏待过你吧！”',
    '“准点跑路还想拿年终奖？今天需求必须过夜！”',
    '“别在我眼皮底下带薪摸鱼，茶水间一待半小时像话吗！”',
    '“人家都在自愿内卷，就你天天琢磨准点打卡溜号！”',
  ],
};

export const WEAKNESS_BLUFF_QUOTES: string[] = [
  '“哼，就这？隔靴搔痒，吓唬谁呢！”',
  '“这套话术对我免疫，再猜猜我怕什么！”',
  '“没戳到点子上，接着改需求吧你！”',
  '“哈哈，这点火力连我护盾的油漆都没刮花！”',
  '“嘴皮子练得不错，可惜完全没打中要害！”',
  '“就凭这句还想反客为主？再回去复盘十年吧！”',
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
      combo?.kind === 'mirror_reversal' ||
      filled.some(
        (t) =>
          t.speakerSide === 'boss' ||
          t.isCompound ||
          ['你', '老板', '改', '搞', '做', '完', '发', '跑', '顶', '帮', '归', '背', '担'].includes(t.text)
      )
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
    combo?.kind === 'self_abasement' ||
    filled.some(
      (t) =>
        t.speakerSide === 'self' ||
        ['不', '走', '下', '班', '钱', '嘛', '吧', '睡', '赔'].includes(t.text)
    )
  );
}

export function getWeaknessProgressHint(
  weakness: ShieldWeaknessKind,
  combo: DynamicComboMatch | null,
  filled: SlotTile[],
  revealed = true,
  speakerEnabled = false
): { hit: boolean; hint: string } {
  const hit = checkShieldWeakness(weakness, combo, filled);
  if (hit) {
    return { hit: true, hint: revealed ? '已命中弱点 ×1.55' : '识破隐藏弱点！×1.55' };
  }
  if (!revealed) {
    return { hit: false, hint: '识破线索：观察老板口癖试探出招' };
  }
  if (speakerEnabled) {
    switch (weakness) {
      case 'blame':
        return { hit: false, hint: '怕甩锅：老板+动作+语气' };
      case 'retort':
        return { hit: false, hint: '怕反问：补「？」打断' };
      case 'madness':
        return { hit: false, hint: '怕发疯：补「！」破盾' };
      case 'slacker':
        return { hit: false, hint: '怕摸鱼：我+动作+语气' };
    }
  }
  switch (weakness) {
    case 'blame':
      return { hit: false, hint: '差「老板/你/搞」或 主+动+标' };
    case 'retort':
      return { hit: false, hint: '差「？」或 标+主+动' };
    case 'madness':
      return { hit: false, hint: '差「！」或 同动+！' };
    case 'slacker':
      return { hit: false, hint: '差「我/走/下/班」或 动+主+标' };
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
      '“我把你当核心骨干培养，谈钱多伤感情！”',
      '“上市敲钟那天，绝对少不了你那一口！”',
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
      '“不难吧？顺手把隔壁那三页也一起改了！”',
      '“别下班了，老板刚又有新灵感，快上线！”',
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
      '“底层逻辑我都搭好了，怎么落地还能翻车？”',
      '“抓手没找准、颗粒度没对齐，这锅得你背！”',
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
      '“周六团建算公司福利，不准请假也不调休！”',
      '“年轻人要有点狼性，准点打卡像什么样子！”',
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
      '“降本增效是全员共识，希望你理解公司难处。”',
      '“这期绩效强制分布，你先顾全大局扛一下吧。”',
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
  '“给我调个五彩斑斓的黑，感觉到位就行！”',
  '“这需求AI都能写，你怎么还没交？”',
  '“先垫付发票，下个季度走完流程就报！”',
  '“把周报凑满三千字，下班前发大群！”',
  '“先上车后补票，合同细节回头再说！”',
  '“别光低头干活，要抬头对齐颗粒度！”',
  '“部门预算砍半，但目标今年得翻倍！”',
  '“大家留下来吃份泡面，今晚直接上线！”',
];

export const BOSS_HIT_QUOTES: string[] = [
  '“喂！你别断章取义啊！！”',
  '“我不是那个意思！！”',
  '“怎么把话原封不动甩回来了？！”',
  '“咳…你这字是跟谁学的？！”',
  '“慢着！群里这么多人你别乱截图拼字啊！”',
  '“嘶——我刚才的话有这么好拆吗？！”',
  '“你这是职场文字狱！我要找HR评理！”',
  '“哎哟！我画的饼怎么砸回我自己脸上了？！”',
];

export const BOSS_FLUSTERED_QUOTES: string[] = [
  '“你、你别过来…怎么这也能对上？！”',
  '“等、等一下，你听我解释…咳！”',
  '“这不合规程！你、你别胡乱引用！”',
  '“额…我刚才好像口误了，不算！”',
  '“别、别再切了！我原话都被你拆成顺口溜了！”',
  '“等等！这句不算会议纪要，快撤回！”',
  '“我、我心跳怎么有点快…先暂停对齐！”',
  '“谁教你的断句？！我半天组织不出下一句了！”',
];

export const BOSS_PRESSING_QUOTES: string[] = [
  '“我都替你着急了，就这点心理承受能力？”',
  '“快撑不住了吧？要不要直接写辞职信？”',
  '“才这点压力就顶不住？明天怎么带团队！”',
  '“别硬撑了，现在的年轻人真是一届不如一届！”',
  '“忍耐度见底了吧？今晚的周报可还没写完呢！”',
  '“看你手忙脚乱的，这期绩效C稳稳留给你了！”',
  '“这就扛不住了？大促通宵可还在后头呢！”',
  '“行不行啊，不行趁早体面优化算了！”',
];

export const BOSS_MIRROR_REVERSAL_QUOTES: string[] = [
  '“？这活明明我派给你的，怎么反手成我干了？！”',
  '“等一下！你怎么拿我的原话堵我的嘴？！”',
  '“喂喂喂！解释权怎么突然归你了？！”',
  '“嘶…你小子把矛头调转得也太快了吧？！”',
  '“不是…我让你背锅，你怎么顺手扣我头上了？！”',
  '“凭什么让我改？！我可是发号施令的老板啊！”',
  '“好家伙，拿我刚发的群消息反杀我本人是吧？！”',
  '“救命！大群里全看见了，我这张老脸往哪搁？！”',
  '“怎么每句话加个‘老板’就全冲我来了？犯规！！”',
];

export const BOSS_SELF_ABASEMENT_QUOTES: string[] = [
  '“你答应得这么痛快，我反而有点心里发毛…”',
  '“行行行，看你先接住了先给你缓两秒！”',
  '“嘴上说我来干，转头就开始带薪蓄力？我台词全卡壳了！”',
  '“咳…这招以退为进，倒让我一时不知怎么催你！”',
  '“你这软绵绵一拳打在棉花上，我一肚子火全憋回去了！”',
  '“喂！你一边回‘我来’一边悠哉喝茶，是在攒大招吧？！”',
  '“怎么突然开始跟我打太极了？我的PUA节奏全乱了！”',
  '“行吧行吧，看你这么‘积极’，节奏先放慢一点…”',
  '“表面乖乖听话，暗地里回血蓄反骨…你是职场老狐狸吧？！”',
];

/**
 * 根据本局反杀系（boss）与太极系（self）出招比例，生成结算页「倾向称号彩蛋」
 */
export function evaluateSpearheadPersona(
  quotes: FiredQuoteRecord[]
): SpearheadPersonaSummary | undefined {
  let bossCount = 0;
  let selfCount = 0;
  for (const q of quotes) {
    if (q.speakerSide === 'boss') bossCount += 1;
    else if (q.speakerSide === 'self') selfCount += 1;
  }
  const total = bossCount + selfCount;
  if (total === 0) return undefined;

  if (bossCount >= 4 && selfCount === 0) {
    return {
      bossCount,
      selfCount,
      title: '职场逆反王',
      tagline: '全程矛头焊死老板，一句软话都没服过！',
      dominant: 'boss',
    };
  }
  if (bossCount > selfCount) {
    return {
      bossCount,
      selfCount,
      title: '嘴替反贼',
      tagline: '以其人之道还治老板，解释权牢牢握在手里！',
      dominant: 'boss',
    };
  }
  if (selfCount >= 3 && bossCount === 0) {
    return {
      bossCount,
      selfCount,
      title: '带薪大师',
      tagline: '以退为进把老板整不会了，苟血蓄反骨拉满！',
      dominant: 'self',
    };
  }
  if (selfCount > bossCount) {
    return {
      bossCount,
      selfCount,
      title: '职场太极手',
      tagline: '先苟住回血攒反骨再加倍奉还，工位生存学满分！',
      dominant: 'self',
    };
  }
  return {
    bossCount,
    selfCount,
    title: '太极影帝',
    tagline: '硬刚反杀与以退为进左右互搏，老板CPU当场过载！',
    dominant: 'balanced',
  };
}

export const HOTWORD_CODEX_SPECS: HotwordCodexSpec[] = [
  // 反卷系 (6)
  { word: '加班', category: '反卷', flavor: '谁提加班谁留到最后', accentColor: '#DC2626' },
  { word: '下班', category: '反卷', flavor: '到点打卡谁也拦不住', accentColor: '#DC2626' },
  { word: '调休', category: '反卷', flavor: '把欠我的周末双倍还来', accentColor: '#DC2626' },
  { word: '通宵', category: '反卷', flavor: '熬夜通宵请老板亲自带头', accentColor: '#DC2626' },
  { word: '补班', category: '反卷', flavor: '周末补班直接反弹回去', accentColor: '#DC2626' },
  { word: '值班', category: '反卷', flavor: '排班表反手写上老板大名', accentColor: '#DC2626' },
  // 搞钱系 (6)
  { word: '谈钱', category: '搞钱', flavor: '少谈情怀先谈真金白银', accentColor: '#D97706' },
  { word: '发钱', category: '搞钱', flavor: '年底红包立刻原地兑现', accentColor: '#D97706' },
  { word: '加薪', category: '搞钱', flavor: '干活可以先把涨幅签了', accentColor: '#D97706' },
  { word: '降薪', category: '搞钱', flavor: '降本增效先从高管裁起', accentColor: '#D97706' },
  { word: '赔偿', category: '搞钱', flavor: 'N+1一分不能少依法算清', accentColor: '#D97706' },
  { word: '翻倍', category: '搞钱', flavor: '目标翻倍工资也得翻倍', accentColor: '#D97706' },
  // 黑话系 (6)
  { word: '对齐', category: '黑话', flavor: '先跟老板对齐一下颗粒度', accentColor: '#0284C7' },
  { word: '复盘', category: '黑话', flavor: '这锅谁拍的板就复谁的盘', accentColor: '#0284C7' },
  { word: '闭环', category: '黑话', flavor: '甩活甩回本人达成完美闭环', accentColor: '#0284C7' },
  { word: '赋能', category: '黑话', flavor: '嘴上赋能不如发奖金实在', accentColor: '#0284C7' },
  { word: '优化', category: '黑话', flavor: '把废话连篇的流程先优化了', accentColor: '#0284C7' },
  { word: '搞定', category: '黑话', flavor: '很简单那老板您亲自搞定', accentColor: '#0284C7' },
  // 反画饼系 (6)
  { word: '画饼', category: '反画饼', flavor: '特大号画饼原路拍回脸上', accentColor: '#7C3AED' },
  { word: '背锅', category: '反画饼', flavor: '黑锅焊死绝不替人扛着', accentColor: '#7C3AED' },
  { word: '甩锅', category: '反画饼', flavor: '太极推手把锅丝滑甩回去', accentColor: '#7C3AED' },
  { word: '摸鱼', category: '反画饼', flavor: '带薪摸鱼回血蓄满反骨槽', accentColor: '#7C3AED' },
  { word: '放假', category: '反画饼', flavor: '立刻批假拒绝假装团建', accentColor: '#7C3AED' },
  { word: '裁员', category: '反画饼', flavor: '谈话录音拉满直接反将一军', accentColor: '#7C3AED' },
];

export const BOSS_ARCHIVE_PROFILES: Record<
  BossVisualId,
  { titleTag: string; defeatQuote: string; tip: string; accentColor: string }
> = {
  supervisor_cui: {
    titleTag: '连环催单王',
    defeatQuote: '“等等！怎么今晚顺便加班的变成我自己了？！”',
    tip: '弱点【怕甩锅】：用「老板 + 动 + ！」硬刚反扣护盾最快。',
    accentColor: '#DC2626',
  },
  director_pie: {
    titleTag: '精神画饼大师',
    defeatQuote: '“嘶…这大饼砸回我脸上怎么还带暴击的？！”',
    tip: '弱点【怕反问】：用【？】打断话术顺便击退全屏下压。',
    accentColor: '#D97706',
  },
  vp_blame: {
    titleTag: '甩锅太极宗师',
    defeatQuote: '“我只是让你对齐一下，怎么把锅全扣我头上了？！”',
    tip: '弱点【怕发疯】：抓双字热词或切字镀金打出高爆连击。',
    accentColor: '#7C3AED',
  },
  ceo_friday: {
    titleTag: '周五加会狂魔',
    defeatQuote: '“你答应得这么痛快…怎么反倒自己回满血蓄满怒了？！”',
    tip: '弱点【怕摸鱼】：善用「我·苟住」回血降速，攒满反骨爆发！',
    accentColor: '#0284C7',
  },
  hr_layoff: {
    titleTag: '体面优化专员',
    defeatQuote: '“别、别录音了！N+1 我这就按最高标准给你批！”',
    tip: '弱点【怕反问】：优先划碎乱码与撤回炸弹，再反问破盾！',
    accentColor: '#BE123C',
  },
};



