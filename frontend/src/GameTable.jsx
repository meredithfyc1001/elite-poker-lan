import React, { useEffect, useState, useRef, useMemo, useCallback } from 'react';
import ActionButtons from './components/ActionButtons.jsx';
import Leaderboard from './components/Leaderboard.jsx';
import AnimatedChip from './components/AnimatedChip.jsx';
import PlayerSeat from './components/PlayerSeat.jsx';
import SettingsPanel from './components/SettingsPanel.jsx';
import Table from './components/Table.jsx';
import GameOverlays from './components/GameOverlays.jsx';
import ChipStack from './components/ChipStack.jsx';
import QrInviteModal from './components/QrInviteModal.jsx';
import DialogModal from './components/DialogModal.jsx';
import HandRankingsModal from './components/HandRankingsModal.jsx';
import AllInShowdownOverlay from './components/AllInShowdownOverlay.jsx';
import BeginnerTips from './components/BeginnerTips.jsx';
import GameContext from './context/GameContext';
import {
  IconChat,
  IconGear,
  IconCheck,
  IconQrCode,
  IconHistory,
  IconTrophy,
  IconHome,
  IconBook,
  IconGraduation,
} from './components/icons.jsx';
import { usePlayerPositions } from './hooks/usePlayerPositions';
import { useGameActions } from './hooks/useGameActions';
import { useGameStateSync } from './hooks/useGameStateSync';
import { useTimerSync } from './hooks/useTimerSync';
import { useChatSync } from './hooks/useChatSync';
import { useHandHistorySync } from './hooks/useHandHistorySync';
import { chipLandSound, turnNotifySound } from './hooks/useSound';
import { translateRoundName } from './utils/i18n.js';
import {
  getBeginnerGuidance,
  loadSavedBeginnerPreference,
  saveBeginnerPreference,
  resolveInitialBeginnerGuide,
} from './utils/beginnerGuide.js';
import {
  MIN_RAISE,
  TIMER_COLOR_BREAKPOINTS,
  WINNER_CHIP_ANIMATION_COUNT,
  WINNER_CHIP_ANIMATION_INTERVAL,
  MAX_FLYING_CHIPS,
  WIN_CHIP_DURATION,
} from './constants.js';
import './styles/animations.css';

const cardBackOptions = [
  { id: 'classic', name: '午夜经典' },
  { id: 'royal', name: '皇室紫金' },
  { id: 'emerald', name: '翡翠绿韵' },
  { id: 'sapphire', name: '蓝宝石' },
  { id: 'onyx', name: '黑曜石' },
  { id: 'pearl', name: '珍珠白' },
];

const ACTION_ANIMATION_WINDOW_MS = 5000;
const WINNER_ANIMATION_WINDOW_MS = 500;

