import { Game } from './game/Game.js';
import { Player } from './game/Player.js';
import { addToWaitlist, promoteFromWaitlist } from './WaitlistManager.js';
import { addHandHistory, getHandHistory } from './HandHistoryStore.js';
import { addChatMessage, getChatMessages } from './LobbyChatStore.js';
import {
  MIN_PLAYERS,
  DEFAULT_MAX_PLAYERS,
  MAX_PLAYERS,
  DEFAULT_STARTING_CHIPS,
  MAX_STARTING_CHIPS,
  DEFAULT_SMALL_BLIND,
  DEFAULT_BIG_BLIND,
} from './constants.js';

const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateRoomCode(existingMap) {
  for (let attempt = 0; attempt < 20; attempt++) {
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += ROOM_CODE_ALPHABET[Math.floor(Math.random() * ROOM_CODE_ALPHABET.length)];
    }
    if (!existingMap.has(code)) return code;
  }
  return `${Date.now().toString(36).toUpperCase().slice(-6)}`;
}

export class LobbyManager {
  constructor() {
    this.lobbies = new Map();
    this.lobbyChat = new Map();
  }

  createLobby(adminId, settings = {}) {
    const lobbyId = generateRoomCode(this.lobbies);
    const game = new Game();
    const parsedMax = parseInt(settings.maxPlayers, 10);
    const maxPlayers = Number.isFinite(parsedMax)
      ? Math.min(Math.max(parsedMax, MIN_PLAYERS), MAX_PLAYERS)
      : DEFAULT_MAX_PLAYERS;
    const lobby = {
      id: lobbyId,
      game,
      adminId,
      settings: {
        name: settings.name || '6人德州牌桌',
        description: settings.description || '',
        password: settings.password || null,
        maxPlayers,
        startingChips: Math.min(parseInt(settings.startingChips, 10) || DEFAULT_STARTING_CHIPS, MAX_STARTING_CHIPS),
        smallBlind: parseInt(settings.smallBlind, 10) || DEFAULT_SMALL_BLIND,
        bigBlind: parseInt(settings.bigBlind, 10) || DEFAULT_BIG_BLIND,
        mode: settings.mode || 'tournament',
        beginnerMode: Boolean(settings.beginnerMode),
      },
      players: new Map(),
      waitingList: [],
      handHistory: [],
      createdAt: Date.now(),
    };
    lobby.game.smallBlind = lobby.settings.smallBlind;
    lobby.game.bigBlind = lobby.settings.bigBlind;
    lobby.game.startingChips = lobby.settings.startingChips;
    lobby.game.maxPlayers = lobby.settings.maxPlayers;
    lobby.game.mode = lobby.settings.mode;
    lobby.game.beginnerMode = lobby.settings.beginnerMode;
    lobby.game.adminId = adminId;
    lobby.game.lobbyName = lobby.settings.name;
    this.lobbies.set(lobbyId, lobby);
    this.lobbyChat.set(lobbyId, []);
    return lobbyId;
  }

  removeLobby(lobbyId) {
    const lobby = this.lobbies.get(lobbyId);
    if (lobby) {
      if (lobby.game._nextHandTimer) clearTimeout(lobby.game._nextHandTimer);
      this.lobbies.delete(lobbyId);
      this.lobbyChat.delete(lobbyId);
    }
  }

  getLobby(lobbyId) {
    return this.lobbies.get(lobbyId);
  }

  getLobbyList() {
    const list = [];
    for (const [id, lobby] of this.lobbies.entries()) {
      const game = lobby.game;
      const state = game.getState();
      list.push({
        id,
        name: lobby.settings.name,
        description: lobby.settings.description,
        playerCount: lobby.players.size,
        maxPlayers: lobby.settings.maxPlayers || DEFAULT_MAX_PLAYERS,
        hasPassword: !!lobby.settings.password,
        mode: lobby.settings.mode,
        beginnerMode: Boolean(lobby.settings.beginnerMode),
        topScore: this.getTopScore(lobby),
        waitingCount: lobby.waitingList.length,
        smallBlind: lobby.settings.smallBlind,
        bigBlind: lobby.settings.bigBlind,
        startingChips: lobby.settings.startingChips,
        totalPot: game.pot,
        currentRound: game.currentRound,
        handInProgress: game.handInProgress,
        activePlayerCount: game.getActivePlayers().length,
      });
    }
    return list;
  }

