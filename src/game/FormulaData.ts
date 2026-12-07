import { getAmmoSpec } from './LexiconData';
import {
  AmmoTile,
  FormulaDefinition,
  FormulaMatchResult,
  SemanticTone,
  SemanticVisualFx,
  SyntaxBadge,
} from './types';

export const CORE_FORMULAS: FormulaDefinition[] = [
  {
    id: 'ult_madness',
    category: 'ultimate',
    name: '精神超脱一击',
    recipeText: '离职 / 发疯 / 不干了 + ！！！',
    requiredGroups: [['离职', '发疯', '不干了'], ['！！！']],
    description: '打工人最终奥义：当忍耐触底或情绪拉满时，释放绝对精神冲击。',
    battleEffectText: '超高额真实伤害（无视护盾）+ 震碎全场压迫词块！',
    multiplier: 3.2,
    color: '#EC4899',
    unlockHint: '收集【离职 / 发疯 / 不干了】搭配【！！！】发射',
    replayQuip: '“世界很喧嚣，但老子决定今天准时起飞！”',
  },
  {
    id: 'std_read_nonsense',
    category: 'formula',
    name: '已读乱回术',
    recipeText: '已读 + 乱回 + ？',
    requiredGroups: [['已读'], ['乱回'], ['？']],
    description: '用毫无信息量的赛博废话反问，令上级与甲方陷入自我怀疑。',
    battleEffectText: '触发【困惑 3 秒】打断出招 + 震出加密乱码真身！',
    multiplier: 1.5,
    color: '#22D3EE',
    unlockHint: '组合【已读】+【乱回】+【？】',
    replayQuip: '“嗯嗯好的收到，请问您刚才说的是哪三个维度？”',
  },
  {
    id: 'std_paid_poop',
    category: 'formula',
    name: '带薪如厕盾',
    recipeText: '带薪 + 拉屎 + 中',
    requiredGroups: [['带薪'], ['拉屎'], ['中']],
    description: '一天中最神圣的半小时带薪冥想时光，物理隔绝一切工作消息。',
    battleEffectText: '展开【免死护盾 8 秒】+ 恢复 24 点忍耐度！',
    multiplier: 1.1,
    color: '#84CC16',
    unlockHint: '组合【带薪】+【拉屎】+【中】',
    replayQuip: '“信号不好，隔间里正在进行深度战略思考。”',
  },
  {
    id: 'std_ok_nochange',
    category: 'formula',
    name: '敷衍钝击',
    recipeText: '收到 + 不改 + 。',
    requiredGroups: [['收到'], ['不改'], ['。']],
    description: '职场最高礼貌的冷暴力：表面答应，实则一行代码不动。',
    battleEffectText: '对敌方护盾与黑话长句造成 2.2 倍重度破甲伤害！',
    multiplier: 2.2,
    color: '#F59E0B',
    unlockHint: '组合【收到】+【不改】+【。】',
    replayQuip: '“收到。（Ctrl+S 都没按，直接切回摸鱼窗口）”',
  },
  {
    id: 'std_tomorrow',
    category: 'formula',
    name: '拖延结界',
    recipeText: '明天 + 再说 + 吧',
    requiredGroups: [['明天'], ['再说'], ['吧']],
    description: '把今天的火烧眉毛无限期顺延至不存在的明天。',
    battleEffectText: '触发【迟缓 5 秒】，敌方词块下压与出招减速 70%！',
    multiplier: 1.4,
    color: '#A855F7',
    unlockHint: '组合【明天】+【再说】+【吧】',
    replayQuip: '“这个需求底层逻辑非常复杂，我们明天拉会对齐。”',
  },
  {
    id: 'std_blame_back',
    category: 'formula',
    name: '甩锅归你弹',
    recipeText: '甩锅 + 归你 + ！',
    requiredGroups: [['甩锅'], ['归你'], ['！']],
    description: '太极宗师级办公技巧，将跨部门黑锅原封不动弹回施压者怀里。',
    battleEffectText: '触发【反噬内讧】，反弹双倍重击伤害给Boss！',
    multiplier: 2.1,
    color: '#EF4444',
    unlockHint: '组合【甩锅】+【归你】+【！】',
    replayQuip: '“这块上游接口一直是贵部门在维护哦，已抄送全员！”',
  },
];

