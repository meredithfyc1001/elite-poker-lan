import React, { useState, useRef, useEffect } from 'react';
import ReactDOM from 'react-dom';
import { IconChevronDown, IconSend, IconX } from './icons.jsx';

const QUICK_CHATS = [
  { text: '好牌！' },
  { text: '厉害！' },
  { text: '不好意思' },
  { text: '哈哈哈哈' },
  { text: '手气真背' },
  { text: '让我想想...' },
  { text: '真的假的？' },
  { text: '全下了！' },
  { text: '快点行动' },
  { text: '这是偷鸡吧？' },
  { text: '好跟注！' },
  { text: '筹码给你了' },
  { text: '祝各位好运' },
  { text: '我看穿你了' },
  { text: '再来一局' },
  { text: '打得漂亮' },
];

export default function Chat({ messages, playerName, onSendMessage, onClose = null }) {
  const [input, setInput] = useState('');
  const [quickChatOpen, setQuickChatOpen] = useState(false);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendMessage = () => {
    if (!input.trim()) return;
    const text = input.trim();
    if (text.startsWith('/w ') || text.startsWith('/msg ')) {
      const parts = text.split(' ');
      if (parts.length >= 3) {
        const target = parts[1];
        const msg = parts.slice(2).join(' ');
        onSendMessage({ type: 'private', targetName: target, message: msg });
        setInput('');
        return;
      }
    }
    onSendMessage({ type: 'chat', message: text });
    setInput('');
  };

  const sendQuickMessage = (text) => {
    onSendMessage({ type: 'chat', message: text });
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') sendMessage();
  };

  const chatElement = (
    <div
      className="fixed bottom-20 sm:bottom-16 left-3 sm:left-4 w-[min(20rem,calc(100vw-24px))] backdrop-blur-md rounded-xl flex flex-col shadow-2xl animate-fadeIn"
      style={{
        zIndex: 2147483647,
        isolation: 'isolate',
        pointerEvents: 'auto',
        background: 'var(--panel-bg)',
        border: '1px solid var(--panel-border)',
      }}
    >
      <div
        className="font-bold px-3 py-2 text-xs flex items-center justify-between tracking-wider"
        style={{ borderBottom: '1px solid var(--panel-border)', color: 'var(--accent)' }}
      >
        <span>牌桌聊天</span>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="p-0.5 rounded hover:bg-white/10"
            style={{ color: 'var(--text-muted)' }}
            aria-label="关闭聊天"
          >
            <IconX size={14} />
          </button>
        )}
      </div>
      <div className="h-44 sm:h-48 overflow-y-auto p-2.5 text-xs space-y-1.5 settings-scroll">
        {messages.map((msg, idx) => (
          <div
            key={idx}
            className={`${
              msg.isPrivate
                ? 'bg-purple-900/60 text-purple-200 break-words px-1.5 py-0.5 rounded'
                : msg.sender === 'Dealer'
                ? 'dealer-chat'
                : ''
            } break-words`}
            style={
              !msg.isPrivate && msg.sender !== 'Dealer' && msg.sender === playerName
                ? { color: '#5fd08a' }
                : !msg.isPrivate && msg.sender !== 'Dealer'
                ? { color: 'var(--text-primary)' }
                : undefined
            }
          >
            {msg.isPrivate ? (
              <>
                <span className="font-bold text-purple-300">
                  {msg.sent ? `私聊给 ${msg.target}` : `来自 ${msg.sender} 的私聊`}：
                </span>
                <span>{msg.text}</span>
              </>
            ) : (
              <>
                {msg.sender === 'Dealer' ? (
                  <span className="font-bold" style={{ color: 'var(--accent)' }}>[荷官] </span>
                ) : (
                  <span className="font-bold" style={{ color: 'var(--accent)' }}>[{msg.sender}] </span>
                )}
                <span>{msg.text || msg.message}</span>
              </>
            )}
          </div>
        ))}
        {messages.length === 0 && (
          <div className="text-center py-6 text-[11px]" style={{ color: 'var(--text-muted)' }}>
            暂无聊天记录，支持快捷发言或 /w 昵称 内容 私聊
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      <div style={{ borderTop: '1px solid var(--panel-border)' }}>
        <div
          className="flex items-center justify-between px-2.5 py-1.5 cursor-pointer transition-colors hover:bg-white/5"
          onClick={() => setQuickChatOpen(!quickChatOpen)}
        >
          <span className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>快捷发言</span>
          <span
            className="transition-transform duration-200"
            style={{ color: 'var(--text-muted)', transform: quickChatOpen ? 'rotate(180deg)' : 'rotate(0deg)', display: 'flex' }}
          >
            <IconChevronDown size={13} />
          </span>
        </div>
        {quickChatOpen && (
          <div className="px-2 pb-2 max-h-32 overflow-y-auto settings-scroll">
            <div className="grid grid-cols-3 gap-1.5">
              {QUICK_CHATS.map((item) => (
                <button
                  key={item.text}
                  onClick={() => sendQuickMessage(item.text)}
                  className="chat-quick-btn flex items-center justify-center px-1.5 py-1.5 rounded-lg border text-[11px] font-medium whitespace-nowrap truncate"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {item.text}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="p-2 flex gap-2" style={{ borderTop: '1px solid var(--panel-border)' }}>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="输入消息或 /w 昵称 私聊"
          className="flex-1 min-w-0 rounded-lg px-2.5 py-1.5 text-xs sm:text-sm outline-none focus:ring-1"
          style={{
            background: 'rgba(255,255,255,0.05)',
            border: '1px solid var(--panel-border)',
            color: 'var(--text-primary)',
            ['--tw-ring-color']: 'var(--accent)',
          }}
        />
        <button
          onClick={sendMessage}
          className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-bold transition-all hover:brightness-110 shrink-0 whitespace-nowrap"
          style={{ background: 'var(--button-primary)', color: '#10131c' }}
        >
          <IconSend size={13} /> 发送
        </button>
      </div>
    </div>
  );

  const chatRoot = document.getElementById('chat-root');
  return chatRoot ? ReactDOM.createPortal(chatElement, chatRoot) : chatElement;
}