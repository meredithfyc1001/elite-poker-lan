import React, { useState, useEffect, useRef, useCallback } from 'react';
import { BrowserRouter, Routes, Route, useNavigate, useParams, useLocation, Navigate } from 'react-router-dom';
import GameTable from './GameTable.jsx';
import LobbyList from './LobbyList.jsx';
import { SuitSpade } from './components/icons.jsx';
import DialogModal from './components/DialogModal.jsx';
import { getWebSocketUrl } from './utils/network.js';

const PENDING_LOBBY_KEY = 'pokerPendingLobbyId';
const SESSION_STORAGE_KEY = 'pokerSession';
const LEGACY_NAME_KEY = 'pokerPlayerName';
const MAX_RECONNECT_ATTEMPTS = 3;
const RETRY_DELAYS_MS = [1000, 2000, 3000];

function loadSavedSession() {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.name === 'string' && parsed.name.trim()) {
        return {
          name: parsed.name.trim(),
          playerId: parsed.playerId || null,
          reconnectToken: parsed.reconnectToken || null,
        };
      }
    }
  } catch {
    // ignore malformed storage
  }
  const legacyName = (localStorage.getItem(LEGACY_NAME_KEY) || '').trim();
  if (legacyName) {
    return { name: legacyName, playerId: null, reconnectToken: null };
  }
  return null;
}

function saveSession(session) {
  if (!session?.name) return;
  localStorage.setItem(LEGACY_NAME_KEY, session.name);
  localStorage.setItem(
    SESSION_STORAGE_KEY,
    JSON.stringify({
      name: session.name,
      playerId: session.playerId || null,
      reconnectToken: session.reconnectToken || null,
    })
  );
}

function clearSavedSession() {
  localStorage.removeItem(SESSION_STORAGE_KEY);
  localStorage.removeItem(LEGACY_NAME_KEY);
}

function extractRoomIdFromLocation(location) {
  if (location.pathname.startsWith('/game/')) {
    const id = decodeURIComponent(location.pathname.slice('/game/'.length).split('/')[0] || '').trim();
    if (id) return id;
  }
  const params = new URLSearchParams(location.search);
  const queryRoom = (params.get('room') || '').trim();
  if (queryRoom) return queryRoom;
  return '';
}

