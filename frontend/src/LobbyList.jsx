import React, { useState, useEffect, useRef } from 'react';
import CreateLobbyModal from './CreateLobbyModal.jsx';
import QrInviteModal from './components/QrInviteModal.jsx';
import DialogModal from './components/DialogModal.jsx';
import HandRankingsModal from './components/HandRankingsModal.jsx';
import {
  IconUsers,
  IconCards,
  IconCoins,
  IconLock,
  IconCrown,
  IconPlus,
  IconLogout,
  IconQrCode,
  IconBook,
  IconGraduation,
  SuitSpade,
} from './components/icons.jsx';
import { formatChips, translateRoundName, translateModeName } from './utils/i18n.js';
import {
  loadSavedBeginnerPreference,
  saveBeginnerPreference,
} from './utils/beginnerGuide.js';

export default function LobbyList({ ws, playerName, onCreateLobby, onJoinLobby, onLogout }) {
  const [lobbies, setLobbies] = useState([]);
  const [onlinePlayers, setOnlinePlayers] = useState([]);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);
  const [showRulesModal, setShowRulesModal] = useState(false);
  const [beginnerPrefOn, setBeginnerPrefOn] = useState(
    () => loadSavedBeginnerPreference() === 'on'
  );
  const [passwordTarget, setPasswordTarget] = useState(null);
  const [roomCodeInput, setRoomCodeInput] = useState('');
  const [chatMessages, setChatMessages] = useState([]);
  const [chatInput, setChatInput] = useState('');
  const chatContainerRef = useRef(null);

  useEffect(() => {
    if (!ws) return;

    const handleMessages = (event) => {
      let data;
      try {
        data = JSON.parse(event.data);
      } catch {
        return;
      }
      if (data.type === 'lobbyList') {
        setLobbies(data.lobbies || []);
      } else if (data.type === 'onlinePlayers') {
        setOnlinePlayers(data.players || []);
      } else if (data.type === 'chat' && data.sender !== 'SYSTEM') {
        setChatMessages(prev => [...prev, { sender: data.sender, text: data.message, isSystem: false }]);
        setTimeout(() => {
          chatContainerRef.current?.scrollTo(0, chatContainerRef.current.scrollHeight);
        }, 10);
      } else if (data.type === 'generalChatHistory') {
        setChatMessages((data.messages || []).map(m => ({ ...m, isSystem: false })));
      }
    };

    const requestLobbyList = () => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'listLobbies' }));
      }
    };

    ws.addEventListener('message', handleMessages);

    if (ws.readyState === WebSocket.OPEN) {
      requestLobbyList();
    } else {
      ws.addEventListener('open', requestLobbyList, { once: true });
    }

    return () => {
      ws.removeEventListener('message', handleMessages);
      ws.removeEventListener('open', requestLobbyList);
    };
  }, [ws]);

  const handleToggleBeginnerPref = () => {
    setBeginnerPrefOn((prev) => {
      const next = !prev;
      saveBeginnerPreference(next);
      return next;
    });
  };

  const handleCreate = (settings) => {
    if (settings?.beginnerMode) {
      saveBeginnerPreference(true);
      setBeginnerPrefOn(true);
    }
    onCreateLobby(settings);
    setShowCreateModal(false);
  };

  const handleJoin = (lobby) => {
    if (lobby.hasPassword) {
      setPasswordTarget(lobby);
    } else {
      onJoinLobby(lobby.id);
    }
  };

  const handleQuickJoinByCode = (e) => {
    e?.preventDefault();
    const code = roomCodeInput.trim().toUpperCase();
    if (!code) return;
    const existing = lobbies.find((l) => l.id.toUpperCase() === code);
    if (existing?.hasPassword) {
      setPasswordTarget(existing);
    } else {
      onJoinLobby(code);
    }
    setRoomCodeInput('');
  };

  const handleSendChat = () => {
    if (chatInput.trim() && ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'lobbyChat', message: chatInput.trim() }));
      setChatInput('');
    }
  };

  return (
    <div className="min-h-[100dvh] p-3 sm:p-6 overflow-x-hidden" style={{ background: 'var(--bg-gradient)' }}>
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="flex flex-wrap justify-between items-center gap-3 mb-5 sm:mb-6">
          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center shadow-lg shrink-0"
              style={{
                background: 'linear-gradient(150deg, rgba(212,175,55,0.25), rgba(212,175,55,0.05))',
                border: '1px solid var(--accent-soft)',
                color: 'var(--accent)',
              }}
            >
              <SuitSpade size={22} />
            </div>
            <div>
              <h1
                className="text-xl sm:text-2xl font-bold tracking-wide"
                style={{ fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}
              >
                精英德州扑克
              </h1>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>局域网牌桌大厅</p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 items-center w-full sm:w-auto justify-end">
            <span
              className="text-xs sm:text-sm px-3 py-2 rounded-lg truncate max-w-[140px]"
              style={{ color: 'var(--text-muted)', background: 'var(--panel-bg)', border: '1px solid var(--panel-border)' }}
              title={playerName}
            >
              <span style={{ color: 'var(--text-primary)' }} className="font-semibold">{playerName}</span>
            </span>
            <button
              type="button"
              data-testid="lobby-rules-btn"
              onClick={() => setShowRulesModal(true)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all hover:brightness-125 whitespace-nowrap"
              style={{
                background: 'rgba(255,255,255,0.06)',
                color: 'var(--text-primary)',
                border: '1px solid var(--panel-border)',
              }}
            >
              <IconBook size={15} /> 新手规则
            </button>
            <button
              type="button"
              data-testid="lobby-beginner-toggle"
              onClick={handleToggleBeginnerPref}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all hover:brightness-125 whitespace-nowrap"
              title="开局前可开启新手引导，牌局中随时关闭"
              style={{
                background: beginnerPrefOn ? 'var(--accent-soft)' : 'rgba(255,255,255,0.05)',
                color: beginnerPrefOn ? 'var(--accent)' : 'var(--text-muted)',
                border: `1px solid ${beginnerPrefOn ? 'var(--accent)' : 'var(--panel-border)'}`,
              }}
            >
              <IconGraduation size={15} /> 新手引导：{beginnerPrefOn ? '开' : '关'}
            </button>
            <button
              onClick={() => setShowQrModal(true)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all hover:brightness-125 whitespace-nowrap"
              style={{
                background: 'var(--accent-soft)',
                color: 'var(--accent)',
                border: '1px solid var(--panel-border)',
              }}
            >
              <IconQrCode size={15} /> 扫码加入
            </button>
            <button
              onClick={() => setShowCreateModal(true)}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all hover:brightness-110 whitespace-nowrap"
              style={{
                background: 'var(--button-primary)',
                color: '#10131c',
                boxShadow: '0 4px 14px var(--accent-soft)',
              }}
            >
              <IconPlus size={15} /> 创建房间
            </button>
            <button
              onClick={onLogout}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs sm:text-sm font-medium transition-all hover:brightness-125 whitespace-nowrap"
              style={{
                background: 'rgba(220, 70, 70, 0.12)',
                color: '#e07a7a',
                border: '1px solid rgba(220, 70, 70, 0.35)',
              }}
            >
              <IconLogout size={15} /> 退出
            </button>
          </div>
        </div>

        {/* Quick join by 6-char room code */}
        <form
          onSubmit={handleQuickJoinByCode}
          data-testid="room-code-join-form"
          className="mb-5 sm:mb-6 rounded-xl px-3.5 py-2.5 flex flex-wrap sm:flex-nowrap items-center gap-2.5 shadow-lg"
          style={{
            background: 'var(--panel-bg)',
            border: '1px solid var(--panel-border)',
          }}
        >
          <span className="text-xs sm:text-sm font-semibold whitespace-nowrap" style={{ color: 'var(--accent)' }}>
            房号直达
          </span>
          <input
            type="text"
            data-testid="room-code-input"
            value={roomCodeInput}
            onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))}
            placeholder="输入 6 位房号（例如 AB12CD）"
            maxLength={6}
            className="flex-1 min-w-[150px] rounded-lg px-3 py-1.5 text-xs sm:text-sm font-mono tracking-widest uppercase outline-none transition-colors focus:border-[var(--accent)]"
            style={{
              background: 'rgba(255,255,255,0.05)',
              border: '1px solid var(--panel-border)',
              color: 'var(--text-primary)',
            }}
          />
          <button
            type="submit"
            data-testid="room-code-join-btn"
            disabled={roomCodeInput.trim().length < 4}
            className="px-4 py-1.5 rounded-lg text-xs sm:text-sm font-bold transition-all hover:brightness-110 active:scale-[0.98] whitespace-nowrap disabled:opacity-45 disabled:cursor-not-allowed"
            style={{
              background: 'var(--button-primary)',
              color: '#10131c',
            }}
          >
            加入房间
          </button>
        </form>

        {/* Table cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-6 sm:mb-8">
          {lobbies.map(lobby => (
            <div
              key={lobby.id}
              className="rounded-xl p-4 sm:p-5 transition-all duration-200 cursor-pointer hover:-translate-y-0.5"
              style={{
                background: 'var(--panel-bg)',
                border: '1px solid var(--panel-border)',
                boxShadow: '0 8px 24px rgba(0,0,0,0.35)',
              }}
              onClick={() => handleJoin(lobby)}
            >
              <div className="flex justify-between items-start gap-2 mb-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="text-base sm:text-lg font-bold truncate" style={{ color: 'var(--text-primary)' }}>
                      {lobby.name}
                    </h3>
                    <span
                      className="text-[10px] font-mono px-1.5 py-0.5 rounded shrink-0"
                      style={{ background: 'rgba(255,255,255,0.06)', color: 'var(--text-muted)' }}
                    >
                      {lobby.id}
                    </span>
                  </div>
                  {lobby.description && (
                    <p className="text-xs mt-0.5 truncate" style={{ color: 'var(--text-muted)' }}>{lobby.description}</p>
                  )}
                </div>
                {lobby.hasPassword && (
                  <span title="需要密码" className="shrink-0" style={{ color: 'var(--accent)' }}>
                    <IconLock size={16} />
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs mb-3" style={{ color: 'var(--text-muted)' }}>
                <div className="flex items-center gap-1.5 whitespace-nowrap">
                  <IconUsers size={13} />
                  <span>人数：</span>
                  <span style={{ color: 'var(--text-primary)' }} className="font-semibold">{lobby.playerCount}/{lobby.maxPlayers}</span>
                </div>
                <div className="flex items-center gap-1.5 whitespace-nowrap">
                  <IconCards size={13} />
                  <span>在座：</span>
                  <span style={{ color: 'var(--text-primary)' }} className="font-semibold">{lobby.activePlayerCount}</span>
                </div>
                <div className="flex items-center gap-1.5 whitespace-nowrap">
                  <IconCoins size={13} />
                  <span>盲注：</span>
                  <span style={{ color: 'var(--text-primary)' }} className="font-semibold">{lobby.smallBlind}/{lobby.bigBlind}</span>
                </div>
                <div className="flex items-center gap-1.5 whitespace-nowrap">
                  <IconCoins size={13} />
                  <span>筹码：</span>
                  <span style={{ color: 'var(--text-primary)' }} className="font-semibold">{formatChips(lobby.startingChips)}</span>
                </div>
                {lobby.handInProgress && (
                  <div className="col-span-2 flex justify-between mt-1 px-2.5 py-1 rounded-md" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}>
                    <span>底池：{formatChips(lobby.totalPot)}</span>
                    <span className="font-semibold">{translateRoundName(lobby.currentRound)}</span>
                  </div>
                )}
              </div>

              <div className="flex justify-between items-center text-xs mb-2" style={{ color: 'var(--text-muted)' }}>
                <span>{lobby.waitingCount > 0 ? <span style={{ color: 'var(--accent)' }}>候补：{lobby.waitingCount}</span> : '点击进入牌桌'}</span>
                <div className="flex items-center gap-1.5 shrink-0">
                  {lobby.beginnerMode && (
                    <span
                      data-testid="lobby-beginner-badge"
                      className="text-[10px] font-semibold px-2 py-0.5 rounded-full whitespace-nowrap"
                      style={{
                        background: 'rgba(34, 197, 94, 0.16)',
                        color: '#86efac',
                        border: '1px solid rgba(74, 222, 128, 0.35)',
                      }}
                    >
                      新手友好
                    </span>
                  )}
                  <span
                    className="text-[11px] px-2 py-0.5 rounded-full whitespace-nowrap"
                    style={{ background: 'var(--accent-soft)', color: 'var(--accent)', border: '1px solid var(--panel-border)' }}
                  >
                    {translateModeName(lobby.mode)}
                  </span>
                </div>
              </div>

              {lobby.topScore && lobby.topScore.name && (
                <div className="text-xs flex items-center gap-1.5 pt-2" style={{ borderTop: '1px solid var(--panel-border)', color: 'var(--accent)' }}>
                  <IconCrown size={13} />
                  <span className="truncate">领跑：{lobby.topScore.name}（{lobby.topScore.score} 分）</span>
                </div>
              )}
            </div>
          ))}
          {lobbies.length === 0 && (
            <div
              className="col-span-full text-center py-12 rounded-xl"
              style={{ color: 'var(--text-muted)', background: 'var(--panel-bg)', border: '1px solid var(--panel-border)' }}
            >
              当前暂无牌桌，点击右上角「创建房间」立即开局！
            </div>
          )}
        </div>

        {/* Chat & players */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
          <div className="lg:col-span-2 rounded-xl p-4" style={{ background: 'var(--panel-bg)', border: '1px solid var(--panel-border)' }}>
            <h3 className="text-sm font-bold mb-3 tracking-wide" style={{ color: 'var(--accent)' }}>大厅聊天</h3>
            <div
              ref={chatContainerRef}
              className="h-32 overflow-y-auto mb-3 text-sm space-y-1 pr-2"
            >
              {chatMessages.map((m, i) => (
                <div key={i} style={{ color: 'var(--text-muted)' }}>
                  <span style={{ color: 'var(--accent)' }} className="font-bold">{m.sender}：</span>
                  <span style={{ color: 'var(--text-primary)' }}>{m.text || m.message}</span>
                </div>
              ))}
              {chatMessages.length === 0 && (
                <div className="text-xs" style={{ color: 'var(--text-muted)' }}>暂无消息，打个招呼吧</div>
              )}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="输入聊天内容..."
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSendChat()}
                className="flex-1 min-w-0 rounded-lg px-3 py-2 text-sm outline-none"
                style={{
                  background: 'rgba(255,255,255,0.04)',
                  color: 'var(--text-primary)',
                  border: '1px solid var(--panel-border)',
                }}
              />
              <button
                onClick={handleSendChat}
                className="px-4 py-2 rounded-lg text-sm font-semibold transition-all hover:brightness-110 shrink-0"
                style={{ background: 'var(--button-primary)', color: '#10131c' }}
              >
                发送
              </button>
            </div>
          </div>

          <div className="rounded-xl p-4" style={{ background: 'var(--panel-bg)', border: '1px solid var(--panel-border)' }}>
            <h3 className="text-sm font-bold mb-3 tracking-wide" style={{ color: 'var(--accent)' }}>
              大厅在线玩家（{onlinePlayers.length}）
            </h3>
            <div className="max-h-48 overflow-y-auto text-sm space-y-1.5">
              {onlinePlayers.map((name, i) => (
                <div key={i} className="flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
                  <span className="w-2 h-2 rounded-full bg-green-400 shadow shadow-green-400/60 shrink-0"></span>
                  <span className="truncate">{name}</span>
                </div>
              ))}
              {onlinePlayers.length === 0 && (
                <div className="text-xs" style={{ color: 'var(--text-muted)' }}>暂无其他在线玩家</div>
              )}
            </div>
          </div>
        </div>
      </div>

      {showCreateModal && (
        <CreateLobbyModal
          onClose={() => setShowCreateModal(false)}
          onCreate={handleCreate}
        />
      )}

      <QrInviteModal
        isOpen={showQrModal}
        onClose={() => setShowQrModal(false)}
      />

      <HandRankingsModal
        isOpen={showRulesModal}
        onClose={() => setShowRulesModal(false)}
        initialTab="rules"
      />

      <DialogModal
        isOpen={Boolean(passwordTarget)}
        mode="prompt"
        inputType="password"
        title="输入房间密码"
        message={passwordTarget ? `房间「${passwordTarget.name}」（${passwordTarget.id}）已加密，请输入密码进入：` : ''}
        placeholder="请输入房间密码"
        confirmText="进入牌桌"
        onConfirm={(pw) => {
          if (passwordTarget) {
            onJoinLobby(passwordTarget.id, pw);
          }
          setPasswordTarget(null);
        }}
        onCancel={() => setPasswordTarget(null)}
      />
    </div>
  );
}
