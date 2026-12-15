import React, { useEffect, useMemo } from 'react';
import ReactDOM from 'react-dom';
import { IconX, IconBook, getSuitIcon } from './icons.jsx';
import { getBestHandName } from '../utils/equity.js';

const HAND_RANKINGS = [
  {
    rank: 1,
    key: 'Royal Flush',
    zh: '皇家同花顺',
    en: 'Royal Flush',
    desc: '同花色的 10-J-Q-K-A，德州最大牌型',
    cards: [
      { r: '10', s: '♠' },
      { r: 'J', s: '♠' },
      { r: 'Q', s: '♠' },
      { r: 'K', s: '♠' },
      { r: 'A', s: '♠' },
    ],
  },
  {
    rank: 2,
    key: 'Straight Flush',
    zh: '同花顺',
    en: 'Straight Flush',
    desc: '五张同花色且点数相连（A-2-3-4-5 亦可）',
    cards: [
      { r: '5', s: '♥' },
      { r: '6', s: '♥' },
      { r: '7', s: '♥' },
      { r: '8', s: '♥' },
      { r: '9', s: '♥' },
    ],
  },
  {
    rank: 3,
    key: 'Four of a Kind',
    zh: '四条',
    en: 'Four of a Kind',
    desc: '四张相同点数 + 任意一张单牌（俗称金刚）',
    cards: [
      { r: 'A', s: '♠' },
      { r: 'A', s: '♥' },
      { r: 'A', s: '♦' },
      { r: 'A', s: '♣' },
      { r: 'K', s: '♠' },
    ],
  },
  {
    rank: 4,
    key: 'Full House',
    zh: '葫芦',
    en: 'Full House',
    desc: '三张相同点数 + 一对（俗称满堂红 / 船）',
    cards: [
      { r: 'K', s: '♠' },
      { r: 'K', s: '♥' },
      { r: 'K', s: '♦' },
      { r: '9', s: '♣' },
      { r: '9', s: '♠' },
    ],
  },
  {
    rank: 5,
    key: 'Flush',
    zh: '同花',
    en: 'Flush',
    desc: '五张同花色但点数不连续，比最大单张',
    cards: [
      { r: 'A', s: '♦' },
      { r: 'J', s: '♦' },
      { r: '8', s: '♦' },
      { r: '5', s: '♦' },
      { r: '2', s: '♦' },
    ],
  },
  {
    rank: 6,
    key: 'Straight',
    zh: '顺子',
    en: 'Straight',
    desc: '五张点数连续但花色不同（同花大过顺子）',
    cards: [
      { r: '7', s: '♣' },
      { r: '8', s: '♦' },
      { r: '9', s: '♠' },
      { r: '10', s: '♥' },
      { r: 'J', s: '♣' },
    ],
  },
  {
    rank: 7,
    key: 'Three of a Kind',
    zh: '三条',
    en: 'Three of a Kind',
    desc: '三张相同点数 + 两张不同单牌',
    cards: [
      { r: 'Q', s: '♠' },
      { r: 'Q', s: '♥' },
      { r: 'Q', s: '♣' },
      { r: '8', s: '♦' },
      { r: '3', s: '♠' },
    ],
  },
  {
    rank: 8,
    key: 'Two Pair',
    zh: '两对',
    en: 'Two Pair',
    desc: '两组对子 + 一张单牌（踢脚）',
    cards: [
      { r: 'J', s: '♠' },
      { r: 'J', s: '♦' },
      { r: '6', s: '♥' },
      { r: '6', s: '♣' },
      { r: 'A', s: '♦' },
    ],
  },
  {
    rank: 9,
    key: 'One Pair',
    zh: '一对',
    en: 'One Pair',
    desc: '一组对子 + 三张不同单牌',
    cards: [
      { r: '10', s: '♠' },
      { r: '10', s: '♥' },
      { r: 'K', s: '♣' },
      { r: '7', s: '♦' },
      { r: '2', s: '♠' },
    ],
  },
  {
    rank: 10,
    key: 'High Card',
    zh: '高牌',
    en: 'High Card',
    desc: '未组成以上任何牌型，按最大单张依次比较',
    cards: [
      { r: 'A', s: '♠' },
      { r: 'Q', s: '♦' },
      { r: '9', s: '♣' },
      { r: '5', s: '♥' },
      { r: '2', s: '♣' },
    ],
  },
];

function MiniExampleCard({ r, s, highlight = false }) {
  const Suit = getSuitIcon(s);
  const isRed = s === '♥' || s === '♦';
  return (
    <span
      className={`inline-flex flex-col items-center justify-center w-[24px] h-[34px] sm:w-[28px] sm:h-[38px] rounded-[5px] font-extrabold shadow-sm border shrink-0 select-none ${
        highlight ? 'ring-1 ring-amber-400/70' : ''
      }`}
      style={{
        backgroundColor: '#ffffff',
        borderColor: 'rgba(15, 23, 42, 0.25)',
        color: isRed ? '#dc2626' : '#0f172a',
        lineHeight: 1,
      }}
    >
      <span className="text-[10px] sm:text-[11px] tracking-tighter">{r}</span>
      {Suit && <Suit size={9} className="mt-0.5" />}
    </span>
  );
}

