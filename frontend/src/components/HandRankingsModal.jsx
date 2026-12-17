import React, { useEffect, useMemo, useState } from 'react';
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

const FLOW_STEPS = [
  {
    step: '1',
    name: '翻牌前 (Pre-flop)',
    desc: '小盲/大盲下强制盲注，每人发 2 张仅自己可见的暗牌，按顺时针开始第一轮下注。',
  },
  {
    step: '2',
    name: '翻牌圈 (Flop)',
    desc: '桌面亮出 3 张公共牌，所有人共用；开始第二轮下注。',
  },
  {
    step: '3',
    name: '转牌圈 (Turn)',
    desc: '桌面亮出第 4 张公共牌，开始第三轮下注。',
  },
  {
    step: '4',
    name: '河牌圈 (River) & 摊牌',
    desc: '亮出第 5 张公共牌并完成最后一轮下注；未弃牌玩家亮牌，用「2 手牌 + 5 公牌」选最强 5 张比大小。',
  },
];

const POSITION_BADGES = [
  {
    tag: '庄家',
    style: { background: 'var(--button-primary)', color: '#10131c' },
    title: '庄家位（按钮位 D）',
    desc: '每手顺时针轮转一位。翻牌后最后一个行动，能先看清所有对手操作，最具信息优势。',
  },
  {
    tag: '小盲',
    style: { background: 'rgba(96,165,250,0.2)', color: '#93c5fd', border: '1px solid rgba(96,165,250,0.45)' },
    title: '小盲注（SB）',
    desc: '庄家左手第 1 位，发牌前强制投入半个大盲注（如 10 筹码）作为底池启动资金。',
  },
  {
    tag: '大盲',
    style: { background: 'rgba(248,113,113,0.18)', color: '#fca5a5', border: '1px solid rgba(248,113,113,0.45)' },
    title: '大盲注（BB）',
    desc: '庄家左手第 2 位，强制投入完整大盲注（如 20 筹码）；翻牌前若无人加注可直接免费过牌。',
  },
];

const ACTION_GUIDES = [
  {
    name: '过牌 (Check)',
    color: '#9aa5b5',
    bg: 'rgba(95, 107, 126, 0.25)',
    border: 'rgba(148, 163, 184, 0.4)',
    desc: '当前轮次还没人下注时可用，不花筹码免费看下一张公共牌。',
  },
  {
    name: '跟注 (Call)',
    color: '#5fd08a',
    bg: 'rgba(31, 138, 76, 0.22)',
    border: 'rgba(74, 222, 128, 0.4)',
    desc: '补齐与当前最高注额相同的筹码，继续留在牌局中争夺底池。',
  },
  {
    name: '下注 / 加注 (Bet / Raise)',
    color: '#93c5fd',
    bg: 'rgba(47, 99, 184, 0.25)',
    border: 'rgba(96, 165, 250, 0.45)',
    desc: '主动投入筹码或抬高当前注额，用强牌扩大底池，或给弱牌对手施压。',
  },
  {
    name: '弃牌 (Fold)',
    color: '#fca5a5',
    bg: 'rgba(176, 42, 42, 0.22)',
    border: 'rgba(248, 113, 113, 0.42)',
    desc: '放弃本手牌与此前投入的筹码，及时止损，静候下一手好牌。',
  },
  {
    name: '全下 (All-in)',
    color: '#fdba74',
    bg: 'rgba(209, 119, 26, 0.24)',
    border: 'rgba(251, 146, 60, 0.45)',
    desc: '将剩余全部筹码一次压入底池。筹码不够跟满也可全下争夺对应的主池，不会被踢出本手。',
  },
];

