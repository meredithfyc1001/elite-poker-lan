import { getBestHandName } from './equity.js';
import { formatStack, translateHandName, translateRoundName } from './i18n.js';

export const BEGINNER_GUIDE_STORAGE_KEY = 'pokerBeginnerGuide';

const RANK_VALUES = {
  '2': 2,
  '3': 3,
  '4': 4,
  '5': 5,
  '6': 6,
  '7': 7,
  '8': 8,
  '9': 9,
  '10': 10,
  J: 11,
  Q: 12,
  K: 13,
  A: 14,
};

const MADE_STRONG_HANDS = new Set([
  'Royal Flush',
  'Straight Flush',
  'Four of a Kind',
  'Full House',
  'Flush',
  'Straight',
]);

function isVisibleCard(card) {
  return Boolean(card && !card.hidden && card.rank && card.suit && RANK_VALUES[card.rank]);
}

export function resolveInitialBeginnerGuide({ roomBeginnerMode = false, savedPreference = null } = {}) {
  if (savedPreference === 'on') return true;
  if (savedPreference === 'off') return false;
  return Boolean(roomBeginnerMode);
}

export function loadSavedBeginnerPreference() {
  try {
    if (typeof localStorage === 'undefined') return null;
    const val = localStorage.getItem(BEGINNER_GUIDE_STORAGE_KEY);
    return val === 'on' || val === 'off' ? val : null;
  } catch {
    return null;
  }
}

export function saveBeginnerPreference(enabled) {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(BEGINNER_GUIDE_STORAGE_KEY, enabled ? 'on' : 'off');
  } catch {
    // ignore storage errors
  }
}

export function evaluatePreflopTier(holeCards) {
  if (!Array.isArray(holeCards) || holeCards.length < 2) return null;
  if (!isVisibleCard(holeCards[0]) || !isVisibleCard(holeCards[1])) return null;

  const v1 = RANK_VALUES[holeCards[0].rank];
  const v2 = RANK_VALUES[holeCards[1].rank];
  const highCard = v1 >= v2 ? holeCards[0] : holeCards[1];
  const lowCard = v1 >= v2 ? holeCards[1] : holeCards[0];
  const high = Math.max(v1, v2);
  const low = Math.min(v1, v2);
  const isPair = high === low;
  const suited = holeCards[0].suit === holeCards[1].suit;
  const gap = high - low;
  const handLabel = `${highCard.rank}-${lowCard.rank}`;

  if (
    (isPair && high >= 11) ||
    (high === 14 && low === 13) ||
    (high === 14 && low === 12 && suited)
  ) {
    return {
      tier: 'premium',
      tierLabel: '顶级起手',
      shortLabel: '顶级牌',
      tone: 'emerald',
      summary: isPair
        ? `口袋大对子（${handLabel}），翻牌前优势明显`
        : `顶级大牌组合（${handLabel}${suited ? ' 同花' : ''}）`,
      advice: '建议积极加注掌握主动权，不要轻易让对手免费看翻牌。',
    };
  }

  if (
    (isPair && high >= 8) ||
    (high === 14 && low >= 11) ||
    (high === 14 && low === 10 && suited) ||
    (high === 13 && low === 12) ||
    (high === 13 && low === 11 && suited) ||
    (high === 12 && low === 11 && suited)
  ) {
    return {
      tier: 'strong',
      tierLabel: '较强起手',
      shortLabel: '强起手',
      tone: 'amber',
      summary: isPair
        ? `中大对子（${handLabel}），直接成对有摊牌价值`
        : `高张强牌（${handLabel}${suited ? ' 同花' : ''}），容易击中顶对或大听牌`,
      advice: '值得主动入池或温和加注；面对超大加注时保持谨慎。',
    };
  }

  if (
    isPair ||
    (high === 14 && suited) ||
    (suited && gap === 1 && low >= 5) ||
    (high >= 12 && low >= 10) ||
    (suited && high >= 11 && low >= 9)
  ) {
    return {
      tier: 'playable',
      tierLabel: '可玩起手',
      shortLabel: '可一试',
      tone: 'sky',
      summary: isPair
        ? `小口袋对子（${handLabel}），翻牌击中三条收益极高`
        : suited
        ? `同花潜力牌（${handLabel} 同花），有同花或顺子发展空间`
        : `中等高张（${handLabel}），位置靠后时可低成本看翻牌`,
      advice: '跟注代价低时可看翻牌，遇到大幅加注可果断弃牌省筹码。',
    };
  }

  return {
    tier: 'weak',
    tierLabel: '偏弱起手',
    shortLabel: '偏弱牌',
    tone: 'slate',
    summary: `起手关联度偏低（${handLabel}），翻牌后较难成强牌`,
    advice: '无人加注（如大盲位）可免费过牌看翻牌；需花筹码跟注时通常建议弃牌。',
  };
}

