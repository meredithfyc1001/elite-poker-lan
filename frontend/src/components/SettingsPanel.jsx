import React from 'react';
import {
  IconGear,
  IconPalette,
  IconCards,
  IconMonitor,
  IconVolume,
  IconVolumeOff,
  IconZap,
  IconFeather,
  IconGraduation,
  IconPlay,
  IconPause,
  IconReset,
  IconLock,
  IconCoins,
  IconBook,
  IconHistory,
  IconLogout,
} from './icons.jsx';
import { patternDefs } from './Card.jsx';

function ThemeTooltipPreview({ gradient, name }) {
  return (
    <div className="group relative inline-block shrink-0">
      <div className="w-5 h-5 rounded-full border border-white/25" style={{ background: gradient }} />
      <div
        className="pointer-events-none hidden sm:block absolute -top-14 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity duration-150 text-xs rounded-lg px-3 py-2 shadow-xl whitespace-nowrap z-50"
        style={{ background: 'var(--panel-bg)', border: '1px solid var(--panel-border)', color: 'var(--text-primary)' }}
      >
        <div className="w-12 h-3 rounded mb-1" style={{ background: gradient }} />
        <div className="text-center">{name}</div>
      </div>
    </div>
  );
}

function CardBackPreview({ backId, name, large = false }) {
  const def = patternDefs[backId] || patternDefs.classic;
  const w = large ? 'w-14 h-20' : 'w-8 h-12';
  return (
    <div className="group relative inline-block">
      <div
        className={`${w} rounded shadow overflow-hidden flex items-center justify-center`}
        style={{ background: `linear-gradient(150deg, ${def.borderOuter}, ${def.bg})`, padding: '2px' }}
      >
        <div className="w-full h-full rounded-sm" style={{ backgroundColor: def.bg }} />
      </div>
      {!large && (
        <div
          className="pointer-events-none hidden sm:block absolute -top-24 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity duration-150 text-xs rounded-lg px-3 py-2 shadow-xl whitespace-nowrap z-50"
          style={{ background: 'var(--panel-bg)', border: '1px solid var(--panel-border)', color: 'var(--text-primary)' }}
        >
          <CardBackPreview backId={backId} name={name} large />
          <div className="text-center mt-1">{name}</div>
        </div>
      )}
    </div>
  );
}

function SectionHeader({ icon: Icon, children }) {
  return (
    <div className="flex items-center gap-2 text-xs font-semibold tracking-wider" style={{ color: 'var(--text-muted)' }}>
      <Icon /> {children}
    </div>
  );
}

function ToggleRow({ active, onClick, label, stateLabel }) {
  return (
    <button
      onClick={onClick}
      className="w-full flex items-center justify-between gap-2 px-3.5 py-2 rounded-lg transition-all hover:brightness-125"
      style={{
        background: active ? 'var(--accent-soft)' : 'rgba(255,255,255,0.04)',
        border: `1px solid ${active ? 'var(--accent)' : 'var(--panel-border)'}`,
        color: active ? 'var(--accent)' : 'var(--text-muted)',
      }}
    >
      <span className="text-xs sm:text-sm font-medium text-left">{label}</span>
      <span className="text-xs font-bold shrink-0 whitespace-nowrap">{stateLabel}</span>
    </button>
  );
}

