import React, { useState } from 'react';
import {
  IconTrophy,
  IconMedal,
  IconCoins,
  IconCards,
  IconX,
  IconSparkles,
  IconTrendingUp,
  IconChevronDown,
  IconChevronUp,
} from './icons.jsx';
import { formatStack, translateHandName, translateRoundName } from '../utils/i18n.js';

function StatRow({ icon: Icon, label, value }) {
  return (
    <div className="flex justify-between items-center gap-2">
      <span className="flex items-center gap-1.5 whitespace-nowrap" style={{ color: 'var(--text-muted)' }}>
        <Icon size={12} /> {label}
      </span>
      <span className="font-semibold truncate" style={{ color: 'var(--text-primary)' }}>{value}</span>
    </div>
  );
}

export default function Leaderboard({
  players,
  currentRound,
  mobileOpen = false,
  onMobileClose = null,
  chipDisplayUnit = 'chips',
  bigBlind = 20,
}) {
  const [isMinimized, setIsMinimized] = useState(true);
  const [expandedPlayer, setExpandedPlayer] = useState(null);
  const activePlayers = players.filter(p => !p.isSpectator);
  const sorted = [...activePlayers].sort((a, b) => (b.score || 0) - (a.score || 0) || b.chips - a.chips);
  const fmtStack = (amt) => formatStack(amt, { unit: chipDisplayUnit, bigBlind, compact: true });

  const togglePlayer = (id) => {
    setExpandedPlayer(prev => prev === id ? null : id);
  };

  const renderListBody = () => (
    <>
      <div className="text-xs text-center mt-1.5 mb-1" style={{ color: 'var(--text-muted)' }}>
        当前阶段：<span style={{ color: 'var(--text-primary)' }} className="font-semibold">{translateRoundName(currentRound)}</span>
      </div>
      <div className="max-h-72 overflow-y-auto px-2 pb-2 space-y-1 settings-scroll">
        {sorted.map((p, i) => (
          <div key={p.id}>
            <div
              className="flex justify-between items-center text-sm rounded-lg px-2 py-1.5 cursor-pointer transition-colors hover:brightness-125"
              style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid transparent' }}
              onClick={() => togglePlayer(p.id)}
            >
              <div className="flex gap-2 items-center min-w-0">
                <span className="font-bold w-5 shrink-0" style={{ color: 'var(--accent)' }}>{i + 1}</span>
                <span className="truncate max-w-[96px]" style={{ color: 'var(--text-primary)' }}>{p.name}</span>
              </div>
              <div className="flex gap-2.5 text-xs shrink-0">
                <span className="flex items-center gap-1" style={{ color: '#e8c96a' }}>
                  <IconMedal size={12} /> {p.score || 0}
                </span>
                <span className="flex items-center gap-1 font-mono" style={{ color: '#5fd08a' }}>
                  <IconCoins size={12} /> {fmtStack(p.chips)}
                </span>
              </div>
            </div>
            {expandedPlayer === p.id && p.stats && (
              <div
                className="rounded-lg mt-1 mb-1 p-2 text-xs space-y-1"
                style={{ background: 'rgba(0,0,0,0.35)', border: '1px solid var(--panel-border)' }}
              >
                <StatRow icon={IconCards} label="参与手数" value={p.stats.handsPlayed} />
                <StatRow icon={IconTrophy} label="赢池次数" value={p.stats.potsWon} />
                <StatRow icon={IconX} label="负局" value={p.stats.losses} />
                <StatRow icon={IconCoins} label="最大底池" value={fmtStack(p.stats.biggestPot)} />
                <StatRow icon={IconSparkles} label="最佳牌型" value={p.stats.bestHand ? translateHandName(p.stats.bestHand) : '暂无'} />
                {p.stats.handsPlayed > 0 && (
                  <StatRow
                    icon={IconTrendingUp}
                    label="胜率"
                    value={`${Math.round((p.stats.potsWon / p.stats.handsPlayed) * 100)}%`}
                  />
                )}
              </div>
            )}
          </div>
        ))}
        {activePlayers.length === 0 && (
          <div className="text-center text-xs py-3" style={{ color: 'var(--text-muted)' }}>暂无在座玩家</div>
        )}
      </div>
      <div
        className="text-[11px] text-center py-1.5"
        style={{ borderTop: '1px solid var(--panel-border)', color: 'var(--text-muted)' }}
      >
        积分 = 赢下轮次 · 点击玩家查看统计
      </div>
    </>
  );

  return (
    <>
      {/* Desktop floating leaderboard (hidden on mobile; opened from compact toolbar on mobile) */}
      <div
        className={`hidden sm:block fixed top-14 left-3 z-30 rounded-xl shadow-2xl backdrop-blur-md transition-all duration-300 ${isMinimized ? 'w-auto' : 'w-64'}`}
        style={{ background: 'var(--panel-bg)', border: '1px solid var(--panel-border)' }}
      >
        <div
          className="flex justify-between items-center font-bold px-3 py-2 cursor-pointer rounded-t-xl transition-colors gap-3"
          style={{ borderBottom: isMinimized ? 'none' : '1px solid var(--panel-border)', color: 'var(--accent)' }}
          onClick={() => setIsMinimized(!isMinimized)}
        >
          <span className="flex items-center gap-1.5 text-sm tracking-wide whitespace-nowrap">
            <IconTrophy size={15} /> 排行榜
          </span>
          {isMinimized ? <IconChevronDown size={14} /> : <IconChevronUp size={14} />}
        </div>
        {!isMinimized && renderListBody()}
      </div>

      {/* Mobile drawer modal */}
      {mobileOpen && (
        <div
          className="sm:hidden fixed inset-0 bg-black/70 z-[110] flex items-center justify-center p-4 animate-fadeIn"
          onClick={onMobileClose}
        >
          <div
            className="glass-panel rounded-2xl w-full max-w-xs overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="flex justify-between items-center font-bold px-4 py-3"
              style={{ borderBottom: '1px solid var(--panel-border)', color: 'var(--accent)' }}
            >
              <span className="flex items-center gap-2 text-sm">
                <IconTrophy size={15} /> 实时排行榜
              </span>
              <button onClick={onMobileClose} style={{ color: 'var(--text-muted)' }} aria-label="关闭排行榜">
                <IconX size={16} />
              </button>
            </div>
            {renderListBody()}
          </div>
        </div>
      )}
    </>
  );
}