  getTopScore(lobby) {
    let top = { name: '', score: 0 };
    for (const player of lobby.players.values()) {
      const score = lobby.game.scores[player.id] || 0;
      if (score > top.score) {
        top = { name: player.name, score };
      }
    }
    return top;
  }

  joinLobby(lobbyId, playerId, playerName, password = null) {
    const lobby = this.lobbies.get(lobbyId);
    if (!lobby) return { success: false, code: 'LOBBY_NOT_FOUND', message: '房间不存在或已解散' };
    if (lobby.players.has(playerId)) return { success: false, code: 'ALREADY_IN_LOBBY', message: '你已在该房间中' };
    if (lobby.settings.password && lobby.settings.password !== password) {
      return { success: false, code: 'INVALID_PASSWORD', message: '房间密码错误' };
    }

    const nameExists = Array.from(lobby.players.values()).some(p => p.name.toLowerCase() === playerName.toLowerCase());
    if (nameExists) {
      return { success: false, message: '房间内已有同名玩家，请更换昵称' };
    }

    const roomCapacity = lobby.settings.maxPlayers || DEFAULT_MAX_PLAYERS;
    if (lobby.players.size >= roomCapacity) {
      addToWaitlist(lobby, playerId, playerName);
      return { success: false, message: '房间已满，已为你加入候补队列', waitlisted: true };
    }

    const player = new Player(playerId, playerName);
    player.chips = lobby.settings.startingChips;
    player.isSpectator = true;
    player.ready = false;
    lobby.game.players.push(player);
    lobby.game.scores[playerId] = 0;
    lobby.players.set(playerId, player);
    return { success: true, playerObj: player };
  }

  leaveLobby(lobbyId, playerId) {
    const lobby = this.lobbies.get(lobbyId);
    if (!lobby) return { adminChanged: false };
    const wasAdmin = lobby.adminId === playerId;
    const player = lobby.players.get(playerId);
    if (player) {
      lobby.game.removePlayer(player.id);
      lobby.players.delete(playerId);
      promoteFromWaitlist(lobby);
    } else {
      lobby.waitingList = lobby.waitingList.filter(w => w.playerId !== playerId);
    }
    if (lobby.players.size === 0 && lobby.waitingList.length === 0) {
      this.removeLobby(lobbyId);
      return { adminChanged: false, lobbyRemoved: true };
    }
    if (wasAdmin && lobby.players.size > 0) {
      const remaining = Array.from(lobby.players.values());
      const nextAdmin = remaining.find((p) => !p.isSpectator) || remaining[0];
      if (nextAdmin) {
        lobby.adminId = nextAdmin.id;
        lobby.game.adminId = nextAdmin.id;
        return {
          adminChanged: true,
          newAdminId: nextAdmin.id,
          newAdminName: nextAdmin.name,
        };
      }
    }
    return { adminChanged: false };
  }

  kickPlayer(lobbyId, targetPlayerId, requesterId) {
    const lobby = this.lobbies.get(lobbyId);
    if (!lobby) return { success: false, message: '房间不存在或已解散' };
    if (lobby.adminId !== requesterId) return { success: false, message: '仅房主可以移出玩家' };
    if (targetPlayerId === requesterId) return { success: false, message: '无法移出房主本人' };
    if (!lobby.players.has(targetPlayerId)) return { success: false, message: '该玩家已不在房间中' };
    const targetName = lobby.players.get(targetPlayerId)?.name || '该玩家';
    this.leaveLobby(lobbyId, targetPlayerId);
    return { success: true, targetName };
  }

  setPassword(lobbyId, password, requesterId) {
    const lobby = this.lobbies.get(lobbyId);
    if (!lobby) return { success: false, message: '房间不存在或已解散' };
    if (lobby.adminId !== requesterId) return { success: false, message: '仅房主可以修改房间密码' };
    lobby.settings.password = password || null;
    return { success: true };
  }

  addChatMessage(lobbyId, sender, message) {
    addChatMessage(this.lobbyChat, lobbyId, sender, message);
  }

  getChatMessages(lobbyId) {
    return getChatMessages(this.lobbyChat, lobbyId);
  }

  addHandHistory(lobbyId, entry) {
    const lobby = this.lobbies.get(lobbyId);
    if (lobby) addHandHistory(lobby, entry);
  }

  getHandHistory(lobbyId) {
    const lobby = this.lobbies.get(lobbyId);
    return lobby ? getHandHistory(lobby) : [];
  }

  isAdmin(lobbyId, playerId) {
    const lobby = this.lobbies.get(lobbyId);
    return lobby ? lobby.adminId === playerId : false;
  }
}