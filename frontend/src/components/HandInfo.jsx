import React, { useMemo } from 'react';
import { calculateEquity, getBestHandName, getRelativeStrength } from '../utils/equity.js';
import { translateHandName } from '../utils/i18n.js';

export default function HandInfo({
  holeCards,
  communityCards,
  round,
  playerName,
  opponentsCount,
  knownOpponentHands = null,
  showEquity = true,
  simpleStrength = false,
  compactInline = false,
}) {
  const { equity, handName, strengthPercent } = useMemo(() => {
    if (!holeCards || holeCards.length < 2 || holeCards.some((c) => c?.hidden || !c?.rank)) {
      return { equity: null, handName: '', strengthPercent: null };
    }
    let equityResult = null;
    if (showEquity && !simpleStrength) {
      const useExact = knownOpponentHands && knownOpponentHands.length <= 3;
      const effectiveOpponents = useExact ? knownOpponentHands.length : opponentsCount;
      const hands = useExact ? knownOpponentHands : null;
      equityResult = calculateEquity(holeCards, communityCards, effectiveOpponents, hands);
    }
    const name = getBestHandName(holeCards, communityCards);
    let strength = null;
    if (simpleStrength && knownOpponentHands && knownOpponentHands.length > 0) {
      strength = getRelativeStrength(holeCards, communityCards, knownOpponentHands);
    }
    return { equity: equityResult, handName: name, strengthPercent: strength };
  }, [holeCards, communityCards, opponentsCount, knownOpponentHands, showEquity, simpleStrength]);

  const effectiveOpponentsCount =
    knownOpponentHands && knownOpponentHands.length <= 3
      ? knownOpponentHands.length
      : Math.max(1, Number(opponentsCount) || 1);
  const equityPercent = equity
    ? Math.round((equity.win + (equity.tie || 0) / Math.max(2, effectiveOpponentsCount + 1)) * 100)
    : null;
  const displayPercent = simpleStrength ? strengthPercent : equityPercent;

  const getBarColor = (pct) => {
    if (pct >= 65) return '#22c55e';
    if (pct >= 45) return '#eab308';
    if (pct >= 25) return '#f97316';
    return '#ef4444';
  };

  if (compactInline) {
    return (
      <div
        data-testid="hand-info-badge"
        className="absolute -top-6 left-1/2 -translate-x-1/2 z-30 flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap shadow-lg pointer-events-none"
        style={{
          backgroundColor: 'var(--handinfo-bg)',
          border: '1px solid var(--handinfo-border)',
          color: 'var(--text-primary)',
        }}
      >
        <span style={{ color: 'var(--accent)' }}>{handName ? translateHandName(handName) : '...'}</span>
        {displayPercent !== null && (
          <>
            <span className="opacity-40">·</span>
            <span
              className="w-1.5 h-1.5 rounded-full shrink-0"
              style={{ backgroundColor: getBarColor(displayPercent) }}
            />
            <span className="font-mono">{simpleStrength ? '牌力' : '胜率'} {displayPercent}%</span>
          </>
        )}
      </div>
    );
  }

  return (
    <div
      data-testid="hand-info-badge"
      className="mt-1.5 text-[10px] sm:text-xs text-white space-y-1"
      style={{
        backgroundColor: 'var(--handinfo-bg)',
        border: '1px solid var(--handinfo-border)',
        borderRadius: '0.625rem',
        padding: '0.35rem 0.5rem',
      }}
    >
      <div className="flex items-center justify-between gap-1">
        <span className="truncate text-gray-300">{playerName}</span>
        <span className="font-bold whitespace-nowrap" style={{ color: 'var(--accent)' }}>
          {handName ? translateHandName(handName) : '...'}
        </span>
      </div>
      {displayPercent !== null && (
        <div>
          <div className="flex justify-between text-[10px]">
            <span>{simpleStrength ? '相对牌力' : '胜率'}</span>
            <span className="font-mono font-semibold">{displayPercent}%</span>
          </div>
          <div className="w-full h-1.5 bg-gray-800 rounded-full overflow-hidden mt-0.5">
            <div
              className="h-full transition-all duration-500"
              style={{
                width: `${displayPercent}%`,
                backgroundColor: getBarColor(displayPercent),
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}