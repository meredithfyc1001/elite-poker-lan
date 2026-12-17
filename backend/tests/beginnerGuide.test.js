import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluatePreflopTier,
  detectDraws,
  calculatePotOdds,
  getBeginnerGuidance,
  resolveInitialBeginnerGuide,
} from '../../frontend/src/utils/beginnerGuide.js';
import { LobbyManager } from '../LobbyManager.js';

function c(rank, suit) {
  return { rank, suit };
}

test('evaluatePreflopTier: classifies premium, strong, playable, weak hands and guards hidden cards', () => {
  assert.equal(evaluatePreflopTier([c('A', '♠'), c('A', '♥')])?.tier, 'premium');
  assert.equal(evaluatePreflopTier([c('A', '♠'), c('K', '♠')])?.tier, 'premium');
  assert.equal(evaluatePreflopTier([c('A', '♠'), c('Q', '♠')])?.tier, 'premium');

  assert.equal(evaluatePreflopTier([c('10', '♠'), c('10', '♦')])?.tier, 'strong');
  assert.equal(evaluatePreflopTier([c('A', '♠'), c('Q', '♦')])?.tier, 'strong');
  assert.equal(evaluatePreflopTier([c('K', '♥'), c('Q', '♣')])?.tier, 'strong');

  assert.equal(evaluatePreflopTier([c('5', '♠'), c('5', '♣')])?.tier, 'playable');
  assert.equal(evaluatePreflopTier([c('8', '♥'), c('7', '♥')])?.tier, 'playable');
  assert.equal(evaluatePreflopTier([c('A', '♦'), c('4', '♦')])?.tier, 'playable');

  assert.equal(evaluatePreflopTier([c('7', '♠'), c('2', '♦')])?.tier, 'weak');

  // Security / masking boundary: hidden or missing cards return null without throwing
  assert.equal(evaluatePreflopTier([{ hidden: true }, { hidden: true }]), null);
  assert.equal(evaluatePreflopTier([c('A', '♠')]), null);
  assert.equal(evaluatePreflopTier([]), null);
});

test('detectDraws: accurately identifies flush draw, open-ended straight draw, gutshot, and suppresses when already made', () => {
  // Flush draw (4 spades, using hero cards)
  const flushDraw = detectDraws(
    [c('A', '♠'), c('9', '♠')],
    [c('K', '♠'), c('4', '♠'), c('2', '♦')]
  );
  assert.equal(flushDraw.flushDraw, true);
  assert.ok(flushDraw.labels.some((l) => l.includes('同花听牌')));

  // Already made flush must NOT report a flush draw
  const madeFlush = detectDraws(
    [c('A', '♠'), c('9', '♠')],
    [c('K', '♠'), c('4', '♠'), c('2', '♠')]
  );
  assert.equal(madeFlush.flushDraw, false);
  assert.equal(madeFlush.labels.length, 0);

  // Open-ended straight draw (5-6-7-8 needs 4 or 9)
  const oesd = detectDraws(
    [c('7', '♠'), c('8', '♦')],
    [c('5', '♣'), c('6', '♥'), c('K', '♠')]
  );
  assert.equal(oesd.openEndedStraightDraw, true);
  assert.equal(oesd.gutshotStraightDraw, false);
  assert.ok(oesd.labels.some((l) => l.includes('两头顺子听牌')));

  // Gutshot straight draw (A-2-3-5 wheel gutshot needing 4)
  const gutshot = detectDraws(
    [c('A', '♠'), c('3', '♦')],
    [c('2', '♣'), c('5', '♥'), c('K', '♠')]
  );
  assert.equal(gutshot.openEndedStraightDraw, false);
  assert.equal(gutshot.gutshotStraightDraw, true);
  assert.ok(gutshot.labels.some((l) => l.includes('卡顺听牌')));

  // River (5 board cards) and preflop (0 board cards) never report draws
  assert.equal(
    detectDraws(
      [c('A', '♠'), c('9', '♠')],
      [c('K', '♠'), c('4', '♠'), c('2', '♦'), c('7', '♣'), c('J', '♥')]
    ).flushDraw,
    false
  );
  assert.equal(detectDraws([c('A', '♠'), c('9', '♠')], []).flushDraw, false);
  assert.equal(
    detectDraws([{ hidden: true }, { hidden: true }], [c('K', '♠'), c('4', '♠'), c('2', '♠')]).flushDraw,
    false
  );
});

test('calculatePotOdds: uses standard toCall / (pot + toCall) formula and handles zero toCall', () => {
  assert.equal(calculatePotOdds(0, 200), null);
  assert.equal(calculatePotOdds(-10, 200), null);

  const good = calculatePotOdds(50, 150);
  assert.equal(good.percent, 25);
  assert.equal(good.favorable, true);

  const pricey = calculatePotOdds(200, 100);
  assert.equal(pricey.percent, 67);
  assert.equal(pricey.favorable, false);
});

