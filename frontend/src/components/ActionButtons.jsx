import React, { useState, useEffect } from 'react';
import { IconX, IconCheck, IconArrowUp, IconZap, IconEye, getSuitIcon } from './icons.jsx';
import { formatStack } from '../utils/i18n.js';

function MiniCardBadge({ card }) {
  if (!card || card.hidden || !card.rank) return null;
  const Suit = getSuitIcon(card.suit);
  const isRed = card.suit === '♥' || card.suit === '♦';
  return (
    <span
      className="inline-flex items-center gap-0.5 px-2 py-0.5 min-h-[22px] rounded-md font-extrabold text-xs shadow-sm border"
      style={{
        backgroundColor: '#ffffff',
        borderColor: 'rgba(15, 23, 42, 0.25)',
        color: isRed ? '#dc2626' : '#0f172a',
        lineHeight: 1.1,
      }}
    >
      <span>{card.rank}</span>
      {Suit && <Suit size={10} />}
    </span>
  );
}

export default function ActionButtons({
  onFold,
  onCheck,
  onCall,
  onRaise,
  onAllIn,
  toCall,
  minRaise,
  bigBlind = 20,
  chipDisplayUnit = 'chips',
  playerChips,
  currentPot,
  holeCards = [],
  myTurn,
  canReveal,
  onReveal,
}) {
  const effectiveMinRaise = Math.max(1, Number(minRaise) || 20);
  const minRaiseAmount = toCall + effectiveMinRaise;
  const [raiseAmountStr, setRaiseAmountStr] = useState(String(minRaiseAmount));
  const [raiseOpen, setRaiseOpen] = useState(false);

  const fmtAmount = (value) => formatStack(value, { unit: chipDisplayUnit, bigBlind, compact: true });

  useEffect(() => {
    setRaiseOpen(false);
    setRaiseAmountStr(String(Math.min(minRaiseAmount, Math.max(playerChips, minRaiseAmount))));
  }, [myTurn, minRaiseAmount, playerChips]);

  const showCall = toCall > 0;
  const showCheck = toCall === 0;
  const canRaise = playerChips >= minRaiseAmount;
  const canCall = playerChips > 0 && showCall;
  const canAllIn = playerChips > 0;

  if (canReveal) {
    return (
      <div
        className="fixed bottom-0 left-0 right-0 sm:left-auto sm:bottom-4 sm:right-4 z-50 p-2.5 sm:p-0"
        style={{ paddingBottom: 'max(10px, env(safe-area-inset-bottom))' }}
      >
        <button
          type="button"
          className="action-btn action-btn--reveal w-full sm:w-auto"
          onClick={onReveal}
        >
          <IconEye size={15} /> 亮牌展示
        </button>
      </div>
    );
  }

  if (!myTurn) return null;

  const isBet = toCall === 0;
  const clamp = (v) => Math.min(Math.max(Math.floor(v), minRaiseAmount), playerChips);

  const parseRaiseAmount = () => {
    let val = parseInt(raiseAmountStr, 10);
    if (isNaN(val) || val < minRaiseAmount) val = minRaiseAmount;
    if (val > playerChips) val = playerChips;
    return val;
  };

  const presets = [
    { label: '1/3池', value: Math.round(currentPot / 3), isAllIn: false },
    { label: '1/2池', value: Math.round(currentPot / 2), isAllIn: false },
    { label: '3/4池', value: Math.round(currentPot * 0.75), isAllIn: false },
    { label: '满池', value: currentPot, isAllIn: false },
    { label: 'All-in', value: playerChips, isAllIn: true },
  ];

  const commitRaise = () => {
    const selectedTotal = parseRaiseAmount();
    if (selectedTotal >= playerChips) {
      onAllIn();
      setRaiseOpen(false);
      return;
    }
    const raiseIncrement = Math.max(effectiveMinRaise, selectedTotal - toCall);
    onRaise(raiseIncrement);
    setRaiseOpen(false);
  };

  const toggleRaisePanel = () => {
    if (!canRaise) return;
    if (!raiseOpen) {
      setRaiseAmountStr(String(Math.min(minRaiseAmount, playerChips)));
    }
    setRaiseOpen((prev) => !prev);
  };

  const sliderStep = Math.max(1, effectiveMinRaise);
  const parsedVal = parseRaiseAmount();
  const isSelectedAllIn = parsedVal >= playerChips;
  const effectiveCall = Math.min(toCall, playerChips);
  const visibleHoleCards = (holeCards || []).filter((c) => c && !c.hidden && c.rank);

  return (
    <div
      className="fixed bottom-0 left-0 right-0 sm:left-auto sm:bottom-4 sm:right-4 z-[60] flex flex-col items-stretch sm:items-end gap-1.5 px-2.5 pt-1 sm:p-0 pointer-events-none"
      data-testid="action-dock"
      style={{ paddingBottom: 'max(8px, env(safe-area-inset-bottom))' }}
    >
      {/* Compact non-blocking raise panel with inline Hero hole cards + remaining chips on mobile (BUG-004) */}
      {raiseOpen && (
        <div className="raise-panel pointer-events-auto w-full sm:w-[320px]" data-testid="raise-panel">
          <div className="raise-panel-header">
            {/* Mobile inline Hero summary so own hole cards + remaining chips stay visible while raising */}
            <div className="flex sm:hidden items-center gap-1.5 min-w-0" data-testid="raise-hero-strip">
              <div className="flex items-center gap-1 shrink-0">
                {visibleHoleCards.map((card, i) => (
                  <MiniCardBadge key={i} card={card} />
                ))}
              </div>
              <span className="text-[11px] font-mono font-bold truncate" style={{ color: '#5fd08a' }}>
                余 {fmtAmount(playerChips)}
              </span>
            </div>

            {/* Desktop label */}
            <span className="hidden sm:inline raise-panel-label">
              {isBet ? '下注金额' : '加注投入'}
              {chipDisplayUnit === 'bb' ? `（${fmtAmount(parsedVal)}）` : ''}
            </span>

            <div className="flex items-center gap-1.5 shrink-0">
              <input
                type="text"
                inputMode="numeric"
                className="raise-input"
                aria-label={isBet ? '下注金额' : '加注投入'}
                value={raiseAmountStr}
                onChange={(e) => setRaiseAmountStr(e.target.value.replace(/[^0-9]/g, ''))}
                onBlur={() => setRaiseAmountStr(String(parseRaiseAmount()))}
                onKeyDown={(e) => e.key === 'Enter' && commitRaise()}
              />
              <button
                type="button"
                onClick={() => setRaiseOpen(false)}
                className="p-1.5 rounded-lg hover:bg-white/10"
                style={{ color: 'var(--text-muted)' }}
                aria-label="收起加注面板"
              >
                <IconX size={14} />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-5 gap-1.5">
            {presets.map((p) => (
              <button
                key={p.label}
                type="button"
                className="raise-chip"
                onClick={() => setRaiseAmountStr(String(p.isAllIn ? playerChips : clamp(p.value)))}
              >
                {p.label}
              </button>
            ))}
          </div>

          <input
            type="range"
            className="raise-slider"
            min={minRaiseAmount}
            max={Math.max(playerChips, minRaiseAmount)}
            step={sliderStep}
            value={parsedVal}
            onChange={(e) => setRaiseAmountStr(e.target.value)}
          />

          <button
            type="button"
            className={`action-btn ${isSelectedAllIn ? 'action-btn--allin' : 'action-btn--raise'} w-full`}
            onClick={commitRaise}
          >
            <IconCheck size={14} />
            <span>
              {isSelectedAllIn
                ? `确认全下 (All-in) ${fmtAmount(playerChips)}`
                : `确认${isBet ? '下注' : '加注'} ${fmtAmount(parsedVal)}`}
            </span>
          </button>
        </div>
      )}

      {/* Mobile fixed bottom 3-button thumb dock + Desktop 4-button casino bar */}
      <div className="action-bar pointer-events-auto">
        <button
          type="button"
          className="action-btn action-btn--fold"
          onClick={onFold}
        >
          <IconX size={13} />
          <span>弃牌</span>
        </button>

        {showCheck && (
          <button
            type="button"
            className="action-btn action-btn--check"
            onClick={onCheck}
          >
            <IconCheck size={15} />
            <span>过牌</span>
          </button>
        )}

        {canCall && (
          <button
            type="button"
            className="action-btn action-btn--call"
            onClick={onCall}
          >
            <IconCheck size={14} />
            <span>跟注</span>
            <span className="action-amount">{fmtAmount(effectiveCall)}</span>
          </button>
        )}

        {canRaise ? (
          <button
            type="button"
            className="action-btn action-btn--raise"
            onClick={toggleRaisePanel}
          >
            <IconArrowUp size={14} />
            <span>{isBet ? '下注' : '加注'}</span>
          </button>
        ) : (
          canAllIn && (
            <button
              type="button"
              className="action-btn action-btn--allin action-btn--mobile-only"
              onClick={onAllIn}
            >
              <IconZap size={14} />
              <span>全下</span>
              <span className="action-amount">{fmtAmount(playerChips)}</span>
            </button>
          )
        )}

        {/* Dedicated All-in shortcut button on desktop bar (mobile accesses All-in inside raise drawer or when short-stacked) */}
        {canAllIn && (
          <button
            type="button"
            className="action-btn action-btn--allin action-btn--desktop-only"
            onClick={onAllIn}
          >
            <IconZap size={14} />
            <span>全下 (All-in)</span>
            <span className="action-amount">{fmtAmount(playerChips)}</span>
          </button>
        )}
      </div>
    </div>
  );
}