export const EASTER_EGG_FORMULAS: FormulaDefinition[] = [
  {
    id: 'egg_burp',
    category: 'egg',
    name: '撑到打嗝',
    recipeText: '大饼 / 好饱 + 打嗝 / 拉屎 / 咖啡',
    requiredGroups: [['大饼', '好饱'], ['打嗝', '拉屎', '咖啡']],
    description: '老板画的饼塞满工位，直接当众打出一个响亮的赛博饱嗝。',
    battleEffectText: '引发胃气震荡伤害 + 恢复 10 点忍耐度！',
    multiplier: 1.75,
    color: '#FEF08A',
    unlockHint: '试着把【大饼/好饱】和【打嗝/咖啡】拼在一起',
    replayQuip: '“嗝——不好意思，去年画的那张饼还没消化完。”',
  },
  {
    id: 'egg_chanting',
    category: 'egg',
    name: '黑话念经机',
    recipeText: '赋能 / 抓手 / 念经 任意两词 + 标点',
    requiredGroups: [['赋能', '抓手', '念经', '大饼'], ['。', '？', '！', '！！！']],
    description: '用更高纯度的互联网黑话对老板进行反向超度。',
    battleEffectText: '对护盾造成强烈震荡破防！',
    multiplier: 1.85,
    color: '#38BDF8',
    unlockHint: '用【赋能/抓手/念经】搭配任意标点',
    replayQuip: '“我们要在底层逻辑上打通抓手，赋能生态闭环！”',
  },
  {
    id: 'egg_time_master',
    category: 'egg',
    name: '时间管理大师',
    recipeText: '明天 / 下班 + 摸鱼 / 摆烂 / 再说',
    requiredGroups: [['明天', '下班'], ['摸鱼', '摆烂', '再说']],
    description: '只要下班铃声响得够准时，DDL 就永远追不上我的背影。',
    battleEffectText: '敌方减速 3 秒 + 额外精神冲击！',
    multiplier: 1.65,
    color: '#4ADE80',
    unlockHint: '将【明天/下班】与【摸鱼/摆烂】组合',
    replayQuip: '“17:59:59 打包背包，18:00:00 电梯门外见！”',
  },
  {
    id: 'egg_badge_fly',
    category: 'egg',
    name: '工牌起飞',
    recipeText: '工牌 / 牛马 / 离职 + 起飞 / ！ / ！！！',
    requiredGroups: [['工牌', '牛马', '离职'], ['起飞', '！', '！！！']],
    description: '摘下工牌化作回旋镖，精准切开会议室的虚伪空气。',
    battleEffectText: '高暴击穿甲飞镖伤害！',
    multiplier: 1.9,
    color: '#FB7185',
    unlockHint: '试试【工牌/牛马】+【起飞/！】',
    replayQuip: '“咻——工牌挂在了老板的发财树树梢上！”',
  },
  {
    id: 'egg_polite_quit',
    category: 'egg',
    name: '礼貌性绝交',
    recipeText: '收到 / 闭嘴 + 闭嘴 / 不改 / ？',
    requiredGroups: [['收到', '闭嘴'], ['闭嘴', '不改', '？']],
    description: '表面温和礼貌，内心早已拉黑全部工作群。',
    battleEffectText: '穿甲重击 + 恢复 6 点忍耐度！',
    multiplier: 1.7,
    color: '#F472B6',
    unlockHint: '把【收到】与【闭嘴/不改】凑一块儿',
    replayQuip: '“好的呢亲，这边建议您自己打开PS改一下呢。”',
  },
  {
    id: 'egg_coffee_life',
    category: 'egg',
    name: '冰美式续命',
    recipeText: '咖啡 + 摸鱼 / 摆烂 / 中 / 吧',
    requiredGroups: [['咖啡'], ['摸鱼', '摆烂', '中', '吧']],
    description: '打工人的血液不是血红蛋白，而是双份浓缩冰美式。',
    battleEffectText: '恢复 16 点忍耐度 + 提神反击！',
    multiplier: 1.5,
    color: '#FBBF24',
    unlockHint: '用【咖啡】搭配【摸鱼/摆烂/中/吧】',
    replayQuip: '“今日第 3 杯美式入魂，心率 130 但灵魂已升天。”',
  },
];

