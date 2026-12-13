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
}) {
  const { equity, handName, strengthPercent } = useMemo(() => {
    if (!holeCards || holeCards.length < 2) {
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

  const equityPercent = equity ? Math.round(equity.win * 100) : null;
  const displayPercent = simpleStrength ? strengthPercent : equityPercent;

  const getBarColor = (pct) => {
    if (pct >= 70) return '#ef4444';
    if (pct >= 50) return '#f97316';
    if (pct >= 30) return '#eab308';
    return '#22c55e';
  };

  return (
    <div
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