import { TalentBranchId, TalentNode } from './types';

export interface TalentBranchMeta {
  id: TalentBranchId;
  name: string;
  tagline: string;
  color: string;
}

export const TALENT_BRANCHES: TalentBranchMeta[] = [
  {
    id: 'slacker',
    name: '纯正摸鱼流',
    tagline: '高血免伤 · 茶水间自动回血',
    color: '#84CC16',
  },
  {
    id: 'crit_bomb',
    name: '暴击核爆流',
    tagline: '标点暴击 · 全屏星爆核打击',
    color: '#EC4899',
  },
  {
    id: 'reflect_shield',
    name: '反弹护盾流',
    tagline: '坚固工位 · 压迫伤害双倍反弹',
    color: '#22D3EE',
  },
];

export const TALENT_NODES: TalentNode[] = [
  // 1. 纯正摸鱼流 (slacker)
  {
    id: 'slacker_1',
    branch: 'slacker',
    level: 1,
    name: '带薪深呼吸',
    description: '初始忍耐度上限 +25（100 → 125）',
    cost: 20,
  },
  {
    id: 'slacker_2',
    branch: 'slacker',
    level: 2,
    name: '茶水间脉冲',
    description: '每隔 15 秒自动恢复 8 点忍耐度，稳扎稳打',
    cost: 45,
  },
  {
    id: 'slacker_3',
    branch: 'slacker',
    level: 3,
    name: '摸鱼天花板',
    description: '受到的职场压迫伤害降低 25%，摸鱼系语义伤害 +35%',
    cost: 80,
  },

  // 2. 暴击核爆流 (crit_bomb)
  {
    id: 'crit_bomb_1',
    branch: 'crit_bomb',
    level: 1,
    name: '重拳标点',
    description: '所有标点符号附加伤害额外 +15',
    cost: 20,
  },
  {
    id: 'crit_bomb_2',
    branch: 'crit_bomb',
    level: 2,
    name: '连击暴击驱动',
    description: '言灵连击数积累效率翻倍，暴击触发概率提升 20%',
    cost: 45,
  },
  {
    id: 'crit_bomb_3',
    branch: 'crit_bomb',
    level: 3,
    name: '赛博核爆 EX',
    description: '终极言灵与标点暴击触发全屏星爆特效，伤害暴增 +60%',
    cost: 80,
  },

  // 3. 反弹护盾流 (reflect_shield)
  {
    id: 'reflect_shield_1',
    branch: 'reflect_shield',
    level: 1,
    name: '坚固工位',
    description: '开局自带 20 点反弹护盾能量，免疫首波催促',
    cost: 20,
  },
  {
    id: 'reflect_shield_2',
    branch: 'reflect_shield',
    level: 2,
    name: '气垫防线',
    description: '反弹护盾持续时间延长 3 秒，反弹敌方压迫伤害提升至 2 倍',
    cost: 45,
  },
  {
    id: 'reflect_shield_3',
    branch: 'reflect_shield',
    level: 3,
    name: '完美弹反反噬',
    description: '当反弹护盾触发时，强行眩晕 Boss 1.5 秒并追加高额真实反伤',
    cost: 80,
  },
];
