import React, { useMemo } from 'react';
import { IconFlame, getSuitIcon } from './icons.jsx';
import { calculateEquity, getBestHandName } from '../utils/equity.js';
import { formatStack, translateHandName, translateRoundName } from '../utils/i18n.js';

function ShowdownMiniCard({ card, delayMs = 0 }) {
  if (!card || card.hidden || !card.rank) return null;
  const Suit = getSuitIcon(card.suit);
  const isRed = card.suit === '♥' || card.suit === '♦';
  return (
    <span
      className="card-flip-3d inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-[5px] font-extrabold text-[11px] sm:text-xs shadow border shrink-0 select-none"
      style={{
        backgroundColor: '#ffffff',
        borderColor: 'rgba(212, 175, 55, 0.55)',
        color: isRed ? '#dc2626' : '#0f172a',
        lineHeight: 1.1,
        animationDelay: `${delayMs}ms`,
      }}
    >
      <span>{card.rank}</span>
      {Suit && <Suit size={10} />}
    </span>
  );
}

const BAR_COLORS = [
  'linear-gradient(90deg, #22c55e 0%, #4ade80 100%)',
  'linear-gradient(90deg, #f59e0b 0%, #fbbf24 100%)',
  'linear-gradient(90deg, #38bdf8 0%, #818cf8 100%)',
  'linear-gradient(90deg, #f43f5e 0%, #fb7185 100%)',
];

