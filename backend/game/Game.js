// backend/game/Game.js
import { Player } from './Player.js';
import { Deck } from './Deck.js';
import { HandEvaluator } from './HandEvaluator.js';
import * as BettingRound from './BettingRound.js';
import * as PotManager from './PotManager.js';
import { applyTournamentRules } from './TournamentManager.js';
import { checkAchievements } from './AchievementTracker.js';
import { startHand, postBlind } from './HandLifecycle.js';
import { validateAction } from './PlayerActionValidator.js';
import { DEFAULT_STARTING_CHIPS, DEFAULT_SMALL_BLIND, DEFAULT_BIG_BLIND, RESUME_HAND_START_DELAY_MS, AUTO_HAND_START_DELAY_MS } from '../constants.js';

export class Game {
  constructor() {
    this.players = [];
    this.deck = null;
    this.communityCards = [];
    this.pot = 0;
    this.currentRound = 'preflop';
    this.currentPlayerIndex = 0;
    this.smallBlind = DEFAULT_SMALL_BLIND;
    this.bigBlind = DEFAULT_BIG_BLIND;
    this.currentBet = 0;
    this.minRaise = this.bigBlind;
    this.lastRaiseBy = null;
    this.waitingForAction = false;
    this.dealerIndex = 0;
    this.winner = null;
    this.handInProgress = false;
    this.actedPlayers = new Set();
    this.scores = {};
    this.sideBets = [];
    this.sideBetResults = [];
    this.firstHandStarted = false;
    this.paused = false;
    this._nextHandTimer = null;
    this._consecutiveWins = {};
    this._allInResolving = false;
    this._revealInProgress = false;
    this.startingChips = DEFAULT_STARTING_CHIPS;
    this.mode = 'tournament';
    this.beginnerMode = false;
    this.onStateChange = null;
    this.adminId = null;
  }

  addPlayer(name, isSpectator = true) {
    const id = `${Date.now()}-${Math.random()}-${name}`;
    const player = new Player(id, name);
    player.isSpectator = isSpectator;
    player.ready = false;
    this.players.push(player);
    this.scores[id] = 0;
    console.log(`Player ${name} joined as ${isSpectator ? 'spectator' : 'player'}, total: ${this.players.length}`);
    return id;
  }

  removePlayer(id) {
    if (this.handInProgress && this.currentPlayerIndex === id && this.waitingForAction) {
      const player = this.players.find(p => p.id === id);
      if (player) {
        if (!player.isAllIn) {
          this.playerAction(id, 'fold');
        } else {
          this.actedPlayers.add(id);
          BettingRound.nextPlayer(this);
          if (this.onStateChange) this.onStateChange();
        }
      }
    }
    this.players = this.players.filter(p => p.id !== id);
    delete this.scores[id];
    const activePlayers = this.getActivePlayers();
    if (activePlayers.length < 2) {
      this.handInProgress = false;
      this.firstHandStarted = false;
    }
  }

  getActivePlayers() {
    return this.players.filter(p => !p.isSpectator);
  }

  sitIn(playerId) {
    const player = this.players.find(p => p.id === playerId);
    if (!player) return { success: false, message: '未找到玩家' };
    if (!player.isSpectator) return { success: false, message: '你已经入座' };
    if (this.handInProgress) return { success: false, message: '当前牌局进行中，请等待本手结束后入座' };
    player.isSpectator = false;
    player.chips = this.startingChips;
    player.ready = false;
    console.log(`${player.name} sat in the game.`);
    const active = this.getActivePlayers();
    if (active.length >= 2 && !this.handInProgress && !this.firstHandStarted && active.every(p => p.ready)) {
      this.firstHandStarted = true;
      this.startHand();
    }
    return { success: true };
  }

  toggleReady(playerId) {
    const player = this.players.find(p => p.id === playerId);
    if (!player || player.isSpectator) return { success: false, message: '旁观状态下无法准备，请先入座' };
    if (this.handInProgress) return { success: false, message: '牌局已在进行中' };
    player.ready = !player.ready;
    console.log(`${player.name} is now ${player.ready ? 'ready' : 'not ready'}`);
    const active = this.getActivePlayers();
    if (active.length >= 2 && active.every(p => p.ready) && !this.handInProgress && !this.firstHandStarted) {
      console.log('All active players ready for first hand! Starting...');
      this.firstHandStarted = true;
      this.startHand();
    }
    return { success: true, ready: player.ready };
  }

  startHand() {
    if (this._onTimerReset) this._onTimerReset();
    startHand(this);
    this._revealInProgress = false;
  }