export default function GameTable({
  ws,
  playerId,
  lobbyId,
  isAdmin,
  theme,
  onThemeChange,
  onReturnToLobby,
  onLeaveLobby,
}) {
  const [showHandInfo, setShowHandInfo] = useState(false);
  const [beginnerGuideEnabled, setBeginnerGuideEnabled] = useState(() =>
    resolveInitialBeginnerGuide({
      roomBeginnerMode: false,
      savedPreference: loadSavedBeginnerPreference(),
    })
  );
  const [showSettings, setShowSettings] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);
  const [showHandRankings, setShowHandRankings] = useState(false);
  const [guideModalTab, setGuideModalTab] = useState('rankings');
  const [showMobileLeaderboard, setShowMobileLeaderboard] = useState(false);
  const [resetConfirm, setResetConfirm] = useState(false);
  const [kickTarget, setKickTarget] = useState(null);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [chipDisplayUnit, setChipDisplayUnit] = useState(
    () => (localStorage.getItem('pokerChipUnit') === 'bb' ? 'bb' : 'chips')
  );
  const [cardBack, setCardBack] = useState(
    () => localStorage.getItem('pokerCardBack') || 'classic'
  );
  const [seatViewFixed, setSeatViewFixed] = useState(
    () => localStorage.getItem('seatViewFixed') !== 'false'
  );
  const [themeExpanded, setThemeExpanded] = useState(false);
  const [cardBackExpanded, setCardBackExpanded] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [animatingChips, setAnimatingChips] = useState([]);
  const [performanceMode, setPerformanceMode] = useState(
    () => localStorage.getItem('performanceMode') === 'true'
  );

  const toggleChipDisplayUnit = useCallback(() => {
    setChipDisplayUnit((prev) => {
      const next = prev === 'bb' ? 'chips' : 'bb';
      localStorage.setItem('pokerChipUnit', next);
      return next;
    });
  }, []);

  const tableContainerRef = useRef(null);
  const playerRefs = useRef({});
  const soundEnabledRef = useRef(true);
  const prevMyTurnRef = useRef(false);
  const prevActionsRef = useRef({});
  const runningCountRef = useRef(0);
  const queueRef = useRef([]);
  const pendingActionsRef = useRef([]);
  const maxFlyingChipsRef = useRef(MAX_FLYING_CHIPS);
  const winnerChipCountRef = useRef(WINNER_CHIP_ANIMATION_COUNT);
  const performanceModeRef = useRef(performanceMode);
  const winLandCountRef = useRef(0);
  const nextChipIdRef = useRef(0);
  const userOverrodeGuideRef = useRef(false);
  const roomGuideSyncedRef = useRef(null);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    performanceModeRef.current = performanceMode;
    maxFlyingChipsRef.current = performanceMode ? 2 : MAX_FLYING_CHIPS;
    winnerChipCountRef.current = performanceMode ? 3 : WINNER_CHIP_ANIMATION_COUNT;
    localStorage.setItem('performanceMode', performanceMode);
  }, [performanceMode]);

  const {
    gameState,
    winnerEffect,
    winningHandName,
    newCardIndices,
    isPaused,
  } = useGameStateSync(ws, soundEnabledRef);

  const { turnRemainingSec, turnCurrentPlayerId } = useTimerSync(ws, soundEnabledRef, gameState);

  const myPlayerName = gameState?.players?.find((p) => p.id === playerId)?.name || '';
  const {
    chatMessages,
    showChat,
    setShowChat,
    unreadCount,
    speechBubbles,
    systemMessage,
    achievementToast,
    sideBetWin,
  } = useChatSync(ws, gameState, myPlayerName);

  const { handHistory } = useHandHistorySync(ws);

  const {
    playerPositions,
    tableRef,
    setContainerRef,
    orderedPlayerIds,
    isMobilePortrait,
  } = usePlayerPositions(gameState, playerId, seatViewFixed);

  const themes = [
    { id: 'midnight', name: '午夜鎏金', swatch: 'linear-gradient(135deg, #0b0f1c 0%, #c9a227 100%)' },
    { id: 'emerald', name: '翡翠皇家', swatch: 'linear-gradient(135deg, #051d13 0%, #b08d3e 100%)' },
    { id: 'crimson', name: '绯红王朝', swatch: 'linear-gradient(135deg, #17060b 0%, #caa04a 100%)' },
    { id: 'frost', name: '极地冰霜', swatch: 'linear-gradient(135deg, #0a111c 0%, #9fb4c7 100%)' },
    { id: 'neon', name: '赛博霓虹', swatch: 'linear-gradient(135deg, #030509 0%, #2de2ff 55%, #b04df0 100%)' },
    { id: 'aurora', name: '极光幻境', swatch: 'linear-gradient(135deg, #070512 0%, #8b5cf6 50%, #2dd4bf 100%)' },
  ];

  const sendWs = useCallback((msg) => {
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg));
    }
  }, [ws]);

  const playLandSound = useCallback(() => {
    if (soundEnabledRef.current) {
      chipLandSound();
    }
  }, []);

  const processQueue = useCallback(() => {
    if (runningCountRef.current >= maxFlyingChipsRef.current) return;
    if (queueRef.current.length === 0) return;

    const item = queueRef.current.shift();
    runningCountRef.current++;
    nextChipIdRef.current += 1;

    const newChip = {
      id: `chip-${nextChipIdRef.current}`,
      value: item.value,
      from: item.from,
      to: item.to,
      duration: item.duration || 800,
      type: item.type || 'bet',
    };

    setAnimatingChips((prev) => [...prev, newChip]);
  }, []);

  const enqueueAnimation = useCallback((item) => {
    if (!item.from || !item.to) return;
    if (typeof item.from.x !== 'number' || typeof item.from.y !== 'number') return;
    if (typeof item.to.x !== 'number' || typeof item.to.y !== 'number') return;
    if (performanceModeRef.current) {
      playLandSound();
      return;
    }
    queueRef.current.push(item);
    processQueue();
  }, [processQueue, playLandSound]);

  const removeChipAnimation = useCallback((id) => {
    setAnimatingChips((prev) => prev.filter((c) => c.id !== id));
    runningCountRef.current = Math.max(0, runningCountRef.current - 1);
    setTimeout(() => processQueue(), 50);
  }, [processQueue]);

  const toScreenCoords = useCallback((relativeX, relativeY) => {
    if (!tableContainerRef.current) {
      return { x: relativeX, y: relativeY };
    }
    const rect = tableContainerRef.current.getBoundingClientRect();
    return {
      x: rect.left + relativeX,
      y: rect.top + relativeY,
    };
  }, []);

  const getPotScreenPos = useCallback(() => {
    if (!tableContainerRef.current) {
      return { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    }
    const rect = tableContainerRef.current.getBoundingClientRect();
    return {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height * (isMobilePortrait ? 0.40 : 0.5),
    };
  }, [isMobilePortrait]);

  const activePlayersList = gameState
    ? gameState.players.filter((p) => !p.isSpectator)
    : [];

  const blindIds = useMemo(() => {
    if (
      !gameState ||
      (!gameState.handInProgress && !gameState.firstHandStarted) ||
      !orderedPlayerIds ||
      orderedPlayerIds.length < 2
    ) {
      return { sbId: null, bbId: null };
    }
    const active = orderedPlayerIds.filter(id => activePlayersList.some(p => p.id === id));
    if (active.length < 2) return { sbId: null, bbId: null };
    const dealerIdx = active.indexOf(gameState.dealerIndex);
    const startIdx = dealerIdx >= 0 ? dealerIdx : active.length - 1;
    const sbIdx = (startIdx + 1) % active.length;
    const bbIdx = (startIdx + 2) % active.length;
    return {
      sbId: active[sbIdx] || null,
      bbId: active[bbIdx] || null,
    };
  }, [gameState, orderedPlayerIds, activePlayersList]);

  const chipStacks = useMemo(() => {
    if (!playerPositions || !orderedPlayerIds || !gameState) return [];
    const container = tableContainerRef.current;
    const cx = container ? container.clientWidth / 2 : 0;
    const cy = container ? container.clientHeight * (isMobilePortrait ? 0.40 : 0.5) : 0;
    return orderedPlayerIds.map((id) => {
      const p = activePlayersList.find(ap => ap.id === id);
      if (!p) return null;
      const pos = playerPositions[id];
      if (!pos) return null;
      const currentBet = p.folded ? 0 : (p.currentBet || 0);
      let x;
      let y;
      if (isMobilePortrait) {
        const isCenterCol = Math.abs(pos.x - cx) < 40;
        x = isCenterCol ? pos.x : cx + (pos.x - cx) * 0.42;
        y = isCenterCol
          ? cy + (pos.y - cy) * 0.55
          : cy + (pos.y - cy) * 0.74;
      } else if (Math.abs(pos.x - cx) < 70) {
        // Top/bottom center seats on desktop: place active bet chips neatly beside the seat on open felt
        // so they never overlap the seat card, Dealer badge, pot, or community cards on short 16:9 screens
        const isBottomSeat = pos.y >= cy;
        x = isBottomSeat ? pos.x + 132 : pos.x - 132;
        y = isBottomSeat ? pos.y - 22 : pos.y + 28;
      } else {
        x = cx + (pos.x - cx) * 0.56;
        y = cy + (pos.y - cy) * 0.54;
      }
      return {
        id,
        chips: p.chips,
        currentBet,
        x,
        y,
      };
    }).filter(Boolean);
  }, [playerPositions, orderedPlayerIds, gameState, activePlayersList, isMobilePortrait]);

  const chipStackPositionsMap = useMemo(() => {
    const map = {};
    chipStacks.forEach(cs => {
      map[cs.id] = { x: cs.x, y: cs.y };
    });
    return map;
  }, [chipStacks]);

  const getChipStackScreenPos = useCallback((pid) => {
    const relPos = chipStackPositionsMap[pid];
    if (!relPos) {
      const seatPos = playerPositions?.[pid];
      if (seatPos) return toScreenCoords(seatPos.x, seatPos.y);
      return getPotScreenPos();
    }
    return toScreenCoords(relPos.x, relPos.y);
  }, [chipStackPositionsMap, playerPositions, toScreenCoords, getPotScreenPos]);

  const flushPendingActions = useCallback(() => {
    if (pendingActionsRef.current.length === 0) return;
    const now = Date.now();
    const actions = pendingActionsRef.current.filter(item => {
      return !item.timestamp || (now - item.timestamp) < ACTION_ANIMATION_WINDOW_MS;
    });
    pendingActionsRef.current = [];
    actions.forEach(item => {
      enqueueAnimation(item);
    });
  }, [enqueueAnimation]);

  useEffect(() => {
    if (!gameState || !gameState.players) return;

    requestAnimationFrame(() => {
      const hasChipStackPositions = Object.keys(chipStackPositionsMap).length > 0;
      const now = Date.now();

      gameState.players.forEach((p) => {
        const prevAction = prevActionsRef.current[p.id];
        const newAction = p.lastAction;
        if (
          newAction &&
          newAction.type &&
          (!prevAction ||
            prevAction.type !== newAction.type ||
            prevAction.amount !== newAction.amount)
        ) {
          if (
            (newAction.type === 'call' ||
              newAction.type === 'raise' ||
              newAction.type === 'allin') &&
            newAction.amount > 0
          ) {
            const actionAge = newAction.timestamp ? now - newAction.timestamp : 0;
            if (actionAge > ACTION_ANIMATION_WINDOW_MS) {
              prevActionsRef.current[p.id] = newAction;
              return;
            }

            const fromPos = getChipStackScreenPos(p.id);
            const toPos = getPotScreenPos();
            const animItem = {
              value: newAction.amount,
              from: fromPos,
              to: toPos,
              type: newAction.type,
              timestamp: newAction.timestamp,
            };

            if (hasChipStackPositions) {
              enqueueAnimation(animItem);
            } else {
              pendingActionsRef.current.push(animItem);
            }
          }
        }
        prevActionsRef.current[p.id] = newAction;
      });
    });
  }, [gameState, getChipStackScreenPos, getPotScreenPos, enqueueAnimation, chipStackPositionsMap]);

  useEffect(() => {
    if (Object.keys(chipStackPositionsMap).length > 0) {
      requestAnimationFrame(() => {
        flushPendingActions();
      });
    }
  }, [chipStackPositionsMap, flushPendingActions]);

  useEffect(() => {
    requestAnimationFrame(() => {
      flushPendingActions();
    });
  }, [gameState, flushPendingActions]);

  useEffect(() => {
    const winnerIdsList = winnerEffect?.winnerIds;
    if (winnerIdsList && winnerIdsList.length > 0 && gameState?.winner?.timestamp) {
      const winnerAge = Date.now() - gameState.winner.timestamp;
      if (winnerAge > WINNER_ANIMATION_WINDOW_MS) return;

      queueRef.current = [];
      runningCountRef.current = 0;
      winLandCountRef.current = 0;

      const count = performanceModeRef.current ? 2 : winnerChipCountRef.current;
      setTimeout(() => {
        const fromPos = getPotScreenPos();
        winnerIdsList.forEach((winnerId) => {
          const winnerStackPos = getChipStackScreenPos(winnerId);
          for (let i = 0; i < count; i++) {
            setTimeout(() => {
              enqueueAnimation({
                value: Math.floor(gameState.totalPot / (count * winnerIdsList.length || 1)),
                from: { ...fromPos },
                to: { ...winnerStackPos },
                type: 'win',
                duration: WIN_CHIP_DURATION,
              });
            }, i * WINNER_CHIP_ANIMATION_INTERVAL);
          }
        });
      }, 150);
    }
  }, [winnerEffect, gameState, getPotScreenPos, getChipStackScreenPos, enqueueAnimation]);

  useEffect(() => {
    if (gameState && gameState.winner) {
      const timeout = setTimeout(() => {
        setAnimatingChips([]);
        runningCountRef.current = 0;
        queueRef.current = [];
      }, 3000);
      return () => clearTimeout(timeout);
    }
  }, [gameState?.winner]);

  const getTimerColor = (sec) => {
    if (sec > TIMER_COLOR_BREAKPOINTS.BLUE) return '#3b82f6';
    if (sec > TIMER_COLOR_BREAKPOINTS.GREEN) return '#22c55e';
    if (sec > TIMER_COLOR_BREAKPOINTS.YELLOW) return '#eab308';
    return '#ef4444';
  };

  const onToggleBeginner = (checked) => {
    setShowHandInfo(checked);
    if (checked) sendWs({ type: 'toggleBeginner' });
  };

  const onToggleBeginnerGuide = useCallback((nextEnabled) => {
    const enabled = Boolean(nextEnabled);
    userOverrodeGuideRef.current = true;
    saveBeginnerPreference(enabled);
    setBeginnerGuideEnabled(enabled);
  }, []);

  const openGuideModal = useCallback((tab = 'rankings') => {
    setGuideModalTab(tab || 'rankings');
    setShowHandRankings(true);
  }, []);

  useEffect(() => {
    userOverrodeGuideRef.current = false;
    roomGuideSyncedRef.current = null;
  }, [lobbyId]);

  useEffect(() => {
    if (!gameState || typeof gameState.beginnerMode !== 'boolean') return;
    if (roomGuideSyncedRef.current === lobbyId) return;
    roomGuideSyncedRef.current = lobbyId;
    if (!userOverrodeGuideRef.current) {
      setBeginnerGuideEnabled(
        resolveInitialBeginnerGuide({
          roomBeginnerMode: gameState.beginnerMode,
          savedPreference: loadSavedBeginnerPreference(),
        })
      );
    }
  }, [gameState, lobbyId]);

  const handleCardBackChange = (backId) => {
    setCardBack(backId);
    localStorage.setItem('pokerCardBack', backId);
  };

  const handleSendChat = (data) => {
    if (data.type === 'private') {
      sendWs({ type: 'privateMessage', targetName: data.targetName, message: data.message });
    } else {
      sendWs({ type: 'chat', message: data.message });
    }
  };

  const toggleSeatView = () =>
    setSeatViewFixed((prev) => {
      const next = !prev;
      localStorage.setItem('seatViewFixed', next);
      return next;
    });

  const handleChatToggle = () => setShowChat((prev) => !prev);

  const currentPlayer = gameState?.players?.find((p) => p.id === playerId);

  const {
    handleAction,
    handleRevealCards,
    toggleReady,
    sitIn,
    resetLobby,
    togglePause,
    requestHandHistory,
  } = useGameActions(
    ws,
    isPaused,
    soundEnabled,
    setShowSettings,
    setResetConfirm,
    gameState,
    playerId,
    currentPlayer,
    sendWs,
    enqueueAnimation,
    getChipStackScreenPos,
    getPotScreenPos,
    setShowHistory
  );

  const contextValue = useMemo(() => ({
    gameState,
    playerId,
    isAdmin,
    currentPlayer,
    sendWs,
    cardBack,
    showHandInfo,
    activePlayersList,
    getTimerColor,
    turnRemainingSec,
    turnCurrentPlayerId,
    winnerIds: winnerEffect?.winnerIds || [],
    speechBubbles,
    playerRefs,
    setAnimatingChips,
    enqueueAnimation,
    getChipStackScreenPos,
    getPotScreenPos,
    sbId: blindIds.sbId,
    bbId: blindIds.bbId,
    onRequestKick: setKickTarget,
    chipDisplayUnit,
    toggleChipDisplayUnit,
  }), [
    gameState,
    playerId,
    isAdmin,
    currentPlayer,
    sendWs,
    cardBack,
    showHandInfo,
    activePlayersList,
    getTimerColor,
    turnRemainingSec,
    turnCurrentPlayerId,
    winnerEffect,
    speechBubbles,
    enqueueAnimation,
    getChipStackScreenPos,
    getPotScreenPos,
    blindIds,
    chipDisplayUnit,
    toggleChipDisplayUnit,
  ]);

  const myTurn = Boolean(
    gameState &&
    gameState.currentPlayerId === playerId &&
    gameState.waitingForAction &&
    !gameState.winner &&
    currentPlayer &&
    !currentPlayer.isAllIn &&
    !currentPlayer.isSpectator
  );
  const activeMyTurn = myTurn && !isPaused;

  const toCall =
    myTurn && currentPlayer
      ? gameState.currentBet - (currentPlayer.currentBet || 0)
      : 0;

  const beginnerGuidance = useMemo(() => {
    if (!beginnerGuideEnabled || !gameState) return null;
    return getBeginnerGuidance({
      gameState,
      currentPlayer,
      myTurn: activeMyTurn,
      isPaused,
      toCall,
      isSB: blindIds.sbId === playerId,
      isBB: blindIds.bbId === playerId,
      isDealer: gameState.dealerIndex === playerId,
      bigBlind: gameState.bigBlind || 20,
      chipDisplayUnit,
    });
  }, [
    beginnerGuideEnabled,
    gameState,
    currentPlayer,
    activeMyTurn,
    isPaused,
    toCall,
    blindIds.sbId,
    blindIds.bbId,
    playerId,
    chipDisplayUnit,
  ]);

  // Notify player with gentle chime, subtle mobile haptic pulse, and tab title when turn arrives
  useEffect(() => {
    if (activeMyTurn && !prevMyTurnRef.current) {
      if (soundEnabledRef.current) {
        turnNotifySound();
      }
      try {
        if (
          typeof navigator !== 'undefined' &&
          typeof navigator.vibrate === 'function' &&
          (!navigator.userActivation || navigator.userActivation.hasBeenActive)
        ) {
          navigator.vibrate(50);
        }
      } catch {
        // ignore unsupported browsers
      }
    }
    prevMyTurnRef.current = activeMyTurn;

    if (typeof document !== 'undefined') {
      document.title = activeMyTurn ? '【轮到你行动】精英德州扑克' : '精英德州扑克 · 局域网 6 人桌';
    }
  }, [activeMyTurn]);

  useEffect(() => {
    return () => {
      if (typeof document !== 'undefined') {
        document.title = '精英德州扑克 · 局域网 6 人桌';
      }
    };
  }, []);

  if (!gameState)
    return (
      <GameContext.Provider value={contextValue}>
        <div className="min-h-[100dvh] flex items-center justify-center" style={{ background: 'var(--bg-gradient)' }}>
          <div className="flex flex-col items-center gap-3" style={{ color: 'var(--text-muted)' }}>
            <div className="animate-spin rounded-full h-8 w-8 border-2 border-t-transparent" style={{ borderColor: 'var(--accent)', borderTopColor: 'transparent' }} />
            <span className="text-sm tracking-widest">正在同步牌桌状态...</span>
          </div>
        </div>
      </GameContext.Provider>
    );

  const canReveal =
    !gameState.handInProgress &&
    gameState.winner &&
    currentPlayer &&
    currentPlayer.folded;

  const visibleChipStacks = chipStacks.filter((s) => s.currentBet > 0);

  return (
    <GameContext.Provider value={contextValue}>
      <div
        className="fixed inset-0 h-[100dvh] w-full flex flex-col overflow-hidden"
        style={{ background: 'var(--bg-gradient)' }}
      >
        {/* Compact Top Toolbar (room code, BB toggle, blinds, QR invite, hand rankings, leaderboard, history, chat, settings) */}
        <header
          className="h-12 shrink-0 px-1.5 sm:px-3 flex items-center justify-between gap-1 sm:gap-1.5 z-[70] backdrop-blur-md"
          style={{
            background: 'var(--panel-bg)',
            borderBottom: '1px solid var(--panel-border)',
          }}
        >
          {/* Left: Home + Room Code + BB/Chips Toggle + Blinds/Round */}
          <div className="flex items-center gap-1 sm:gap-2 min-w-0">
            <button
              type="button"
              onClick={onReturnToLobby}
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center shrink-0 transition-all hover:brightness-125"
              title="返回大厅"
              style={{
                background: 'rgba(255,255,255,0.06)',
                border: '1px solid var(--panel-border)',
                color: 'var(--text-muted)',
              }}
            >
              <IconHome size={14} />
            </button>

            <button
              type="button"
              onClick={() => setShowQrModal(true)}
              className="flex items-center gap-1 px-1.5 sm:px-2 py-1 rounded-lg text-[11px] sm:text-xs font-mono font-bold shrink-0 transition-all hover:brightness-125"
              title="点击查看扫码邀请"
              style={{
                background: 'var(--accent-soft)',
                border: '1px solid var(--panel-border)',
                color: 'var(--accent)',
              }}
            >
              <span className="hidden xs:inline">房号</span>
              <span>{lobbyId}</span>
            </button>

            <button
              type="button"
              data-testid="toolbar-unit-toggle"
              onClick={toggleChipDisplayUnit}
              className="h-7 sm:h-8 px-1.5 sm:px-2 rounded-lg text-[10px] sm:text-xs font-mono font-bold shrink-0 transition-all hover:brightness-125 active:scale-95 whitespace-nowrap"
              title="切换筹码显示方式（筹码 / BB）"
              style={{
                background: chipDisplayUnit === 'bb' ? 'var(--button-primary)' : 'rgba(255,255,255,0.06)',
                border: `1px solid ${chipDisplayUnit === 'bb' ? 'var(--accent)' : 'var(--panel-border)'}`,
                color: chipDisplayUnit === 'bb' ? '#10131c' : 'var(--text-primary)',
              }}
            >
              {chipDisplayUnit === 'bb' ? 'BB' : '筹码'}
            </button>

            <div
              className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs whitespace-nowrap"
              style={{
                background: 'rgba(255,255,255,0.04)',
                border: '1px solid var(--panel-border)',
                color: 'var(--text-muted)',
              }}
            >
              <span>盲注</span>
              <span className="font-mono font-semibold" style={{ color: 'var(--text-primary)' }}>
                {gameState.smallBlind || 10}/{gameState.bigBlind || 20}
              </span>
              <span className="opacity-40">·</span>
              <span style={{ color: 'var(--accent)' }}>{translateRoundName(gameState.currentRound)}</span>
            </div>
          </div>

          {/* Right: QR Invite, Hand Rankings, Mobile Leaderboard, Hand History Drawer, Mobile Chat, Settings */}
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowQrModal(true)}
              className="h-7 sm:h-8 px-2 sm:px-2.5 rounded-lg flex items-center gap-1 text-[11px] sm:text-xs font-semibold transition-all hover:brightness-110 whitespace-nowrap"
              title="扫码邀请好友直达本桌"
              data-testid="toolbar-qr-btn"
              style={{
                background: 'var(--accent-soft)',
                border: '1px solid var(--panel-border)',
                color: 'var(--accent)',
              }}
            >
              <IconQrCode size={13} />
              <span>扫码</span>
            </button>

            <button
              type="button"
              onClick={() => openGuideModal('rankings')}
              data-testid="toolbar-rankings-btn"
              className="h-7 w-7 sm:h-8 sm:w-auto sm:px-2.5 rounded-lg flex items-center justify-center gap-1 text-xs font-medium transition-all hover:brightness-125 whitespace-nowrap"
              title="新手规则与牌型表"
              style={{
                background: showHandRankings ? 'var(--accent-soft)' : 'rgba(255,255,255,0.05)',
                border: `1px solid ${showHandRankings ? 'var(--accent)' : 'var(--panel-border)'}`,
                color: showHandRankings ? 'var(--accent)' : 'var(--text-primary)',
              }}
            >
              <IconBook size={13} />
              <span className="hidden sm:inline">规则/牌型</span>
            </button>

            <button
              type="button"
              onClick={() => setShowMobileLeaderboard(true)}
              className="sm:hidden h-7 w-7 rounded-lg flex items-center justify-center transition-all hover:brightness-125"
              title="实时排行榜"
              style={{
                background: 'rgba(255,255,255,0.05)',
                border: '1px solid var(--panel-border)',
                color: 'var(--accent)',
              }}
            >
              <IconTrophy size={13} />
            </button>

            <button
              type="button"
              onClick={requestHandHistory}
              className="h-7 w-7 sm:h-8 sm:w-auto sm:px-2.5 rounded-lg flex items-center justify-center gap-1 text-xs font-medium transition-all hover:brightness-125 whitespace-nowrap"
              title="牌局历史日志"
              style={{
                background: 'rgba(255,255,255,0.05)',
                border: '1px solid var(--panel-border)',
                color: 'var(--text-primary)',
              }}
            >
              <IconHistory size={13} />
              <span className="hidden sm:inline">日志</span>
            </button>

            <button
              type="button"
              onClick={handleChatToggle}
              data-testid="mobile-chat-btn"
              className="relative sm:hidden h-7 w-7 rounded-lg flex items-center justify-center transition-all hover:brightness-125"
              title={showChat ? '关闭聊天' : '牌桌聊天'}
              style={{
                background: showChat ? 'var(--accent-soft)' : 'rgba(255,255,255,0.05)',
                border: `1px solid ${showChat ? 'var(--accent)' : 'var(--panel-border)'}`,
                color: showChat ? 'var(--accent)' : 'var(--text-primary)',
              }}
            >
              <IconChat size={13} />
              {unreadCount > 0 && !showChat && (
                <span
                  data-testid="chat-unread-badge"
                  className="absolute -top-1 -right-1 min-w-[15px] h-[15px] px-1 rounded-full bg-red-500 text-white text-[9px] font-extrabold leading-[15px] text-center shadow"
                >
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setShowSettings(!showSettings)}
                className="h-7 w-7 sm:h-8 sm:w-8 rounded-lg flex items-center justify-center transition-all hover:brightness-125"
                title="牌桌设置"
                style={{
                  background: showSettings ? 'var(--accent-soft)' : 'rgba(255,255,255,0.05)',
                  border: `1px solid ${showSettings ? 'var(--accent)' : 'var(--panel-border)'}`,
                  color: showSettings ? 'var(--accent)' : 'var(--text-primary)',
                }}
              >
                <IconGear size={14} />
              </button>
              <SettingsPanel
                showSettings={showSettings}
                setShowSettings={setShowSettings}
                theme={theme}
                themes={themes}
                onThemeChange={onThemeChange}
                themeExpanded={themeExpanded}
                setThemeExpanded={setThemeExpanded}
                cardBackExpanded={cardBackExpanded}
                setCardBackExpanded={setCardBackExpanded}
                cardBackOptions={cardBackOptions}
                cardBack={cardBack}
                handleCardBackChange={handleCardBackChange}
                seatViewFixed={seatViewFixed}
                toggleSeatView={toggleSeatView}
                soundEnabled={soundEnabled}
                setSoundEnabled={setSoundEnabled}
                beginnerGuideEnabled={beginnerGuideEnabled}
                onToggleBeginnerGuide={onToggleBeginnerGuide}
                showHandInfo={showHandInfo}
                onToggleBeginner={onToggleBeginner}
                isPaused={isPaused}
                togglePause={togglePause}
                isAdmin={isAdmin}
                setResetConfirm={setResetConfirm}
                onOpenPasswordModal={() => setShowPasswordModal(true)}
                chipDisplayUnit={chipDisplayUnit}
                toggleChipDisplayUnit={toggleChipDisplayUnit}
                onOpenHandRankings={openGuideModal}
                requestHandHistory={requestHandHistory}
                onReturnToLobby={onReturnToLobby}
                performanceMode={performanceMode}
                setPerformanceMode={setPerformanceMode}
              />
            </div>
          </div>
        </header>

        {/* Playable Table Stage */}
        <main
          ref={(el) => {
            tableContainerRef.current = el;
            setContainerRef(el);
          }}
          className="relative flex-1 min-h-0 w-full overflow-hidden"
        >
          {/* Desktop floating chat button */}
          <button
            type="button"
            onClick={handleChatToggle}
            data-testid="desktop-chat-btn"
            className="hidden sm:flex fixed bottom-4 left-4 rounded-full shadow-lg items-center justify-center transition-all hover:brightness-110"
            title={showChat ? '关闭聊天' : '打开聊天'}
            style={{
              zIndex: 70,
              width: '42px',
              height: '42px',
              background: 'var(--panel-bg)',
              border: '1px solid var(--panel-border)',
              color: 'var(--accent)',
            }}
          >
            <IconChat />
            {unreadCount > 0 && !showChat && (
              <span
                data-testid="chat-unread-badge-desktop"
                className="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-red-500 text-white text-[10px] font-extrabold leading-[17px] text-center shadow"
              >
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {/* Ready / Cancel Ready button + Pre-game optional Beginner Guide toggle before first hand */}
          {!gameState.firstHandStarted &&
            !gameState.handInProgress &&
            currentPlayer &&
            !currentPlayer.isSpectator && (
              <div
                data-testid="pregame-ready-dock"
                className="fixed bottom-2 left-3 right-3 sm:left-auto sm:right-4 sm:bottom-4 z-50 backdrop-blur-md rounded-2xl p-1.5 sm:p-2 shadow-xl flex items-center gap-1.5 sm:gap-2"
                style={{
                  background: 'var(--panel-bg)',
                  border: '1px solid var(--panel-border)',
                  paddingBottom: 'max(6px, env(safe-area-inset-bottom))',
                }}
              >
                <button
                  type="button"
                  data-testid="pregame-beginner-toggle"
                  onClick={() => onToggleBeginnerGuide(!beginnerGuideEnabled)}
                  title="开局前可选开启新手引导，牌局中随时可关闭"
                  className="h-[40px] sm:h-[46px] px-2.5 sm:px-3 rounded-xl flex items-center gap-1 text-[11px] sm:text-xs font-bold shrink-0 whitespace-nowrap transition-all hover:brightness-125"
                  style={{
                    background: beginnerGuideEnabled ? 'var(--accent-soft)' : 'rgba(255,255,255,0.06)',
                    border: `1px solid ${beginnerGuideEnabled ? 'var(--accent)' : 'var(--panel-border)'}`,
                    color: beginnerGuideEnabled ? 'var(--accent)' : 'var(--text-muted)',
                  }}
                >
                  <IconGraduation size={13} />
                  <span className="sm:hidden">引导:{beginnerGuideEnabled ? '开' : '关'}</span>
                  <span className="hidden sm:inline">新手引导：{beginnerGuideEnabled ? '开' : '关'}</span>
                </button>
                <button
                  type="button"
                  data-testid="pregame-rules-btn"
                  onClick={() => openGuideModal('rules')}
                  title="查看德州扑克新手规则"
                  className="h-[40px] sm:h-[46px] px-2.5 sm:px-3 rounded-xl flex items-center gap-1 text-[11px] sm:text-xs font-semibold shrink-0 whitespace-nowrap transition-all hover:brightness-125"
                  style={{
                    background: 'rgba(255,255,255,0.06)',
                    border: '1px solid var(--panel-border)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <IconBook size={13} />
                  <span>规则</span>
                </button>
                <button
                  type="button"
                  onClick={toggleReady}
                  className={`action-btn flex-1 sm:flex-none !h-[40px] sm:!h-[46px] ${currentPlayer.ready ? 'action-btn--fold' : 'action-btn--call'}`}
                >
                  <IconCheck size={14} />
                  {currentPlayer.ready ? '取消准备' : '准备就绪'}
                </button>
              </div>
            )}

          <Leaderboard
            players={gameState.players}
            currentRound={gameState.currentRound}
            mobileOpen={showMobileLeaderboard}
            onMobileClose={() => setShowMobileLeaderboard(false)}
            chipDisplayUnit={chipDisplayUnit}
            bigBlind={gameState.bigBlind || 20}
          />

          <Table
            tableRef={tableRef}
            gameState={gameState}
            newCardIndices={newCardIndices}
            prevCommunityLengthRef={{
              current: newCardIndices.length
                ? gameState.communityCards.length - newCardIndices.length
                : 0,
            }}
            isMobilePortrait={isMobilePortrait}
            chipDisplayUnit={chipDisplayUnit}
          />

          {visibleChipStacks.map((stack) => (
            <div
              key={stack.id}
              data-testid="player-bet-chip"
              className="z-10"
              style={{
                position: 'absolute',
                left: stack.x,
                top: stack.y,
                marginLeft: -22,
                marginTop: -24,
                pointerEvents: 'none',
              }}
            >
              <ChipStack
                amount={stack.currentBet}
                currentBet={0}
                displayUnit={chipDisplayUnit}
                bigBlind={gameState.bigBlind || 20}
              />
            </div>
          ))}

          {activePlayersList.map((p, idx) => (
            <PlayerSeat
              key={p.id}
              p={p}
              idx={idx}
              pos={playerPositions[p.id]}
              isMobilePortrait={isMobilePortrait}
            />
          ))}

          {animatingChips.map((chip) => (
            <AnimatedChip
              key={chip.id}
              value={chip.value}
              from={chip.from}
              to={chip.to}
              duration={chip.duration}
              onComplete={() => removeChipAnimation(chip.id)}
            />
          ))}

          {(myTurn || canReveal) && (
            <ActionButtons
              onFold={() => handleAction('fold')}
              onCheck={() => handleAction('check')}
              onCall={() => handleAction('call')}
              onRaise={(amt) => handleAction('raise', amt)}
              onAllIn={() => handleAction('allin')}
              toCall={toCall}
              minRaise={gameState.minRaise || gameState.bigBlind || MIN_RAISE}
              bigBlind={gameState.bigBlind || 20}
              chipDisplayUnit={chipDisplayUnit}
              playerChips={currentPlayer?.chips || 0}
              currentPot={gameState.totalPot}
              holeCards={currentPlayer?.holeCards || []}
              myTurn={myTurn && !isPaused}
              canReveal={canReveal}
              onReveal={handleRevealCards}
            />
          )}

          {/* Optional Beginner Guide HUD (togglable pre-game & closable anytime mid-game) */}
          {beginnerGuideEnabled && (
            <BeginnerTips
              guidance={beginnerGuidance}
              isMobilePortrait={isMobilePortrait}
              isAllInRunout={Boolean(gameState.isAllInRunout && gameState.handInProgress && !gameState.winner)}
              showChat={showChat}
              onClose={() => onToggleBeginnerGuide(false)}
              onOpenRules={() => openGuideModal('rules')}
            />
          )}

          {/* GG Poker-style All-In Runout Drama & Live Equity HUD */}
          <AllInShowdownOverlay
            gameState={gameState}
            chipDisplayUnit={chipDisplayUnit}
          />

          <GameOverlays
            gameState={gameState}
            currentPlayer={currentPlayer}
            isPaused={isPaused}
            winningHandName={winningHandName}
            systemMessage={systemMessage}
            sideBetWin={sideBetWin}
            achievementToast={achievementToast}
            showChat={showChat}
            setShowChat={setShowChat}
            chatMessages={chatMessages}
            handleSendChat={handleSendChat}
            showHistory={showHistory}
            setShowHistory={setShowHistory}
            handHistory={handHistory}
            resetConfirm={resetConfirm}
            setResetConfirm={setResetConfirm}
            resetLobby={resetLobby}
            ws={ws}
            playerId={playerId}
            sitIn={sitIn}
            dealerMessage={gameState?.dealerMessage}
            chipDisplayUnit={chipDisplayUnit}
          />

          <QrInviteModal
            isOpen={showQrModal}
            onClose={() => setShowQrModal(false)}
            lobbyId={lobbyId}
            lobbyName={gameState?.lobbyName || ''}
          />

          <HandRankingsModal
            isOpen={showHandRankings}
            onClose={() => setShowHandRankings(false)}
            holeCards={currentPlayer?.holeCards || []}
            communityCards={gameState?.communityCards || []}
            isActiveHand={Boolean(gameState?.handInProgress && currentPlayer && !currentPlayer.folded && !currentPlayer.isSpectator)}
            initialTab={guideModalTab}
          />

          <DialogModal
            isOpen={Boolean(kickTarget)}
            mode="confirm"
            danger={true}
            title="移出玩家"
            message={kickTarget ? `确定将「${kickTarget.name}」移出当前牌桌吗？` : ''}
            confirmText="确认移出"
            onConfirm={() => {
              if (kickTarget) {
                sendWs({ type: 'kickPlayer', targetId: kickTarget.id });
              }
              setKickTarget(null);
            }}
            onCancel={() => setKickTarget(null)}
          />

          <DialogModal
            isOpen={showPasswordModal}
            mode="prompt"
            inputType="text"
            allowEmpty={true}
            title="修改房间密码"
            message="输入新密码可加密本房间；留空并确认即可取消密码（恢复公开房间）。"
            placeholder="留空则取消房间密码"
            confirmText="保存密码"
            onConfirm={(pw) => {
              sendWs({ type: 'setPassword', password: pw.trim() || null });
              setShowPasswordModal(false);
            }}
            onCancel={() => setShowPasswordModal(false)}
          />
        </main>
      </div>
    </GameContext.Provider>
  );
}