import React from 'react';
import Card from './Card.jsx';
import ChipStack from './ChipStack.jsx';
import { SuitSpade } from './icons.jsx';
import { formatStack, translateRoundName } from '../utils/i18n.js';

export default function Table({
  tableRef,
  gameState,
  newCardIndices,
  prevCommunityLengthRef,
  isMobilePortrait = false,
  chipDisplayUnit = 'chips',
}) {
  const bigBlind = gameState?.bigBlind || 20;
  const isAllInRunout = Boolean(gameState?.isAllInRunout);
  const potLabel = formatStack(gameState.totalPot, { unit: chipDisplayUnit, bigBlind, compact: true });

  return (
    <div className="relative w-full h-full pointer-events-none">
      {/* Outer rail: vertical oval on mobile portrait, horizontal oval on desktop */}
      <div
        ref={tableRef}
        className={
          isMobilePortrait
            ? `absolute left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-[999px] game-table ${isAllInRunout ? 'allin-table-pulse' : ''}`
            : `absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[60%] max-w-[760px] h-[52%] max-h-[390px] rounded-[50%] game-table ${isAllInRunout ? 'allin-table-pulse' : ''}`
        }
        style={{
          ...(isMobilePortrait
            ? {
                top: '40%',
                width: '64%',
                maxWidth: '272px',
                height: '55%',
                maxHeight: '400px',
                padding: '9px',
              }
            : {
                padding: '16px',
              }),
          background: 'var(--table-rim)',
          boxShadow: isAllInRunout
            ? '0 20px 65px rgba(220, 38, 38, 0.45), 0 0 58px rgba(245, 158, 11, 0.35)'
            : '0 20px 60px rgba(0,0,0,0.6), 0 0 46px var(--accent-soft)',
          border: isAllInRunout ? '1.5px solid rgba(248, 113, 113, 0.7)' : '1px solid rgba(0,0,0,0.65)',
        }}
      >
        {/* Inner felt */}
        <div
          className={`w-full h-full ${isMobilePortrait ? 'rounded-[999px]' : 'rounded-[50%]'} flex items-center justify-center relative`}
          style={{
            background: 'var(--table-felt)',
            boxShadow:
              'inset 0 4px 18px rgba(0,0,0,0.65), inset 0 0 90px rgba(0,0,0,0.35), inset 0 1px 0 rgba(255,255,255,0.08)',
            border: '1px solid rgba(0,0,0,0.5)',
          }}
        >
          {/* Betting line */}
          <div
            className={`absolute ${isMobilePortrait ? 'rounded-[999px]' : 'rounded-[50%]'} pointer-events-none`}
            style={{
              inset: isMobilePortrait ? '8%' : '11%',
              border: '1.5px solid rgba(255,255,255,0.09)',
            }}
          />
          <SuitSpade
            size={isMobilePortrait ? 72 : 110}
            style={{
              position: 'absolute',
              opacity: 0.06,
              color: '#ffffff',
              pointerEvents: 'none',
            }}
          />

          {/* Center pot + community cards */}
          <div
            className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-1 sm:gap-2 z-20 pointer-events-auto"
          >
            {isMobilePortrait ? (
              <div
                data-testid="table-pot-pill"
                className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold shadow-lg whitespace-nowrap"
                style={{
                  background: 'var(--pot-bg)',
                  border: '1px solid var(--panel-border)',
                  color: 'var(--accent)',
                }}
              >
                <span>底池 {potLabel}</span>
                <span className="opacity-40">|</span>
                <span style={{ color: 'var(--text-primary)' }}>
                  {translateRoundName(gameState.currentRound)}
                </span>
              </div>
            ) : (
              <div className="pot-chip-stack flex flex-col items-center" data-testid="table-pot-pill">
                <span className="text-[11px] font-semibold tracking-wider mb-0.5 whitespace-nowrap" style={{ color: 'var(--accent)' }}>
                  底池 {potLabel} · {translateRoundName(gameState.currentRound)}
                </span>
                <ChipStack amount={gameState.totalPot} displayUnit={chipDisplayUnit} bigBlind={bigBlind} />
              </div>
            )}

            <div
              data-testid="community-cards-box"
              className={`flex items-center justify-center gap-1 sm:gap-2.5 p-1.5 sm:p-3 rounded-2xl backdrop-blur-sm shadow-xl ${isAllInRunout ? 'ring-1 ring-amber-400/50' : ''}`}
              style={{
                background: 'var(--pot-bg)',
                border: '1px solid var(--panel-border)',
              }}
            >
              {gameState.communityCards.map((card, i) => {
                const isNew = newCardIndices.includes(i);
                const isDramaticStreet = isAllInRunout && isNew && i >= 3;
                return (
                  <div
                    key={i}
                    className={
                      isDramaticStreet
                        ? 'card-allin-drama'
                        : isNew
                        ? 'card-reveal-spin'
                        : ''
                    }
                    style={{
                      animationDelay: isNew && !isDramaticStreet
                        ? `${(i - (prevCommunityLengthRef.current - newCardIndices.length)) * 0.15}s`
                        : '0s',
                    }}
                  >
                    <Card rank={card.rank} suit={card.suit} isCommunity={true} />
                  </div>
                );
              })}
              {gameState.communityCards.length === 0 && (
                <div className="text-xs tracking-[0.2em] py-2.5 px-3 whitespace-nowrap" style={{ color: 'var(--text-muted)' }}>
                  等待发牌
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
