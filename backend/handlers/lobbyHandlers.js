import crypto from 'crypto';
import { getDealerMessage } from '../game/dealerMessages.js';

export function handleJoin(
  msg,
  ws,
  clients,
  broadcastLobbyList,
  broadcastOnlinePlayers,
  generalChat,
  lobbyManager,
  disconnectedSessions,
  broadcastGameState,
  setupLobbyCallbacks,
  timerUtils
) {
  const { name, playerId: requestedPlayerId, reconnectToken: requestedToken } = msg;
  const trimmedName = typeof name === 'string' ? name.trim() : '';
  if (!trimmedName) {
    ws.send(JSON.stringify({ type: 'error', message: '请输入有效昵称' }));
    return;
  }
  if (trimmedName.length > 15) {
    ws.send(JSON.stringify({ type: 'error', message: '昵称过长（最多 15 个字符）' }));
    return;
  }

  // Attempt seamless seat/chip/card resume if valid playerId + reconnectToken provided
  if (requestedPlayerId && requestedToken && lobbyManager) {
    let resumedLobbyId = null;
    let resumedName = trimmedName;

    // Case 1: pending grace-window session in disconnectedSessions
    const pending = disconnectedSessions?.get(requestedPlayerId);
    if (pending && pending.reconnectToken === requestedToken) {
      if (pending.timerId) clearTimeout(pending.timerId);
      disconnectedSessions.delete(requestedPlayerId);
      resumedLobbyId = pending.lobbyId;
      resumedName = pending.name || trimmedName;
    } else {
      // Case 2: fast reload where previous WebSocket hasn't finished TCP close yet
      for (const [oldWs, oldClient] of clients.entries()) {
        if (
          oldWs !== ws &&
          oldClient.playerId === requestedPlayerId &&
          oldClient.reconnectToken === requestedToken
        ) {
          oldClient.superseded = true;
          resumedLobbyId = oldClient.lobbyId;
          resumedName = oldClient.name || trimmedName;
          timerUtils?.clearTimer(oldWs, clients);
          clients.remove(oldWs);
          try {
            oldWs.close(4000, 'Reconnected from new session');
          } catch {
            // ignore
          }
          break;
        }
      }
    }

    if (resumedLobbyId) {
      const lobby = lobbyManager.getLobby(resumedLobbyId);
      const playerObj = lobby?.game?.players?.find((p) => p.id === requestedPlayerId);
      if (lobby && playerObj) {
        playerObj.disconnected = false;
        clients.set(ws, {
          playerId: requestedPlayerId,
          reconnectToken: requestedToken,
          name: resumedName,
          lobbyId: resumedLobbyId,
          timeoutId: null,
          explicitLogout: false,
        });
        const isAdmin = lobbyManager.isAdmin(resumedLobbyId, requestedPlayerId);
        ws.send(JSON.stringify({
          type: 'joined',
          playerId: requestedPlayerId,
          reconnectToken: requestedToken,
          resumedLobbyId,
          isAdmin,
        }));
        ws.send(JSON.stringify({
          type: 'joinedLobby',
          lobbyId: resumedLobbyId,
          isAdmin,
          resumed: true,
        }));
        if (setupLobbyCallbacks) setupLobbyCallbacks(resumedLobbyId);
        if (broadcastGameState) broadcastGameState(resumedLobbyId);
        if (timerUtils) {
          timerUtils.ensureTurnTimer(resumedLobbyId, lobbyManager, clients, broadcastGameState);
        }
        broadcastLobbyList();
        broadcastOnlinePlayers();
        return;
      }
    }
  }

  const playerId = `${Date.now()}-${Math.random()}-${trimmedName}`;
  const reconnectToken = crypto.randomBytes(16).toString('hex');
  clients.set(ws, {
    playerId,
    reconnectToken,
    name: trimmedName,
    lobbyId: null,
    timeoutId: null,
    explicitLogout: false,
  });
  ws.send(JSON.stringify({ type: 'joined', playerId, reconnectToken }));
  broadcastLobbyList();
  broadcastOnlinePlayers();
  ws.send(JSON.stringify({ type: 'generalChatHistory', messages: generalChat }));
}