test('resolveInitialBeginnerGuide: respects saved preference and falls back to room beginnerMode', () => {
  assert.equal(resolveInitialBeginnerGuide({ roomBeginnerMode: false, savedPreference: null }), false);
  assert.equal(resolveInitialBeginnerGuide({ roomBeginnerMode: true, savedPreference: null }), true);
  assert.equal(resolveInitialBeginnerGuide({ roomBeginnerMode: false, savedPreference: 'on' }), true);
  assert.equal(resolveInitialBeginnerGuide({ roomBeginnerMode: true, savedPreference: 'off' }), false);
});

test('getBeginnerGuidance: covers spectator, pregame, myTurn (check/call), waiting, folded, allin, settlement, and masked cards', () => {
  const baseState = {
    players: [
      { id: 'p1', name: '小明', isSpectator: false, ready: false, folded: false, isAllIn: false, chips: 1000, holeCards: [] },
      { id: 'p2', name: '小红', isSpectator: false, ready: false, folded: false, isAllIn: false, chips: 1000, holeCards: [] },
    ],
    communityCards: [],
    totalPot: 30,
    currentRound: 'preflop',
    currentPlayerId: 'p1',
    handInProgress: false,
    firstHandStarted: false,
    winner: null,
  };

  // Spectator
  const spec = getBeginnerGuidance({
    gameState: baseState,
    currentPlayer: { id: 's1', isSpectator: true },
  });
  assert.equal(spec.phase, 'spectator');
  assert.ok(spec.headline.includes('入座'));

  // Pre-game not ready
  const pre = getBeginnerGuidance({
    gameState: baseState,
    currentPlayer: baseState.players[0],
  });
  assert.equal(pre.phase, 'pregame');
  assert.ok(pre.headline.includes('准备就绪'));

  // Active hand, myTurn with toCall = 0 (can Check)
  const activeCheck = getBeginnerGuidance({
    gameState: {
      ...baseState,
      handInProgress: true,
      firstHandStarted: true,
      currentRound: 'flop',
      communityCards: [c('A', '♣'), c('7', '♠'), c('2', '♦')],
      totalPot: 120,
    },
    currentPlayer: {
      ...baseState.players[0],
      holeCards: [c('A', '♠'), c('K', '♦')],
    },
    myTurn: true,
    toCall: 0,
    isDealer: true,
  });
  assert.equal(activeCheck.phase, 'my_turn');
  assert.equal(activeCheck.positionTag, '庄家位 (D)');
  assert.ok(activeCheck.headline.includes('一对'));
  assert.ok(activeCheck.actionHint.includes('过牌'));
  assert.equal(activeCheck.potOdds, null);

  // Active hand, myTurn with toCall > 0 (Call + pot odds)
  const activeCall = getBeginnerGuidance({
    gameState: {
      ...baseState,
      handInProgress: true,
      firstHandStarted: true,
      currentRound: 'turn',
      communityCards: [c('K', '♠'), c('4', '♠'), c('2', '♦'), c('8', '♣')],
      totalPot: 150,
    },
    currentPlayer: {
      ...baseState.players[0],
      holeCards: [c('A', '♠'), c('9', '♠')],
    },
    myTurn: true,
    toCall: 50,
    isBB: true,
  });
  assert.equal(activeCall.phase, 'my_turn');
  assert.equal(activeCall.potOdds?.percent, 25);
  assert.ok(activeCall.headline.includes('同花听牌'));
  assert.ok(activeCall.actionHint.includes('跟注'));

  // Folded / All-in / Settlement / Paused / Masked cards
  assert.equal(
    getBeginnerGuidance({
      gameState: { ...baseState, handInProgress: true, firstHandStarted: true },
      currentPlayer: { ...baseState.players[0], folded: true },
    }).phase,
    'folded'
  );
  assert.equal(
    getBeginnerGuidance({
      gameState: { ...baseState, handInProgress: true, firstHandStarted: true },
      currentPlayer: { ...baseState.players[0], isAllIn: true },
    }).phase,
    'allin'
  );
  assert.equal(
    getBeginnerGuidance({
      gameState: { ...baseState, firstHandStarted: true, winner: { names: '小明' } },
      currentPlayer: baseState.players[0],
    }).phase,
    'settlement'
  );
  assert.equal(
    getBeginnerGuidance({
      gameState: { ...baseState, handInProgress: true, firstHandStarted: true },
      currentPlayer: baseState.players[0],
      isPaused: true,
    }).phase,
    'paused'
  );
  assert.equal(
    getBeginnerGuidance({
      gameState: { ...baseState, handInProgress: true, firstHandStarted: true },
      currentPlayer: { ...baseState.players[0], holeCards: [{ hidden: true }, { hidden: true }] },
      myTurn: true,
    }).phase,
    'waiting_cards'
  );
});