export default function HandRankingsModal({
  isOpen,
  onClose,
  holeCards = [],
  communityCards = [],
  isActiveHand = false,
}) {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const currentHandKey = useMemo(() => {
    if (!isActiveHand || !holeCards || holeCards.length < 2) return '';
    if (holeCards.some((c) => c?.hidden || !c?.rank)) return '';
    return getBestHandName(holeCards, communityCards || []);
  }, [isActiveHand, holeCards, communityCards]);

  if (!isOpen) return null;

  const modalNode = (
    <div
      data-testid="hand-rankings-backdrop"
      className="fixed inset-0 bg-black/75 flex items-center justify-center z-[240] p-3 sm:p-4 animate-fadeIn"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="德州扑克牌型大小表"
    >
      <div
        data-testid="hand-rankings-modal"
        className="glass-panel rounded-2xl w-full max-w-lg max-h-[86dvh] flex flex-col shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className="px-4 sm:px-5 py-3.5 flex items-center justify-between shrink-0"
          style={{ borderBottom: '1px solid var(--panel-border)', background: 'rgba(255,255,255,0.03)' }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span style={{ color: 'var(--accent)' }}><IconBook size={18} /></span>
            <div className="min-w-0">
              <h3
                className="font-bold text-base sm:text-lg tracking-wide truncate"
                style={{ fontFamily: 'var(--font-display)', color: 'var(--accent)' }}
              >
                牌型大小表（由大到小）
              </h3>
              <p className="text-[11px] leading-snug" style={{ color: 'var(--text-muted)' }}>
                7 张牌（2 手牌 + 5 公共牌）选最强 5 张 · 花色不分大小
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/10 transition-opacity shrink-0"
            style={{ color: 'var(--text-muted)' }}
            aria-label="关闭牌型大小表"
          >
            <IconX size={16} />
          </button>
        </div>

        {/* Scrollable 10 hand rows */}
        <div className="flex-1 overflow-y-auto settings-scroll p-3 sm:p-4 space-y-2">
          {HAND_RANKINGS.map((item) => {
            const isCurrent = currentHandKey === item.key;
            const badgeBg =
              item.rank === 1
                ? 'linear-gradient(135deg, #f5d061 0%, #c9921a 100%)'
                : item.rank <= 3
                ? 'rgba(212, 175, 55, 0.24)'
                : 'rgba(255, 255, 255, 0.08)';
            const badgeColor =
              item.rank === 1
                ? '#141004'
                : item.rank <= 3
                ? 'var(--accent)'
                : 'var(--text-muted)';

            return (
              <div
                key={item.key}
                data-testid={`hand-rank-row-${item.rank}`}
                data-current-hand={isCurrent ? 'true' : 'false'}
                className={`rounded-xl px-2.5 sm:px-3 py-2.5 flex items-center justify-between gap-2 transition-all ${
                  isCurrent ? 'ring-1 ring-amber-400 shadow-lg' : ''
                }`}
                style={{
                  background: isCurrent
                    ? 'linear-gradient(90deg, rgba(212, 175, 55, 0.22) 0%, rgba(212, 175, 55, 0.06) 100%)'
                    : 'rgba(255, 255, 255, 0.035)',
                  border: `1px solid ${isCurrent ? 'var(--accent)' : 'var(--panel-border)'}`,
                }}
              >
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <span
                    className="w-6 h-6 rounded-lg text-xs font-extrabold font-mono flex items-center justify-center shrink-0"
                    style={{ background: badgeBg, color: badgeColor }}
                  >
                    {item.rank}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-xs sm:text-sm font-bold whitespace-nowrap" style={{ color: 'var(--text-primary)' }}>
                        {item.zh}
                      </span>
                      <span className="text-[10px] font-mono hidden xs:inline" style={{ color: 'var(--text-muted)' }}>
                        {item.en}
                      </span>
                      {isCurrent && (
                        <span
                          data-testid="current-hand-badge"
                          className="text-[10px] font-bold px-1.5 py-0.5 rounded-full whitespace-nowrap"
                          style={{ background: 'var(--button-primary)', color: '#10131c' }}
                        >
                          当前牌型
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] leading-snug mt-0.5" style={{ color: 'var(--text-muted)' }}>
                      {item.desc}
                    </p>
                  </div>
                </div>

                {/* 5 visual mini cards */}
                <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
                  {item.cards.map((card, i) => (
                    <MiniExampleCard key={i} r={card.r} s={card.s} highlight={isCurrent} />
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        {/* Beginner tip footer */}
        <div
          className="px-4 py-2.5 text-[11px] text-center shrink-0"
          style={{
            borderTop: '1px solid var(--panel-border)',
            background: 'rgba(255,255,255,0.025)',
            color: 'var(--text-muted)',
          }}
        >
          新手口诀：<span style={{ color: 'var(--accent)' }} className="font-semibold">葫芦 &gt; 同花 &gt; 顺子 &gt; 三条 &gt; 两对 &gt; 一对</span> · 同牌型比最大踢脚
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' && document.body
    ? ReactDOM.createPortal(modalNode, document.body)
    : modalNode;
}
