import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateEquity, getBestHandName } from '../../frontend/src/utils/equity.js';
import { LobbyManager } from '../LobbyManager.js';
import { ClientRegistry } from '../ClientRegistry.js';
import { handleKickPlayer } from '../handlers/lobbyHandlers.js';
import { handlePause, handleResume } from '../handlers/gameHandlers.js';
import { BroadcastScheduler } from '../BroadcastScheduler.js';

function c(rank, suit) {
  return { rank, suit };
}

function createMockWs() {
  const sent = [];
  return {
    readyState: 1,
    sent,
    send(payload) {
      sent.push(JSON.parse(payload));
    },
  };
}

test('equity.js: pocket Aces pre-flop reports One Pair and ~85% heads-up win rate (not inverted)', () => {
  const hole = [c('A', '♠'), c('A', '♥')];
  assert.equal(getBestHandName(hole, []), 'One Pair');
  const eq = calculateEquity(hole, [], 1, null);
  assert.ok(eq.win > 0.78 && eq.win < 0.92, `Expected AA vs 1 random win ~0.85, got ${JSON.stringify(eq)}`);
});

test('equity.js: kicker comparison favors higher kicker (AK beats AQ on Ace-high board)', () => {
  const board = [c('A', '♣'), c('7', '♠'), c('4', '♦'), c('2', '♥'), c('9', '♣')];
  const ak = [c('A', '♠'), c('K', '♦')];
  const aq = [c('A', '♥'), c('Q', '♣')];
  const eq = calculateEquity(ak, board, 1, [aq]);
  assert.equal(eq.win, 1);
  assert.equal(eq.lose, 0);
  assert.equal(eq.tie, 0);
});

test('equity.js: river Royal Flush against 5 random opponents has 100% win rate', () => {
  const board = [c('10', '♠'), c('J', '♠'), c('Q', '♠'), c('2', '♦'), c('5', '♣')];
  const hole = [c('K', '♠'), c('A', '♠')];
  assert.equal(getBestHandName(hole, board), 'Royal Flush');
  const eq = calculateEquity(hole, board, 5, null);
  assert.equal(eq.win, 1);
  assert.equal(eq.lose, 0);
});

test('equity.js: exact multi-opponent equity counts loss when one opponent ties and another beats hero', () => {
  const board = [c('A', '♣'), c('7', '♠'), c('4', '♦'), c('2', '♥'), c('9', '♣')];
  const hero = [c('A', '♠'), c('Q', '♦')];
  const oppTie = [c('A', '♥'), c('Q', '♣')];
  const oppBeat = [c('A', '♦'), c('K', '♠')];
  const eq = calculateEquity(hero, board, 2, [oppTie, oppBeat]);
  assert.equal(eq.win, 0);
  assert.equal(eq.tie, 0);
  assert.equal(eq.lose, 1);
});

test('LobbyManager: leaving admin transfers adminId to next active player automatically', () => {
  const lm = new LobbyManager();
  const lobbyId = lm.createLobby('host-1', { name: '房主移交测试' });
  lm.joinLobby(lobbyId, 'host-1', '房主');
  lm.joinLobby(lobbyId, 'spec-2', '旁观者');
  lm.joinLobby(lobbyId, 'seat-3', '入座者');

  const lobby = lm.getLobby(lobbyId);
  lobby.players.get('seat-3').isSpectator = false;

  const res = lm.leaveLobby(lobbyId, 'host-1');
  assert.equal(res.adminChanged, true);
  assert.equal(res.newAdminId, 'seat-3');
  assert.equal(res.newAdminName, '入座者');
  assert.equal(lobby.adminId, 'seat-3');
  assert.equal(lobby.game.adminId, 'seat-3');
  assert.equal(lm.isAdmin(lobbyId, 'seat-3'), true);
});

test('handleKickPlayer: notifies kicked socket, clears lobbyId and grace session, and rejects kicking self', () => {
  const lm = new LobbyManager();
  const clients = new ClientRegistry();
  const disconnectedSessions = new Map();

  const lobbyId = lm.createLobby('host-1', { name: '踢人测试' });
  lm.joinLobby(lobbyId, 'host-1', '房主');
  lm.joinLobby(lobbyId, 'guest-2', '游客');

  const hostWs = createMockWs();
  const guestWs = createMockWs();
  clients.set(hostWs, { playerId: 'host-1', name: '房主', lobbyId });
  clients.set(guestWs, { playerId: 'guest-2', name: '游客', lobbyId });
  disconnectedSessions.set('guest-2', { playerId: 'guest-2', timerId: null });

  // Cannot kick self
  handleKickPlayer(
    { targetId: 'host-1' },
    hostWs,
    clients,
    lm,
    () => {},
    () => {},
    () => {},
    () => {},
    disconnectedSessions,
    { clearTimer: () => {} }
  );
  assert.equal(hostWs.sent[0].type, 'error');
  assert.ok(lm.getLobby(lobbyId).players.has('host-1'));

  // Kick guest-2
  handleKickPlayer(
    { targetId: 'guest-2' },
    hostWs,
    clients,
    lm,
    () => {},
    () => {},
    () => {},
    () => {},
    disconnectedSessions,
    { clearTimer: () => {} }
  );
  assert.equal(clients.get(guestWs).lobbyId, null);
  assert.equal(disconnectedSessions.has('guest-2'), false);
  assert.deepEqual(
    guestWs.sent.map((m) => m.type),
    ['kicked', 'leftLobby']
  );
});

