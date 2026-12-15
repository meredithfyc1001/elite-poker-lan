import React, { useContext, useMemo, useState, useEffect, useRef } from 'react';
import Card from './Card.jsx';
import HandInfo from './HandInfo.jsx';
import TimerRing from './TimerRing.jsx';
import GameContext from '../context/GameContext';
import { IconCrown, IconX } from './icons.jsx';
import { formatStack, translateActionBadge } from '../utils/i18n.js';

const PlayerSeat = React.memo(function PlayerSeat({ p, idx, pos, isMobilePortrait = false }) {
  const {
    gameState,
    playerId,
    isAdmin,
    sendWs,
    cardBack,
    showHandInfo,
    activePlayersList,
    turnRemainingSec,
    turnCurrentPlayerId,
    winnerIds,
    speechBubbles,
    sbId,
    bbId,
    onRequestKick,
    chipDisplayUnit = 'chips',
    toggleChipDisplayUnit,
  } = useContext(GameContext);

  const cardRef = useRef(null);
  const [cardSize, setCardSize] = useState({ width: 150, height: 110 });
  const hasPos = Boolean(pos);

  useEffect(() => {
    if (!hasPos || !cardRef.current) return;
    const el = cardRef.current;
    const updateSize = () => {
      const { width, height } = el.getBoundingClientRect();
      if (width > 0 && height > 0) {
        setCardSize((prev) => (prev.width === width && prev.height === height ? prev : { width, height }));
      }
    };
    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasPos, isMobilePortrait]);

  const isWinner = winnerIds && winnerIds.includes(p.id);
  const isSelf = p.id === playerId;
  const isReady = p.ready && !gameState?.firstHandStarted && !gameState?.handInProgress;
  const isTimerActive = turnCurrentPlayerId === p.id && turnRemainingSec > 0 && gameState?.handInProgress && !gameState?.winner;
  const showdownActive = p.revealed && !p.folded;
  const isSB = sbId === p.id;
  const isBB = bbId === p.id;
  const compactOpponent = isMobilePortrait && !isSelf;
  const bigBlind = gameState?.bigBlind || 20;
  const fmtStack = (amt) => formatStack(amt, { unit: chipDisplayUnit, bigBlind, compact: true });

  const knownOpponentHands = useMemo(() => {
    if (!showdownActive) return null;
    return activePlayersList
      .filter(ap => ap.id !== p.id && !ap.folded && ap.revealed)
      .map(ap => ap.holeCards);
  }, [showdownActive, activePlayersList, p.id]);

  const opponentsCount = useMemo(() => {
    return knownOpponentHands
      ? knownOpponentHands.length
      : activePlayersList.filter(ap => ap.id !== playerId && !ap.folded).length;
  }, [knownOpponentHands, activePlayersList, playerId]);

  if (!pos) return null;

  const lastActionType = p.lastAction?.type;
  const actionLabel = lastActionType
    ? `${translateActionBadge(lastActionType)}${p.lastAction.amount > 0 ? ` ${fmtStack(p.lastAction.amount)}` : ''}`
    : null;
  const actionColor =
    lastActionType === 'fold' ? '#f08080'
    : lastActionType === 'check' ? '#9aa5b5'
    : lastActionType === 'call' ? '#5fd08a'
    : lastActionType === 'raise' ? '#f5a860'
    : lastActionType === 'allin' ? '#ff6b6b'
    : 'var(--text-muted)';

  const seatWidthClass = isMobilePortrait
    ? (isSelf ? 'w-[144px] p-1.5' : 'w-[98px] p-1')
    : 'w-44 p-2';

  return (
    <div
      data-testid="player-seat"
      data-is-self={isSelf ? 'true' : 'false'}
      data-player-name={p.name}
      className="absolute transition-all duration-300 flex items-center z-20"
      style={{ left: pos.x, top: pos.y, transform: 'translate(-50%, -50%)' }}
    >
      {isTimerActive && (
        <TimerRing
          remainingSec={turnRemainingSec}
          width={cardSize.width}
          height={cardSize.height}
        />
      )}
      <div className="relative">
        {isWinner && (
          <div className="absolute -top-7 sm:-top-10 left-1/2 -translate-x-1/2 whitespace-nowrap z-30 pointer-events-none">
            <div className="font-black text-sm sm:text-2xl drop-shadow-lg winner-themed" style={{ color: 'var(--winner-text)' }}>
              本局赢家
            </div>
          </div>
        )}
        {speechBubbles
          .filter(b => b.playerId === p.id)
          .map(bubble => (
            <div
              key={bubble.id}
              className="absolute -top-14 sm:-top-20 left-1/2 -translate-x-1/2 z-[999]"
            >
              <div
                className="text-[11px] sm:text-xs px-2.5 py-1 rounded-2xl shadow-xl max-w-[150px] sm:max-w-[180px] break-words text-center"
                style={{ background: 'var(--panel-bg)', border: '1px solid var(--accent)', color: 'var(--text-primary)' }}
              >
                {bubble.text}
              </div>
            </div>
          ))}
        <div
          ref={cardRef}
          className={`relative ${seatWidthClass} rounded-xl shadow-xl backdrop-blur-sm transition-all duration-300
          ${p.folded ? 'opacity-60 grayscale' : ''}
          ${p.disconnected ? 'opacity-75' : ''}
          ${p.isAllIn ? 'ring-2 ring-red-500' : ''}
          ${isWinner ? 'ring-4 ring-yellow-400 shadow-lg shadow-yellow-500/50' : ''}
          ${isReady ? 'ready-glow ring-2' : ''}`}
          style={{
            backgroundColor: 'var(--seat-bg)',
            border: isSelf ? '1.5px solid var(--accent)' : '1px solid var(--seat-border)',
          }}
        >
          {/* Name row */}
          <div className="flex items-center justify-center gap-0.5 sm:gap-1 px-0.5">
            {!compactOpponent && (
              <span className="text-[9px] font-bold shrink-0" style={{ color: 'var(--text-muted)' }}>#{idx + 1}</span>
            )}
            <span
              className={`${compactOpponent ? 'text-[11px] max-w-[50px]' : 'text-xs sm:text-sm max-w-[82px]'} font-bold truncate`}
              style={{ color: 'var(--text-primary)' }}
              title={p.name}
            >
              {p.name}
            </span>
            {gameState?.adminId === p.id && (
              <span className="shrink-0" title="房主" style={{ color: 'var(--accent)', display: 'flex' }}>
                <IconCrown size={compactOpponent ? 10 : 12} />
              </span>
            )}
            {isSB && (
              <span
                className="text-[8px] sm:text-[9px] font-bold px-1 py-px rounded-full shrink-0 whitespace-nowrap"
                style={{ background: 'rgba(96,165,250,0.18)', color: '#93c5fd', border: '1px solid rgba(96,165,250,0.4)' }}
                title="小盲"
              >
                小盲
              </span>
            )}
            {isBB && (
              <span
                className="text-[8px] sm:text-[9px] font-bold px-1 py-px rounded-full shrink-0 whitespace-nowrap"
                style={{ background: 'rgba(248,113,113,0.16)', color: '#fca5a5', border: '1px solid rgba(248,113,113,0.4)' }}
                title="大盲"
              >
                大盲
              </span>
            )}
            {isAdmin && !isSelf && (
              <button
                type="button"
                data-testid="kick-player-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  if (onRequestKick) {
                    onRequestKick(p);
                  } else {
                    sendWs({ type: 'kickPlayer', targetId: p.id });
                  }
                }}
                className="text-red-400 hover:text-red-300 shrink-0"
                title="移出玩家"
              >
                <IconX size={10} />
              </button>
            )}
          </div>

          {/* Chips + action row */}
          <div className="flex items-center justify-between px-1 mt-0.5 h-4 sm:h-5 gap-1">
            {isSelf && toggleChipDisplayUnit ? (
              <button
                type="button"
                data-testid="hero-chip-toggle"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleChipDisplayUnit();
                }}
                title="点击切换 筹码 / BB 显示"
                className="text-[11px] sm:text-xs font-mono font-semibold truncate rounded px-1 -ml-1 hover:bg-white/10 active:scale-95 transition-all cursor-pointer"
                style={{ color: '#5fd08a' }}
              >
                {fmtStack(p.chips)}
              </button>
            ) : (
              <span
                data-testid="seat-chip-amount"
                className="text-[11px] sm:text-xs font-mono font-semibold truncate"
                style={{ color: '#5fd08a' }}
              >
                {fmtStack(p.chips)}
              </span>
            )}
            {p.disconnected ? (
              <span
                className="text-[9px] sm:text-[10px] font-bold px-1 py-px rounded-full whitespace-nowrap shrink-0"
                style={{ background: 'rgba(234,179,8,0.2)', color: '#fde047', border: '1px solid rgba(234,179,8,0.45)' }}
              >
                断线中
              </span>
            ) : p.folded ? (
              <span
                className="text-[9px] sm:text-[10px] font-bold px-1 py-px rounded-full whitespace-nowrap shrink-0"
                style={{ background: 'rgba(220,70,70,0.18)', color: '#f08080', border: '1px solid rgba(220,70,70,0.4)' }}
              >
                弃牌
              </span>
            ) : p.isAllIn ? (
              <span
                className="text-[9px] sm:text-[10px] font-bold px-1 py-px rounded-full animate-pulse whitespace-nowrap shrink-0"
                style={{ background: 'rgba(240,130,40,0.18)', color: '#f5a860', border: '1px solid rgba(240,130,40,0.45)' }}
              >
                全下
              </span>
            ) : isReady ? (
              <span
                className="text-[9px] sm:text-[10px] font-bold px-1 py-px rounded-full whitespace-nowrap shrink-0"
                style={{ background: 'rgba(46,204,113,0.18)', color: '#5fd08a', border: '1px solid rgba(46,204,113,0.4)' }}
              >
                已准备
              </span>
            ) : actionLabel ? (
              <span className="text-[9px] sm:text-[10px] font-bold whitespace-nowrap truncate" style={{ color: actionColor }}>
                {actionLabel}
              </span>
            ) : null}
          </div>

          {/* Hole Cards */}
          <div className={`flex justify-center ${compactOpponent ? 'gap-1 mt-1' : 'gap-1.5 mt-1'}`}>
            {p.holeCards?.map((card, ci) => {
              const isHiddenCard = Boolean(card?.hidden || !card?.rank || !(isSelf || p.revealed));
              return (
                <Card
                  key={ci}
                  rank={isHiddenCard ? '?' : card.rank}
                  suit={isHiddenCard ? '?' : card.suit}
                  hidden={isHiddenCard}
                  cardBack={cardBack}
                  isSelf={isSelf}
                  compact={compactOpponent}
                  revealAnim={p.revealed && !isSelf && !isHiddenCard}
                />
              );
            })}
          </div>

          {/* Dealer button */}
          {(gameState?.handInProgress || gameState?.firstHandStarted) && gameState?.dealerIndex === p.id && (
            <div
              className="absolute -bottom-2.5 left-1/2 -translate-x-1/2 text-[9px] sm:text-[10px] px-2 py-px rounded-full shadow font-bold whitespace-nowrap z-30"
              style={{ background: 'var(--button-primary)', color: '#10131c' }}
            >
              庄家
            </div>
          )}

          {showdownActive && !p.isSpectator && !compactOpponent && !p.holeCards?.some((c) => c?.hidden) && (
            <HandInfo
              holeCards={p.holeCards}
              communityCards={gameState?.communityCards}
              round={gameState?.currentRound}
              playerName={p.name}
              opponentsCount={opponentsCount}
              knownOpponentHands={knownOpponentHands}
              showEquity={true}
              simpleStrength={false}
              compactInline={isMobilePortrait}
            />
          )}
          {isSelf && showHandInfo && !p.folded && !p.isSpectator && !showdownActive && !p.holeCards?.some((c) => c?.hidden) && (
            <HandInfo
              holeCards={p.holeCards}
              communityCards={gameState?.communityCards}
              round={gameState?.currentRound}
              playerName={p.name}
              opponentsCount={opponentsCount}
              knownOpponentHands={null}
              showEquity={true}
              simpleStrength={false}
              compactInline={isMobilePortrait}
            />
          )}
        </div>
      </div>
    </div>
  );
}, (prevProps, nextProps) => {
  const prevP = prevProps.p;
  const nextP = nextProps.p;
  return (
    prevP.chips === nextP.chips &&
    prevP.folded === nextP.folded &&
    prevP.isAllIn === nextP.isAllIn &&
    prevP.ready === nextP.ready &&
    prevP.revealed === nextP.revealed &&
    prevP.isSpectator === nextP.isSpectator &&
    prevP.disconnected === nextP.disconnected &&
    prevP.currentBet === nextP.currentBet &&
    prevP.holeCards?.length === nextP.holeCards?.length &&
    prevP.holeCards?.[0]?.hidden === nextP.holeCards?.[0]?.hidden &&
    prevP.holeCards?.[0]?.rank === nextP.holeCards?.[0]?.rank &&
    prevP.holeCards?.[0]?.suit === nextP.holeCards?.[0]?.suit &&
    prevP.holeCards?.[1]?.hidden === nextP.holeCards?.[1]?.hidden &&
    prevP.holeCards?.[1]?.rank === nextP.holeCards?.[1]?.rank &&
    prevP.holeCards?.[1]?.suit === nextP.holeCards?.[1]?.suit &&
    prevP.lastAction?.type === nextP.lastAction?.type &&
    prevP.lastAction?.amount === nextP.lastAction?.amount &&
    prevProps.pos?.x === nextProps.pos?.x &&
    prevProps.pos?.y === nextProps.pos?.y &&
    prevProps.idx === nextProps.idx &&
    prevProps.isMobilePortrait === nextProps.isMobilePortrait
  );
});

export default PlayerSeat;