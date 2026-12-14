// backend/server.js
import express from 'express';
import { WebSocketServer } from 'ws';
import http from 'http';
import https from 'https';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import cors from 'cors';
import { LobbyManager } from './LobbyManager.js';
import { ClientRegistry } from './ClientRegistry.js';
import { createMessageRouter } from './MessageRouter.js';
import { BroadcastScheduler } from './BroadcastScheduler.js';
import * as timerUtils from './utils/timerUtils.js';
import { getDealerMessage } from './game/dealerMessages.js';
import { MAX_NAME_LENGTH, CHAT_HISTORY_SIZE, RECONNECT_GRACE_MS, WS_HEARTBEAT_INTERVAL_MS } from './constants.js';
import { logger } from './utils/logger.js';
import { detectLanInfo } from './lanDetector.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const frontendDistDir = path.resolve(__dirname, '../frontend/dist');
const frontendIndexPath = path.join(frontendDistDir, 'index.html');

const app = express();
app.use(cors());

const useHttps = process.env.SSL_KEY_PATH && process.env.SSL_CERT_PATH;
const httpProtocol = useHttps ? 'https' : 'http';
const PORT = Number(process.env.PORT) || 3000;

app.get('/api/lan-info', (req, res) => {
  const info = detectLanInfo({ port: PORT, protocol: httpProtocol });
  res.json(info);
});

if (fs.existsSync(frontendIndexPath)) {
  app.use(express.static(frontendDistDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.sendFile(frontendIndexPath);
  });
}

let server;
if (useHttps) {
  const key = fs.readFileSync(process.env.SSL_KEY_PATH);
  const cert = fs.readFileSync(process.env.SSL_CERT_PATH);
  server = https.createServer({ key, cert }, app);
} else {
  server = http.createServer(app);
}

const wss = new WebSocketServer({ server });

const lobbyManager = new LobbyManager();
const clientRegistry = new ClientRegistry();
const disconnectedSessions = new Map();
const generalChat = [];

timerUtils.setTurnTimerRefs({ lobbyManager, clientRegistry, broadcastGameState });

function broadcastGameState(lobbyId, dealerMessage = null) {
  const lobby = lobbyManager.getLobby(lobbyId);
  if (!lobby) return;
  clientRegistry.forEach((ws, client) => {
    if (client.lobbyId === lobbyId && ws.readyState === 1) {
      const playerObj = lobby.game.players.find((p) => p.id === client.playerId);
      const viewerId = playerObj && !playerObj.isSpectator ? client.playerId : null;
      const state = lobby.game.getState(viewerId);
      if (dealerMessage) state.dealerMessage = dealerMessage;
      ws.send(JSON.stringify({ type: 'gameState', state }));
    }
  });
}

function broadcastSystemMessage(lobbyId, message) {
  const msg = JSON.stringify({ type: 'system', text: message });
  clientRegistry.forEach((ws, client) => {
    if (client.lobbyId === lobbyId && ws.readyState === 1) ws.send(msg);
  });
}

function broadcastDealerMessage(lobbyId, message) {
  if (!message) return;
  broadcastChat(lobbyId, 'Dealer', message);
}

function broadcastChat(lobbyId, senderName, message) {
  const chatMsg = JSON.stringify({ type: 'chat', sender: senderName, message, timestamp: Date.now() });
  lobbyManager.addChatMessage(lobbyId, senderName, message);
  clientRegistry.forEach((ws, client) => {
    if (client.lobbyId === lobbyId && ws.readyState === 1) ws.send(chatMsg);
  });
}

function broadcastGeneralChat(senderName, message) {
  const chatMsg = JSON.stringify({ type: 'chat', sender: senderName, message, timestamp: Date.now() });
  generalChat.push({ sender: senderName, message, timestamp: Date.now() });
  if (generalChat.length > CHAT_HISTORY_SIZE) generalChat.shift();
  clientRegistry.forEach((ws, client) => {
    if (!client.lobbyId && ws.readyState === 1) ws.send(chatMsg);
  });
}