export function detectDraws(holeCards, communityCards) {
  const empty = {
    flushDraw: false,
    openEndedStraightDraw: false,
    gutshotStraightDraw: false,
    labels: [],
  };

  if (!Array.isArray(holeCards) || holeCards.length < 2) return empty;
  if (!isVisibleCard(holeCards[0]) || !isVisibleCard(holeCards[1])) return empty;
  if (!Array.isArray(communityCards) || communityCards.length < 3 || communityCards.length > 4) {
    return empty;
  }

  const validBoard = communityCards.filter(isVisibleCard);
  if (validBoard.length < 3 || validBoard.length > 4) return empty;

  const currentBest = getBestHandName(holeCards, validBoard);
  const allCards = [...holeCards, ...validBoard];

  // Flush draw: exactly 4 of a suit with at least 1 card from hero's hole cards, and not already a Flush+
  let flushDraw = false;
  if (!MADE_STRONG_HANDS.has(currentBest)) {
    const suitCounts = {};
    for (const card of allCards) {
      suitCounts[card.suit] = (suitCounts[card.suit] || 0) + 1;
    }
    flushDraw = Object.entries(suitCounts).some(
      ([suit, count]) => count === 4 && holeCards.some((c) => c.suit === suit)
    );
  }

  // Straight draw: check all 10 possible 5-card straight windows [low..low+4], low = 1 (A-2-3-4-5) to 10 (10-J-Q-K-A)
  let openEndedStraightDraw = false;
  let gutshotStraightDraw = false;

  if (!MADE_STRONG_HANDS.has(currentBest)) {
    const rankSet = new Set(allCards.map((c) => RANK_VALUES[c.rank]));
    if (rankSet.has(14)) rankSet.add(1); // Ace low for wheel straights

    const heroRankSet = new Set(holeCards.map((c) => RANK_VALUES[c.rank]));
    if (heroRankSet.has(14)) heroRankSet.add(1);

    const missingRanks = new Set();
    for (let start = 1; start <= 10; start++) {
      let have = 0;
      let missing = null;
      let usesHeroCard = false;
      for (let v = start; v < start + 5; v++) {
        if (rankSet.has(v)) {
          have++;
          if (heroRankSet.has(v)) usesHeroCard = true;
        } else {
          missing = v === 1 ? 14 : v;
        }
      }
      if (have === 4 && usesHeroCard && missing !== null) {
        missingRanks.add(missing);
      }
    }

    if (missingRanks.size >= 2) {
      openEndedStraightDraw = true;
    } else if (missingRanks.size === 1) {
      gutshotStraightDraw = true;
    }
  }

  const labels = [];
  if (flushDraw) labels.push('同花听牌（差 1 张成同花）');
  if (openEndedStraightDraw) labels.push('两头顺子听牌（8 张补牌）');
  else if (gutshotStraightDraw) labels.push('卡顺听牌（4 张补牌）');

  return {
    flushDraw,
    openEndedStraightDraw,
    gutshotStraightDraw,
    labels,
  };
}

