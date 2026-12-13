import React, { useState } from 'react';
import { IconX, IconCheck, IconArrowUp, IconZap, IconEye } from './icons.jsx';

function formatAmount(value) {
  if (value >= 1_000_000) return (value / 1_000_000).toFixed(1).replace(/\.0$/, '') + 'M';
  if (value >= 10_000) return (value / 1_000).toFixed(1).replace(/\.0$/, '') + 'K';
  return String(value);
}

export default function ActionButtons({
  onFold,
  onCheck,
  onCall,
  onRaise,
  onAllIn,
  toCall,
  minRaise,
  playerChips,
  currentPot,
  myTurn,
  canReveal,
  onReveal,
}) {
  const minRaiseAmount = toCall + minRaise;
  const [raiseAmountStr, setRaiseAmountStr] = useState(String(minRaiseAmount));
  const [raiseOpen, setRaiseOpen] = useState(false);

  const showCall = toCall > 0;
  const showCheck = toCall === 0;
  const canRaise = playerChips >= minRaiseAmount;
  const canCall = playerChips > 0 && showCall;
  const canAllIn = playerChips > 0;

  if (canReveal) {
    return (
      <div className="fixed bottom-4 right-4 z-50">
        <button className="action-btn action-btn--reveal" onClick={onReveal}>
          <IconEye size={15} /> 亮牌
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
    const raiseIncrement = Math.max(minRaise, selectedTotal - toCall);
    onRaise(raiseIncrement);
    setRaiseOpen(false);
  };

  const toggleRaisePanel = () => {
    if (!canRaise) return;
    if (!raiseOpen) setRaiseAmountStr(String(minRaiseAmount));
    setRaiseOpen(!raiseOpen);
  };

  const sliderStep = Math.max(1, minRaise);
  const parsedVal = parseRaiseAmount();
  const isSelectedAllIn = parsedVal >= playerChips;

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col items-end gap-2">
      {raiseOpen && (
        <div className="raise-panel animate-fadeIn">
          <div className="raise-panel-header">
            <span className="raise-panel-label">{isBet ? '下注金额' : '加注投入'}</span>
            <input
              type="text"
              inputMode="numeric"
              className="raise-input"
              value={raiseAmountStr}
              onChange={(e) => setRaiseAmountStr(e.target.value.replace(/[^0-9]/g, ''))}
              onBlur={() => setRaiseAmountStr(String(parseRaiseAmount()))}
              onKeyDown={(e) => e.key === 'Enter' && commitRaise()}
            />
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

          <button
            type="button"
            className={`action-btn ${isSelectedAllIn ? 'action-btn--allin' : 'action-btn--raise'} w-full`}
            onClick={commitRaise}
          >
            <IconCheck size={14} />{' '}
            {isSelectedAllIn
              ? `全下 (All-in) ${formatAmount(playerChips)}`
              : `确认${isBet ? '下注' : '加注'} ${formatAmount(parsedVal)}`}
          </button>
        </div>
      )}

      <div className="action-bar">
        <button type="button" className="action-btn action-btn--fold" onClick={onFold}>
          <IconX size={13} /> 弃牌
        </button>

        {showCheck && (
          <button type="button" className="action-btn action-btn--check" onClick={onCheck}>
            <IconCheck size={15} /> 过牌
          </button>
        )}

        {canCall && (
          <button type="button" className="action-btn action-btn--call" onClick={onCall}>
            <IconCheck size={15} /> 跟注
            <span className="action-amount">{formatAmount(Math.min(toCall, playerChips))}</span>
          </button>
        )}

        <button
          type="button"
          className="action-btn action-btn--raise"
          onClick={toggleRaisePanel}
          disabled={!canRaise}
        >
          <IconArrowUp size={14} /> {isBet ? '下注' : '加注'}
        </button>

        {canAllIn && (
          <button type="button" className="action-btn action-btn--allin" onClick={onAllIn}>
            <IconZap size={14} /> 全下 (All-in)
            <span className="action-amount">{formatAmount(playerChips)}</span>
          </button>
        )}
      </div>
    </div>
  );
}
