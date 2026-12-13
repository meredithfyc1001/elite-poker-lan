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

export function translateHandName(name) {
  if (!name) return '';
  return HAND_NAME_ZH[name] || name;
}

export function translateRoundName(round) {
  if (!round) return '';
  return ROUND_NAME_ZH[String(round).toLowerCase()] || round;
}
