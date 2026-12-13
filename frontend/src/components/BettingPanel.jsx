import React, { useState } from 'react';
import { IconDices } from './icons.jsx';

export default function BettingPanel({ ws, playerId, players, currentRound, chipAmount }) {
  const [selectedTarget, setSelectedTarget] = useState('');
  const [betAmount, setBetAmount] = useState('');
  const [message, setMessage] = useState('');
  const [hasBet, setHasBet] = useState(false);

  const isEligible = (currentRound !== 'river' && currentRound !== 'showdown');

  const handlePlaceBet = () => {
    let amount = parseInt(betAmount, 10);
    if (isNaN(amount)) amount = 10;
    if (!selectedTarget) {
      setMessage('请选择一名看好的玩家');
      return;
    }
    if (amount < 10) {
      setMessage('最低下注 10 筹码');
      return;
    }
    const maxBet = Math.floor(chipAmount * 0.5);
    if (amount > maxBet) {
      setMessage(`最高可下注持有筹码的 50%（${maxBet}）`);
      return;
    }
    ws.send(JSON.stringify({ type: 'sideBet', targetId: selectedTarget, amount: amount }));
    setHasBet(true);
    setMessage('外围竞猜已下注！');
    setTimeout(() => setMessage(''), 3000);
  };

  const setPercentage = (percent) => {
    let amount = Math.floor(chipAmount * percent / 100);
    if (amount < 10) amount = 10;
    else if (amount > Math.floor(chipAmount * 0.5)) amount = Math.floor(chipAmount * 0.5);
    setBetAmount(amount.toString());
  };

  if (!isEligible) return null;
  if (hasBet) return (
    <div
      className="fixed bottom-24 right-3 sm:right-4 z-20 px-3 py-2 rounded-lg text-xs backdrop-blur-md"
      style={{ background: 'var(--seat-bg)', border: '1px solid var(--panel-border)', color: '#5fd08a' }}
    >
      外围竞猜已下注
    </div>
  );

  const activePlayers = players.filter(p => !p.folded && !p.isAllIn && p.id !== playerId);

  return (
    <div
      className="fixed bottom-20 sm:bottom-24 right-3 sm:right-4 z-20 backdrop-blur-md rounded-xl p-3 w-[min(17.5rem,calc(100vw-24px))] text-sm shadow-xl"
      style={{
        backgroundColor: 'var(--sidebet-bg)',
        border: '1px solid var(--sidebet-border)',
        color: 'var(--sidebet-text)',
      }}
    >
      <div className="font-bold text-center mb-2 flex items-center justify-center gap-1.5 text-xs sm:text-sm" style={{ color: 'var(--sidebet-text)' }}>
        <IconDices size={15} /> 外围竞猜（赔率 1.5x）
      </div>
      <select
        className="w-full rounded-lg p-1.5 mb-2 text-xs outline-none"
        style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid var(--panel-border)', color: 'var(--text-primary)' }}
        value={selectedTarget}
        onChange={(e) => setSelectedTarget(e.target.value)}
      >
        <option value="" style={{ color: '#111' }}>选择看好获胜的玩家...</option>
        {activePlayers.map(p => <option key={p.id} value={p.id} style={{ color: '#111' }}>{p.name}（筹码 {p.chips}）</option>)}
      </select>
      <div className="flex gap-1.5 mb-2">
        {[10, 20, 50].map(pct => (
          <button
            key={pct}
            onClick={() => setPercentage(pct)}
            className="flex-1 px-2 py-1 rounded text-xs font-semibold transition-all hover:brightness-125"
            style={{ background: 'var(--accent-soft)', border: '1px solid var(--panel-border)', color: 'var(--accent)' }}
          >
            {pct}%
          </button>
        ))}
      </div>
      <div className="flex gap-2">
        <input
          type="number"
          placeholder="下注额"
          value={betAmount}
          onChange={(e) => setBetAmount(e.target.value)}
          className="flex-1 min-w-0 rounded-lg p-1.5 text-xs outline-none"
          style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid var(--panel-border)', color: 'var(--text-primary)' }}
        />
        <button
          onClick={handlePlaceBet}
          className="px-3.5 py-1 rounded-lg text-xs font-bold transition-all hover:brightness-110 shrink-0"
          style={{ background: 'var(--button-primary)', color: '#10131c' }}
        >
          下注
        </button>
      </div>
      {message && (
        <div className="text-xs text-center mt-2" style={{ color: 'var(--accent)' }}>{message}</div>
      )}
      <div className="text-[11px] mt-1.5" style={{ color: 'var(--text-muted)' }}>猜中本手赢家即可获得 1.5 倍筹码！</div>
    </div>
  );
}
