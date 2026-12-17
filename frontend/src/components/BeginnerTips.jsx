import React, { useState, useEffect } from 'react';
import { IconGraduation, IconBook, IconX, IconChevronDown, IconChevronUp } from './icons.jsx';

const TONE_STYLES = {
  emerald: {
    border: 'rgba(74, 222, 128, 0.45)',
    badgeBg: 'rgba(34, 197, 94, 0.18)',
    badgeText: '#86efac',
  },
  amber: {
    border: 'rgba(251, 191, 36, 0.48)',
    badgeBg: 'rgba(245, 158, 11, 0.18)',
    badgeText: '#fcd34d',
  },
  sky: {
    border: 'rgba(56, 189, 248, 0.45)',
    badgeBg: 'rgba(56, 189, 248, 0.16)',
    badgeText: '#7dd3fc',
  },
  slate: {
    border: 'rgba(148, 163, 184, 0.35)',
    badgeBg: 'rgba(148, 163, 184, 0.16)',
    badgeText: '#cbd5e1',
  },
};

export default function BeginnerTips({
  guidance,
  isMobilePortrait = false,
  isAllInRunout = false,
  showChat = false,
  onClose,
  onOpenRules,
}) {
  const [mobileExpanded, setMobileExpanded] = useState(false);
  const [desktopMinimized, setDesktopMinimized] = useState(false);

  // Auto-collapse expanded mobile overlay when an all-in runout starts
  useEffect(() => {
    if (isAllInRunout) {
      setMobileExpanded(false);
    }
  }, [isAllInRunout]);

  if (!guidance || isAllInRunout) return null;

  const toneStyle = TONE_STYLES[guidance.tone] || TONE_STYLES.sky;

  if (isMobilePortrait) {
    return (
      <>
        {/* Compact top-left corner pill strictly in the clear corridor (x: 8..130, y: 54..118) */}
        <div
          data-testid="beginner-guide-hud"
          className="fixed top-[54px] left-2 z-[55] w-[122px] rounded-xl shadow-xl backdrop-blur-md overflow-hidden animate-fadeIn"
          style={{
            background: 'var(--panel-bg)',
            border: `1px solid ${toneStyle.border}`,
          }}
        >
          <div
            className="flex items-center justify-between px-2 py-1"
            style={{ background: 'rgba(255,255,255,0.04)', borderBottom: '1px solid var(--panel-border)' }}
          >
            <span className="flex items-center gap-1 text-[10px] font-bold truncate" style={{ color: 'var(--accent)' }}>
              <IconGraduation size={11} />
              <span>新手引导</span>
            </span>
            <button
              type="button"
              data-testid="beginner-guide-close"
              onClick={onClose}
              className="p-0.5 rounded hover:bg-white/10 shrink-0"
              style={{ color: 'var(--text-muted)' }}
              title="关闭新手引导"
              aria-label="关闭新手引导"
            >
              <IconX size={10} />
            </button>
          </div>
          <button
            type="button"
            data-testid="beginner-guide-expand-btn"
            onClick={() => setMobileExpanded((prev) => !prev)}
            className="w-full text-left px-2 py-1.5 transition-colors active:bg-white/10"
          >
            <div className="text-[10px] font-bold truncate leading-tight" style={{ color: toneStyle.badgeText }}>
              {guidance.shortTitle}
            </div>
            <div className="text-[9px] truncate mt-0.5 leading-tight" style={{ color: 'var(--text-muted)' }}>
              {guidance.shortSubtitle} ▸
            </div>
          </button>
        </div>

        {/* Tap-to-expand mobile coach card */}
        {mobileExpanded && (
          <div
            data-testid="beginner-guide-mobile-backdrop"
            className="fixed inset-0 bg-black/50 z-[94]"
            onClick={() => setMobileExpanded(false)}
          >
            <div
              data-testid="beginner-guide-mobile-sheet"
              className="fixed top-[54px] left-2 right-2 z-[95] rounded-2xl p-3.5 shadow-2xl backdrop-blur-md animate-fadeIn space-y-2"
              style={{
                background: 'var(--panel-bg)',
                border: `1px solid ${toneStyle.border}`,
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                  <span className="flex items-center gap-1 text-xs font-bold" style={{ color: 'var(--accent)' }}>
                    <IconGraduation size={14} /> 新手引导
                  </span>
                  <span
                    className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full whitespace-nowrap"
                    style={{ background: toneStyle.badgeBg, color: toneStyle.badgeText }}
                  >
                    {guidance.stageLabel}
                  </span>
                  {guidance.positionTag && (
                    <span
                      className="text-[10px] px-1.5 py-0.5 rounded-full whitespace-nowrap"
                      style={{ background: 'rgba(255,255,255,0.08)', color: 'var(--text-primary)' }}
                    >
                      {guidance.positionTag}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setMobileExpanded(false)}
                  className="text-[11px] px-2 py-0.5 rounded-lg shrink-0"
                  style={{ background: 'rgba(255,255,255,0.08)', color: 'var(--text-muted)' }}
                >
                  收起
                </button>
              </div>

              <div className="text-xs font-bold leading-snug" style={{ color: 'var(--text-primary)' }}>
                {guidance.headline}
              </div>
              <div className="text-[11px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                {guidance.detail}
              </div>

              {guidance.actionHint && (
                <div
                  className="rounded-lg px-2.5 py-1.5 text-[11px] leading-snug"
                  style={{ background: toneStyle.badgeBg, color: toneStyle.badgeText }}
                >
                  {guidance.actionHint}
                </div>
              )}

              {guidance.potOdds && (
                <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                  底池赔率：{guidance.potOdds.label}
                </div>
              )}

              <div className="flex items-center gap-2 pt-1">
                {onOpenRules && (
                  <button
                    type="button"
                    data-testid="beginner-guide-rules-btn"
                    onClick={() => {
                      setMobileExpanded(false);
                      onOpenRules();
                    }}
                    className="flex-1 flex items-center justify-center gap-1 py-1.5 rounded-lg text-[11px] font-semibold"
                    style={{
                      background: 'var(--accent-soft)',
                      color: 'var(--accent)',
                      border: '1px solid var(--panel-border)',
                    }}
                  >
                    <IconBook size={12} /> 查看规则与牌型
                  </button>
                )}
                <button
                  type="button"
                  data-testid="beginner-guide-disable-btn"
                  onClick={() => {
                    setMobileExpanded(false);
                    onClose?.();
                  }}
                  className="px-3 py-1.5 rounded-lg text-[11px] font-medium whitespace-nowrap"
                  style={{
                    background: 'rgba(255,255,255,0.06)',
                    color: 'var(--text-muted)',
                    border: '1px solid var(--panel-border)',
                  }}
                >
                  关闭引导
                </button>
              </div>
            </div>
          </div>
        )}
      </>
    );
  }

  // Desktop bottom-left card (sits cleanly right of the 42px chat button at left-4, below Seat 1, left of Hero seat;
  // auto-collapses to its slim 30px header bar while desktop Chat is open so overlapArea === 0)
  const effectiveDesktopMinimized = desktopMinimized || showChat;

  return (
    <div
      data-testid="beginner-guide-hud"
      className="fixed bottom-3 left-16 z-[55] w-[356px] rounded-xl shadow-2xl backdrop-blur-md overflow-hidden animate-fadeIn"
      style={{
        background: 'var(--panel-bg)',
        border: `1px solid ${toneStyle.border}`,
      }}
    >
      {/* Header */}
      <div
        className="px-3 py-1.5 flex items-center justify-between gap-1.5"
        style={{
          background: 'rgba(255,255,255,0.035)',
          borderBottom: effectiveDesktopMinimized ? 'none' : '1px solid var(--panel-border)',
        }}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <span style={{ color: 'var(--accent)' }} className="shrink-0">
            <IconGraduation size={13} />
          </span>
          <span className="text-xs font-bold whitespace-nowrap" style={{ color: 'var(--accent)' }}>
            新手引导
          </span>
          <span
            className="text-[10px] font-semibold px-1.5 py-px rounded-full truncate"
            style={{ background: toneStyle.badgeBg, color: toneStyle.badgeText }}
          >
            {guidance.stageLabel}
          </span>
          {guidance.positionTag && (
            <span
              className="text-[10px] px-1.5 py-px rounded-full truncate"
              style={{ background: 'rgba(255,255,255,0.07)', color: 'var(--text-muted)' }}
            >
              {guidance.positionTag}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {onOpenRules && (
            <button
              type="button"
              data-testid="beginner-guide-rules-btn"
              onClick={onOpenRules}
              className="px-1.5 py-0.5 rounded text-[10px] font-semibold hover:brightness-125 transition-all"
              style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}
              title="查看德州扑克基础规则"
            >
              规则
            </button>
          )}
          {!showChat && (
            <button
              type="button"
              onClick={() => setDesktopMinimized((prev) => !prev)}
              className="p-0.5 rounded hover:bg-white/10 transition-colors"
              style={{ color: 'var(--text-muted)' }}
              title={desktopMinimized ? '展开引导' : '折叠引导'}
              aria-label={desktopMinimized ? '展开引导' : '折叠引导'}
            >
              {desktopMinimized ? <IconChevronUp size={12} /> : <IconChevronDown size={12} />}
            </button>
          )}
          <button
            type="button"
            data-testid="beginner-guide-close"
            onClick={onClose}
            className="p-0.5 rounded hover:bg-white/10 transition-colors"
            style={{ color: 'var(--text-muted)' }}
            title="关闭新手引导（可在设置中随时重开）"
            aria-label="关闭新手引导"
          >
            <IconX size={12} />
          </button>
        </div>
      </div>

      {/* Body */}
      {!effectiveDesktopMinimized && (
        <div className="px-3 py-2 space-y-1">
          <div className="text-xs font-bold leading-snug truncate" style={{ color: 'var(--text-primary)' }} title={guidance.headline}>
            {guidance.headline}
          </div>
          <div className="text-[11px] leading-snug line-clamp-2" style={{ color: 'var(--text-muted)' }}>
            {guidance.detail}
          </div>
          {guidance.actionHint && (
            <div
              className="rounded-lg px-2 py-1 text-[11px] leading-snug"
              style={{ background: toneStyle.badgeBg, color: toneStyle.badgeText }}
            >
              {guidance.actionHint}
            </div>
          )}
          {guidance.potOdds && (
            <div className="text-[10px] leading-tight truncate" style={{ color: 'var(--text-muted)' }}>
              底池赔率：{guidance.potOdds.label}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