export default function SettingsPanel({
  showSettings,
  setShowSettings,
  theme,
  themes,
  onThemeChange,
  themeExpanded,
  setThemeExpanded,
  cardBackExpanded,
  setCardBackExpanded,
  cardBackOptions,
  cardBack,
  handleCardBackChange,
  seatViewFixed,
  toggleSeatView,
  soundEnabled,
  setSoundEnabled,
  beginnerGuideEnabled = false,
  onToggleBeginnerGuide,
  showHandInfo,
  onToggleBeginner,
  isPaused,
  togglePause,
  isAdmin,
  setResetConfirm,
  onOpenPasswordModal,
  chipDisplayUnit = 'chips',
  toggleChipDisplayUnit,
  onOpenHandRankings,
  requestHandHistory,
  onReturnToLobby,
  performanceMode,
  setPerformanceMode,
}) {
  if (!showSettings) return null;

  const sectionBorder = { borderBottom: '1px solid var(--panel-border)' };

  return (
    <div
      className="absolute top-full right-0 mt-1.5 w-[min(19rem,calc(100vw-16px))] rounded-xl shadow-2xl z-50 overflow-hidden settings-scroll animate-fadeIn"
      style={{
        transformOrigin: 'top right',
        background: 'var(--panel-bg)',
        border: '1px solid var(--panel-border)',
        backdropFilter: 'blur(14px)',
        WebkitBackdropFilter: 'blur(14px)',
      }}
    >
      <div className="max-h-[75dvh] overflow-y-auto settings-scroll">
        <div
          className="px-4 py-3 flex items-center justify-between"
          style={{ borderBottom: '1px solid var(--panel-border)', background: 'rgba(255,255,255,0.03)', color: 'var(--accent)' }}
        >
          <div className="flex items-center gap-2">
            <IconGear size={16} />
            <span className="font-bold text-sm tracking-wider">牌桌设置</span>
          </div>
          <button
            onClick={() => setShowSettings(false)}
            className="text-xs px-2 py-0.5 rounded hover:bg-white/10"
            style={{ color: 'var(--text-muted)' }}
          >
            收起
          </button>
        </div>

        {/* Theme */}
        <div style={sectionBorder}>
          <div
            className="px-4 py-3 flex justify-between items-center cursor-pointer transition-colors hover:bg-white/5"
            onClick={() => setThemeExpanded(!themeExpanded)}
          >
            <SectionHeader icon={IconPalette}>牌桌主题</SectionHeader>
            <span style={{ color: 'var(--text-muted)' }}>{themeExpanded ? '\u25B2' : '\u25BC'}</span>
          </div>
          {themeExpanded && (
            <div className="px-4 pb-4 grid grid-cols-2 gap-2">
              {themes.map(t => (
                <button
                  key={t.id}
                  onClick={() => { onThemeChange(t.id); setShowSettings(false); }}
                  className={`flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs sm:text-sm transition-all ${theme === t.id ? '' : 'hover:brightness-125'}`}
                  style={{
                    background: theme === t.id ? 'var(--accent-soft)' : 'rgba(255,255,255,0.04)',
                    border: `1px solid ${theme === t.id ? 'var(--accent)' : 'transparent'}`,
                    color: theme === t.id ? 'var(--accent)' : 'var(--text-primary)',
                  }}
                >
                  <ThemeTooltipPreview gradient={t.swatch} name={t.name} />
                  <span className="truncate">{t.name}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Card Back */}
        <div style={sectionBorder}>
          <div
            className="px-4 py-3 flex justify-between items-center cursor-pointer transition-colors hover:bg-white/5"
            onClick={() => setCardBackExpanded(!cardBackExpanded)}
          >
            <SectionHeader icon={IconCards}>牌背样式</SectionHeader>
            <span style={{ color: 'var(--text-muted)' }}>{cardBackExpanded ? '\u25B2' : '\u25BC'}</span>
          </div>
          {cardBackExpanded && (
            <div className="px-4 pb-4 grid grid-cols-3 gap-2.5">
              {cardBackOptions.map(back => (
                <button
                  key={back.id}
                  onClick={() => handleCardBackChange(back.id)}
                  className={`flex flex-col items-center gap-1.5 p-2 rounded-lg transition-all ${cardBack === back.id ? '' : 'hover:brightness-125'}`}
                  style={{
                    background: cardBack === back.id ? 'var(--accent-soft)' : 'rgba(255,255,255,0.04)',
                    border: `1px solid ${cardBack === back.id ? 'var(--accent)' : 'transparent'}`,
                    color: 'var(--text-muted)',
                  }}
                >
                  <CardBackPreview backId={back.id} name={back.name} />
                  <span className="text-xs whitespace-nowrap">{back.name}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Seat View */}
        <div className="px-4 py-3" style={sectionBorder}>
          <div className="mb-2"><SectionHeader icon={IconMonitor}>座位视角</SectionHeader></div>
          <ToggleRow
            active={seatViewFixed}
            onClick={toggleSeatView}
            label={seatViewFixed ? '固定底部（自己在正下方）' : '按原始座位顺序'}
            stateLabel={seatViewFixed ? '固定' : '默认'}
          />
        </div>

        {/* Sound */}
        <div className="px-4 py-3" style={sectionBorder}>
          <div className="mb-2">
            <SectionHeader icon={soundEnabled ? IconVolume : IconVolumeOff}>游戏音效</SectionHeader>
          </div>
          <ToggleRow
            active={soundEnabled}
            onClick={() => setSoundEnabled(prev => !prev)}
            label={soundEnabled ? '牌桌音效已开启' : '牌桌音效已静音'}
            stateLabel={soundEnabled ? '开启' : '关闭'}
          />
        </div>

        {/* Performance */}
        <div className="px-4 py-3" style={sectionBorder}>
          <div className="mb-2">
            <SectionHeader icon={performanceMode ? IconZap : IconFeather}>动画性能</SectionHeader>
          </div>
          <ToggleRow
            active={performanceMode}
            onClick={() => setPerformanceMode(prev => !prev)}
            label={performanceMode ? '省电流畅（精简动画）' : '标准完整动画'}
            stateLabel={performanceMode ? '流畅' : '完整'}
          />
        </div>

        {/* Chip / BB Display Mode (GG Poker style) */}
        {toggleChipDisplayUnit && (
          <div className="px-4 py-3" style={sectionBorder}>
            <div className="mb-2"><SectionHeader icon={IconCoins}>筹码显示单位</SectionHeader></div>
            <ToggleRow
              active={chipDisplayUnit === 'bb'}
              onClick={toggleChipDisplayUnit}
              label={chipDisplayUnit === 'bb' ? '按大盲倍数显示（BB）' : '按筹码数量显示'}
              stateLabel={chipDisplayUnit === 'bb' ? 'BB' : '筹码'}
            />
          </div>
        )}

        {/* Beginner Assist */}
        <div className="px-4 py-3 space-y-2.5" style={sectionBorder}>
          <div className="mb-1"><SectionHeader icon={IconGraduation}>新手辅助与规则</SectionHeader></div>
          {onToggleBeginnerGuide && (
            <button
              type="button"
              data-testid="settings-beginner-guide-toggle"
              onClick={() => onToggleBeginnerGuide(!beginnerGuideEnabled)}
              className="w-full flex items-center justify-between gap-2 px-3.5 py-2 rounded-lg transition-all hover:brightness-125"
              style={{
                background: beginnerGuideEnabled ? 'var(--accent-soft)' : 'rgba(255,255,255,0.04)',
                border: `1px solid ${beginnerGuideEnabled ? 'var(--accent)' : 'var(--panel-border)'}`,
                color: beginnerGuideEnabled ? 'var(--accent)' : 'var(--text-muted)',
              }}
            >
              <span className="text-xs sm:text-sm font-medium text-left">
                {beginnerGuideEnabled ? '局内新手引导已开启' : '局内新手引导已关闭'}
              </span>
              <span className="text-xs font-bold shrink-0 whitespace-nowrap">
                {beginnerGuideEnabled ? '开启' : '关闭'}
              </span>
            </button>
          )}
          <label className="flex items-center gap-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              data-testid="settings-hand-info-toggle"
              checked={showHandInfo}
              onChange={(e) => onToggleBeginner(e.target.checked)}
              className="w-4 h-4 accent-yellow-500"
            />
            <span className="text-xs sm:text-sm" style={{ color: 'var(--text-primary)' }}>
              显示实时胜率与当前牌型提示
            </span>
          </label>
          {onOpenHandRankings && (
            <button
              type="button"
              data-testid="settings-rankings-btn"
              onClick={() => { onOpenHandRankings('rules'); setShowSettings(false); }}
              className="w-full flex items-center justify-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all hover:brightness-125"
              style={{
                background: 'var(--accent-soft)',
                color: 'var(--accent)',
                border: '1px solid var(--panel-border)',
              }}
            >
              <IconBook size={13} /> 查看新手规则与牌型表
            </button>
          )}
        </div>

        {/* Game Control (Admin only) */}
        {isAdmin && (
          <div className="px-4 py-3" style={sectionBorder}>
            <div className="mb-2">
              <SectionHeader icon={isPaused ? IconPlay : IconPause}>牌局控制（房主）</SectionHeader>
            </div>
            <ToggleRow
              active={!isPaused}
              onClick={togglePause}
              label={isPaused ? '点击恢复牌局' : '暂停当前牌局'}
              stateLabel={isPaused ? '恢复' : '暂停'}
            />
          </div>
        )}

        {isAdmin && (
          <div className="px-4 py-3 space-y-2" style={sectionBorder}>
            {onOpenPasswordModal && (
              <button
                type="button"
                data-testid="settings-password-btn"
                onClick={() => { onOpenPasswordModal(); setShowSettings(false); }}
                className="w-full flex items-center justify-center gap-2 px-4 py-2 rounded-lg transition-all hover:brightness-125 text-sm font-medium"
                style={{
                  background: 'rgba(255,255,255,0.06)',
                  color: 'var(--text-primary)',
                  border: '1px solid var(--panel-border)',
                }}
              >
                <IconLock size={14} /> 修改房间密码
              </button>
            )}
            <button
              onClick={() => { setResetConfirm(true); setShowSettings(false); }}
              className="w-full flex items-center justify-center gap-2 px-4 py-2 rounded-lg transition-all hover:brightness-125 text-sm font-medium"
              style={{
                background: 'rgba(220,70,70,0.12)',
                color: '#e07a7a',
                border: '1px solid rgba(220,70,70,0.35)',
              }}
            >
              <IconReset /> 重置牌桌
            </button>
          </div>
        )}

        <div className="px-4 py-3" style={sectionBorder}>
          <button
            onClick={() => { requestHandHistory(); setShowSettings(false); }}
            className="w-full flex items-center justify-center gap-2 px-4 py-2 rounded-lg transition-all hover:brightness-125 text-sm font-medium"
            style={{
              background: 'var(--accent-soft)',
              color: 'var(--accent)',
              border: '1px solid var(--panel-border)',
            }}
          >
            <IconHistory /> 牌局历史
          </button>
        </div>

        <div className="px-4 py-3">
          <button
            onClick={onReturnToLobby}
            className="w-full flex items-center justify-center gap-2 px-4 py-2 rounded-lg transition-all hover:brightness-125 text-sm font-medium"
            style={{
              background: 'rgba(255,255,255,0.05)',
              color: 'var(--text-muted)',
              border: '1px solid var(--panel-border)',
            }}
          >
            <IconLogout /> 返回大厅
          </button>
        </div>
      </div>
    </div>
  );
}