export function calculatePotOdds(toCall, pot) {
  const callAmt = Number(toCall);
  const rawPot = Number(pot);
  if (!Number.isFinite(callAmt) || callAmt <= 0 || !Number.isFinite(rawPot)) return null;
  const potAmt = Math.max(0, rawPot);
  const percent = Math.round((callAmt / (potAmt + callAmt)) * 100);
  return {
    percent,
    favorable: percent <= 25,
    label:
      percent <= 25
        ? `跟注成本仅占新底池 ${percent}%，赔率较划算`
        : percent <= 40
        ? `跟注成本占新底池 ${percent}%，需中等以上牌力或强听牌`
        : `跟注成本占新底池 ${percent}%（偏贵），无强牌建议谨慎`,
  };
}

function getPostflopGuidance(handKey, draws, round) {
  const zhName = translateHandName(handKey);
  const isRiver = round === 'river' || round === 'showdown';

  if (
    handKey === 'Royal Flush' ||
    handKey === 'Straight Flush' ||
    handKey === 'Four of a Kind' ||
    handKey === 'Full House'
  ) {
    return {
      tone: 'emerald',
      shortLabel: `${zhName}·超强`,
      summary: `当前成牌：${zhName}（顶级强牌）`,
      advice: '牌力极强，可积极下注或加注争取更大价值。',
    };
  }

  if (handKey === 'Flush' || handKey === 'Straight' || handKey === 'Three of a Kind') {
    return {
      tone: 'emerald',
      shortLabel: `${zhName}·强牌`,
      summary: `当前成牌：${zhName}（强牌）`,
      advice: isRiver
        ? '河牌圈强成牌，通常适合价值下注或跟注。'
        : '目前领先概率高，可主动下注保护牌力并做大底池。',
    };
  }

  if (handKey === 'Two Pair') {
    return {
      tone: 'amber',
      shortLabel: '两对·中强',
      summary: `当前成牌：两对${draws.labels.length ? ` · ${draws.labels[0]}` : ''}`,
      advice: '中强牌力，适合持续下注或跟注，留意桌面同花/顺子危险牌面。',
    };
  }

  if (handKey === 'One Pair') {
    const hasDraw = draws.labels.length > 0;
    return {
      tone: 'amber',
      shortLabel: hasDraw ? '一对+听牌' : '一对',
      summary: `当前成牌：一对${hasDraw ? ` · ${draws.labels.join('，')}` : ''}`,
      advice: hasDraw
        ? '既有一对又有听牌发展，可温和跟注或控池看下一张牌。'
        : '中等摊牌价值，建议控制底池大小，谨慎应对连续重注。',
    };
  }

  // High Card
  if (draws.flushDraw || draws.openEndedStraightDraw) {
    return {
      tone: 'sky',
      shortLabel: '强听牌',
      summary: `当前高牌，但有 ${draws.labels.join(' + ')}`,
      advice: '成牌后收益可观，赔率合适时可跟注看下张牌，或免费过牌。',
    };
  }
  if (draws.gutshotStraightDraw) {
    return {
      tone: 'sky',
      shortLabel: '卡顺听牌',
      summary: `当前高牌 · ${draws.labels[0]}`,
      advice: '听牌概率较低，仅在免费过牌或极低成本跟注时继续。',
    };
  }

  return {
    tone: 'slate',
    shortLabel: '高牌·偏弱',
    summary: isRiver ? '河牌圈仅高牌，未击中成牌' : '目前仅高牌，尚未击中公共牌',
    advice: '无人下注可免费过牌；面对对手较大下注通常建议弃牌止损。',
  };
}

function getStageExplainer(round) {
  switch (round) {
    case 'preflop':
      return '翻牌前：每人 2 张暗牌，按顺时针决定跟注、加注或弃牌。';
    case 'flop':
      return '翻牌圈：桌面已发 3 张公共牌，与你手中 2 张组合凑最强 5 张。';
    case 'turn':
      return '转牌圈：第 4 张公共牌已发，剩最后 1 张河牌，注意控制底池。';
    case 'river':
      return '河牌圈：5 张公共牌全部发完，牌型已定型，这是最后一次下注。';
    default:
      return '摊牌阶段：比拼 7 张牌中选出的最强 5 张牌型大小。';
  }
}