export const FALLBACK_DEFINITION: FormulaDefinition = {
  id: 'fallback_mumble',
  category: 'fallback',
  name: '工位自言自语',
  recipeText: '任意自由拼词',
  requiredGroups: [],
  description: '即使没凑出标准公式，工位上的碎碎念也能形成微弱的精神噪声。',
  battleEffectText: '按字数与标点造成基础解压伤害',
  multiplier: 1.0,
  color: '#94A3B8',
  unlockHint: '默认解锁',
  replayQuip: '“嘴里咕哝着谁也听不清的话，但气场突然变强了。”',
};

export const ALL_CODEX_FORMULAS: FormulaDefinition[] = [
  ...CORE_FORMULAS,
  ...EASTER_EGG_FORMULAS,
];

function containsAny(tokens: string[], group: string[]): boolean {
  return group.some((word) => tokens.includes(word));
}

const VISUAL_FX_PRIORITY: Record<SemanticVisualFx, number> = {
  none: 0,
  backlash_burst: 1,
  time_slow: 2,
  glitch_screen: 3,
  armor_shatter: 4,
  reflect_shield: 5,
  madness_overdrive: 6,
};

function pickStrongerFx(current: SemanticVisualFx, next: SemanticVisualFx): SemanticVisualFx {
  return VISUAL_FX_PRIORITY[next] > VISUAL_FX_PRIORITY[current] ? next : current;
}

