import { GrammarRole, SemanticTone, TileRole, WordTileKind } from './types';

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