export function handleLogout(ws, clients, disconnectedSessions) {
  const client = clients.get(ws);
  if (!client) return;
  client.explicitLogout = true;
  const pending = disconnectedSessions?.get(client.playerId);
  if (pending?.timerId) clearTimeout(pending.timerId);
  disconnectedSessions?.delete(client.playerId);
}

export function handleCreateLobby(msg, ws, clients, lobbyManager, broadcastGameState, broadcastSystemMessage, broadcastLobbyList, broadcastOnlinePlayers, setupLobbyCallbacks) {
  const client = clients.get(ws);
  if (!client) return;
  const settings = msg.settings || {};
  const lobbyId = lobbyManager.createLobby(client.playerId, settings);
  const joinResult = lobbyManager.joinLobby(lobbyId, client.playerId, client.name, settings.password);
  if (joinResult.success) {
    client.lobbyId = lobbyId;
    ws.send(JSON.stringify({ type: 'lobbyCreated', lobbyId, isAdmin: true }));
    setupLobbyCallbacks(lobbyId);
    const dealerMsg = getDealerMessage('lobbyCreated', { name: client.name });
    broadcastGameState(lobbyId, dealerMsg);
    broadcastLobbyList();
    broadcastOnlinePlayers();
  } else {
    lobbyManager.removeLobby(lobbyId);
    ws.send(JSON.stringify({ type: 'error', message: joinResult.message }));
  }
}

export function handleJoinLobby(msg, ws, clients, lobbyManager, broadcastGameState, broadcastSystemMessage, broadcastLobbyList, broadcastOnlinePlayers, setupLobbyCallbacks) {
  const client = clients.get(ws);
  if (!client) return;
  const { lobbyId, password } = msg;
  const joinResult = lobbyManager.joinLobby(lobbyId, client.playerId, client.name, password);
  if (joinResult.success) {
    if (client.lobbyId) {
      lobbyManager.leaveLobby(client.lobbyId, client.playerId);
    }
    client.lobbyId = lobbyId;
    ws.send(JSON.stringify({ type: 'joinedLobby', lobbyId, isAdmin: lobbyManager.isAdmin(lobbyId, client.playerId) }));
    setupLobbyCallbacks(lobbyId);
    const dealerMsg = getDealerMessage('playerJoined', { name: client.name });
    broadcastGameState(lobbyId, dealerMsg);
    broadcastLobbyList();
    broadcastOnlinePlayers();
  } else if (joinResult.waitlisted) {
    ws.send(JSON.stringify({ type: 'waitlisted', lobbyId }));
  } else {
    ws.send(JSON.stringify({
      type: 'error',
      code: joinResult.code || null,
      lobbyId,
      message: joinResult.message,
    }));
  }
}

export function handleLeaveLobby(ws, clients, lobbyManager, broadcastGameState, broadcastDealerMessage, broadcastLobbyList, broadcastOnlinePlayers, disconnectedSessions) {
  const client = clients.get(ws);
  if (!client || !client.lobbyId) return;
  const lobbyId = client.lobbyId;
  const pending = disconnectedSessions?.get(client.playerId);
  if (pending?.timerId) clearTimeout(pending.timerId);
  disconnectedSessions?.delete(client.playerId);
  const leaveResult = lobbyManager.leaveLobby(lobbyId, client.playerId);
  const dealerMsg = getDealerMessage('playerLeft', { name: client.name });
  broadcastGameState(lobbyId, dealerMsg);
  if (leaveResult?.adminChanged && leaveResult.newAdminName) {
    broadcastDealerMessage(lobbyId, `房主权限已自动移交给 ${leaveResult.newAdminName}。`);
  }
  client.lobbyId = null;
  ws.send(JSON.stringify({ type: 'leftLobby' }));
  broadcastLobbyList();
  broadcastOnlinePlayers();
}

