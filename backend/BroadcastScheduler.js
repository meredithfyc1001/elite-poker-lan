// backend/BroadcastScheduler.js
import { getDealerMessage } from './game/dealerMessages.js';
import { translateHandName } from './utils/i18nZh.js';

export class BroadcastScheduler {
  constructor(lobbyManager, clientRegistry, broadcastFns, timerUtils) {
    this.lobbyManager = lobbyManager;
    this.clientRegistry = clientRegistry;
    this.broadcastGameState = broadcastFns.broadcastGameState;
    this.broadcastChat = broadcastFns.broadcastChat;
    this.broadcastSystemMessage = broadcastFns.broadcastSystemMessage;
    this.broadcastAchievement = broadcastFns.broadcastAchievement;
    this.broadcastSideBetWin = broadcastFns.broadcastSideBetWin;
    this.broadcastLobbyList = broadcastFns.broadcastLobbyList;
    this.broadcastOnlinePlayers = broadcastFns.broadcastOnlinePlayers;
    this.broadcastDealerMessage = broadcastFns.broadcastDealerMessage;
    this.timerUtils = timerUtils;

    this.lastWinnerMessageMap = new Map();
    this.lastSideBetMessageMap = new Map();
    this.broadcastedAchievementKeys = new Map();
  }

  start() {
    this._winnerCheckInterval = setInterval(() => this._checkWinners(), 500);
    this._boardcastInterval = setInterval(() => this._broadcastPeriodic(), 2000);
  }

  stop() {
    if (this._winnerCheckInterval) {
      clearInterval(this._winnerCheckInterval);
      this._winnerCheckInterval = null;
    }
    if (this._boardcastInterval) {
      clearInterval(this._boardcastInterval);
      this._boardcastInterval = null;
    }
  }

  _checkWinners() {
    for (const [lobbyId, lobby] of this.lobbyManager.lobbies.entries()) {
      const state = lobby.game.getState();
      const lastWinnerKey = this.lastWinnerMessageMap.get(lobbyId);
      const currentWinnerKey = state.winner
        ? (state.winner.timestamp || `${state.winner.names}-${state.winner.winnings}`)
        : null;
      if (state.winner && currentWinnerKey !== lastWinnerKey) {
        this.timerUtils.stopTurnTimerBroadcast(lobbyId);
        this.lastWinnerMessageMap.set(lobbyId, currentWinnerKey);
        const handZh = translateHandName(state.winner.handName);
        const msg = getDealerMessage('handComplete', {
          names: state.winner.names,
          winnings: state.winner.winnings,
          hand: handZh,
          wonByFold: Boolean(state.winner.wonByFold),
          isSplitPot: state.winner.isSplitPot,
          hasSidePotWinners: Boolean(state.winner.hasSidePotWinners),
          breakdown: state.winner.breakdown || null,
        });
        if (msg) this.broadcastDealerMessage(lobbyId, msg);

        const newAchievements = lobby.game.checkAchievements();
        for (const ach of newAchievements) {
          const key = `${lobbyId}-${ach.playerId || ach.playerName}-${ach.name}`;
          if (!this.broadcastedAchievementKeys.has(key)) {
            this.broadcastedAchievementKeys.set(key, true);
            this.broadcastAchievement(lobbyId, ach);
            const achMsg = getDealerMessage('achievementEarned', {
              player: ach.playerName,
              name: ach.name,
              desc: ach.desc
            });
            if (achMsg) this.broadcastDealerMessage(lobbyId, achMsg);
          }
        }

        let historyEntry;
        if (state.winner.hasSidePotWinners && Array.isArray(state.winner.breakdown) && state.winner.breakdown.length > 1) {
          const detailText = state.winner.breakdown
            .map((b) => `${b.name}（${translateHandName(b.handName)}，+${b.amount}）`)
            .join('；');
          historyEntry = `主池/边池结算 · ${detailText}（总底池 ${state.winner.winnings}）`;
        } else if (
          typeof state.winner.isSplitPot === 'boolean'
            ? state.winner.isSplitPot
            : String(state.winner.names || '').includes(', ')
        ) {
          historyEntry = `平分底池 · 牌型：${handZh} · 赢家：${state.winner.names}（底池 ${state.winner.winnings}）`;
        } else if (state.winner.wonByFold) {
          historyEntry = `对手全弃获胜 · 赢家：${state.winner.names}（底池 ${state.winner.winnings}）`;
        } else {
          historyEntry = `牌型：${handZh} · 赢家：${state.winner.names}（底池 ${state.winner.winnings}）`;
        }
        this.lobbyManager.addHandHistory(lobbyId, historyEntry);
      }

      const lastSide = this.lastSideBetMessageMap.get(lobbyId);
      if (state.sideBetResults && state.sideBetResults !== lastSide) {
        this.lastSideBetMessageMap.set(lobbyId, state.sideBetResults);
        for (let res of state.sideBetResults) {
          let msg = null;
          if (res.refunded) {
            msg = getDealerMessage('sideBetRefund', {
              bettor: res.bettorName,
              amount: res.amount
            });
          } else {
            msg = getDealerMessage('sideBetWin', {
              bettor: res.bettorName,
              target: res.targetName,
              amount: res.amount,
              profit: res.profit
            });
          }
          if (msg) this.broadcastDealerMessage(lobbyId, msg);
          this.broadcastSideBetWin(lobbyId, res.bettorName, res.targetName, res.amount, res.profit, res.refunded || false);
        }
      }

      this.timerUtils.ensureTurnTimer(lobbyId, this.lobbyManager, this.clientRegistry, this.broadcastGameState);
    }
  }

  _pruneRemovedLobbies() {
    const activeIds = this.lobbyManager.lobbies;
    for (const lobbyId of this.lastWinnerMessageMap.keys()) {
      if (!activeIds.has(lobbyId)) {
        this.lastWinnerMessageMap.delete(lobbyId);
      }
    }
    for (const lobbyId of this.lastSideBetMessageMap.keys()) {
      if (!activeIds.has(lobbyId)) {
        this.lastSideBetMessageMap.delete(lobbyId);
      }
    }
    for (const key of this.broadcastedAchievementKeys.keys()) {
      const sepIdx = key.indexOf('-');
      const lobbyId = sepIdx > 0 ? key.slice(0, sepIdx) : key;
      if (!activeIds.has(lobbyId)) {
        this.broadcastedAchievementKeys.delete(key);
      }
    }
  }

  _broadcastPeriodic() {
    this._pruneRemovedLobbies();
    this.broadcastLobbyList();
    this.broadcastOnlinePlayers();
    for (const [lobbyId] of this.lobbyManager.lobbies.entries()) {
      this.broadcastGameState(lobbyId);
    }
  }
}