import React, { useState, useEffect, useRef } from 'react';
import Chat from './Chat.jsx';
import BettingPanel from './BettingPanel.jsx';
import { IconTrophy } from './icons.jsx';
import { formatChips, formatStack, translateHandName } from '../utils/i18n.js';

const GameOverlays = React.memo(function GameOverlays({
  gameState,
  currentPlayer,
  isPaused,
  winningHandName,
  systemMessage,
  sideBetWin,
  achievementToast,
  showChat,
  setShowChat,
  chatMessages,
  handleSendChat,
  showHistory,
  setShowHistory,
  handHistory,
  resetConfirm,
  setResetConfirm,
  resetLobby,
  ws,
  playerId,
  sitIn,
  dealerMessage,
  chipDisplayUnit = 'chips',
}) {
  const [displayedDealerMsg, setDisplayedDealerMsg] = useState(null);
  const dealerTimerRef = useRef(null);
  const lastMessageRef = useRef(null);

  useEffect(() => {
    if (dealerMessage && dealerMessage !== lastMessageRef.current) {
      lastMessageRef.current = dealerMessage;
      if (dealerTimerRef.current) clearTimeout(dealerTimerRef.current);
      setDisplayedDealerMsg(dealerMessage);
    } else if (!dealerMessage) {
      lastMessageRef.current = null;
    }
  }, [dealerMessage]);

  useEffect(() => {
    if (displayedDealerMsg) {
      if (dealerTimerRef.current) clearTimeout(dealerTimerRef.current);
      dealerTimerRef.current = setTimeout(() => {
        setDisplayedDealerMsg(null);
        lastMessageRef.current = null;
      }, 2400);
    }
    return () => {
      if (dealerTimerRef.current) clearTimeout(dealerTimerRef.current);
    };
  }, [displayedDealerMsg]);

  const translatedWinHand = winningHandName ? translateHandName(winningHandName) : null;

  return (
    <>
      {showChat && (
        <Chat
          messages={chatMessages}
          playerName={currentPlayer?.name || '玩家'}
          onSendMessage={handleSendChat}
          onClose={setShowChat ? () => setShowChat(false) : null}
        />
      )}

      {isPaused && (
        <div className="fixed inset-0 bg-black/60 z-40 flex items-center justify-center pointer-events-none">
          <div className="text-white text-3xl sm:text-4xl font-black drop-shadow-lg animate-pulse tracking-widest">
            牌局已暂停
          </div>
        </div>
      )}

      {translatedWinHand && (
        <div className="fixed left-1/2 top-[30%] sm:top-[32%] -translate-x-1/2 -translate-y-1/2 z-50 pointer-events-none">
          <div
            className="winner-themed text-2xl sm:text-4xl lg:text-5xl font-extrabold tracking-wider whitespace-nowrap px-5 py-1.5 rounded-2xl shadow-2xl"
            style={{ background: 'rgba(6, 8, 15, 0.85)', border: '1px solid var(--accent)' }}
          >
            {translatedWinHand}
          </div>
        </div>
      )}

      {systemMessage ? (
        <div
          data-testid="table-announcement"
          className="fixed top-[142px] sm:top-14 left-1/2 -translate-x-1/2 z-[85] bg-amber-500 text-slate-950 text-[11px] sm:text-sm font-bold px-2.5 sm:px-4 py-1 sm:py-1.5 rounded-full shadow-lg max-w-[162px] sm:max-w-[90vw] text-center truncate pointer-events-none"
        >
          {systemMessage}
        </div>
      ) : displayedDealerMsg ? (
        <div
          data-testid="table-announcement"
          className="fixed top-[142px] sm:top-14 left-1/2 -translate-x-1/2 z-[80] bg-amber-700/95 text-white text-[11px] sm:text-sm font-semibold px-2.5 sm:px-4 py-1 sm:py-1.5 rounded-full shadow-lg animate-fadeIn max-w-[162px] sm:max-w-[90vw] text-center truncate pointer-events-none"
        >
          {displayedDealerMsg}
        </div>
      ) : null}

      {sideBetWin && !sideBetWin.refunded && (
        <div className="fixed top-24 left-1/2 -translate-x-1/2 z-[85] bg-purple-800 text-white text-xs sm:text-sm font-bold px-4 py-2 rounded-full shadow-lg animate-pulse max-w-[92vw] text-center">
          外围竞猜命中：{sideBetWin.bettorName} 押中 {sideBetWin.targetName}，赢得 {formatChips(sideBetWin.total)} 筹码！
        </div>
      )}

      {sideBetWin && sideBetWin.refunded && (
        <div className="fixed top-24 left-1/2 -translate-x-1/2 z-[85] bg-slate-700 text-white text-xs sm:text-sm font-bold px-4 py-2 rounded-full shadow-lg animate-pulse max-w-[92vw] text-center">
          {sideBetWin.targetName} 已弃牌，外围竞猜筹码 {formatChips(sideBetWin.amount)} 已退还。
        </div>
      )}

      {achievementToast && (
        <div
          className="fixed bottom-24 left-1/2 -translate-x-1/2 z-[85] px-5 py-2.5 rounded-full shadow-2xl animate-fadeInSlideDown flex items-center gap-3 max-w-[92vw]"
          style={{
            background: 'linear-gradient(90deg, #e8c96a 0%, #c9962e 100%)',
            color: '#171204',
          }}
        >
          <IconTrophy size={24} className="shrink-0" />
          <div className="min-w-0">
            <div className="text-xs sm:text-sm font-bold truncate">{achievementToast.player} 解锁成就</div>
            <div className="text-[11px] sm:text-xs truncate">
              {achievementToast.name}：{achievementToast.desc}
            </div>
          </div>
        </div>
      )}

      {currentPlayer && currentPlayer.folded && !gameState?.winner && !currentPlayer.isSpectator && (
        <BettingPanel
          ws={ws}
          playerId={playerId}
          players={gameState.players}
          currentRound={gameState.currentRound}
          chipAmount={currentPlayer.chips}
        />
      )}

      {currentPlayer && currentPlayer.isSpectator && (
        <div
          data-testid="spectator-dock"
          className="fixed bottom-2 left-2.5 right-2.5 sm:left-auto sm:right-4 sm:bottom-4 z-50 backdrop-blur-md rounded-2xl px-3.5 py-2.5 sm:p-4 shadow-2xl"
          style={{
            background: 'var(--seat-bg)',
            border: '1px solid var(--panel-border)',
            paddingBottom: 'max(10px, env(safe-area-inset-bottom))',
          }}
        >
          <div className="flex sm:flex-col items-center justify-between sm:justify-center gap-3">
            <div className="min-w-0 flex-1 text-left sm:text-center">
              <div className="font-bold text-xs sm:text-sm whitespace-nowrap" style={{ color: 'var(--accent)' }}>
                旁观模式
              </div>
              <div className="text-[11px] mt-0.5 truncate" style={{ color: 'var(--text-muted)' }}>
                {gameState?.handInProgress ? '本手结束后即可入座' : '点击立即入座参与牌局'}
              </div>
            </div>
            <button
              type="button"
              className="action-btn action-btn--call w-auto px-4 shrink-0 whitespace-nowrap"
              onClick={sitIn}
              disabled={gameState?.handInProgress}
            >
              入座 · {formatStack(gameState.startingChips || 1000, { unit: chipDisplayUnit, bigBlind: gameState?.bigBlind || 20, compact: true })}
            </button>
          </div>
        </div>
      )}

      {resetConfirm && (
        <div
          className="fixed inset-0 bg-black/70 flex items-center justify-center z-[115] p-4 animate-fadeIn"
          onClick={() => setResetConfirm(false)}
        >
          <div
            className="glass-panel p-5 sm:p-6 rounded-2xl text-center shadow-2xl max-w-sm w-full"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="mb-4 text-sm sm:text-base" style={{ color: 'var(--text-primary)' }}>
              确定重置所有玩家的积分与筹码吗？此操作无法撤销。
            </p>
            <div className="flex gap-3 justify-center">
              <button
                onClick={resetLobby}
                className="flex-1 px-4 py-2 rounded-xl text-sm font-semibold transition-all hover:brightness-110"
                style={{ background: 'var(--btn-fold-bg)', color: '#fff' }}
              >
                确认重置
              </button>
              <button
                onClick={() => setResetConfirm(false)}
                className="flex-1 px-4 py-2 rounded-xl text-sm font-medium transition-all hover:brightness-125"
                style={{ background: 'rgba(255,255,255,0.08)', border: '1px solid var(--panel-border)', color: 'var(--text-muted)' }}
              >
                取消
              </button>
            </div>
          </div>
        </div>
      )}

      {showHistory && (
        <div
          className="fixed inset-0 bg-black/75 flex items-center justify-center z-[115] p-4 animate-fadeIn"
          onClick={() => setShowHistory(false)}
        >
          <div
            className="glass-panel p-5 sm:p-6 rounded-2xl max-w-md w-full max-h-[75dvh] overflow-y-auto settings-scroll shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-bold text-base sm:text-lg" style={{ fontFamily: 'var(--font-display)', color: 'var(--accent)' }}>
                牌局历史日志
              </h3>
              <button
                onClick={() => setShowHistory(false)}
                className="text-2xl leading-none transition-opacity hover:opacity-70"
                style={{ color: 'var(--text-muted)' }}
                aria-label="关闭日志"
              >
                &times;
              </button>
            </div>
            {handHistory.length === 0 ? (
              <p className="text-sm text-center py-6" style={{ color: 'var(--text-muted)' }}>暂无已完成的牌局记录。</p>
            ) : (
              <ul className="text-xs sm:text-sm space-y-2.5" style={{ color: 'var(--text-primary)' }}>
                {handHistory.map((entry, i) => (
                  <li key={i} className="pb-2 leading-relaxed" style={{ borderBottom: '1px solid var(--panel-border)' }}>
                    <span className="font-mono text-[11px] mr-2" style={{ color: 'var(--accent)' }}>#{handHistory.length - i}</span>
                    {entry}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </>
  );
});

export default GameOverlays;