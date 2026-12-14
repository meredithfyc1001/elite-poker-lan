import React, { useState, useEffect, useRef } from 'react';
import ReactDOM from 'react-dom';
import { IconX } from './icons.jsx';

export default function DialogModal({
  isOpen,
  mode = 'confirm', // 'confirm' | 'prompt'
  title = '',
  message = '',
  placeholder = '',
  initialValue = '',
  inputType = 'text',
  confirmText = '确认',
  cancelText = '取消',
  danger = false,
  allowEmpty = false,
  onConfirm,
  onCancel,
}) {
  const [value, setValue] = useState(initialValue);
  const inputRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    setValue(initialValue || '');
    if (mode === 'prompt') {
      const t = setTimeout(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      }, 30);
      return () => clearTimeout(t);
    }
  }, [isOpen, initialValue, mode]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        onCancel?.();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onCancel]);

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e?.preventDefault();
    if (mode === 'prompt') {
      if (!allowEmpty && !value.trim()) return;
      onConfirm?.(value);
    } else {
      onConfirm?.();
    }
  };

  const modalNode = (
    <div
      data-testid="glass-dialog-backdrop"
      className="fixed inset-0 bg-black/75 flex items-center justify-center z-[250] p-4 animate-fadeIn"
      onClick={onCancel}
      role="dialog"
      aria-modal="true"
      aria-label={title || '操作确认'}
    >
      <div
        data-testid="glass-dialog"
        className="glass-panel rounded-2xl p-5 sm:p-6 shadow-2xl w-full max-w-sm"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 mb-3">
          <h3
            className="text-base sm:text-lg font-bold tracking-wide truncate"
            style={{ fontFamily: 'var(--font-display)', color: danger ? '#f87171' : 'var(--accent)' }}
          >
            {title}
          </h3>
          <button
            type="button"
            onClick={onCancel}
            className="p-1 rounded-lg transition-opacity hover:opacity-75"
            style={{ color: 'var(--text-muted)' }}
            aria-label="关闭对话框"
          >
            <IconX size={16} />
          </button>
        </div>

        {message && (
          <p className="text-xs sm:text-sm leading-relaxed mb-4" style={{ color: 'var(--text-primary)' }}>
            {message}
          </p>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'prompt' && (
            <input
              ref={inputRef}
              type={inputType}
              data-testid="glass-dialog-input"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder={placeholder}
              className="w-full rounded-xl px-3.5 py-2.5 text-sm outline-none transition-colors focus:border-[var(--accent)]"
              style={{
                background: 'rgba(255,255,255,0.06)',
                color: 'var(--text-primary)',
                border: '1px solid var(--panel-border)',
              }}
            />
          )}

          <div className="flex gap-2.5">
            <button
              type="submit"
              data-testid="glass-dialog-confirm"
              disabled={mode === 'prompt' && !allowEmpty && !value.trim()}
              className="flex-1 py-2.5 rounded-xl text-sm font-bold transition-all hover:brightness-110 active:scale-[0.98] disabled:opacity-45 disabled:cursor-not-allowed"
              style={
                danger
                  ? { background: 'var(--btn-fold-bg)', color: '#ffffff' }
                  : { background: 'var(--button-primary)', color: '#10131c' }
              }
            >
              {confirmText}
            </button>
            <button
              type="button"
              data-testid="glass-dialog-cancel"
              onClick={onCancel}
              className="flex-1 py-2.5 rounded-xl text-sm font-semibold transition-all hover:brightness-125"
              style={{
                background: 'rgba(255,255,255,0.07)',
                border: '1px solid var(--panel-border)',
                color: 'var(--text-muted)',
              }}
            >
              {cancelText}
            </button>
          </div>
        </form>
      </div>
    </div>
  );

  return typeof document !== 'undefined' && document.body
    ? ReactDOM.createPortal(modalNode, document.body)
    : modalNode;
}