  postBlind(player, amount) {
    postBlind(this, player, amount);
  }

  playerAction(playerId, action, amount = 0) {
    if (this._revealInProgress) return;
    const validation = validateAction(this, playerId);
    if (!validation) return;
    const { player, toCall } = validation;

    console.log(`${player.name} action: ${action}, toCall=${toCall}, chips=${player.chips}`);

    player.lastAction = { type: action, amount: amount || 0, timestamp: Date.now() };

    if (action === 'fold') {
      player.folded = true;
      this.actedPlayers.add(playerId);
      this.checkForSoloSurvivor();
      if (!this.handInProgress) return;
      BettingRound.nextPlayer(this);
    } else if (action === 'check' && toCall === 0) {
      this.actedPlayers.add(playerId);
      BettingRound.nextPlayer(this);
    } else if (action === 'call') {
      let callAmount = Math.min(toCall, player.chips);
      player.chips -= callAmount;
      player.currentBet += callAmount;
      player.totalBet += callAmount;
      this.pot += callAmount;
      if (player.chips === 0) player.isAllIn = true;
      this.actedPlayers.add(playerId);
      BettingRound.nextPlayer(this);
    } else if (action === 'raise') {
      let raiseAmount = Math.max(amount, this.bigBlind);
      let totalNeeded = toCall + raiseAmount;
      if (totalNeeded > player.chips) {
        totalNeeded = player.chips;
        raiseAmount = totalNeeded - toCall;
      }
      const totalBetAfter = player.currentBet + totalNeeded;
      if (totalBetAfter <= this.currentBet) return;
      if (raiseAmount < this.minRaise && totalBetAfter - this.currentBet < this.minRaise) {
        return;
      }
      const added = totalNeeded;
      player.chips -= added;
      player.currentBet += added;
      player.totalBet += added;
      this.pot += added;
      if (player.chips === 0) player.isAllIn = true;
      this.minRaise = player.currentBet - this.currentBet;
      this.currentBet = player.currentBet;
      this.lastRaiseBy = playerId;
      this.actedPlayers.clear();
      this.actedPlayers.add(playerId);
      BettingRound.nextPlayer(this);
    } else if (action === 'allin') {
      let total = player.chips;
      player.chips = 0;
      player.currentBet += total;
      player.totalBet += total;
      this.pot += total;
      player.isAllIn = true;
      if (player.currentBet > this.currentBet) {
        this.minRaise = player.currentBet - this.currentBet;
        this.currentBet = player.currentBet;
        this.lastRaiseBy = playerId;
      }
      this.actedPlayers.clear();
      this.actedPlayers.add(playerId);
      BettingRound.nextPlayer(this);
    }

    if (!this.handInProgress) return;
    BettingRound.checkRoundComplete(this);
  }

  checkForSoloSurvivor() {
    const activeInHand = this.getActivePlayers().filter(p => !p.folded);
    if (activeInHand.length === 1) {
      const winner = activeInHand[0];
      const isHeadsUp = this.getActivePlayers().length === 2;
      winner.chips += this.pot;
      const handName = this.evaluatePlayerHand(winner);
      this.winner = {
        names: winner.name,
        winnings: this.pot,
        handName: handName,
        wonByFold: true,
        players: [{ name: winner.name, cards: winner.holeCards }],
        timestamp: Date.now()
      };
      console.log(`Winner by fold: ${winner.name}`);

      if (isHeadsUp && this.sideBets.length > 0) {
        this.sideBetResults = PotManager.resolveSideBets(this, [winner], true);
      } else if (this.sideBets.length > 0) {
        this.sideBetResults = PotManager.resolveSideBets(this, [winner], false);
      }

      this.endHand();
    }
  }

  nextPlayer() {
    if (this._revealInProgress) return;
    BettingRound.nextPlayer(this);
  }

  handleAllAllIn() {
    BettingRound.handleAllAllIn(this);
  }

  advanceRound() {
    if (this._revealInProgress) return;
    BettingRound.advanceRound(this);
  }

