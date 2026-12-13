import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../game/Game.js';
import { getDealerMessage } from '../game/dealerMessages.js';

function card(rank, suit) {
  return { rank, suit };
}

test('BUG-003: Game.getState masks unrevealed opponent hole cards for players and spectators', () => {
  const game = new Game();
  const idA = game.addPlayer('Alice', false);
  const idB = game.addPlayer('Bob', false);
  const idC = game.addPlayer('Charlie', false);
  const pA = game.players.find((p) => p.id === idA);
  const pB = game.players.find((p) => p.id === idB);
  const pC = game.players.find((p) => p.id === idC);

  game.handInProgress = true;
  pA.holeCards = [card('A', '♠'), card('K', '♠')];
  pB.holeCards = [card('Q', '♥'), card('Q', '♦')];
  pC.holeCards = [card('7', '♣'), card('2', '♦')];

  // Viewer A sees only A's cards; B & C are masked with no rank/suit
  const stateA = game.getState(idA);
  const pAInA = stateA.players.find((p) => p.id === idA);
  const pBInA = stateA.players.find((p) => p.id === idB);
  const pCInA = stateA.players.find((p) => p.id === idC);
  assert.deepEqual(pAInA.holeCards, [card('A', '♠'), card('K', '♠')]);
  assert.deepEqual(pBInA.holeCards, [{ hidden: true }, { hidden: true }]);
  assert.deepEqual(pCInA.holeCards, [{ hidden: true }, { hidden: true }]);

  // Spectator (viewer = null) sees NO unrevealed cards
  const stateSpec = game.getState(null);
  for (const pl of stateSpec.players) {
    assert.deepEqual(pl.holeCards, [{ hidden: true }, { hidden: true }]);
  }
});

test('BUG-003: fold-win does not leak unrevealed winner cards or hand rank to opponents', () => {
  const game = new Game();
  game.paused = true; // prevent nextHandTimer from keeping test event loop open
  const idA = game.addPlayer('Alice', false);
  const idB = game.addPlayer('Bob', false);
  const pA = game.players.find((p) => p.id === idA);
  const pB = game.players.find((p) => p.id === idB);

  game.handInProgress = true;
  game.pot = 150;
  pA.holeCards = [card('A', '♠'), card('A', '♥')];
  pB.holeCards = [card('7', '♣'), card('2', '♦')];
  pB.folded = true;

  game.checkForSoloSurvivor();

  const stateForB = game.getState(idB);
  assert.equal(stateForB.winner.wonByFold, true);
  assert.equal(stateForB.winner.handName, 'Won by Fold');
  assert.deepEqual(stateForB.winner.players[0].cards, [{ hidden: true }, { hidden: true }]);
  assert.deepEqual(
    stateForB.players.find((p) => p.id === idA).holeCards,
    [{ hidden: true }, { hidden: true }]
  );

  // Winner A can still see their own cards
  const stateForA = game.getState(idA);
  assert.deepEqual(stateForA.winner.players[0].cards, [card('A', '♠'), card('A', '♥')]);

  // Once A explicitly reveals, B can see A's cards
  pA.revealed = true;
  const stateForBAfterReveal = game.getState(idB);
  assert.deepEqual(stateForBAfterReveal.winner.players[0].cards, [card('A', '♠'), card('A', '♥')]);
});

