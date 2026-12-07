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
    name: '摆烂摸鱼系',
    tagline: '高血免伤 · 越摸越稳',
    color: '#84CC16',
  },
  {
    id: 'dismantler',
    name: '拆字整蛊系',
    tagline: '撕胶破盾 · 语义刺客',
    color: '#22D3EE',
  },
  {
    id: 'madman',
    name: '赛博发疯系',
    tagline: '标点核爆 · 绝境超脱',
    color: '#EC4899',
  },
];

export const TALENT_NODES: TalentNode[] = [
  // Slacker
  {
    id: 'slacker_1',
    branch: 'slacker',
    level: 1,
    name: '带薪深呼吸',
    description: '初始忍耐度上限 +20（100 → 120）',
    cost: 20,
  },
  {
    id: 'slacker_2',
    branch: 'slacker',
    level: 2,
    name: '茶水间补给',
    description: '所有回血与彩蛋治疗效果额外 +10',
    cost: 45,
  },
  {
    id: 'slacker_3',
    branch: 'slacker',
    level: 3,
    name: '脸皮赛博化',
    description: '受到的职场压迫伤害降低 20%',
    cost: 80,
  },

  // Dismantler
  {
    id: 'dismantler_1',
    branch: 'dismantler',
    level: 1,
    name: '顺手牵羊',
    description: '碎字时额外掉落第 2 枚反骨词概率提升',
    cost: 20,
  },
  {
    id: 'dismantler_2',
    branch: 'dismantler',
    level: 2,
    name: '黄金手撕胶',
    description: '撕胶带门槛降至 0.12s，破除锁链只需 1 次',
    cost: 45,
  },
  {
    id: 'dismantler_3',
    branch: 'dismantler',
    level: 3,
    name: '语义刺客',
    description: '换字篡改反伤 +40%，破盾言灵伤害 +30%',
    cost: 80,
  },

  // Madman
  {
    id: 'madman_1',
    branch: 'madman',
    level: 1,
    name: '重拳标点',
    description: '所有标点符号附加伤害额外 +10',
    cost: 20,
  },
  {
    id: 'madman_2',
    branch: 'madman',
    level: 2,
    name: '发疯循环泵',
    description: '发射公式后 45% 概率自动返还 1 枚强力标点',
    cost: 45,
  },
  {
    id: 'madman_3',
    branch: 'madman',
    level: 3,
    name: '回光返照 EX',
    description: '濒死 1 点触发 3.0s 无敌狂暴且全伤害 +45%',
    cost: 80,
  },
];