  runShowdown() {
    const contenders = this.getActivePlayers().filter((p) => !p.folded);
    const chipsBefore = new Map(contenders.map((p) => [p.id, p.chips]));

    PotManager.runShowdown(this);

    if (!this.winner || contenders.length === 0) return;

    const evaluator = new HandEvaluator();
    const handsById = new Map();
    for (const p of contenders) {
      handsById.set(p.id, evaluator.evaluate(p.holeCards, this.communityCards));
    }

    const breakdown = [];
    for (const p of contenders) {
      const gained = p.chips - (chipsBefore.get(p.id) || 0);
      if (gained > 0) {
        const evaluated = handsById.get(p.id);
        breakdown.push({
          id: p.id,
          name: p.name,
          amount: gained,
          handName: evaluated?.name || this.winner.handName || '',
        });
      }
    }

    let isSplitPot = false;
    let hasSidePotWinners = false;
    if (breakdown.length > 1) {
      const firstHand = handsById.get(breakdown[0].id);
      const allTied = breakdown.every((entry) => {
        const h = handsById.get(entry.id);
        return h && firstHand && h.rank === firstHand.rank && h.cmp(firstHand) === 0;
      });
      if (allTied) {
        isSplitPot = true;
      } else {
        hasSidePotWinners = true;
      }
    }

    this.winner = {
      ...this.winner,
      breakdown: breakdown.map(({ name, amount, handName }) => ({ name, amount, handName })),
      isSplitPot,
      hasSidePotWinners,
    };
  }

  compareHandNames(a, b) {
    const order = ['Royal Flush','Straight Flush','Four of a Kind','Full House','Flush','Straight','Three of a Kind','Two Pair','One Pair','High Card'];
    const ia = order.indexOf(a);
    const ib = order.indexOf(b);
    return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
  }

  evaluatePlayerHand(player) {
    const evaluator = new HandEvaluator();
    if (this.communityCards.length === 0) {
      const [c1, c2] = player.holeCards;
      if (c1.rank === c2.rank) return 'Pair';
      if (c1.rank === 'A' || c2.rank === 'A') return 'Ace High';
      return 'High Card';
    }
    return evaluator.evaluate(player.holeCards, this.communityCards).name;
  }

  placeSideBet(bettorId, targetId, amount) {
    const bettor = this.players.find(p => p.id === bettorId);
    if (!bettor) return { success: false, message: '未找到下注玩家' };
    if (!bettor.folded) return { success: false, message: '你仍在牌局中，弃牌后方可参与外围竞猜' };
    if (this.currentRound === 'river' || this.currentRound === 'showdown') {
      return { success: false, message: '河牌圈后已停止外围竞猜' };
    }
    const target = this.players.find(p => p.id === targetId);
    if (!target || target.folded || target.isAllIn) return { success: false, message: '目标玩家当前不可投注' };
    if (this.sideBets.some(b => b.bettorId === bettorId)) {
      return { success: false, message: '本手牌局你已经下注过了' };
    }
    const maxBet = Math.floor(bettor.chips * 0.5);
    if (amount < 10 || amount > maxBet) return { success: false, message: `下注额须在 10 - ${maxBet} 筹码之间` };
    if (bettor.chips < amount) return { success: false, message: '筹码不足' };

    bettor.chips -= amount;
    this.sideBets.push({ bettorId, targetPlayerId: targetId, amount });
    console.log(`${bettor.name} placed side bet ${amount} on ${target.name}`);
    return { success: true, bettorName: bettor.name, targetName: target.name, amount };
  }

  checkAchievements() {
    return checkAchievements(this);
  }

  resetLobby() {
    for (let p of this.players) {
      p.chips = this.startingChips;
      p.isSpectator = false;
      p.ready = false;
      p.resetForNewHand();
      p.revealed = false;
      this.scores[p.id] = 0;
      p.stats = { handsPlayed: 0, potsWon: 0, losses: 0, biggestPot: 0, bestHand: '' };
      p.achievements = [];
    }
    this.handInProgress = false;
    this.firstHandStarted = false;
    this.currentRound = 'preflop';
    this.communityCards = [];
    this.pot = 0;
    this.winner = null;
    this.dealerIndex = 0;
    this.paused = false;
    this._allInResolving = false;
    this._revealInProgress = false;
    this.waitingForAction = false;
    if (this._nextHandTimer) {
      clearTimeout(this._nextHandTimer);
      this._nextHandTimer = null;
    }
    console.log('Lobby reset by admin.');
  }

  pause() {
    if (this.paused) return;
    this.paused = true;
    if (this._nextHandTimer) {
      clearTimeout(this._nextHandTimer);
      this._nextHandTimer = null;
    }
    console.log('Game paused.');
  }

