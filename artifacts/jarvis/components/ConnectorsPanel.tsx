'use client';

import { useEffect, useState } from 'react';

interface Connector {
  id: string;
  name: string;
  icon: string;
  placeholder: string;
  color: string;
}

const CONNECTORS: Connector[] = [
  { id: 'github',   name: 'GitHub',   icon: '🐙', placeholder: 'ghp_xxxxxxxxxxxx',        color: '#e2e8f0' },
  { id: 'vercel',   name: 'Vercel',   icon: '▲',  placeholder: 'vc_xxxxxxxxxxxx',         color: '#ffffff' },
  { id: 'supabase', name: 'Supabase', icon: '⚡',  placeholder: 'sbp_xxxxxxxxxxxx',        color: '#3ecf8e' },
  { id: 'linear',   name: 'Linear',   icon: '◈',  placeholder: 'lin_api_xxxxxxxxxxxx',    color: '#5e6ad2' },
  { id: 'slack',    name: 'Slack',    icon: '💬',  placeholder: 'xoxb-xxxxxxxxxxxx',       color: '#e01e5a' },
];

interface Props {
  onClose: () => void;
}

export default function ConnectorsPanel({ onClose }: Props) {
  const [tokens, setTokens] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState<Record<string, boolean>>({});
  const [visible, setVisible] = useState<Record<string, boolean>>({});
  const [flash, setFlash] = useState<string | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem('jarvis_connectors');
      if (raw) {
        const parsed = JSON.parse(raw);
        setTokens(parsed);
        const s: Record<string, boolean> = {};
        CONNECTORS.forEach(c => { if (parsed[c.id]) s[c.id] = true; });
        setSaved(s);
      }
    } catch {}
  }, []);

  const save = (id: string) => {
    const current = { ...tokens };
    if (!current[id]?.trim()) {
      delete current[id];
    }
    const newSaved = { ...saved, [id]: !!current[id] };
    setTokens(current);
    setSaved(newSaved);
    localStorage.setItem('jarvis_connectors', JSON.stringify(current));
    setFlash(id);
    setTimeout(() => setFlash(null), 1800);
  };

  const disconnect = (id: string) => {
    const current = { ...tokens };
    delete current[id];
    setTokens(current);
    setSaved(prev => ({ ...prev, [id]: false }));
    localStorage.setItem('jarvis_connectors', JSON.stringify(current));
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-end">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />

      {/* Panel */}
      <div className="relative z-10 h-full w-[340px] bg-[#16151a] border-l border-white/10 flex flex-col animate-fade-in">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/08">
          <div className="flex items-center gap-2">
            <span className="text-base">🔗</span>
            <span className="font-semibold text-[#f3ede1] text-sm tracking-wide uppercase">Connectors</span>
          </div>
          <button
            onClick={onClose}
            className="w-7 h-7 flex items-center justify-center rounded-md bg-white/05 hover:bg-white/10 text-white/40 hover:text-white/80 transition-all text-base"
          >
            ✕
          </button>
        </div>

        <p className="px-5 py-3 text-[11px] text-white/35 border-b border-white/05">
          Tokens ინახება ლოკალურად (localStorage). სერვერზე არ იგზავნება.
        </p>

        {/* Connector list */}
        <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-3">
          {CONNECTORS.map(c => {
            const isConnected = saved[c.id];
            const isFlash = flash === c.id;
            return (
              <div
                key={c.id}
                className="rounded-xl border border-white/08 bg-white/[0.025] p-4 transition-all hover:border-white/15"
              >
                {/* Card header */}
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <span className="text-lg">{c.icon}</span>
                    <span className="font-semibold text-[#f3ede1] text-sm">{c.name}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {isConnected && (
                      <span className="flex items-center gap-1 text-[10px] font-semibold text-green-400 bg-green-400/10 border border-green-400/20 rounded-full px-2 py-0.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse inline-block" />
                        Connected
                      </span>
                    )}
                  </div>
                </div>

                {/* Token input */}
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <input
                      type={visible[c.id] ? 'text' : 'password'}
                      value={tokens[c.id] || ''}
                      onChange={e => setTokens(prev => ({ ...prev, [c.id]: e.target.value }))}
                      placeholder={c.placeholder}
                      className="w-full bg-black/30 border border-white/10 rounded-lg px-3 py-2 text-[12px] text-[#f3ede1] placeholder-white/20 outline-none focus:border-[#d4af37]/40 focus:ring-1 focus:ring-[#d4af37]/20 transition-all font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => setVisible(prev => ({ ...prev, [c.id]: !prev[c.id] }))}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-white/30 hover:text-white/60 text-[10px] transition-colors"
                    >
                      {visible[c.id] ? '🙈' : '👁'}
                    </button>
                  </div>
                  <button
                    onClick={() => save(c.id)}
                    className={`px-3 py-2 rounded-lg text-[11px] font-bold transition-all ${
                      isFlash
                        ? 'bg-green-500/20 border border-green-500/40 text-green-400'
                        : 'bg-[#d4af37]/10 border border-[#d4af37]/25 text-[#d4af37] hover:bg-[#d4af37]/20'
                    }`}
                  >
                    {isFlash ? '✓' : 'Save'}
                  </button>
                </div>

                {/* Disconnect */}
                {isConnected && (
                  <button
                    onClick={() => disconnect(c.id)}
                    className="mt-2 text-[10px] text-red-400/60 hover:text-red-400 transition-colors"
                  >
                    Disconnect →
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-white/08 text-[10px] text-white/25 text-center">
          Powered by JARVIS A.I · GBGE
        </div>
      </div>
    </div>
  );
}
