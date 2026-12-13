// backend/game/AchievementTracker.js
import { HandEvaluator } from './HandEvaluator.js';

const ACHIEVEMENT_DEFINITIONS = [
  {
    id: 'royal_flush',
    name: '皇家同花顺',
    desc: '凭皇家同花顺赢下一手牌。',
    condition: (game, p, stats) => stats.bestHand === 'Royal Flush' && !p.achievements.includes('royal_flush'),
  },
  {
    id: 'straight_flush',
    name: '同花顺',
    desc: '凭同花顺赢下一手牌。',
    condition: (game, p, stats) => stats.bestHand === 'Straight Flush' && !p.achievements.includes('straight_flush'),
  },
  {
    id: 'quads',
    name: '四条霸主',
    desc: '凭四条赢下一手牌。',
    condition: (game, p, stats) => stats.bestHand === 'Four of a Kind' && !p.achievements.includes('quads'),
  },
  {
    id: 'pocket_rockets',
    name: '口袋火箭',
    desc: '手持口袋对 A (AA) 赢下一手牌。',
    condition: (game, p) => {
      const won = game.winner?.names?.includes(p.name);
      const isAA = p.holeCards?.length === 2 && p.holeCards[0].rank === 'A' && p.holeCards[1].rank === 'A';
      return won && isAA && !p.achievements.includes('pocket_rockets');
    },
  },
  {
    id: 'seven_deuce',
    name: '7-2 逆袭',
    desc: '手持非同花 7-2 赢下一手牌。',
    condition: (game, p) => {
      const won = game.winner?.names?.includes(p.name);
      const cards = p.holeCards || [];
      if (cards.length !== 2) return false;
      const r1 = cards[0].rank, r2 = cards[1].rank;
      const s1 = cards[0].suit, s2 = cards[1].suit;
      const isSevenDeuce = (r1 === '7' && r2 === '2') || (r1 === '2' && r2 === '7');
      const offsuit = s1 !== s2;
      return won && isSevenDeuce && offsuit && !p.achievements.includes('seven_deuce');
    },
  },
  {
    id: 'golden_duck',
    name: '黄金对二',
    desc: '手持口袋对 2 累计赢下 25 手牌。',
    condition: (game, p) => {
      const count = game.achCounters?.pocket2sWins?.[p.id] || 0;
      return count >= 25 && !p.achievements.includes('golden_duck');
    },
  },
  {
    id: 'suicide_king',
    name: '红桃老 K',
    desc: '底牌包含红桃 K (K♥) 并赢下一手牌。',
    condition: (game, p) => {
      const won = game.winner?.names?.includes(p.name);
      const hasKH = p.holeCards?.some(c => c.rank === 'K' && c.suit === '♥');
      return won && hasKH && !p.achievements.includes('suicide_king');
    },
  },
  {
    id: 'one_eyed_jack',
    name: '独眼杰克',
    desc: '底牌包含黑桃 J 或红桃 J 并赢下一手牌。',
    condition: (game, p) => {
      const won = game.winner?.names?.includes(p.name);
      const hasOEJ = p.holeCards?.some(c => c.rank === 'J' && (c.suit === '♠' || c.suit === '♥'));
      return won && hasOEJ && !p.achievements.includes('one_eyed_jack');
    },
  },
  {
    id: 'dead_mans_hand',
    name: '经典两对 A-8',
    desc: '凭 A 与 8 组成两对赢下一手牌。',
    condition: (game, p) => {
      const won = game.winner?.names?.includes(p.name);
      if (!won) return false;
      const evaluator = new HandEvaluator();
      const hand = evaluator.evaluate(p.holeCards, game.communityCards);
      if (!hand || hand.name !== 'Two Pair') return false;
      const rankCounts = {};
      for (const card of [...p.holeCards, ...game.communityCards]) {
        const r = card.rank;
        rankCounts[r] = (rankCounts[r] || 0) + 1;
      }
      const hasAcesPair = rankCounts['A'] >= 2;
      const hasEightsPair = rankCounts['8'] >= 2;
      return hasAcesPair && hasEightsPair && !p.achievements.includes('dead_mans_hand');
    },
  },
  {
    id: 'hat_trick',
    name: '帽子戏法',
    desc: '连续赢下 3 手牌。',
    condition: (game, p) => {
      const streak = game.achCounters?.winStreak?.[p.id] || 0;
      return streak >= 3 && !p.achievements.includes('hat_trick');
    },
  },
  {
    id: 'on_fire',
    name: '火力全开',
    desc: '连续赢下 5 手牌。',
    condition: (game, p) => {
      const streak = game.achCounters?.winStreak?.[p.id] || 0;
      return streak >= 5 && !p.achievements.includes('on_fire');
    },
  },
  {
    id: 'god_mode',
    name: '牌神附体',
    desc: '连续赢下 10 手牌。',
    condition: (game, p) => {
      const streak = game.achCounters?.winStreak?.[p.id] || 0;
      return streak >= 10 && !p.achievements.includes('god_mode');
    },
  },
  {
    id: 'bad_beat_magnet',
    name: '非酋护体',
    desc: '连续输掉 10 手牌。',
    condition: (game, p) => {
      const streak = game.achCounters?.lossStreak?.[p.id] || 0;
      return streak >= 10 && !p.achievements.includes('bad_beat_magnet');
    },
  },
  {
    id: 'phoenix',
    name: '浴火重生',
    desc: '仅剩 1 枚筹码时成功翻盘赢下一手牌。',
    condition: (game, p) => {
      const prev = game.achCounters?.prevChips?.[p.id];
      return prev === 1 && game.winner?.names?.includes(p.name) && !p.achievements.includes('phoenix');
    },
  },
  {
    id: 'comeback_kid',
    name: '绝地反击',
    desc: '筹码不足 50 时赢下一手牌。',
    condition: (game, p) => {
      const prev = game.achCounters?.prevChips?.[p.id];
      return prev !== undefined && prev < 50 && game.winner?.names?.includes(p.name) && !p.achievements.includes('comeback_kid');
    },
  },
  {
    id: 'sheriff',
    name: '赏金猎人',
    desc: '在锦标赛中淘汰 1 名对手。',
    condition: (game, p) => {
      if (game.mode !== 'tournament') return false;
      const elims = game.achCounters?.eliminations?.[p.id] || 0;
      return elims >= 1 && !p.achievements.includes('sheriff');
    },
  },
  {
    id: 'assassin',
    name: '牌桌收割机',
    desc: '在锦标赛中累计淘汰 5 名对手。',
    condition: (game, p) => {
      if (game.mode !== 'tournament') return false;
      const elims = game.achCounters?.eliminations?.[p.id] || 0;
      return elims >= 5 && !p.achievements.includes('assassin');
    },
  },
  {
    id: 'clean_sweep',
    name: '一网打尽',
    desc: '单手牌局内同时淘汰至少 2 名对手。',
    condition: (game, p) => {
      if (game.mode !== 'tournament') return false;
      const elimsThisHand = game.achCounters?.eliminationsThisHand?.[p.id] || 0;
      return elimsThisHand >= 2 && !p.achievements.includes('clean_sweep');
    },
  },
  {
    id: 'dracula',
    name: '暗夜伯爵',
    desc: '仅凭黑色花色 (♠♣) 的牌面赢下一手牌。',
    condition: (game, p) => {
      if (!game.winner?.names?.includes(p.name)) return false;
      const allCards = [...(p.holeCards || []), ...(game.communityCards || [])];
      return allCards.length > 0 && allCards.every(c => c.suit === '♠' || c.suit === '♣') && !p.achievements.includes('dracula');
    },
  },
  {
    id: 'millionaire_club',
    name: '百万底池',
    desc: '赢下一个至少 1,000,000 筹码的底池。',
    condition: (game, p) => {
      const won = game.winner?.names?.includes(p.name);
      return won && game.pot >= 1000000 && !p.achievements.includes('millionaire_club');
    },
  },
  {
    id: 'specialist',
    name: '同花专精',
    desc: '凭同花累计赢下 10 手牌。',
    condition: (game, p) => {
      const count = game.achCounters?.flushWins?.[p.id] || 0;
      return count >= 10 && !p.achievements.includes('specialist');
    },
  },
  {
    id: 'boat_parade',
    name: '葫芦大师',
    desc: '凭葫芦或更大牌型累计赢下 5 手牌。',
    condition: (game, p) => {
      const count = game.achCounters?.boatWins?.[p.id] || 0;
      return count >= 5 && !p.achievements.includes('boat_parade');
    },
  },
  {
    id: 'marathon',
    name: '牌桌常青树',
    desc: '累计参与 500 手牌局。',
    condition: (game, p, stats) => stats.handsPlayed >= 500 && !p.achievements.includes('marathon'),
  },
];