export function getBeginnerGuidance({
  gameState,
  currentPlayer,
  myTurn = false,
  isPaused = false,
  toCall = 0,
  isSB = false,
  isBB = false,
  isDealer = false,
  bigBlind = 20,
  chipDisplayUnit = 'chips',
} = {}) {
  if (!gameState) return null;

  const positionTag = isDealer
    ? '庄家位 (D)'
    : isSB
    ? '小盲位 (SB)'
    : isBB
    ? '大盲位 (BB)'
    : '';

  if (isPaused) {
    return {
      phase: 'paused',
      stageLabel: '已暂停',
      positionTag,
      shortTitle: '牌局已暂停',
      shortSubtitle: '等待房主恢复',
      headline: '当前牌局已由房主暂停',
      detail: '可趁暂停点击「规则」熟悉牌型大小与基本流程，恢复后自动继续。',
      actionHint: '',
      potOdds: null,
      tone: 'slate',
    };
  }

  if (!currentPlayer || currentPlayer.isSpectator) {
    return {
      phase: 'spectator',
      stageLabel: '旁观中',
      positionTag: '',
      shortTitle: '先点下方入座',
      shortSubtitle: '领筹码再开局',
      headline: gameState.handInProgress
        ? '当前牌局进行中，暂为旁观模式'
        : '欢迎入桌！点击右下角「入座」领取筹码',
      detail: gameState.handInProgress
        ? '你可以先观察本手流程，等本手结束后点击「入座」加入下一手。'
        : '入座后再点击「准备就绪」，所有在座玩家准备完毕即自动发牌。',
      actionHint: '',
      potOdds: null,
      tone: 'sky',
    };
  }

  if (!gameState.firstHandStarted && !gameState.handInProgress) {
    const activeCount = (gameState.players || []).filter((p) => !p.isSpectator).length;
    const ready = Boolean(currentPlayer.ready);
    return {
      phase: 'pregame',
      stageLabel: '开局前',
      positionTag: '',
      shortTitle: ready ? '已准备·待开局' : '请点准备就绪',
      shortSubtitle: activeCount < 2 ? '还差 1 位好友' : '全员准备即发牌',
      headline: ready
        ? '你已准备就绪，等待其他玩家准备'
        : '点击下方「准备就绪」即可开局',
      detail:
        activeCount < 2
          ? '至少需要 2 名在座玩家才能开局，可点击顶部「扫码」邀请好友直达本桌。'
          : '全部在座玩家点击准备后自动发牌；开局前或牌局中均可随时关闭本引导。',
      actionHint: '',
      potOdds: null,
      tone: ready ? 'emerald' : 'amber',
    };
  }

  if (gameState.winner) {
    return {
      phase: 'settlement',
      stageLabel: '本手结算',
      positionTag,
      shortTitle: '本手已结束',
      shortSubtitle: '即将发下一手',
      headline: '本手牌局已结算',
      detail: '系统将在几秒后自动发下一手，庄家按钮（D）与大小盲位会顺时针轮转一位。',
      actionHint: '',
      potOdds: null,
      tone: 'amber',
    };
  }

  if (currentPlayer.folded) {
    return {
      phase: 'folded',
      stageLabel: translateRoundName(gameState.currentRound),
      positionTag,
      shortTitle: '已弃牌止损',
      shortSubtitle: '等待下一手',
      headline: '你已弃牌退出本手争夺',
      detail: '好牌常有，及时弃掉弱牌能保住筹码；现在可观战对手策略，或体验右下角外围竞猜。',
      actionHint: '',
      potOdds: null,
      tone: 'slate',
    };
  }

  if (currentPlayer.isAllIn) {
    return {
      phase: 'allin',
      stageLabel: translateRoundName(gameState.currentRound),
      positionTag,
      shortTitle: '已全下 All-in',
      shortSubtitle: '等待摊牌比大小',
      headline: '你已全下，筹码已锁定',
      detail: '本手后续无需再操作，等待剩余公共牌全部发完后直接摊牌比大小。',
      actionHint: '',
      potOdds: null,
      tone: 'amber',
    };
  }

  const holeCards = currentPlayer.holeCards || [];
  const communityCards = gameState.communityCards || [];
  const hasVisibleHoleCards =
    holeCards.length >= 2 && isVisibleCard(holeCards[0]) && isVisibleCard(holeCards[1]);

  if (!hasVisibleHoleCards) {
    return {
      phase: 'waiting_cards',
      stageLabel: translateRoundName(gameState.currentRound),
      positionTag,
      shortTitle: '等待发牌',
      shortSubtitle: '准备观察底牌',
      headline: '正在发牌中…',
      detail: getStageExplainer(gameState.currentRound),
      actionHint: '',
      potOdds: null,
      tone: 'sky',
    };
  }

  const round = gameState.currentRound || 'preflop';
  const stageLabel = translateRoundName(round);
  const stageExplainer = getStageExplainer(round);

  let evaluation;
  if (round === 'preflop' || communityCards.length < 3) {
    evaluation = evaluatePreflopTier(holeCards);
  } else {
    const bestKey = getBestHandName(holeCards, communityCards);
    const draws = detectDraws(holeCards, communityCards);
    evaluation = getPostflopGuidance(bestKey, draws, round);
  }

  const fmtAmt = (val) => formatStack(val, { unit: chipDisplayUnit, bigBlind, compact: true });
  const rawToCall = Math.max(0, Number(toCall) || 0);
  const playerChips = Math.max(0, Number(currentPlayer.chips) || 0);
  const effectiveCall = rawToCall > 0 && playerChips > 0 ? Math.min(rawToCall, playerChips) : rawToCall;
  const isCallAllIn = rawToCall > 0 && playerChips > 0 && rawToCall >= playerChips;
  const potOdds = myTurn && effectiveCall > 0 ? calculatePotOdds(effectiveCall, gameState.totalPot || 0) : null;

  let actionHint = '';
  if (myTurn) {
    if (rawToCall <= 0) {
      actionHint =
        round === 'river'
          ? '当前无人加注：可点「过牌」免费进入摊牌比大小，牌强可点「下注」争取价值。'
          : '当前无人加注：可点「过牌」免费看下张牌，牌强可点「下注」做大底池。';
    } else {
      const callText = fmtAmt(effectiveCall);
      actionHint = isCallAllIn
        ? `剩余筹码不足满额跟注，可投入全部 ${callText}「跟注全下」争夺主池，或「弃牌」止损。`
        : `需补齐 ${callText} 跟注留局；牌弱可「弃牌」止损，牌强可「加注」。`;
    }
  } else {
    const actingPlayer = (gameState.players || []).find((p) => p.id === gameState.currentPlayerId);
    actionHint = actingPlayer
      ? `正在等待「${actingPlayer.name}」行动，你可以提前想好下一步策略。`
      : '等待其他玩家行动中…';
  }

  return {
    phase: myTurn ? 'my_turn' : 'waiting_turn',
    stageLabel,
    positionTag,
    shortTitle: myTurn ? `轮到你·${evaluation?.shortLabel || stageLabel}` : `${stageLabel}·${evaluation?.shortLabel || ''}`,
    shortSubtitle: myTurn
      ? (rawToCall <= 0
          ? '可免费过牌'
          : isCallAllIn
          ? `全下跟注 ${fmtAmt(effectiveCall)}`
          : `需跟注 ${fmtAmt(effectiveCall)}`)
      : '点开看建议',
    headline: evaluation?.summary || stageExplainer,
    detail: evaluation?.advice || stageExplainer,
    stageExplainer,
    actionHint,
    potOdds,
    tone: evaluation?.tone || 'sky',
  };
}
