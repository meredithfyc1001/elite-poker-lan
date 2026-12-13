import React, { useState, useEffect, useRef, useMemo } from 'react';
import QRCode from 'qrcode';
import {
  fetchLanInfo,
  buildInviteUrl,
  copyTextToClipboard,
  isLocalLoopbackHost,
} from '../utils/network.js';
import { IconX, IconCopy, IconCheck, IconQrCode, IconWifi } from './icons.jsx';

const CURRENT_ORIGIN_KEY = '__current__';

export default function QrInviteModal({ isOpen, onClose, lobbyId = null, lobbyName = '' }) {
  const [lanInfo, setLanInfo] = useState({ port: 3000, preferredIp: null, candidates: [] });
  const [selectedSource, setSelectedSource] = useState(CURRENT_ORIGIN_KEY);
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);
  const [qrError, setQrError] = useState('');
  const canvasRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setLoading(true);
    setCopied(false);

    fetchLanInfo().then((info) => {
      if (!active) return;
      setLanInfo(info);
      setLoading(false);

      // If opened from localhost on host machine and a LAN IP exists, pre-select recommended LAN IP
      if (isLocalLoopbackHost() && info.preferredIp) {
        const preferred = info.candidates.find((c) => c.address === info.preferredIp);
        if (preferred?.url) {
          setSelectedSource(preferred.url);
          return;
        }
      }
      setSelectedSource(CURRENT_ORIGIN_KEY);
    });

    return () => {
      active = false;
    };
  }, [isOpen]);

  const options = useMemo(() => {
    const list = [
      {
        value: CURRENT_ORIGIN_KEY,
        label: `当前访问地址 (${window.location.host})`,
        origin: window.location.origin,
      },
    ];
    for (const c of lanInfo.candidates || []) {
      const origin = c.url || `${window.location.protocol}//${c.address}:${lanInfo.port}`;
      const isPreferred = c.address === lanInfo.preferredIp;
      list.push({
        value: origin,
        label: `${c.name} · ${c.address}${isPreferred ? '（推荐）' : ''}`,
        origin,
      });
    }
    return list;
  }, [lanInfo]);

  const inviteUrl = useMemo(() => {
    const matched = options.find((o) => o.value === selectedSource);
    const origin = matched ? matched.origin : window.location.origin;
    return buildInviteUrl(origin, lobbyId);
  }, [options, selectedSource, lobbyId]);

  useEffect(() => {
    if (!isOpen || !canvasRef.current || !inviteUrl) return;
    let cancelled = false;
    setQrError('');
    QRCode.toCanvas(
      canvasRef.current,
      inviteUrl,
      {
        width: 220,
        margin: 2,
        errorCorrectionLevel: 'M',
        color: {
          dark: '#0b0f1c',
          light: '#ffffff',
        },
      },
      (err) => {
        if (!cancelled && err) {
          setQrError('二维码生成失败，请直接复制下方链接');
        }
      }
    );
    return () => {
      cancelled = true;
    };
  }, [isOpen, inviteUrl, loading]);

  if (!isOpen) return null;

  const handleCopy = async () => {
    const ok = await copyTextToClipboard(inviteUrl);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div
      className="fixed inset-0 bg-black/75 flex items-center justify-center z-[120] p-4 animate-fadeIn"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="扫码加入牌桌"
    >
      <div
        className="glass-panel rounded-2xl p-5 w-full max-w-sm shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2" style={{ color: 'var(--accent)' }}>
            <IconQrCode size={18} />
            <h3 className="font-bold text-base">
              {lobbyId ? '扫码直达当前牌桌' : '扫码加入局域网大厅'}
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg transition-opacity hover:opacity-75"
            style={{ color: 'var(--text-muted)' }}
            aria-label="关闭弹窗"
          >
            <IconX size={16} />
          </button>
        </div>

        {lobbyId && (
          <div
            className="mb-3 px-3 py-2 rounded-xl flex items-center justify-between text-xs"
            style={{
              background: 'var(--accent-soft)',
              border: '1px solid var(--panel-border)',
              color: 'var(--text-primary)',
            }}
          >
            <span className="truncate mr-2">{lobbyName || '当前牌桌'}</span>
            <span className="font-mono font-bold shrink-0" style={{ color: 'var(--accent)' }}>
              房号：{lobbyId}
            </span>
          </div>
        )}

        {/* Network interface selector */}
        <div className="mb-3">
          <label
            className="flex items-center gap-1.5 text-xs mb-1.5"
            style={{ color: 'var(--text-muted)' }}
          >
            <IconWifi size={13} />
            <span>选择访问网卡 / 地址</span>
          </label>
          <select
            value={selectedSource}
            onChange={(e) => setSelectedSource(e.target.value)}
            className="w-full rounded-xl px-3 py-2 text-xs outline-none"
            style={{
              background: 'rgba(255,255,255,0.06)',
              border: '1px solid var(--panel-border)',
              color: 'var(--text-primary)',
            }}
          >
            {options.map((opt) => (
              <option key={opt.value} value={opt.value} style={{ color: '#111827', background: '#ffffff' }}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {/* Offline QR canvas (permanently mounted while modal is open so canvasRef is never lost across loading toggles) */}
        <div className="flex flex-col items-center justify-center my-3">
          <div className="relative bg-white p-3 rounded-2xl shadow-lg inline-flex items-center justify-center">
            <canvas
              ref={canvasRef}
              width={220}
              height={220}
              data-testid="qr-canvas"
              className="block rounded-lg"
            />
            {loading && (
              <div className="absolute inset-0 bg-white/90 rounded-2xl flex items-center justify-center text-xs text-slate-600 font-medium">
                正在探测局域网地址...
              </div>
            )}
          </div>
          {qrError && <p className="text-xs text-red-400 mt-2">{qrError}</p>}
        </div>

        {/* Invite URL & Copy button */}
        <div className="flex items-center gap-2 mt-3">
          <input
            type="text"
            readOnly
            value={inviteUrl}
            onFocus={(e) => e.target.select()}
            className="flex-1 min-w-0 rounded-xl px-3 py-2 text-xs font-mono outline-none"
            style={{
              background: 'rgba(255,255,255,0.05)',
              border: '1px solid var(--panel-border)',
              color: 'var(--text-primary)',
            }}
          />
          <button
            type="button"
            onClick={handleCopy}
            className="shrink-0 flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all hover:brightness-110 active:scale-[0.98]"
            style={{
              background: copied ? '#22c55e' : 'var(--button-primary)',
              color: '#10131c',
            }}
          >
            {copied ? <IconCheck size={14} /> : <IconCopy size={14} />}
            <span>{copied ? '已复制' : '复制链接'}</span>
          </button>
        </div>

        <p className="text-[11px] mt-3 leading-relaxed" style={{ color: 'var(--text-muted)' }}>
          {lobbyId
            ? '好友使用手机浏览器或微信扫码后，输入昵称即可直达本牌桌。请确保手机与电脑连接同一 Wi-Fi。'
            : '同一 Wi-Fi 下的手机或电脑扫码即可进入大厅。若连不上，请切换上方网卡地址或检查电脑防火墙放行端口。'}
        </p>
      </div>
    </div>
  );
}