function LoginPage({ onLogin, pendingRoomId, errorMessage, disconnectNotice, savedName, onReconnect }) {
  const nameInputRef = useRef(null);

  useEffect(() => {
    if (nameInputRef.current && savedName && !nameInputRef.current.value) {
      nameInputRef.current.value = savedName;
    }
    nameInputRef.current?.focus();
  }, [savedName]);

  const handleSubmit = () => {
    const name = nameInputRef.current?.value?.trim();
    if (name) onLogin(name);
  };

  return (
    <div className="min-h-[100dvh] flex items-center justify-center p-4" style={{ background: 'var(--bg-gradient)' }}>
      <div
        className="w-full max-w-md rounded-2xl shadow-2xl p-6 sm:p-8 animate-fadeIn"
        style={{
          background: 'var(--panel-bg)',
          border: '1px solid var(--panel-border)',
          backdropFilter: 'blur(14px)',
          WebkitBackdropFilter: 'blur(14px)',
        }}
      >
        <div className="flex flex-col items-center mb-6">
          <div
            className="w-16 h-16 rounded-2xl flex items-center justify-center mb-4"
            style={{
              background: 'linear-gradient(150deg, rgba(212,175,55,0.28), rgba(212,175,55,0.06))',
              border: '1px solid var(--accent-soft)',
              color: 'var(--accent)',
              boxShadow: '0 0 40px var(--accent-soft)',
            }}
          >
            <SuitSpade size={34} />
          </div>
          <h1
            className="text-2xl sm:text-3xl font-bold tracking-[0.14em]"
            style={{ fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}
          >
            精英德州扑克
          </h1>
          <p className="text-xs mt-2 tracking-[0.18em]" style={{ color: 'var(--text-muted)' }}>
            局域网 6 人桌 · 扫码即玩
          </p>
        </div>

        {pendingRoomId && (
          <div
            className="mb-4 px-3.5 py-2.5 rounded-xl text-xs flex items-center justify-between"
            style={{
              background: 'var(--accent-soft)',
              border: '1px solid var(--panel-border)',
              color: 'var(--text-primary)',
            }}
          >
            <span>受邀直达牌桌，输入昵称自动进房</span>
            <span className="font-mono font-bold ml-2 shrink-0" style={{ color: 'var(--accent)' }}>
              {pendingRoomId}
            </span>
          </div>
        )}

        {disconnectNotice && (
          <div
            data-testid="disconnect-alert"
            className="mb-4 px-3.5 py-3 rounded-xl text-xs bg-amber-500/15 border border-amber-400/45 text-amber-100 space-y-2.5"
          >
            <p className="leading-relaxed font-medium">{disconnectNotice}</p>
            {savedName && (
              <button
                type="button"
                data-testid="reconnect-btn"
                onClick={() => onReconnect(nameInputRef.current?.value?.trim() || savedName)}
                className="w-full py-2 rounded-lg text-xs font-bold transition-all hover:brightness-110 active:scale-[0.98]"
                style={{
                  background: 'rgba(251, 191, 36, 0.24)',
                  border: '1px solid rgba(251, 191, 36, 0.55)',
                  color: '#fef3c7',
                }}
              >
                重新连接（{savedName}）
              </button>
            )}
          </div>
        )}

        {errorMessage && errorMessage !== disconnectNotice && (
          <div className="mb-4 px-3.5 py-2 rounded-xl text-xs bg-red-500/15 border border-red-500/40 text-red-200">
            {errorMessage}
          </div>
        )}

        <input
          ref={nameInputRef}
          type="text"
          defaultValue={savedName || ''}
          placeholder="请输入玩家昵称（最多 15 字）"
          className="w-full px-4 py-3 rounded-xl outline-none mb-4 transition-colors focus:border-[var(--accent)]"
          style={{
            background: 'rgba(255,255,255,0.05)',
            color: 'var(--text-primary)',
            border: '1px solid var(--panel-border)',
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') handleSubmit();
          }}
          maxLength={15}
        />
        <button
          onClick={handleSubmit}
          className="w-full font-bold py-3 rounded-xl transition-all hover:brightness-110 active:scale-[0.98]"
          style={{
            background: 'var(--button-primary)',
            color: '#10131c',
            boxShadow: '0 6px 20px var(--accent-soft)',
          }}
        >
          {pendingRoomId ? '输入昵称并加入房间' : '进入大厅'}
        </button>
      </div>
    </div>
  );
}

function ProtectedRoute({
  isConnected,
  connectionStatus,
  reconnectAttempt,
  disconnectNotice,
  onManualReconnect,
  onBackToLogin,
  playerName,
  children,
}) {
  const location = useLocation();
  if ((connectionStatus === 'connecting' || connectionStatus === 'reconnecting') && playerName) {
    const isReconnecting = connectionStatus === 'reconnecting';
    return (
      <div
        data-testid="reconnect-overlay"
        className="min-h-[100dvh] flex items-center justify-center p-4"
        style={{ background: 'var(--bg-gradient)', color: 'var(--text-primary)' }}
      >
        <div
          className="w-full max-w-sm rounded-2xl p-6 text-center shadow-2xl space-y-4"
          style={{
            background: 'var(--panel-bg)',
            border: '1px solid var(--panel-border)',
          }}
        >
          <div className="flex justify-center">
            <div
              className="animate-spin rounded-full h-9 w-9 border-2 border-t-transparent"
              style={{ borderColor: 'var(--accent)', borderTopColor: 'transparent' }}
            />
          </div>
          <div className="space-y-1">
            <p className="text-sm font-bold tracking-wide">
              {isReconnecting
                ? `连接已断开，正在自动重连（第 ${reconnectAttempt}/${MAX_RECONNECT_ATTEMPTS} 次）...`
                : '正在连接牌桌服务...'}
            </p>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              {isReconnecting
                ? (disconnectNotice || '座位与筹码已为你短暂保留，请稍候')
                : '正在同步玩家身份与房间状态'}
            </p>
          </div>
          {isReconnecting && (
            <div className="flex items-center justify-center gap-2.5 pt-1">
              <button
                type="button"
                data-testid="manual-reconnect-btn"
                onClick={onManualReconnect}
                className="px-4 py-2 rounded-xl text-xs font-bold transition-all hover:brightness-110"
                style={{ background: 'var(--button-primary)', color: '#10131c' }}
              >
                立即重连
              </button>
              <button
                type="button"
                onClick={onBackToLogin}
                className="px-4 py-2 rounded-xl text-xs font-semibold transition-all hover:brightness-110"
                style={{
                  background: 'rgba(255,255,255,0.08)',
                  color: 'var(--text-primary)',
                  border: '1px solid var(--panel-border)',
                }}
              >
                返回登录页
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }
  if (!isConnected || !playerName) {
    const roomId = extractRoomIdFromLocation(location);
    if (roomId) {
      sessionStorage.setItem(PENDING_LOBBY_KEY, roomId);
      return <Navigate to={`/?room=${encodeURIComponent(roomId)}`} replace />;
    }
    return <Navigate to="/" replace />;
  }
  return children;
}

const THEMES = ['midnight', 'emerald', 'crimson', 'frost', 'neon', 'aurora'];

function AppRoutes({ ws, playerId, playerName, setPlayerId, setPlayerName, setWs, theme, onThemeChange }) {
  const navigate = useNavigate();
  const location = useLocation();
  const locationRef = useRef(location);
  locationRef.current = location;

  const initialSessionRef = useRef(loadSavedSession());
  const initialReconnectAttempted = useRef(false);
  const activeSocketRef = useRef(null);
  const intentionalCloseRef = useRef(false);
  const wasDroppedRef = useRef(false);
  const retryCountRef = useRef(0);
  const retryTimerRef = useRef(null);

  const [connectionStatus, setConnectionStatus] = useState(
    () => (initialSessionRef.current?.name ? 'connecting' : 'idle')
  );
  const [reconnectAttempt, setReconnectAttempt] = useState(0);
  const [disconnectNotice, setDisconnectNotice] = useState('');
  const [toastMsg, setToastMsg] = useState(null);
  const [toastTone, setToastTone] = useState('error');
  const [passwordPrompt, setPasswordPrompt] = useState(null);
  const toastTimerRef = useRef(null);

  const showToast = useCallback((msg, tone = 'error') => {
    setToastMsg(msg);
    setToastTone(tone);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMsg(null), 4000);
  }, []);

  const clearRetryTimer = useCallback(() => {
    if (retryTimerRef.current) {
      clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
  }, []);

  useEffect(() => () => {
    clearRetryTimer();
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
  }, [clearRetryTimer]);

  const routeRoomId = extractRoomIdFromLocation(location);
  useEffect(() => {
    if (routeRoomId) {
      sessionStorage.setItem(PENDING_LOBBY_KEY, routeRoomId);
    }
  }, [routeRoomId]);

  const pendingRoomId = routeRoomId || sessionStorage.getItem(PENDING_LOBBY_KEY) || '';

  const connectAndJoin = useCallback((name, options = {}) => {
    const { isRetry = false, forceFresh = false } = options;
    const trimmedName = (name || '').trim();
    if (!trimmedName) return;

    clearRetryTimer();

    if (activeSocketRef.current) {
      const prev = activeSocketRef.current;
      activeSocketRef.current = null;
      try {
        prev.close();
      } catch {
        // ignore
      }
    }

    intentionalCloseRef.current = false;
    if (!isRetry) {
      retryCountRef.current = 0;
      setReconnectAttempt(0);
      setConnectionStatus('connecting');
      setDisconnectNotice('');
    }

    const saved = loadSavedSession();
    const canReuseSession = !forceFresh && saved && saved.name === trimmedName && saved.playerId && saved.reconnectToken;

    const socket = new WebSocket(getWebSocketUrl());
    activeSocketRef.current = socket;

    socket.onopen = () => {
      if (activeSocketRef.current !== socket) return;
      const payload = { type: 'join', name: trimmedName };
      if (canReuseSession) {
        payload.playerId = saved.playerId;
        payload.reconnectToken = saved.reconnectToken;
      }
      socket.send(JSON.stringify(payload));
    };

    socket.onmessage = (event) => {
      if (activeSocketRef.current !== socket) return;
      let data;
      try {
        data = JSON.parse(event.data);
      } catch {
        return;
      }
      if (data.type === 'joined') {
        setPlayerId(data.playerId);
        saveSession({
          name: trimmedName,
          playerId: data.playerId,
          reconnectToken: data.reconnectToken || (canReuseSession ? saved.reconnectToken : null),
        });
        retryCountRef.current = 0;
        setReconnectAttempt(0);
        setConnectionStatus('connected');
        setDisconnectNotice('');

        if (data.resumedLobbyId) {
          sessionStorage.removeItem(PENDING_LOBBY_KEY);
          if (wasDroppedRef.current) {
            showToast('已重新连接并恢复原座位', 'success');
          }
          wasDroppedRef.current = false;
          const targetPath = `/game/${data.resumedLobbyId}`;
          if (locationRef.current.pathname !== targetPath) {
            navigate(targetPath, { replace: true });
          }
          return;
        }

        if (wasDroppedRef.current) {
          showToast('已重新连接服务器', 'success');
          wasDroppedRef.current = false;
        }

        const targetLobbyId =
          extractRoomIdFromLocation(locationRef.current) || sessionStorage.getItem(PENDING_LOBBY_KEY);
        if (targetLobbyId) {
          socket.send(JSON.stringify({ type: 'joinLobby', lobbyId: targetLobbyId }));
        } else if (locationRef.current.pathname === '/' || locationRef.current.pathname === '') {
          navigate('/lobby', { replace: true });
        }
      }
    };

    socket.onclose = (event) => {
      if (activeSocketRef.current !== socket) return;
      activeSocketRef.current = null;
      setWs(null);
      setPlayerId(null);

      if (intentionalCloseRef.current) {
        intentionalCloseRef.current = false;
        setConnectionStatus('idle');
        return;
      }

      if (event?.code === 4000) {
        const msg = '你的账号已在其他标签页或设备重连，当前连接已断开。';
        setConnectionStatus('disconnected');
        setDisconnectNotice(msg);
        showToast(msg, 'error');
        return;
      }

      wasDroppedRef.current = true;
      const currentRoom = extractRoomIdFromLocation(locationRef.current);
      if (currentRoom) {
        sessionStorage.setItem(PENDING_LOBBY_KEY, currentRoom);
      }

      if (retryCountRef.current < MAX_RECONNECT_ATTEMPTS) {
        const nextAttempt = retryCountRef.current + 1;
        retryCountRef.current = nextAttempt;
        const delayMs = RETRY_DELAYS_MS[nextAttempt - 1] || 3000;
        setReconnectAttempt(nextAttempt);
        setConnectionStatus('reconnecting');
        setDisconnectNotice(`与服务器连接中断，正在自动重连（第 ${nextAttempt}/${MAX_RECONNECT_ATTEMPTS} 次）...`);
        retryTimerRef.current = setTimeout(() => {
          connectAndJoin(trimmedName, { isRetry: true });
        }, delayMs);
      } else {
        const msg = '与服务器连接已断开，自动重连失败。请检查局域网连接后点击“重新连接”。';
        setConnectionStatus('disconnected');
        setDisconnectNotice(msg);
        showToast(msg, 'error');
      }
    };

    socket.onerror = () => {
      if (activeSocketRef.current !== socket) return;
      if (retryCountRef.current === 0 && !wasDroppedRef.current) {
        showToast('连接服务器失败，请确认与主机在同一局域网且服务已启动', 'error');
      }
    };

    setWs(socket);
  }, [clearRetryTimer, navigate, setPlayerId, setWs, showToast]);

  const disconnect = useCallback(() => {
    clearRetryTimer();
    intentionalCloseRef.current = true;
    wasDroppedRef.current = false;
    retryCountRef.current = 0;
    const sock = activeSocketRef.current || ws;
    if (sock) {
      if (sock.readyState === WebSocket.OPEN) {
        try {
          sock.send(JSON.stringify({ type: 'logout' }));
        } catch {
          // ignore
        }
      }
      activeSocketRef.current = null;
      try {
        sock.close();
      } catch {
        // ignore
      }
    }
    setWs(null);
    setPlayerId(null);
    setPlayerName('');
    clearSavedSession();
    sessionStorage.removeItem(PENDING_LOBBY_KEY);
    setConnectionStatus('idle');
    setReconnectAttempt(0);
    setDisconnectNotice('');
  }, [clearRetryTimer, ws, setWs, setPlayerId, setPlayerName]);

  useEffect(() => {
    if (!ws && !playerId && !initialReconnectAttempted.current) {
      const saved = initialSessionRef.current;
      if (saved?.name) {
        initialReconnectAttempted.current = true;
        setPlayerName(saved.name);
        connectAndJoin(saved.name);
      }
    }
  }, [ws, playerId, connectAndJoin, setPlayerName]);

  const handleLogin = useCallback((name) => {
    const trimmed = (name || '').trim();
    if (!trimmed) return;
    const saved = loadSavedSession();
    const isSamePlayer = saved && saved.name === trimmed;
    setPlayerName(trimmed);
    connectAndJoin(trimmed, { forceFresh: !isSamePlayer });
  }, [connectAndJoin, setPlayerName]);

  const handleManualReconnect = useCallback((overrideName) => {
    const targetName = (typeof overrideName === 'string' && overrideName.trim())
      || playerName
      || loadSavedSession()?.name
      || '';
    if (!targetName) return;
    setPlayerName(targetName);
    connectAndJoin(targetName, { isRetry: false, forceFresh: false });
  }, [connectAndJoin, playerName, setPlayerName]);

  const handleBackToLoginFromReconnect = useCallback(() => {
    clearRetryTimer();
    intentionalCloseRef.current = true;
    if (activeSocketRef.current) {
      const sock = activeSocketRef.current;
      activeSocketRef.current = null;
      try {
        sock.close();
      } catch {
        // ignore
      }
    }
    setWs(null);
    setPlayerId(null);
    setConnectionStatus('disconnected');
    setDisconnectNotice('连接已断开，可点击下方按钮重新连接或更换昵称。');
    navigate('/', { replace: true });
  }, [clearRetryTimer, navigate, setPlayerId, setWs]);

  const handleCreateLobby = useCallback((settings) => {
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'createLobby', settings }));
    }
  }, [ws]);

  const handleJoinLobby = useCallback((lobbyId, password = '') => {
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'joinLobby', lobbyId, password }));
    }
  }, [ws]);

  const handleReturnToLobby = useCallback(() => {
    sessionStorage.removeItem(PENDING_LOBBY_KEY);
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'returnToLobby' }));
    }
    navigate('/lobby');
  }, [ws, navigate]);

  const handleLeaveLobby = useCallback(() => {
    sessionStorage.removeItem(PENDING_LOBBY_KEY);
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'leaveLobby' }));
    }
    navigate('/lobby');
  }, [ws, navigate]);

  const handleLogout = useCallback(() => {
    disconnect();
    navigate('/');
  }, [disconnect, navigate]);

  const onMessage = useCallback((event) => {
    let data;
    try {
      data = JSON.parse(event.data);
    } catch {
      return;
    }
    if (data.type === 'lobbyCreated' || data.type === 'joinedLobby') {
      sessionStorage.removeItem(PENDING_LOBBY_KEY);
      const targetPath = `/game/${data.lobbyId}`;
      if (locationRef.current.pathname !== targetPath) {
        navigate(targetPath, { replace: true });
      }
    } else if (data.type === 'kicked') {
      sessionStorage.removeItem(PENDING_LOBBY_KEY);
      showToast(data.message || '你已被房主移出该牌桌', 'error');
      navigate('/lobby', { replace: true });
    } else if (data.type === 'leftLobby') {
      sessionStorage.removeItem(PENDING_LOBBY_KEY);
      navigate('/lobby', { replace: true });
    } else if (data.type === 'error') {
      if (connectionStatus === 'connecting') setConnectionStatus('idle');
      if (data.code === 'INVALID_PASSWORD' && data.lobbyId && ws && ws.readyState === WebSocket.OPEN) {
        setPasswordPrompt({
          lobbyId: data.lobbyId,
          message: data.message || '该房间设有密码，请输入房间密码：',
        });
        return;
      }
      if (data.code === 'LOBBY_NOT_FOUND') {
        sessionStorage.removeItem(PENDING_LOBBY_KEY);
        showToast(data.message || '房间不存在或已解散');
        if (playerId) navigate('/lobby', { replace: true });
        return;
      }
      showToast(data.message || '操作失败');
    } else if (data.type === 'waitlisted') {
      sessionStorage.removeItem(PENDING_LOBBY_KEY);
      showToast('房间已满，已为你加入候补队列。');
    }
  }, [navigate, ws, playerId, showToast, connectionStatus]);

  useEffect(() => {
    if (!ws) return;
    ws.addEventListener('message', onMessage);
    return () => ws.removeEventListener('message', onMessage);
  }, [ws, onMessage]);

  const isConnected = Boolean(ws && ws.readyState === WebSocket.OPEN && playerId);
  const savedName = playerName || loadSavedSession()?.name || '';

  return (
    <>
      {toastMsg && (
        <div
          data-testid="app-toast"
          className="fixed top-4 left-1/2 -translate-x-1/2 z-[200] px-5 py-2.5 rounded-full text-xs sm:text-sm font-semibold shadow-2xl animate-fadeIn max-w-[90vw] text-center"
          style={{
            background: toastTone === 'success' ? 'rgba(5, 150, 105, 0.94)' : 'rgba(185, 28, 28, 0.94)',
            color: '#fff',
            border: '1px solid rgba(255,255,255,0.2)',
          }}
        >
          {toastMsg}
        </div>
      )}
      <DialogModal
        isOpen={Boolean(passwordPrompt)}
        mode="prompt"
        inputType="password"
        title="请输入房间密码"
        message={passwordPrompt ? `${passwordPrompt.message}（房号：${passwordPrompt.lobbyId}）` : ''}
        placeholder="请输入房间密码"
        confirmText="确认加入"
        onConfirm={(pw) => {
          if (passwordPrompt?.lobbyId && ws && ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'joinLobby', lobbyId: passwordPrompt.lobbyId, password: pw }));
          }
          setPasswordPrompt(null);
        }}
        onCancel={() => {
          setPasswordPrompt(null);
          sessionStorage.removeItem(PENDING_LOBBY_KEY);
          if (playerId) navigate('/lobby', { replace: true });
        }}
      />
      <Routes>
        <Route
          path="/"
          element={
            <LoginPage
              onLogin={handleLogin}
              pendingRoomId={pendingRoomId}
              errorMessage={toastMsg}
              disconnectNotice={disconnectNotice}
              savedName={savedName}
              onReconnect={handleManualReconnect}
            />
          }
        />
        <Route
          path="/lobby"
          element={
            <ProtectedRoute
              isConnected={isConnected}
              connectionStatus={connectionStatus}
              reconnectAttempt={reconnectAttempt}
              disconnectNotice={disconnectNotice}
              onManualReconnect={handleManualReconnect}
              onBackToLogin={handleBackToLoginFromReconnect}
              playerName={playerName}
            >
              <LobbyList
                ws={ws}
                playerName={playerName}
                onCreateLobby={handleCreateLobby}
                onJoinLobby={handleJoinLobby}
                onLogout={handleLogout}
              />
            </ProtectedRoute>
          }
        />
        <Route
          path="/game/:lobbyId"
          element={
            <ProtectedRoute
              isConnected={isConnected}
              connectionStatus={connectionStatus}
              reconnectAttempt={reconnectAttempt}
              disconnectNotice={disconnectNotice}
              onManualReconnect={handleManualReconnect}
              onBackToLogin={handleBackToLoginFromReconnect}
              playerName={playerName}
            >
              <GamePage
                ws={ws}
                playerId={playerId}
                playerName={playerName}
                theme={theme}
                onThemeChange={onThemeChange}
                handleReturnToLobby={handleReturnToLobby}
                handleLeaveLobby={handleLeaveLobby}
                handleLogout={handleLogout}
              />
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}