const TABS = [
  { id: 'rankings', label: '牌型大小' },
  { id: 'rules', label: '基础规则' },
  { id: 'actions', label: '操作说明' },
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
  initialTab = 'rankings',
}) {
  const [activeTab, setActiveTab] = useState(initialTab);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab || 'rankings');
    }
  }, [isOpen, initialTab]);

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
      aria-label="德州扑克新手规则与牌型表"
    >
      <div
        data-testid="hand-rankings-modal"
        className="glass-panel rounded-2xl w-full max-w-lg max-h-[86dvh] flex flex-col shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className="px-4 sm:px-5 pt-3.5 pb-2.5 shrink-0"
          style={{ borderBottom: '1px solid var(--panel-border)', background: 'rgba(255,255,255,0.03)' }}
        >
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <div className="flex items-center gap-2 min-w-0">
              <span style={{ color: 'var(--accent)' }}><IconBook size={18} /></span>
              <div className="min-w-0">
                <h3
                  className="font-bold text-base sm:text-lg tracking-wide truncate"
                  style={{ fontFamily: 'var(--font-display)', color: 'var(--accent)' }}
                >
                  德州扑克新手指南
                </h3>
                <p className="text-[11px] leading-snug truncate" style={{ color: 'var(--text-muted)' }}>
                  2 张暗牌 + 5 张公共牌选最强 5 张 · 花色不分大小
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-white/10 transition-opacity shrink-0"
              style={{ color: 'var(--text-muted)' }}
              aria-label="关闭新手指南"
            >
              <IconX size={16} />
            </button>
          </div>

          {/* 3-Tab Switcher */}
          <div className="grid grid-cols-3 gap-1.5" role="tablist">
            {TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-testid={`guide-tab-${tab.id}`}
                  onClick={() => setActiveTab(tab.id)}
                  className="py-1.5 px-2 rounded-lg text-xs font-bold transition-all whitespace-nowrap"
                  style={{
                    background: active ? 'var(--button-primary)' : 'rgba(255,255,255,0.05)',
                    color: active ? '#10131c' : 'var(--text-primary)',
                    border: `1px solid ${active ? 'var(--accent)' : 'var(--panel-border)'}`,
                  }}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto settings-scroll p-3 sm:p-4 space-y-2.5">
          {activeTab === 'rankings' && (
            <>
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
            </>
          )}

          {activeTab === 'rules' && (
            <div data-testid="guide-rules-panel" className="space-y-3">
              {/* Goal */}
              <div
                className="rounded-xl p-3"
                style={{ background: 'var(--accent-soft)', border: '1px solid var(--panel-border)' }}
              >
                <div className="text-xs font-bold mb-1" style={{ color: 'var(--accent)' }}>
                  30 秒看懂怎么赢
                </div>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--text-primary)' }}>
                  每手牌有两种赢法：① 摊牌时，用你手中的 2 张暗牌与桌面 5 张公共牌任选最强 5 张，比所有对手更大；② 通过下注/加注让其他对手全部弃牌，直接收下底池。
                </p>
              </div>

              {/* 4-step flow */}
              <div className="space-y-2">
                <div className="text-xs font-bold tracking-wide" style={{ color: 'var(--accent)' }}>
                  一局 4 轮流程
                </div>
                {FLOW_STEPS.map((item) => (
                  <div
                    key={item.step}
                    className="rounded-xl px-3 py-2.5 flex items-start gap-2.5"
                    style={{ background: 'rgba(255,255,255,0.035)', border: '1px solid var(--panel-border)' }}
                  >
                    <span
                      className="w-5 h-5 rounded-md text-[11px] font-extrabold font-mono flex items-center justify-center shrink-0 mt-0.5"
                      style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}
                    >
                      {item.step}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                        {item.name}
                      </div>
                      <p className="text-[11px] leading-relaxed mt-0.5" style={{ color: 'var(--text-muted)' }}>
                        {item.desc}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              {/* Positions */}
              <div className="space-y-2">
                <div className="text-xs font-bold tracking-wide" style={{ color: 'var(--accent)' }}>
                  牌桌徽章：庄家与盲注
                </div>
                {POSITION_BADGES.map((pos) => (
                  <div
                    key={pos.tag}
                    className="rounded-xl px-3 py-2 flex items-start gap-2.5"
                    style={{ background: 'rgba(255,255,255,0.035)', border: '1px solid var(--panel-border)' }}
                  >
                    <span
                      className="text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 mt-0.5 whitespace-nowrap"
                      style={pos.style}
                    >
                      {pos.tag}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>{pos.title}</div>
                      <p className="text-[11px] leading-relaxed mt-0.5" style={{ color: 'var(--text-muted)' }}>
                        {pos.desc}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              {/* Common beginner FAQ */}
              <div
                className="rounded-xl p-3 space-y-1.5"
                style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--panel-border)' }}
              >
                <div className="text-xs font-bold" style={{ color: 'var(--accent)' }}>新手常见注意点</div>
                <ul className="text-[11px] leading-relaxed space-y-1 list-disc pl-4" style={{ color: 'var(--text-muted)' }}>
                  <li><strong style={{ color: 'var(--text-primary)' }}>花色不分大小</strong>：黑桃、红桃、方块、梅花完全平等。</li>
                  <li><strong style={{ color: 'var(--text-primary)' }}>不强求必须用完 2 张手牌</strong>：可以从 7 张里任选 5 张（甚至全用 5 张公共牌打平手）。</li>
                  <li><strong style={{ color: 'var(--text-primary)' }}>同牌型比踢脚</strong>：例如双方都是一对 A，谁的第二大单牌更大谁赢；完全相同则平分底池。</li>
                </ul>
              </div>
            </div>
          )}

          {activeTab === 'actions' && (
            <div data-testid="guide-actions-panel" className="space-y-2.5">
              {ACTION_GUIDES.map((act) => (
                <div
                  key={act.name}
                  className="rounded-xl px-3 py-2.5"
                  style={{ background: act.bg, border: `1px solid ${act.border}` }}
                >
                  <div className="text-xs sm:text-sm font-bold mb-0.5" style={{ color: act.color }}>
                    {act.name}
                  </div>
                  <p className="text-[11px] sm:text-xs leading-relaxed" style={{ color: 'var(--text-primary)' }}>
                    {act.desc}
                  </p>
                </div>
              ))}

              <div
                className="rounded-xl p-3 space-y-1.5"
                style={{ background: 'rgba(255,255,255,0.035)', border: '1px solid var(--panel-border)' }}
              >
                <div className="text-xs font-bold" style={{ color: 'var(--accent)' }}>进阶小知识（可选）</div>
                <p className="text-[11px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                  <strong style={{ color: 'var(--text-primary)' }}>筹码 / BB 切换：</strong>点击顶部工具栏「筹码/BB」或自己筹码数字，可按大盲倍数查看筹码深度（如 50BB 代表 50 个大盲注）。
                </p>
                <p className="text-[11px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                  <strong style={{ color: 'var(--text-primary)' }}>底池赔率：</strong>跟注额 ÷（当前底池 + 跟注额）。比例越低（例如 ≤ 25%），用听牌或中等牌跟注就越划算。
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div
          className="px-4 py-2.5 text-[11px] text-center shrink-0"
          style={{
            borderTop: '1px solid var(--panel-border)',
            background: 'rgba(255,255,255,0.025)',
            color: 'var(--text-muted)',
          }}
        >
          {activeTab === 'rankings' ? (
            <>
              新手口诀：<span style={{ color: 'var(--accent)' }} className="font-semibold">葫芦 &gt; 同花 &gt; 顺子 &gt; 三条 &gt; 两对 &gt; 一对</span> · 同牌型比最大踢脚
            </>
          ) : (
            <>可在「牌桌设置」中随时开启或关闭局内新手引导与实时胜率提示</>
          )}
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' && document.body
    ? ReactDOM.createPortal(modalNode, document.body)
    : modalNode;
}