function broadcastOnlinePlayers() {
  const online = [];
  clientRegistry.forEach((ws, client) => {
    if (!client.lobbyId && ws.readyState === 1) online.push(client.name);
  });
  const msg = JSON.stringify({ type: 'onlinePlayers', players: online });
  clientRegistry.forEach((ws, client) => {
    if (!client.lobbyId && ws.readyState === 1) ws.send(msg);
  });
}

function broadcastAchievement(lobbyId, achievement) {
  const achMsg = JSON.stringify({ type: 'achievement', ...achievement });
  clientRegistry.forEach((ws, client) => {
    if (client.lobbyId === lobbyId && ws.readyState === 1) ws.send(achMsg);
  });
}

function broadcastSideBetWin(lobbyId, bettorName, targetName, amount, profit, refunded) {
  const winMsg = JSON.stringify({ type: 'sideBetWin', bettorName, targetName, amount, profit, refunded });
  clientRegistry.forEach((ws, client) => {
    if (client.lobbyId === lobbyId && ws.readyState === 1) ws.send(winMsg);
  });
}

function broadcastAllInSound(lobbyId) {
  const msg = JSON.stringify({ type: 'allInSound' });
  clientRegistry.forEach((ws, client) => {
    if (client.lobbyId === lobbyId && ws.readyState === 1) ws.send(msg);
  });
}

function setupLobbyCallbacks(lobbyId) {
  const lobby = lobbyManager.getLobby(lobbyId);
  if (!lobby) return;
  lobby.game.onStateChange = () => {
    broadcastGameState(lobbyId);
    timerUtils.ensureTurnTimer(lobbyId, lobbyManager, clientRegistry, broadcastGameState);
  };
  lobby.game._onTimerReset = () => {
    timerUtils.removeTurnTimer(lobbyId);
  };
}

function broadcastLobbyList() {
  const list = lobbyManager.getLobbyList();
  const msg = JSON.stringify({ type: 'lobbyList', lobbies: list });
  clientRegistry.forEach((ws, client) => {
    if (!client.lobbyId && ws.readyState === 1) ws.send(msg);
  });
}

const messageRouter = createMessageRouter({
  lobbyManager,
  clientRegistry,
  broadcastGameState,
  broadcastSystemMessage,
  broadcastChat,
  broadcastGeneralChat,
  broadcastOnlinePlayers,
  broadcastLobbyList,
  broadcastAchievement,
  broadcastSideBetWin,
  broadcastAllInSound,
  setupLobbyCallbacks,
  generalChat,
  timerUtils,
  MAX_NAME_LENGTH,
  CHAT_HISTORY_SIZE,
  broadcastDealerMessage,
  getDealerMessage,
  disconnectedSessions,
});

const scheduler = new BroadcastScheduler(lobbyManager, clientRegistry, {
  broadcastGameState,
  broadcastChat,
  broadcastSystemMessage,
  broadcastAchievement,
  broadcastSideBetWin,
  broadcastLobbyList,
  broadcastOnlinePlayers,
  broadcastDealerMessage,
}, timerUtils);

scheduler.start();