  resume() {
    if (!this.paused) return;
    this.paused = false;
    console.log('Game resumed.');
    if (!this.handInProgress) {
      const active = this.getActivePlayers();
      if (active.length >= 2) {
        console.log('Scheduling hand start after resume...');
        this._nextHandTimer = setTimeout(() => {
          if (this.getActivePlayers().length >= 2 && !this.handInProgress) {
            console.log('Auto-starting next hand after resume.');
            this.startHand();
          }
          this._nextHandTimer = null;
        }, RESUME_HAND_START_DELAY_MS);
      }
    }
  }

  endHand() {
    this.waitingForAction = false;
    this.handInProgress = false;
    console.log('Hand ended.');

    if (this.mode === 'tournament') {
      applyTournamentRules(this);
    }

    if (this.onStateChange) this.onStateChange();

    if (!this.paused) {
      this._nextHandTimer = setTimeout(() => {
        const active = this.players.filter(p => !p.isSpectator);
        if (active.length >= 2 && !this.handInProgress) {
          console.log('Auto-starting next hand...');
          this.startHand();
        } else if (active.length === 1 && this.players.length > 1) {
          console.log('Only one player left. Waiting for more players or reset.');
        }
        this._nextHandTimer = null;
      }, AUTO_HAND_START_DELAY_MS);
    }
  }

  getState(viewerPlayerId = null) {
    let sanitizedWinner = null;
    if (this.winner) {
      const winnerPlayers = Array.isArray(this.winner.players)
        ? this.winner.players.map((wp) => {
            const pObj = this.players.find((pl) => pl.name === wp.name);
            const canSeeWinnerCards = Boolean(
              pObj && ((viewerPlayerId !== null && pObj.id === viewerPlayerId) || pObj.revealed === true)
            );
            const rawCards = Array.isArray(wp.cards) ? wp.cards : [];
            return {
              ...wp,
              cards: canSeeWinnerCards ? rawCards : rawCards.map(() => ({ hidden: true })),
            };
          })
        : [];

      let winnerHandName = this.winner.handName;
      if (this.winner.wonByFold) {
        const soloWinner = this.players.find((pl) => pl.name === this.winner.names);
        const canSeeSolo = Boolean(
          soloWinner && ((viewerPlayerId !== null && soloWinner.id === viewerPlayerId) || soloWinner.revealed === true)
        );
        if (!canSeeSolo) {
          winnerHandName = 'Won by Fold';
        }
      }

      sanitizedWinner = {
        ...this.winner,
        handName: winnerHandName,
        players: winnerPlayers,
      };
    }

    const isAllInRunout = Boolean(this._allInResolving && this.handInProgress && !this.waitingForAction);

    return {
      players: this.players.map(p => {
        const revealedByRunout = isAllInRunout && !p.folded && !p.isSpectator;
        const effectiveRevealed = Boolean(p.revealed || revealedByRunout);
        const canSeeCards = (viewerPlayerId !== null && p.id === viewerPlayerId) || effectiveRevealed;
        const maskedHoleCards = Array.isArray(p.holeCards) && p.holeCards.length > 0
          ? (canSeeCards ? p.holeCards : p.holeCards.map(() => ({ hidden: true })))
          : [];
        return {
          id: p.id,
          name: p.name,
          chips: p.chips,
          folded: p.folded,
          currentBet: p.currentBet,
          holeCards: maskedHoleCards,
          isAllIn: p.isAllIn,
          score: this.scores[p.id] || 0,
          ready: p.ready,
          isSpectator: p.isSpectator,
          disconnected: Boolean(p.disconnected),
          lastAction: p.lastAction,
          revealed: effectiveRevealed,
          stats: {
            ...p.stats,
            winRate: p.stats.handsPlayed > 0 ? Math.round((p.stats.potsWon / p.stats.handsPlayed) * 100) : 0
          }
        };
      }),
      communityCards: this.communityCards,
      totalPot: this.pot,
      currentRound: this.currentRound,
      currentPlayerId: this.currentPlayerIndex,
      waitingForAction: this.waitingForAction,
      dealerIndex: this.dealerIndex,
      winner: sanitizedWinner,
      currentBet: this.currentBet,
      sideBetResults: this.sideBetResults,
      handInProgress: this.handInProgress,
      firstHandStarted: this.firstHandStarted,
      isAllInRunout,
      paused: this.paused,
      startingChips: this.startingChips,
      smallBlind: this.smallBlind,
      bigBlind: this.bigBlind,
      minRaise: this.minRaise,
      maxPlayers: this.maxPlayers || 6,
      lobbyName: this.lobbyName || '',
      beginnerMode: Boolean(this.beginnerMode),
      adminId: this.adminId,
    };
  }
}