export function handleReturnToLobby(ws, clients, lobbyManager, broadcastGameState, broadcastDealerMessage, broadcastLobbyList, broadcastOnlinePlayers, clearAllTimers, disconnectedSessions) {
  const client = clients.get(ws);
  if (!client || !client.lobbyId) return;
  const lobbyId = client.lobbyId;
  const pending = disconnectedSessions?.get(client.playerId);
  if (pending?.timerId) clearTimeout(pending.timerId);
  disconnectedSessions?.delete(client.playerId);
  clearAllTimers(lobbyId, clients);
  const leaveResult = lobbyManager.leaveLobby(lobbyId, client.playerId);
  const dealerMsg = getDealerMessage('playerLeft', { name: client.name });
  broadcastGameState(lobbyId, dealerMsg);
  if (leaveResult?.adminChanged && leaveResult.newAdminName) {
    broadcastDealerMessage(lobbyId, `房主权限已自动移交给 ${leaveResult.newAdminName}。`);
  }
  client.lobbyId = null;
  ws.send(JSON.stringify({ type: 'leftLobby' }));
  broadcastLobbyList();
  broadcastOnlinePlayers();
}

export function handleListLobbies(ws, clients, broadcastLobbyList, broadcastOnlinePlayers) {
  broadcastLobbyList();
  broadcastOnlinePlayers();
}

export function handleLobbyChat(msg, ws, clients, broadcastGeneralChat) {
  const client = clients.get(ws);
  if (client && msg.message && msg.message.trim()) {
    broadcastGeneralChat(client.name, msg.message.substring(0, 200));
  }
}

export function handleKickPlayer(msg, ws, clients, lobbyManager, broadcastGameState, broadcastSystemMessage, broadcastLobbyList, broadcastOnlinePlayers, disconnectedSessions, timerUtils) {
  const client = clients.get(ws);
  if (!client || !client.lobbyId) return;
  const lobbyId = client.lobbyId;
  const { targetId } = msg;
  const result = lobbyManager.kickPlayer(lobbyId, targetId, client.playerId);
  if (result.success) {
    // Clear any grace-window reconnect session for the kicked player
    const pending = disconnectedSessions?.get(targetId);
    if (pending?.timerId) clearTimeout(pending.timerId);
    disconnectedSessions?.delete(targetId);

    // Notify and remove the kicked player's active WebSocket from the room
    for (const [targetWs, targetClient] of clients.entries()) {
      if (targetClient.playerId === targetId && targetClient.lobbyId === lobbyId) {
        timerUtils?.clearTimer(targetWs, clients);
        targetClient.lobbyId = null;
        if (targetWs.readyState === 1) {
          targetWs.send(JSON.stringify({
            type: 'kicked',
            lobbyId,
            message: '你已被房主移出该牌桌',
          }));
          targetWs.send(JSON.stringify({ type: 'leftLobby', reason: 'kicked' }));
        }
      }
    }

    const dealerMsg = getDealerMessage('playerKicked', { name: result.targetName || '该玩家' });
    broadcastGameState(lobbyId, dealerMsg);
    broadcastLobbyList();
    broadcastOnlinePlayers();
  } else {
    ws.send(JSON.stringify({ type: 'error', message: result.message }));
  }
}

export function handleSetPassword(msg, ws, clients, lobbyManager) {
  const client = clients.get(ws);
  if (!client || !client.lobbyId) return;
  const { password } = msg;
  const result = lobbyManager.setPassword(client.lobbyId, password, client.playerId);
  if (result.success) {
    ws.send(JSON.stringify({ type: 'passwordSet', message: '房间密码已更新' }));
  } else {
    ws.send(JSON.stringify({ type: 'error', message: result.message }));
  }
}

export function handleGetHandHistory(msg, ws, clients, lobbyManager) {
  const client = clients.get(ws);
  if (!client || !client.lobbyId) return;
  const history = lobbyManager.getHandHistory(client.lobbyId);
  ws.send(JSON.stringify({ type: 'handHistory', history }));
}

export function handleRequestState(ws, clients, lobbyManager) {
  const client = clients.get(ws);
  if (!client || !client.lobbyId || ws.readyState !== 1) return;
  const lobby = lobbyManager.getLobby(client.lobbyId);
  if (!lobby) return;
  const playerObj = lobby.game.players.find((p) => p.id === client.playerId);
  const viewerId = playerObj && !playerObj.isSpectator ? client.playerId : null;
  const state = lobby.game.getState(viewerId);
  ws.send(JSON.stringify({ type: 'gameState', state }));
}