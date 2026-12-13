import React, { useState, useEffect, useRef, useCallback } from 'react';
import { BrowserRouter, Routes, Route, useNavigate, useParams, useLocation, Navigate } from 'react-router-dom';
import GameTable from './GameTable.jsx';
import LobbyList from './LobbyList.jsx';
import { SuitSpade } from './components/icons.jsx';
import { getWebSocketUrl } from './utils/network.js';

const PENDING_LOBBY_KEY = 'pokerPendingLobbyId';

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

function LoginPage({ onLogin, pendingRoomId, errorMessage }) {
  const nameInputRef = useRef(null);

  useEffect(() => {
    nameInputRef.current?.focus();
  }, []);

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

        {errorMessage && (
          <div className="mb-4 px-3.5 py-2 rounded-xl text-xs bg-red-500/15 border border-red-500/40 text-red-200">
            {errorMessage}
          </div>
        )}

        <input
          ref={nameInputRef}
          type="text"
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

function ProtectedRoute({ isConnected, isConnecting, playerName, children }) {
  const location = useLocation();
  if (isConnecting && playerName) {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center" style={{ background: 'var(--bg-gradient)', color: 'var(--text-muted)' }}>
        <div className="flex flex-col items-center gap-3">
          <div className="animate-spin rounded-full h-8 w-8 border-2 border-t-transparent" style={{ borderColor: 'var(--accent)', borderTopColor: 'transparent' }} />
          <span className="text-sm tracking-widest">正在连接牌桌服务...</span>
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
  const reconnectAttempted = useRef(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [toastMsg, setToastMsg] = useState(null);
  const toastTimerRef = useRef(null);

  const showToast = useCallback((msg) => {
    setToastMsg(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMsg(null), 3500);
  }, []);

  const routeRoomId = extractRoomIdFromLocation(location);
  useEffect(() => {
    if (routeRoomId) {
      sessionStorage.setItem(PENDING_LOBBY_KEY, routeRoomId);
    }
  }, [routeRoomId]);

  const pendingRoomId = routeRoomId || sessionStorage.getItem(PENDING_LOBBY_KEY) || '';

  const connectAndJoin = useCallback((name) => {
    setIsConnecting(true);
    const socket = new WebSocket(getWebSocketUrl());
    socket.onopen = () => {
      socket.send(JSON.stringify({ type: 'join', name }));
    };
    socket.onmessage = (event) => {
      const data = JSON.parse(event.data);
      if (data.type === 'joined') {
        setPlayerId(data.playerId);
        localStorage.setItem('pokerPlayerName', name);
        setIsConnecting(false);

        const targetLobbyId = extractRoomIdFromLocation(location) || sessionStorage.getItem(PENDING_LOBBY_KEY);
        if (targetLobbyId) {
          socket.send(JSON.stringify({ type: 'joinLobby', lobbyId: targetLobbyId }));
        } else {
          navigate('/lobby', { replace: true });
        }
      }
    };
    socket.onclose = () => {
      setWs(null);
      setPlayerId(null);
      setIsConnecting(false);
    };
    socket.onerror = () => {
      showToast('连接服务器失败，请确认与主机在同一局域网且服务已启动');
      setIsConnecting(false);
    };
    setWs(socket);
  }, [navigate, setPlayerId, setWs, location, showToast]);

  const disconnect = useCallback(() => {
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.close();
    }
    setWs(null);
    setPlayerId(null);
    setPlayerName('');
    localStorage.removeItem('pokerPlayerName');
    sessionStorage.removeItem(PENDING_LOBBY_KEY);
    setIsConnecting(false);
  }, [ws, setWs, setPlayerId, setPlayerName]);

  useEffect(() => {
    if (!ws && !playerId && !reconnectAttempted.current) {
      const savedName = localStorage.getItem('pokerPlayerName');
      if (savedName) {
        reconnectAttempted.current = true;
        setPlayerName(savedName);
        connectAndJoin(savedName);
      }
    }
  }, [ws, playerId, connectAndJoin, setPlayerName]);

  const handleLogin = useCallback((name) => {
    if (!name || name.trim() === '') return;
    setPlayerName(name.trim());
    connectAndJoin(name.trim());
  }, [connectAndJoin, setPlayerName]);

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
    const data = JSON.parse(event.data);
    if (data.type === 'lobbyCreated' || data.type === 'joinedLobby') {
      sessionStorage.removeItem(PENDING_LOBBY_KEY);
      navigate(`/game/${data.lobbyId}`, { replace: true });
    } else if (data.type === 'leftLobby') {
      sessionStorage.removeItem(PENDING_LOBBY_KEY);
      navigate('/lobby');
    } else if (data.type === 'error') {
      setIsConnecting(false);
      if (data.code === 'INVALID_PASSWORD' && data.lobbyId && ws && ws.readyState === WebSocket.OPEN) {
        const pw = window.prompt('该房间设有密码，请输入房间密码：');
        if (pw !== null) {
          ws.send(JSON.stringify({ type: 'joinLobby', lobbyId: data.lobbyId, password: pw }));
        } else {
          sessionStorage.removeItem(PENDING_LOBBY_KEY);
          navigate('/lobby');
        }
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
  }, [navigate, ws, playerId, showToast]);

  useEffect(() => {
    if (!ws) return;
    ws.addEventListener('message', onMessage);
    return () => ws.removeEventListener('message', onMessage);
  }, [ws, onMessage]);

  const isConnected = ws && ws.readyState === WebSocket.OPEN && playerId;

  return (
    <>
      {toastMsg && (
        <div
          className="fixed top-4 left-1/2 -translate-x-1/2 z-[200] px-5 py-2.5 rounded-full text-xs sm:text-sm font-semibold shadow-2xl animate-fadeIn max-w-[90vw] text-center"
          style={{
            background: 'rgba(185, 28, 28, 0.94)',
            color: '#fff',
            border: '1px solid rgba(255,255,255,0.2)',
          }}
        >
          {toastMsg}
        </div>
      )}
      <Routes>
        <Route path="/" element={<LoginPage onLogin={handleLogin} pendingRoomId={pendingRoomId} errorMessage={toastMsg} />} />
        <Route path="/lobby" element={
          <ProtectedRoute isConnected={isConnected} isConnecting={isConnecting} playerName={playerName}>
            <LobbyList
              ws={ws}
              playerName={playerName}
              onCreateLobby={handleCreateLobby}
              onJoinLobby={handleJoinLobby}
              onLogout={handleLogout}
            />
          </ProtectedRoute>
        } />
        <Route path="/game/:lobbyId" element={
          <ProtectedRoute isConnected={isConnected} isConnecting={isConnecting} playerName={playerName}>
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
        } />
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
      const data = JSON.parse(event.data);
      if (data.type === 'gameState' && data.state?.adminId === playerId) {
        setIsAdmin(true);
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
  const [playerName, setPlayerName] = useState('');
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