export function checkAchievements(game) {
  if (!game.achCounters) {
    game.achCounters = {
      winStreak: {},
      lossStreak: {},
      pocket2sWins: {},
      prevChips: {},
      eliminations: {},
      flushWins: {},
      boatWins: {},
      eliminationsThisHand: {},
    };
  }
  const counters = game.achCounters;

  for (const player of game.players) {
    if (player.isSpectator) continue;
    if (!(player.id in counters.winStreak)) counters.winStreak[player.id] = 0;
    if (!(player.id in counters.lossStreak)) counters.lossStreak[player.id] = 0;
    if (!(player.id in counters.pocket2sWins)) counters.pocket2sWins[player.id] = 0;
    if (!(player.id in counters.eliminations)) counters.eliminations[player.id] = 0;
    if (!(player.id in counters.flushWins)) counters.flushWins[player.id] = 0;
    if (!(player.id in counters.boatWins)) counters.boatWins[player.id] = 0;
    if (!(player.id in counters.eliminationsThisHand)) counters.eliminationsThisHand[player.id] = 0;
  }

  const winnerNames = game.winner?.names?.split(', ') || [];

  const evaluator = new HandEvaluator();

  for (const player of game.players) {
    if (player.isSpectator) continue;
    if (winnerNames.includes(player.name)) {
      counters.winStreak[player.id]++;
      counters.lossStreak[player.id] = 0;

      if (player.holeCards?.length === 2 &&
          player.holeCards[0].rank === '2' && player.holeCards[1].rank === '2') {
        counters.pocket2sWins[player.id]++;
      }

      if (game.communityCards.length >= 3) {
        const hand = evaluator.evaluate(player.holeCards, game.communityCards);
        if (hand) {
          if (hand.name === 'Flush') counters.flushWins[player.id]++;
          if (['Full House', 'Four of a Kind', 'Straight Flush', 'Royal Flush'].includes(hand.name)) {
            counters.boatWins[player.id]++;
          }
        }
      }
    } else {
      counters.lossStreak[player.id]++;
      counters.winStreak[player.id] = 0;
    }
  }

  for (const player of game.players) {
    counters.eliminationsThisHand[player.id] = 0;
  }

  if (game.mode === 'tournament') {
    for (const player of game.players) {
      if (player.isSpectator && player.chips === 0) {
        for (const winner of game.players) {
          if (winnerNames.includes(winner.name)) {
            counters.eliminations[winner.id]++;
            counters.eliminationsThisHand[winner.id]++;
          }
        }
      }
    }
  }

  const newAchievements = [];
  for (const def of ACHIEVEMENT_DEFINITIONS) {
    for (const player of game.players) {
      if (player.isSpectator) continue;
      if (player.achievements.includes(def.id)) continue;
      if (def.condition(game, player, player.stats)) {
        player.achievements.push(def.id);
        newAchievements.push({
          playerName: player.name,
          ...def,
        });
      }
    }
  }

  for (const player of game.players) {
    if (!player.isSpectator) {
      counters.prevChips[player.id] = player.chips;
    }
  }

  return newAchievements;
}