test('BUG-012: multi-way side pot with distinct winners reports side-pot breakdown instead of split pot', () => {
  const game = new Game();
  game.paused = true;
  const idShort = game.addPlayer('Short', false);
  const idDeep1 = game.addPlayer('Deep1', false);
  const idDeep2 = game.addPlayer('Deep2', false);

  const pShort = game.players.find((p) => p.id === idShort);
  const pDeep1 = game.players.find((p) => p.id === idDeep1);
  const pDeep2 = game.players.find((p) => p.id === idDeep2);

  // Board: 2♠ 5♠ 9♠ K♦ 3♣
  game.communityCards = [
    card('2', '♠'),
    card('5', '♠'),
    card('9', '♠'),
    card('K', '♦'),
    card('3', '♣'),
  ];

  // Short has Ace-high Flush (wins Main Pot 300)
  pShort.holeCards = [card('A', '♠'), card('7', '♠')];
  pShort.chips = 0;
  pShort.totalBet = 100;

  // Deep1 has Two Pair Kings & Nines (wins Side Pot 800)
  pDeep1.holeCards = [card('K', '♥'), card('9', '♥')];
  pDeep1.chips = 0;
  pDeep1.totalBet = 500;

  // Deep2 has One Pair Kings (loses both pots)
  pDeep2.holeCards = [card('K', '♣'), card('4', '♦')];
  pDeep2.chips = 0;
  pDeep2.totalBet = 500;

  game.pot = 1100;
  game.dealerIndex = idShort;

  game.runShowdown();

  assert.equal(pShort.chips, 300);
  assert.equal(pDeep1.chips, 800);
  assert.equal(pDeep2.chips, 0);
  assert.equal(game.winner.isSplitPot, false);
  assert.equal(game.winner.hasSidePotWinners, true);
  assert.equal(game.winner.breakdown.length, 2);

  const shortBreakdown = game.winner.breakdown.find((b) => b.name === 'Short');
  const deepBreakdown = game.winner.breakdown.find((b) => b.name === 'Deep1');
  assert.equal(shortBreakdown.amount, 300);
  assert.equal(shortBreakdown.handName, 'Flush');
  assert.equal(deepBreakdown.amount, 800);
  assert.equal(deepBreakdown.handName, 'Two Pair');

  const msg = getDealerMessage('handComplete', {
    names: game.winner.names,
    winnings: game.winner.winnings,
    hand: game.winner.handName,
    isSplitPot: game.winner.isSplitPot,
    hasSidePotWinners: game.winner.hasSidePotWinners,
    breakdown: game.winner.breakdown,
  });
  assert.ok(!msg.includes('平分底池'), `Should not announce split pot: ${msg}`);
  assert.ok(msg.includes('主池/边池'), `Should announce side pot settlement: ${msg}`);
  assert.ok(msg.includes('同花') && msg.includes('两对'), `Should include both hands: ${msg}`);
});

test('BUG-012: genuine tie on same pot still reports isSplitPot=true', () => {
  const game = new Game();
  game.paused = true;
  const idA = game.addPlayer('Alice', false);
  const idB = game.addPlayer('Bob', false);
  const pA = game.players.find((p) => p.id === idA);
  const pB = game.players.find((p) => p.id === idB);

  // Board plays a Broadway Straight for both players
  game.communityCards = [
    card('10', '♠'),
    card('J', '♥'),
    card('Q', '♦'),
    card('K', '♣'),
    card('A', '♠'),
  ];
  pA.holeCards = [card('2', '♣'), card('3', '♦')];
  pB.holeCards = [card('4', '♥'), card('5', '♣')];
  pA.chips = 0;
  pB.chips = 0;
  pA.totalBet = 200;
  pB.totalBet = 200;
  game.pot = 400;
  game.dealerIndex = idA;

  game.runShowdown();

  assert.equal(pA.chips, 200);
  assert.equal(pB.chips, 200);
  assert.equal(game.winner.isSplitPot, true);
  assert.equal(game.winner.hasSidePotWinners, false);

  const msg = getDealerMessage('handComplete', {
    names: game.winner.names,
    winnings: game.winner.winnings,
    hand: game.winner.handName,
    isSplitPot: game.winner.isSplitPot,
    hasSidePotWinners: game.winner.hasSidePotWinners,
    breakdown: game.winner.breakdown,
  });
  assert.ok(msg.includes('平分底池'), `True tie should announce split pot: ${msg}`);
});