export default function AllInShowdownOverlay({
  gameState,
  chipDisplayUnit = 'chips',
}) {
  const isRunout = Boolean(gameState?.isAllInRunout && gameState?.handInProgress && !gameState?.winner);

  const contenders = useMemo(() => {
    if (!isRunout || !Array.isArray(gameState?.players)) return [];
    const active = gameState.players.filter(
      (p) =>
        !p.isSpectator &&
        !p.folded &&
        Array.isArray(p.holeCards) &&
        p.holeCards.length === 2 &&
        !p.holeCards.some((c) => c?.hidden || !c?.rank)
    );
    if (active.length < 2) return [];

    const board = gameState.communityCards || [];
    const computed = active.map((p) => {
      const otherHands = active.filter((o) => o.id !== p.id).map((o) => o.holeCards);
      const eq = calculateEquity(p.holeCards, board, otherHands.length, otherHands.length <= 3 ? otherHands : null);
      const pct = Math.round((eq.win + (eq.tie || 0) / active.length) * 100);
      const handName = translateHandName(getBestHandName(p.holeCards, board));
      return {
        id: p.id,
        name: p.name,
        holeCards: p.holeCards,
        equityPct: Math.max(0, Math.min(100, pct)),
        handName,
      };
    });

    // Normalize percentages smoothly so displayed shares sum close to 100% when 2-way
    if (computed.length === 2) {
      const total = computed[0].equityPct + computed[1].equityPct;
      if (total > 0 && total !== 100) {
        computed[1].equityPct = Math.max(0, 100 - computed[0].equityPct);
      }
    }

    const maxEq = Math.max(...computed.map((c) => c.equityPct));
    return computed
      .map((c, idx) => ({
        ...c,
        isLeading: c.equityPct === maxEq && maxEq > 0,
        colorIndex: idx,
      }))
      .sort((a, b) => b.equityPct - a.equityPct);
  }, [isRunout, gameState?.players, gameState?.communityCards]);

  if (!isRunout || contenders.length < 2) return null;

  const bigBlind = gameState?.bigBlind || 20;
  const potText = formatStack(gameState.totalPot || 0, { unit: chipDisplayUnit, bigBlind, compact: true });
  const roundLabel = translateRoundName(gameState.currentRound);
  const streetHint =
    gameState.currentRound === 'river'
      ? '河牌已落 · 准备结算'
      : gameState.currentRound === 'turn'
      ? '等待河牌开出...'
      : gameState.currentRound === 'flop'
      ? '等待转牌开出...'
      : '全下亮牌 · 跑马开启';

  return (
    <>
      {/* GG-style crimson/gold dramatic edge vignette */}
      <div
        data-testid="allin-vignette"
        className="fixed inset-0 pointer-events-none z-[35] allin-vignette-pulse"
        style={{
          background:
            'radial-gradient(ellipse at center, transparent 52%, rgba(185, 28, 28, 0.24) 84%, rgba(127, 29, 29, 0.48) 100%)',
        }}
      />

      {/* Compact GG-style All-In Showdown Equity HUD (top-center on mobile, bottom-right on desktop so top seats stay unobstructed) */}
      <div
        data-testid="allin-showdown-bar"
        className="fixed top-[52px] left-1/2 -translate-x-1/2 sm:top-auto sm:bottom-5 sm:right-5 sm:left-auto sm:translate-x-0 z-[75] w-[min(358px,calc(100vw-16px))] sm:w-[372px] pointer-events-none animate-fadeIn"
      >
        <div
          className="rounded-2xl px-3 py-2 sm:px-3.5 sm:py-2.5 shadow-2xl backdrop-blur-md"
          style={{
            background: 'linear-gradient(160deg, rgba(24, 10, 16, 0.94) 0%, rgba(10, 12, 22, 0.95) 100%)',
            border: '1px solid rgba(245, 158, 11, 0.55)',
            boxShadow: '0 10px 35px rgba(0, 0, 0, 0.65), 0 0 24px rgba(239, 68, 68, 0.28)',
          }}
        >
          {/* Banner header */}
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] sm:text-[11px] font-black tracking-wider bg-gradient-to-r from-red-600 to-amber-500 text-white shadow">
                <IconFlame size={11} /> ALL-IN 对决
              </span>
              <span className="text-[10px] sm:text-[11px] font-semibold truncate" style={{ color: '#fcd34d' }}>
                {roundLabel} · {streetHint}
              </span>
            </div>
            <span className="text-[10px] sm:text-xs font-mono font-bold shrink-0" style={{ color: 'var(--accent)' }}>
              底池 {potText}
            </span>
          </div>

          {/* 2-way split bar (GG Poker iconic tug-of-war equity bar) */}
          {contenders.length === 2 && (
            <div className="w-full h-1.5 rounded-full overflow-hidden flex bg-white/10 mb-2">
              <div
                className="h-full transition-all duration-500"
                style={{ width: `${contenders[0].equityPct}%`, background: BAR_COLORS[0] }}
              />
              <div
                className="h-full transition-all duration-500"
                style={{ width: `${contenders[1].equityPct}%`, background: BAR_COLORS[3] }}
              />
            </div>
          )}

          {/* Contender rows (compact so even 3-4 way all-in stays slim) */}
          <div className="space-y-1">
            {contenders.slice(0, 4).map((c, idx) => (
              <div
                key={c.id}
                data-testid="allin-contender-row"
                className="flex items-center justify-between gap-2 rounded-lg px-2 py-1"
                style={{
                  background: c.isLeading ? 'rgba(34, 197, 94, 0.14)' : 'rgba(255, 255, 255, 0.04)',
                  border: `1px solid ${c.isLeading ? 'rgba(74, 222, 128, 0.4)' : 'rgba(255, 255, 255, 0.08)'}`,
                }}
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <div className="flex items-center gap-0.5 shrink-0">
                    <ShowdownMiniCard card={c.holeCards[0]} delayMs={idx * 70} />
                    <ShowdownMiniCard card={c.holeCards[1]} delayMs={idx * 70 + 90} />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1">
                      <span className="text-[11px] sm:text-xs font-bold truncate max-w-[76px] sm:max-w-[110px]" style={{ color: '#f8fafc' }}>
                        {c.name}
                      </span>
                      {c.isLeading && (
                        <span className="text-[9px] px-1 py-px rounded bg-emerald-500/25 text-emerald-300 font-bold whitespace-nowrap">
                          领先
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] truncate" style={{ color: '#cbd5e1' }}>
                      {c.handName}
                    </div>
                  </div>
                </div>

                {/* Live Equity percentage */}
                <div className="flex items-center gap-1.5 shrink-0">
                  {contenders.length > 2 && (
                    <div className="w-12 sm:w-16 h-1.5 rounded-full overflow-hidden bg-white/10">
                      <div
                        className="h-full transition-all duration-500"
                        style={{
                          width: `${c.equityPct}%`,
                          background: BAR_COLORS[idx % BAR_COLORS.length],
                        }}
                      />
                    </div>
                  )}
                  <span
                    data-testid="allin-equity-pct"
                    className="font-mono font-black text-xs sm:text-sm min-w-[38px] text-right"
                    style={{ color: c.isLeading ? '#4ade80' : '#fca5a5' }}
                  >
                    {c.equityPct}%
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