test('LobbyManager & Game.getState: exposes beginnerMode room setting while preserving hole-card masking', () => {
  const lm = new LobbyManager();
  const beginnerLobbyId = lm.createLobby('host-1', { name: '新手教学桌', beginnerMode: true });
  const normalLobbyId = lm.createLobby('host-2', { name: '普通牌桌' });

  const list = lm.getLobbyList();
  const beginnerSummary = list.find((l) => l.id === beginnerLobbyId);
  const normalSummary = list.find((l) => l.id === normalLobbyId);
  assert.equal(beginnerSummary.beginnerMode, true);
  assert.equal(normalSummary.beginnerMode, false);

  lm.joinLobby(beginnerLobbyId, 'host-1', '房主');
  lm.joinLobby(beginnerLobbyId, 'guest-2', '新手');
  const lobby = lm.getLobby(beginnerLobbyId);
  const p1 = lobby.game.players.find((p) => p.id === 'host-1');
  const p2 = lobby.game.players.find((p) => p.id === 'guest-2');
  p1.isSpectator = false;
  p2.isSpectator = false;
  lobby.game.handInProgress = true;
  p1.holeCards = [c('A', '♠'), c('K', '♠')];
  p2.holeCards = [c('Q', '♥'), c('J', '♥')];

  const hostState = lobby.game.getState('host-1');
  assert.equal(hostState.beginnerMode, true);
  assert.deepEqual(hostState.players.find((p) => p.id === 'guest-2').holeCards, [{ hidden: true }, { hidden: true }]);
});

test('BUG-001: river check guidance prompts showdown rather than seeing next card', () => {
  const riverState = {
    players: [
      { id: 'p1', name: '小明', isSpectator: false, ready: true, folded: false, isAllIn: false, chips: 900, holeCards: [c('9', '♠'), c('4', '♦')] },
      { id: 'p2', name: '小红', isSpectator: false, ready: true, folded: false, isAllIn: false, chips: 900, holeCards: [{ hidden: true }, { hidden: true }] },
    ],
    communityCards: [c('A', '♣'), c('K', '♠'), c('7', '♦'), c('2', '♥'), c('J', '♣')],
    totalPot: 200,
    currentRound: 'river',
    currentPlayerId: 'p1',
    handInProgress: true,
    firstHandStarted: true,
    winner: null,
  };

  const riverCheck = getBeginnerGuidance({
    gameState: riverState,
    currentPlayer: riverState.players[0],
    myTurn: true,
    toCall: 0,
  });
  assert.equal(riverCheck.phase, 'my_turn');
  assert.ok(riverCheck.actionHint.includes('摊牌比大小'), `Unexpected river hint: ${riverCheck.actionHint}`);
  assert.equal(riverCheck.actionHint.includes('看下张牌'), false);
});

test('BUG-002: short-stack facing oversized bet uses effectiveCall consistently across subtitle, potOdds, and actionHint', () => {
  const shortStackState = {
    players: [
      { id: 'p1', name: '短码', isSpectator: false, ready: true, folded: false, isAllIn: false, chips: 50, holeCards: [c('A', '♠'), c('9', '♠')] },
      { id: 'p2', name: '深码', isSpectator: false, ready: true, folded: false, isAllIn: false, chips: 1500, holeCards: [{ hidden: true }, { hidden: true }] },
    ],
    communityCards: [c('K', '♠'), c('4', '♠'), c('2', '♦')],
    totalPot: 220,
    currentRound: 'flop',
    currentPlayerId: 'p1',
    handInProgress: true,
    firstHandStarted: true,
    winner: null,
  };

  const res = getBeginnerGuidance({
    gameState: shortStackState,
    currentPlayer: shortStackState.players[0],
    myTurn: true,
    toCall: 200,
  });

  assert.equal(res.shortSubtitle, '全下跟注 50');
  assert.equal(res.potOdds?.percent, 19);
  assert.equal(res.potOdds?.favorable, true);
  assert.ok(res.actionHint.includes('50'));
  assert.ok(res.actionHint.includes('跟注全下'));
  assert.equal(res.actionHint.includes('加注'), false);
});

test('BUG-004: preflop hand labels sort high rank first with hyphen separator, and calculatePotOdds rejects non-finite numbers', () => {
  const a3 = evaluatePreflopTier([c('3', '♠'), c('A', '♦')]);
  assert.ok(a3.summary.includes('A-3'), `Expected A-3 in ${a3.summary}`);
  assert.equal(a3.summary.includes('3A'), false);

  const tenSeven = evaluatePreflopTier([c('7', '♣'), c('10', '♥')]);
  assert.ok(tenSeven.summary.includes('10-7'), `Expected 10-7 in ${tenSeven.summary}`);
  assert.equal(tenSeven.summary.includes('107'), false);

  const ak = evaluatePreflopTier([c('K', '♦'), c('A', '♠')]);
  assert.ok(ak.summary.includes('A-K'), `Expected A-K in ${ak.summary}`);

  assert.equal(calculatePotOdds(Infinity, 100), null);
  assert.equal(calculatePotOdds(50, Infinity), null);
  assert.equal(calculatePotOdds(NaN, 100), null);
  assert.equal(calculatePotOdds(50, -Infinity), null);
});