export function matchFormula(
  tiles: AmmoTile[],
  options: {
    punctBonusAdd: number;
    overDriveMultiplier: number;
    extraHeal: number;
    shieldMultiplier: number;
    activeCombo?: number;
  }
): FormulaMatchResult {
  const tokens = tiles.map((t) => t.text);
  const rawBase = tiles.reduce((sum, t) => sum + t.baseDamage, 0);
  const rawPunct = tiles.reduce(
    (sum, t) => sum + (t.punctBonus > 0 ? t.punctBonus + options.punctBonusAdd : 0),
    0
  );

  // Layer 1: Collect ALL matching formulas (Multi-Formula Stacking!)
  const candidates: FormulaDefinition[] = [...CORE_FORMULAS, ...EASTER_EGG_FORMULAS];
  const matchedFormulas: FormulaDefinition[] = [];

  for (const def of candidates) {
    if (def.id === 'egg_polite_quit') {
      const hasReceive = tokens.includes('收到');
      const hasShut = tokens.includes('闭嘴');
      const hasNoChange = tokens.includes('不改');
      if ((hasReceive && hasShut) || (hasShut && tokens.includes('？')) || (hasShut && hasNoChange)) {
        matchedFormulas.push(def);
      }
      continue;
    }
    if (def.id === 'egg_chanting') {
      const jargonWords = tokens.filter((t) => ['赋能', '抓手', '念经', '大饼'].includes(t)).length;
      const hasPunct = containsAny(tokens, ['。', '？', '！', '！！！']);
      if (jargonWords >= 2 && hasPunct) {
        matchedFormulas.push(def);
      }
      continue;
    }

    const allGroupsMet = def.requiredGroups.every((group) => containsAny(tokens, group));
    if (allGroupsMet) {
      matchedFormulas.push(def);
    }
  }

  const matchedDef: FormulaDefinition = matchedFormulas[0] ?? FALLBACK_DEFINITION;

  // Base formula multiplier + multi-formula synergy stacking
  let formulaMultiplier = 1.0;
  const syntaxTags: SyntaxBadge[] = [];

  if (matchedFormulas.length === 1) {
    formulaMultiplier = matchedFormulas[0].multiplier;
  } else if (matchedFormulas.length >= 2) {
    const sorted = [...matchedFormulas].sort((a, b) => b.multiplier - a.multiplier);
    const leadMul = sorted[0].multiplier;
    const synergyMul = sorted
      .slice(1)
      .reduce((sum, f) => sum + f.multiplier * 0.62 + 0.35, 0);
    formulaMultiplier = leadMul + synergyMul;

    syntaxTags.push({
      id: 'multi_formula',
      label: matchedFormulas.length === 2 ? '🔥 二连套娃' : `💥 ${matchedFormulas.length}连核爆`,
      detail: `${matchedFormulas.length}公式共鸣`,
      color: '#EC4899',
    });
  }

  // Layer 2: Open Free-Syntax & Grammar Structure Analysis
  let syntaxMultiplier = 0;
  let extraPunctDmg = 0;

  let pierceShield = false;
  let trueDamage = false;
  let clearScreen = false;
  let confuseSec = 0;
  let slowSec = 0;
  let shieldSec = 0;
  let reflectShieldSec = 0;
  let healAmount = 0;
  let reflectDamage = 0;
  let revealEncrypted = false;
  let visualFx: SemanticVisualFx = 'none';

  // Role & Tone telemetry
  let subjectCount = 0;
  let verbCount = 0;
  let particleCount = 0;
  let punctCount = 0;
  let firstSubjectIdx = -1;
  let firstVerbIdx = -1;
  let lastVerbIdx = -1;
  let lastTailIdx = -1;

  const toneCounts: Record<SemanticTone, number> = {
    slacker: 0,
    pierce: 0,
    jargon: 0,
    madness: 0,
  };
  const freqMap: Record<string, number> = {};
  const uniqueWords = new Set<string>();

  for (let i = 0; i < tiles.length; i++) {
    const tile = tiles[i];
    const spec = getAmmoSpec(tile.text);
    const gRole = tile.grammarRole ?? spec.grammarRole;
    const tone = tile.semanticTone ?? spec.semanticTone;

    toneCounts[tone] = (toneCounts[tone] ?? 0) + 1;
    freqMap[tile.text] = (freqMap[tile.text] ?? 0) + 1;
    if (gRole !== 'punct') uniqueWords.add(tile.text);

    if (gRole === 'subject') {
      subjectCount++;
      if (firstSubjectIdx === -1) firstSubjectIdx = i;
    } else if (gRole === 'verb') {
      verbCount++;
      if (firstVerbIdx === -1) firstVerbIdx = i;
      lastVerbIdx = i;
    } else if (gRole === 'particle') {
      particleCount++;
      lastTailIdx = i;
    } else if (gRole === 'punct') {
      punctCount++;
      lastTailIdx = i;
    }
  }

  // 2A: Complete Sentence (Subject + Verb + Particle/Punct)
  if (subjectCount >= 1 && verbCount >= 1 && (particleCount + punctCount >= 1) && tiles.length >= 3) {
    const bonus = matchedFormulas.length === 0 ? 0.36 : 0.25;
    syntaxMultiplier += bonus;
    syntaxTags.push({
      id: 'complete_sentence',
      label: '✍️ 完整句式',
      detail: `+${Math.round(bonus * 100)}%成句`,
      color: '#84CC16',
    });
  }

  // 2B: Natural Reading Order (Subject before Verb, Tail after Verb)
  if (
    tiles.length >= 3 &&
    firstSubjectIdx !== -1 &&
    lastVerbIdx !== -1 &&
    firstSubjectIdx < lastVerbIdx &&
    (lastTailIdx === -1 || lastTailIdx > firstVerbIdx)
  ) {
    syntaxMultiplier += 0.15;
    syntaxTags.push({
      id: 'word_order',
      label: '🎯 语序顺口',
      detail: '+15%流畅',
      color: '#22D3EE',
    });
  }

  // 2C: Long Rich Sentence (4+ distinct non-punct words)
  if (uniqueWords.size >= 4) {
    const longBonus = Math.min(0.42, (uniqueWords.size - 3) * 0.14);
    syntaxMultiplier += longBonus;
    syntaxTags.push({
      id: 'long_chain',
      label: `📜 ${uniqueWords.size}词长句`,
      detail: `+${Math.round(longBonus * 100)}%气势`,
      color: '#38BDF8',
    });
  }

  // 2D: Repeater Chant (Same word/punct stacked 2+ or 3+ times)
  const maxRepeat = Math.max(0, ...Object.values(freqMap));
  if (maxRepeat >= 3) {
    syntaxMultiplier += 0.36;
    pierceShield = true;
    confuseSec = Math.max(confuseSec, 1.5);
    syntaxTags.push({
      id: 'repeater',
      label: `🔁 复读×${maxRepeat}`,
      detail: '+36%破甲洗脑',
      color: '#F59E0B',
    });
  } else if (maxRepeat === 2 && tiles.length >= 2) {
    syntaxMultiplier += 0.16;
    syntaxTags.push({
      id: 'repeater',
      label: '🔁 强调复读',
      detail: '+16%连震',
      color: '#F59E0B',
    });
  }

  // 2E: Punctuation Resonance (？！ or Multi-Punct Roar)
  const hasQ = tokens.includes('？');
  const hasExclaim = tokens.includes('！') || tokens.includes('！！！');
  if (hasQ && hasExclaim) {
    syntaxMultiplier += 0.25;
    confuseSec = Math.max(confuseSec, 1.8);
    pierceShield = true;
    syntaxTags.push({
      id: 'punct_qa',
      label: '❓❗ 阴阳反问',
      detail: '困惑+破甲',
      color: '#22D3EE',
    });
  } else if (punctCount >= 2) {
    syntaxMultiplier += 0.22;
    extraPunctDmg += 12 * (punctCount - 1);
    syntaxTags.push({
      id: 'punct_roar',
      label: `📢 ${punctCount}重标点`,
      detail: '+22%音量爆',
      color: '#FB7185',
    });
  }

  // 2F: Semantic Tone Resonance (2+ same-school words)
  if (toneCounts.slacker >= 2 && (matchedFormulas.length === 0 || toneCounts.slacker >= 3)) {
    const slackerHeal = toneCounts.slacker >= 3 ? 12 : 6;
    healAmount += slackerHeal + Math.floor(options.extraHeal * 0.4);
    slowSec = Math.max(slowSec, 1.8);
    syntaxTags.push({
      id: 'tone_slacker',
      label: '🐟 摸鱼回血',
      detail: `+${slackerHeal}忍耐`,
      color: '#84CC16',
    });
  }
  if (toneCounts.pierce >= 2) {
    pierceShield = true;
    syntaxMultiplier += 0.18;
    syntaxTags.push({
      id: 'tone_pierce',
      label: '🔨 硬刚破甲',
      detail: '破盾+18%',
      color: '#F59E0B',
    });
  }
  if (toneCounts.jargon >= 2) {
    revealEncrypted = true;
    syntaxMultiplier += 0.16;
    syntaxTags.push({
      id: 'tone_jargon',
      label: '🌀 黑话反噬',
      detail: '破隐+16%',
      color: '#A855F7',
    });
  }
  if (toneCounts.madness >= 2) {
    syntaxMultiplier += 0.26;
    syntaxTags.push({
      id: 'tone_madness',
      label: '🤯 疯感暴走',
      detail: '+26%狂暴',
      color: '#EC4899',
    });
  }

  // Layer 3: Combo Chain Momentum
  const activeCombo = Math.max(0, options.activeCombo ?? 0);
  const hasMeaningfulBuild = matchedFormulas.length > 0 || syntaxTags.length > 0;
  const chainBonusRate = hasMeaningfulBuild ? Math.min(0.48, activeCombo * 0.08) : 0;
  if (hasMeaningfulBuild && activeCombo >= 2) {
    syntaxTags.push({
      id: 'combo_chain',
      label: `⚡ ${activeCombo}连怼`,
      detail: `+${Math.round(chainBonusRate * 100)}%`,
      color: '#FEF08A',
    });
  }

  // Calculate combined damage
  const baseSum = Math.max(10, rawBase + rawPunct + extraPunctDmg);
  const comboMultiplier = Number(
    ((formulaMultiplier + syntaxMultiplier) * (1 + chainBonusRate)).toFixed(2)
  );
  const totalDamage = Math.round(baseSum * comboMultiplier * options.overDriveMultiplier);

  // Stack tactical effects from ALL matched formulas!
  for (const def of matchedFormulas) {
    switch (def.id) {
      case 'ult_madness':
        trueDamage = true;
        pierceShield = true;
        clearScreen = true;
        revealEncrypted = true;
        visualFx = pickStrongerFx(visualFx, 'madness_overdrive');
        break;
      case 'std_read_nonsense':
        confuseSec = Math.max(confuseSec, 3.0);
        revealEncrypted = true;
        visualFx = pickStrongerFx(visualFx, 'glitch_screen');
        break;
      case 'std_paid_poop':
        shieldSec = Math.max(shieldSec, 8.0);
        healAmount += 24 + options.extraHeal;
        visualFx = pickStrongerFx(visualFx, 'reflect_shield');
        break;
      case 'std_ok_nochange':
        pierceShield = true;
        visualFx = pickStrongerFx(visualFx, 'armor_shatter');
        break;
      case 'std_tomorrow':
        slowSec = Math.max(slowSec, 5.0);
        visualFx = pickStrongerFx(visualFx, 'time_slow');
        break;
      case 'std_blame_back':
        reflectDamage += Math.round(totalDamage * 0.65);
        reflectShieldSec = Math.max(reflectShieldSec, 6.0);
        pierceShield = true;
        visualFx = pickStrongerFx(visualFx, 'reflect_shield');
        break;
      case 'egg_burp':
        healAmount += 10 + options.extraHeal;
        visualFx = pickStrongerFx(visualFx, 'backlash_burst');
        break;
      case 'egg_chanting':
        pierceShield = true;
        revealEncrypted = true;
        visualFx = pickStrongerFx(visualFx, 'glitch_screen');
        break;
      case 'egg_time_master':
        slowSec = Math.max(slowSec, 3.0);
        visualFx = pickStrongerFx(visualFx, 'time_slow');
        break;
      case 'egg_badge_fly':
        pierceShield = true;
        visualFx = pickStrongerFx(visualFx, 'backlash_burst');
        break;
      case 'egg_polite_quit':
        pierceShield = true;
        healAmount += 6 + Math.floor(options.extraHeal * 0.5);
        visualFx = pickStrongerFx(visualFx, 'backlash_burst');
        break;
      case 'egg_coffee_life':
        healAmount += 16 + options.extraHeal;
        visualFx = pickStrongerFx(visualFx, 'backlash_burst');
        break;
    }
  }

  const isFreeSyntax = matchedFormulas.length === 0 && syntaxTags.length > 0;
  if (isFreeSyntax && visualFx === 'none') {
    visualFx = pierceShield
      ? 'armor_shatter'
      : confuseSec > 0
        ? 'glitch_screen'
        : slowSec > 0
          ? 'time_slow'
          : 'backlash_burst';
  }

  let sentenceTitle = matchedDef.name;
  if (matchedFormulas.length >= 2) {
    const names = matchedFormulas.slice(0, 2).map((f) => f.name).join(' × ');
    sentenceTitle = `${matchedFormulas.length}连言灵 · ${names}${matchedFormulas.length > 2 ? ` +${matchedFormulas.length - 2}` : ''}`;
  } else if (matchedFormulas.length === 1) {
    sentenceTitle =
      syntaxTags.length > 0 ? `${matchedFormulas[0].name} · ${syntaxTags[0].label}` : matchedFormulas[0].name;
  } else if (isFreeSyntax) {
    sentenceTitle = `自由句式 · ${syntaxTags[0].label.replace(/^[^\u4e00-\u9fa5A-Za-z0-9]+/, '').trim() || syntaxTags[0].label}`;
  }

  // Apply Dismantler shield multiplier bonus if piercing
  const adjustedDamage = pierceShield
    ? Math.round(totalDamage * options.shieldMultiplier)
    : totalDamage;

  return {
    definition: matchedDef,
    matchedFormulas,
    matchedRulesCount: matchedFormulas.length,
    matchedWords: tokens,
    syntaxTags,
    comboMultiplier,
    sentenceTitle,
    isFreeSyntax,
    chainBonusRate,
    totalDamage: adjustedDamage,
    punctBonus: rawPunct + extraPunctDmg,
    pierceShield,
    trueDamage,
    clearScreen,
    confuseSec,
    slowSec,
    shieldSec,
    reflectShieldSec,
    healAmount,
    reflectDamage,
    revealEncrypted,
    visualFx,
  };
}