function GamePage({ ws, playerId, playerName, theme, onThemeChange, handleReturnToLobby, handleLeaveLobby, handleLogout }) {
  const { lobbyId } = useParams();
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    if (!ws) return;
    const checkAdmin = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === 'gameState' && data.state) {
          setIsAdmin(data.state.adminId === playerId);
        } else if ((data.type === 'joinedLobby' || data.type === 'lobbyCreated') && typeof data.isAdmin === 'boolean') {
          setIsAdmin(data.isAdmin);
        }
      } catch {
        // ignore
      }
    };
    ws.addEventListener('message', checkAdmin);
    return () => ws.removeEventListener('message', checkAdmin);
  }, [ws, playerId]);

  if (!ws || !playerId) {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center" style={{ background: 'var(--bg-gradient)', color: 'var(--text-muted)' }}>
        <div className="flex flex-col items-center gap-3">
          <div className="animate-spin rounded-full h-8 w-8 border-2 border-t-transparent" style={{ borderColor: 'var(--accent)', borderTopColor: 'transparent' }} />
          <span className="text-sm tracking-widest">正在加载牌桌...</span>
        </div>
      </div>
    );
  }

  return (
    <GameTable
      ws={ws}
      playerId={playerId}
      lobbyId={lobbyId}
      isAdmin={isAdmin}
      theme={theme}
      onThemeChange={onThemeChange}
      onReturnToLobby={handleReturnToLobby}
      onLeaveLobby={handleLeaveLobby}
    />
  );
}

export default function App() {
  const [playerId, setPlayerId] = useState(null);
  const [playerName, setPlayerName] = useState(() => loadSavedSession()?.name || '');
  const [ws, setWs] = useState(null);
  const [theme, setTheme] = useState(() => {
    const saved = localStorage.getItem('pokerTheme');
    return THEMES.includes(saved) ? saved : 'midnight';
  });

  const onThemeChange = useCallback((t) => {
    setTheme(t);
    localStorage.setItem('pokerTheme', t);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.className = root.className.replace(/theme-\w+/g, '').trim();
    root.classList.add(`theme-${theme}`);
  }, [theme]);

  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <AppRoutes
        ws={ws}
        playerId={playerId}
        playerName={playerName}
        setPlayerId={setPlayerId}
        setPlayerName={setPlayerName}
        setWs={setWs}
        theme={theme}
        onThemeChange={onThemeChange}
      />
    </BrowserRouter>
  );
}