test('handlePause / handleResume: rejects non-admin and permits admin', () => {
  const lm = new LobbyManager();
  const clients = new ClientRegistry();
  const lobbyId = lm.createLobby('host-1', { name: '暂停鉴权测试' });
  lm.joinLobby(lobbyId, 'host-1', '房主');
  lm.joinLobby(lobbyId, 'guest-2', '游客');

  const hostWs = createMockWs();
  const guestWs = createMockWs();
  clients.set(hostWs, { playerId: 'host-1', name: '房主', lobbyId });
  clients.set(guestWs, { playerId: 'guest-2', name: '游客', lobbyId });

  handlePause({}, guestWs, clients, lm, () => {}, () => {}, () => {});
  assert.equal(lm.getLobby(lobbyId).game.paused, false);
  assert.equal(guestWs.sent[0].type, 'error');

  handlePause({}, hostWs, clients, lm, () => {}, () => {}, () => {});
  assert.equal(lm.getLobby(lobbyId).game.paused, true);

  handleResume({}, guestWs, clients, lm, () => {}, () => {}, () => {});
  assert.equal(lm.getLobby(lobbyId).game.paused, true);
  assert.equal(guestWs.sent[1].type, 'error');

  handleResume({}, hostWs, clients, lm, () => {}, () => {}, () => {});
  assert.equal(lm.getLobby(lobbyId).game.paused, false);
});

test('BroadcastScheduler._pruneRemovedLobbies removes caches of deleted lobbies only', () => {
  const lm = new LobbyManager();
  const activeId = lm.createLobby('host-1', { name: '存活桌' });
  const scheduler = new BroadcastScheduler(
    lm,
    new ClientRegistry(),
    {
      broadcastGameState: () => {},
      broadcastChat: () => {},
      broadcastSystemMessage: () => {},
      broadcastAchievement: () => {},
      broadcastSideBetWin: () => {},
      broadcastLobbyList: () => {},
      broadcastOnlinePlayers: () => {},
      broadcastDealerMessage: () => {},
    },
    {}
  );

  scheduler.lastWinnerMessageMap.set(activeId, 'k1');
  scheduler.lastWinnerMessageMap.set('DEAD99', 'k2');
  scheduler.lastSideBetMessageMap.set('DEAD99', []);
  scheduler.broadcastedAchievementKeys.set(`${activeId}-p1-hat_trick`, true);
  scheduler.broadcastedAchievementKeys.set('DEAD99-p2-hat_trick', true);

  scheduler._pruneRemovedLobbies();

  assert.equal(scheduler.lastWinnerMessageMap.has(activeId), true);
  assert.equal(scheduler.lastWinnerMessageMap.has('DEAD99'), false);
  assert.equal(scheduler.lastSideBetMessageMap.has('DEAD99'), false);
  assert.equal(scheduler.broadcastedAchievementKeys.has(`${activeId}-p1-hat_trick`), true);
  assert.equal(scheduler.broadcastedAchievementKeys.has('DEAD99-p2-hat_trick'), false);
});

import { formatStack } from '../../frontend/src/utils/i18n.js';
import { Game } from '../game/Game.js';

test('formatStack: formats chips and BB units accurately (integers, halves, large stacks)', () => {
  assert.equal(formatStack(1000, { unit: 'chips', bigBlind: 20 }), '1,000');
  assert.equal(formatStack(1000, { unit: 'bb', bigBlind: 20, compact: true }), '50BB');
  assert.equal(formatStack(1000, { unit: 'bb', bigBlind: 20, compact: false }), '50 BB');
  assert.equal(formatStack(30, { unit: 'bb', bigBlind: 20, compact: true }), '1.5BB');
  assert.equal(formatStack(10, { unit: 'bb', bigBlind: 20, compact: true }), '0.5BB');
  assert.equal(formatStack(250000, { unit: 'bb', bigBlind: 20, compact: true }), '12.5KBB');
});

test('Game.getState: exposes isAllInRunout=true and reveals active contenders only when runout is locked', () => {
  const game = new Game();
  const idA = game.addPlayer('Alice', false);
  const idB = game.addPlayer('Bob', false);
  const idC = game.addPlayer('Charlie', false);
  const pA = game.players.find((p) => p.id === idA);
  const pB = game.players.find((p) => p.id === idB);
  const pC = game.players.find((p) => p.id === idC);

  game.handInProgress = true;
  game.waitingForAction = true;
  game._allInResolving = false;
  pA.holeCards = [c('A', '♠'), c('A', '♦')];
  pB.holeCards = [c('K', '♥'), c('K', '♣')];
  pC.holeCards = [c('7', '♠'), c('2', '♦')];
  pC.folded = true;

  // Before runout, B's cards remain masked for A
  const normalState = game.getState(idA);
  assert.equal(normalState.isAllInRunout, false);
  assert.deepEqual(normalState.players.find((p) => p.id === idB).holeCards, [{ hidden: true }, { hidden: true }]);

  // During locked All-in runout, non-folded contenders (A & B) are revealed; folded C remains hidden!
  game.waitingForAction = false;
  game._allInResolving = true;
  const runoutState = game.getState(idA);
  assert.equal(runoutState.isAllInRunout, true);
  assert.deepEqual(runoutState.players.find((p) => p.id === idB).holeCards, [c('K', '♥'), c('K', '♣')]);
  assert.deepEqual(runoutState.players.find((p) => p.id === idC).holeCards, [{ hidden: true }, { hidden: true }]);
});
