export const HAND_NAME_ZH = {
  'Royal Flush': '皇家同花顺',
  'Straight Flush': '同花顺',
  'Four of a Kind': '四条',
  'Full House': '葫芦',
  Flush: '同花',
  Straight: '顺子',
  'Three of a Kind': '三条',
  'Two Pair': '两对',
  'One Pair': '一对',
  Pair: '一对',
  'Ace High': '高牌',
  'High Card': '高牌',
  'Won by Fold': '对手全弃获胜',
};

export const ROUND_NAME_ZH = {
  preflop: '翻牌前',
  flop: '翻牌圈',
  turn: '转牌圈',
  river: '河牌圈',
  showdown: '摊牌',
};

export const ACTION_NAME_ZH = {
  fold: '弃牌',
  check: '过牌',
  call: '跟注',
  bet: '下注',
  raise: '加注',
  allin: '全下 (All-in)',
};

export const ACTION_BADGE_ZH = {
  fold: '弃牌',
  check: '过牌',
  call: '跟注',
  bet: '下注',
  raise: '加注',
  allin: '全下',
};

export const MODE_NAME_ZH = {
  tournament: '锦标赛',
  cash: '常规桌',
};

export function translateHandName(name) {
  if (!name) return '';
  return HAND_NAME_ZH[name] || name;
}

export function translateRoundName(round) {
  if (!round) return '';
  return ROUND_NAME_ZH[String(round).toLowerCase()] || round;
}

export function translateActionBadge(actionType) {
  if (!actionType) return '';
  return ACTION_BADGE_ZH[String(actionType).toLowerCase()] || actionType;
}

export function translateModeName(mode) {
  if (!mode) return '';
  return MODE_NAME_ZH[String(mode).toLowerCase()] || mode;
}

export function formatChips(amount) {
  const num = Number(amount) || 0;
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (num >= 10_000) return `${(num / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return num.toLocaleString('zh-CN');
}

export function formatStack(amount, { unit = 'chips', bigBlind = 20, compact = false } = {}) {
  const num = Number(amount) || 0;
  if (unit === 'bb') {
    const bb = Math.max(1, Number(bigBlind) || 20);
    const val = num / bb;
    const suffix = compact ? 'BB' : ' BB';
    if (val >= 10_000) {
      return `${(val / 1_000).toFixed(1).replace(/\.0$/, '')}K${suffix}`;
    }
    const rounded = Math.round(val * 10) / 10;
    const text = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
    return `${text}${suffix}`;
  }
  return formatChips(num);
}