wss.on('connection', (ws) => {
  ws.isAlive = true;
  ws.on('pong', () => {
    ws.isAlive = true;
  });

  ws.on('message', (data) => {
    ws.isAlive = true;
    try {
      const msg = JSON.parse(data);
      messageRouter(msg, ws);
    } catch (err) {
      console.error('Non‑JSON message received:', data.toString().slice(0, 80));
    }
  });

  ws.on('close', () => {
    const client = clientRegistry.get(ws);
    if (!client) return;

    timerUtils.clearTimer(ws, clientRegistry);
    clientRegistry.remove(ws);

    if (client.superseded) {
      return;
    }

    const lobby = client.lobbyId ? lobbyManager.getLobby(client.lobbyId) : null;
    const playerObj = lobby?.game?.players?.find((p) => p.id === client.playerId);

    if (lobby && playerObj && !client.explicitLogout) {
      playerObj.disconnected = true;
      broadcastGameState(client.lobbyId);

      const prev = disconnectedSessions.get(client.playerId);
      if (prev?.timerId) clearTimeout(prev.timerId);

      const { lobbyId, playerId, reconnectToken } = client;
      const playerName = client.name || '一位玩家';
      const timerId = setTimeout(() => {
        disconnectedSessions.delete(playerId);
        const currentLobby = lobbyManager.getLobby(lobbyId);
        if (!currentLobby) return;
        const stillOnline = [...clientRegistry.entries()].some(
          ([sock, c]) => c.playerId === playerId && sock.readyState === 1
        );
        if (stillOnline) return;

        const leaveResult = lobbyManager.leaveLobby(lobbyId, playerId);
        broadcastGameState(lobbyId);
        const msg = getDealerMessage('playerLeft', { name: playerName });
        broadcastDealerMessage(lobbyId, msg);
        if (leaveResult?.adminChanged && leaveResult.newAdminName) {
          broadcastDealerMessage(lobbyId, `房主权限已自动移交给 ${leaveResult.newAdminName}。`);
        }
        broadcastLobbyList();
        broadcastOnlinePlayers();
      }, RECONNECT_GRACE_MS);

      disconnectedSessions.set(playerId, {
        playerId,
        reconnectToken,
        name: playerName,
        lobbyId,
        timerId,
      });

      timerUtils.ensureTurnTimer(lobbyId, lobbyManager, clientRegistry, broadcastGameState);
      return;
    }

    if (client.lobbyId) {
      const leaveResult = lobbyManager.leaveLobby(client.lobbyId, client.playerId);
      broadcastGameState(client.lobbyId);
      const msg = getDealerMessage('playerLeft', { name: client.name || '一位玩家' });
      broadcastDealerMessage(client.lobbyId, msg);
      if (leaveResult?.adminChanged && leaveResult.newAdminName) {
        broadcastDealerMessage(client.lobbyId, `房主权限已自动移交给 ${leaveResult.newAdminName}。`);
      }
      timerUtils.clearAllTimers(client.lobbyId, clientRegistry);
    }
    broadcastLobbyList();
    broadcastOnlinePlayers();
  });
});

const wsHeartbeatInterval = setInterval(() => {
  for (const ws of wss.clients) {
    if (ws.isAlive === false) {
      ws.terminate();
      continue;
    }
    ws.isAlive = false;
    try {
      ws.ping();
    } catch {
      ws.terminate();
    }
  }
}, WS_HEARTBEAT_INTERVAL_MS);

wss.on('close', () => {
  clearInterval(wsHeartbeatInterval);
});

server.listen(PORT, '0.0.0.0', () => {
  const wsProtocol = useHttps ? 'wss' : 'ws';
  const lanInfo = detectLanInfo({ port: PORT, protocol: httpProtocol });
  const hostingFrontend = fs.existsSync(frontendIndexPath);

  console.log('');
  console.log('======================================================');
  console.log('  精英德州扑克 · 局域网 6 人桌服务已启动');
  console.log('======================================================');
  console.log(`  本机访问:   ${httpProtocol}://localhost:${PORT}`);
  if (lanInfo.preferredIp) {
    console.log(`  推荐局域网: ${httpProtocol}://${lanInfo.preferredIp}:${PORT}`);
  } else {
    console.log('  推荐局域网: 未检测到局域网 IPv4（可在页面内切换“当前访问地址”）');
  }
  console.log(`  WebSocket:  ${wsProtocol}://0.0.0.0:${PORT}/ws`);
  console.log(`  静态托管:   ${hostingFrontend ? '已启用 (frontend/dist)' : '未启用（开发模式请使用 Vite 代理）'}`);

  if (lanInfo.candidates.length > 1) {
    console.log('  备用网卡:');
    for (const c of lanInfo.candidates.slice(1)) {
      console.log(`    - [${c.name}] ${c.url}`);
    }
  }
  console.log('======================================================');
  console.log('');
});