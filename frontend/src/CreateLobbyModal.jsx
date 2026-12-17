import React, { useState } from 'react';
import {
  DEFAULT_MAX_PLAYERS,
  DEFAULT_SMALL_BLIND,
  DEFAULT_BIG_BLIND,
  DEFAULT_STARTING_CHIPS,
  MAX_STARTING_CHIPS,
} from './constants.js';
import { IconX, IconGraduation } from './components/icons.jsx';

const inputStyle = {
  background: 'rgba(255,255,255,0.05)',
  color: 'var(--text-primary)',
  border: '1px solid var(--panel-border)',
};

const PLAYER_COUNT_PRESETS = [2, 4, 6, 8, 9, 10];

export default function CreateLobbyModal({ onClose, onCreate }) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [password, setPassword] = useState('');
  const [maxPlayers, setMaxPlayers] = useState(DEFAULT_MAX_PLAYERS);
  const [startingChips, setStartingChips] = useState(DEFAULT_STARTING_CHIPS);
  const [smallBlind, setSmallBlind] = useState(DEFAULT_SMALL_BLIND);
  const [bigBlind, setBigBlind] = useState(DEFAULT_BIG_BLIND);
  const [mode, setMode] = useState('tournament');
  const [beginnerMode, setBeginnerMode] = useState(false);

  const handleStartingChipsChange = (e) => {
    let val = parseInt(e.target.value, 10) || DEFAULT_STARTING_CHIPS;
    if (val > MAX_STARTING_CHIPS) val = MAX_STARTING_CHIPS;
    if (val < 100) val = 100;
    setStartingChips(val);
    const newSmall = Math.max(1, Math.round(val / 100));
    setSmallBlind(newSmall);
    setBigBlind(newSmall * 2);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    onCreate({
      name: name.trim(),
      description: description.trim(),
      password: password || null,
      maxPlayers,
      startingChips,
      smallBlind,
      bigBlind,
      mode,
      beginnerMode,
    });
  };

  return (
    <div className="fixed inset-0 bg-black/75 flex items-center justify-center z-50 p-4 animate-fadeIn" onClick={onClose}>
      <div
        className="glass-panel rounded-2xl p-5 sm:p-6 shadow-2xl w-full max-w-md max-h-[90dvh] overflow-y-auto settings-scroll"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-between items-center mb-4">
          <h2
            className="text-lg sm:text-xl font-bold tracking-wide"
            style={{ fontFamily: 'var(--font-display)', color: 'var(--accent)' }}
          >
            创建新牌桌
          </h2>
          <button
            onClick={onClose}
            className="p-1 transition-opacity hover:opacity-70"
            style={{ color: 'var(--text-muted)' }}
            aria-label="关闭"
          >
            <IconX size={18} />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="text-xs block mb-1.5" style={{ color: 'var(--text-muted)' }}>房间名称</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl px-3.5 py-2 text-sm outline-none transition-colors focus:border-[var(--accent)]"
              style={inputStyle}
              placeholder="例如：周末好友 6 人桌"
              required
            />
          </div>

          {/* Max players selector (default 6-max) */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs" style={{ color: 'var(--text-muted)' }}>牌桌人数上限</label>
              <span className="text-xs font-semibold" style={{ color: 'var(--accent)' }}>
                {maxPlayers} 人桌{maxPlayers === 6 ? '（推荐）' : ''}
              </span>
            </div>
            <div className="grid grid-cols-6 gap-1.5">
              {PLAYER_COUNT_PRESETS.map((count) => {
                const active = maxPlayers === count;
                return (
                  <button
                    key={count}
                    type="button"
                    onClick={() => setMaxPlayers(count)}
                    className="py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap"
                    style={{
                      background: active ? 'var(--button-primary)' : 'rgba(255,255,255,0.05)',
                      color: active ? '#10131c' : 'var(--text-primary)',
                      border: `1px solid ${active ? 'var(--accent)' : 'var(--panel-border)'}`,
                    }}
                  >
                    {count}人
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="text-xs block mb-1.5" style={{ color: 'var(--text-muted)' }}>房间简介（选填）</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-xl px-3.5 py-2 text-sm outline-none transition-colors focus:border-[var(--accent)]"
              style={inputStyle}
              placeholder="例如：娱乐切磋局，友谊第一"
            />
          </div>
          <div>
            <label className="text-xs block mb-1.5" style={{ color: 'var(--text-muted)' }}>房间密码（选填）</label>
            <input
              type="text"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl px-3.5 py-2 text-sm outline-none transition-colors focus:border-[var(--accent)]"
              style={inputStyle}
              placeholder="留空则为公开房间"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs block mb-1.5" style={{ color: 'var(--text-muted)' }}>初始筹码</label>
              <input
                type="number"
                value={startingChips}
                onChange={handleStartingChipsChange}
                className="w-full rounded-xl px-3.5 py-2 text-sm outline-none transition-colors focus:border-[var(--accent)]"
                style={inputStyle}
                min={100}
                step={100}
                max={MAX_STARTING_CHIPS}
              />
            </div>
            <div>
              <label className="text-xs block mb-1.5" style={{ color: 'var(--text-muted)' }}>对局模式</label>
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value)}
                className="w-full rounded-xl px-3.5 py-2 text-sm outline-none transition-colors focus:border-[var(--accent)]"
                style={inputStyle}
              >
                <option value="tournament" style={{ color: '#111827', background: '#fff' }}>锦标赛（淘汰积分）</option>
                <option value="cash" style={{ color: '#111827', background: '#fff' }}>常规桌（自动重买筹码）</option>
              </select>
            </div>
            <div>
              <label className="text-xs block mb-1.5" style={{ color: 'var(--text-muted)' }}>小盲注（SB）</label>
              <input
                type="number"
                value={smallBlind}
                onChange={(e) => setSmallBlind(Math.max(1, parseInt(e.target.value, 10) || 1))}
                className="w-full rounded-xl px-3.5 py-2 text-sm outline-none transition-colors focus:border-[var(--accent)]"
                style={inputStyle}
                min={1}
                step={1}
              />
            </div>
            <div>
              <label className="text-xs block mb-1.5" style={{ color: 'var(--text-muted)' }}>大盲注（BB）</label>
              <input
                type="number"
                value={bigBlind}
                onChange={(e) => setBigBlind(Math.max(2, parseInt(e.target.value, 10) || 2))}
                className="w-full rounded-xl px-3.5 py-2 text-sm outline-none transition-colors focus:border-[var(--accent)]"
                style={inputStyle}
                min={2}
                step={1}
              />
            </div>
          </div>
          <label
            className="flex items-start gap-2.5 rounded-xl px-3.5 py-2.5 cursor-pointer select-none transition-all"
            style={{
              background: beginnerMode ? 'var(--accent-soft)' : 'rgba(255,255,255,0.04)',
              border: `1px solid ${beginnerMode ? 'var(--accent)' : 'var(--panel-border)'}`,
            }}
          >
            <input
              type="checkbox"
              data-testid="create-beginner-mode-checkbox"
              checked={beginnerMode}
              onChange={(e) => setBeginnerMode(e.target.checked)}
              className="w-4 h-4 mt-0.5 accent-yellow-500 shrink-0"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs sm:text-sm font-semibold" style={{ color: beginnerMode ? 'var(--accent)' : 'var(--text-primary)' }}>
                <IconGraduation size={14} />
                <span>新手友好模式（可选）</span>
              </div>
              <p className="text-[11px] leading-snug mt-0.5" style={{ color: 'var(--text-muted)' }}>
                本桌默认开启实时规则与牌力引导，每位玩家在牌局中均可随时关闭
              </p>
            </div>
          </label>
          <div className="flex gap-3 pt-2">
            <button
              type="submit"
              className="flex-1 font-bold py-2.5 rounded-xl text-sm transition-all hover:brightness-110 active:scale-[0.98]"
              style={{ background: 'var(--button-primary)', color: '#10131c' }}
            >
              创建并进入
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex-1 font-semibold py-2.5 rounded-xl text-sm transition-all hover:brightness-125"
              style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid var(--panel-border)', color: 'var(--text-muted)' }}
            >
              取消
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
