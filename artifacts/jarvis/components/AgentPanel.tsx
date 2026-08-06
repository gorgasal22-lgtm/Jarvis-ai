'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import ConnectorsPanel from './ConnectorsPanel';

interface Message {
  id: number;
  role: 'user' | 'ai';
  content: string;
}

interface Props {
  onClose: () => void;
}

// ── Minimal syntax highlighter ────────────────────────────────────────────────
function highlight(code: string, lang: string): string {
  const esc = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  let h = esc(code);

  // Strings
  h = h.replace(/(&#39;|&quot;|`)(.*?)\1/g, '<span class="hl-str">$1$2$1</span>');
  // Comments
  h = h.replace(/(\/\/[^\n]*)/g, '<span class="hl-cmt">$1</span>');
  h = h.replace(/(#[^\n]*)/g, '<span class="hl-cmt">$1</span>');
  // Numbers
  h = h.replace(/\b(\d+\.?\d*)\b/g, '<span class="hl-num">$1</span>');

  const kw =
    lang === 'python'
      ? ['def','class','import','from','return','if','elif','else','for','while','with','as','async','await','try','except','finally','True','False','None']
      : ['const','let','var','function','return','if','else','for','while','async','await','import','export','default','class','interface','type','extends','implements','new','this','typeof','from','of','in','try','catch','finally','throw','true','false','null','undefined','void','any'];

  kw.forEach(k => {
    h = h.replace(new RegExp(`\\b(${k})\\b`, 'g'), '<span class="hl-kw">$1</span>');
  });

  return h;
}

function parseBlocks(content: string): Array<{ type: 'text' | 'code'; text: string; lang: string }> {
  const blocks: Array<{ type: 'text' | 'code'; text: string; lang: string }> = [];
  const parts = content.split(/(```[\s\S]*?```)/g);
  for (const p of parts) {
    if (p.startsWith('```')) {
      const nl = p.indexOf('\n');
      const lang = nl > 3 ? p.slice(3, nl).trim().toLowerCase() : '';
      const code = nl > -1 ? p.slice(nl + 1, -3) : p.slice(3, -3);
      blocks.push({ type: 'code', text: code, lang });
    } else if (p) {
      blocks.push({ type: 'text', text: p, lang: '' });
    }
  }
  return blocks;
}

function CodeBlock({ code, lang }: { code: string; lang: string }) {
  const [copied, setCopied] = useState(false);

  const copy = () => {
    navigator.clipboard.writeText(code).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  };

  return (
    <div className="my-2 rounded-xl overflow-hidden border border-white/10 bg-black/50">
      {/* Code header */}
      <div className="flex items-center justify-between px-4 py-2 bg-white/[0.04] border-b border-white/08">
        <span className="text-[11px] font-mono text-white/40 uppercase tracking-wider">
          {lang || 'code'}
        </span>
        <button
          onClick={copy}
          className={`flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-md transition-all ${
            copied
              ? 'bg-green-500/20 text-green-400 border border-green-500/30'
              : 'bg-white/05 hover:bg-white/10 text-white/50 hover:text-white/80 border border-white/08'
          }`}
        >
          {copied ? '✓ Copied' : '⎘ Copy'}
        </button>
      </div>
      {/* Code body */}
      <pre className="overflow-x-auto p-4 text-[12.5px] leading-relaxed font-mono">
        <code
          dangerouslySetInnerHTML={{ __html: highlight(code, lang) }}
          className="hl-code"
        />
      </pre>
    </div>
  );
}

function MessageBlock({ msg }: { msg: Message }) {
  const blocks = parseBlocks(msg.content);
  const isUser = msg.role === 'user';

  return (
    <div className={`flex gap-3 animate-fade-in ${isUser ? 'flex-row-reverse' : ''}`}>
      {/* Avatar */}
      <div
        className={`w-8 h-8 rounded-full flex-shrink-0 flex items-center justify-center text-xs font-bold ${
          isUser
            ? 'bg-gradient-to-br from-[#d4af37] to-[#c8102e] text-white'
            : 'bg-[#1e1d24] border border-white/15 text-[#d4af37]'
        }`}
      >
        {isUser ? 'U' : '⚙️'}
      </div>

      {/* Content */}
      <div className={`flex-1 max-w-[88%] ${isUser ? 'items-end flex flex-col' : ''}`}>
        {blocks.map((b, i) =>
          b.type === 'code' ? (
            <CodeBlock key={i} code={b.text} lang={b.lang} />
          ) : (
            <p
              key={i}
              className={`text-sm leading-relaxed whitespace-pre-wrap ${
                isUser
                  ? 'bg-gradient-to-br from-[#d4af37]/15 to-[#c8102e]/10 border border-[#d4af37]/20 rounded-2xl rounded-tr-sm px-4 py-3 text-[#f3ede1]'
                  : 'text-[#f3ede1]/85'
              }`}
            >
              {b.text}
            </p>
          )
        )}
      </div>
    </div>
  );
}

export default function AgentPanel({ onClose }: Props) {
  const [messages, setMessages]       = useState<Message[]>([]);
  const [input, setInput]             = useState('');
  const [isStreaming, setIsStreaming]  = useState(false);
  const [activeModel, setActiveModel] = useState('claude-haiku-4-5');
  const [showConnectors, setShowConnectors] = useState(false);
  const historyRef = useRef<{ role: string; content: string }[]>([]);
  const msgId      = useRef(0);
  const scrollRef  = useRef<HTMLDivElement>(null);
  const inputRef   = useRef<HTMLTextAreaElement>(null);

  useEffect(() => { inputRef.current?.focus(); }, []);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const send = useCallback(async () => {
    const text = input.trim();
    if (!text || isStreaming) return;
    setInput('');

    const userMsg = { role: 'user' as const, content: text };
    const history = [...historyRef.current, userMsg];
    historyRef.current = history;
    setMessages(prev => [...prev, { id: ++msgId.current, role: 'user', content: text }]);
    setIsStreaming(true);

    const aiId = ++msgId.current;
    setMessages(prev => [...prev, { id: aiId, role: 'ai', content: '' }]);

    try {
      const res = await fetch('/api/agent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: history }),
      });

      // Detect active model from header
      const model = res.headers.get('X-Model') || 'claude-haiku-4-5';
      setActiveModel(model.replace('claude-', '').replace('-20251001', '').replace('-20241022', ''));

      const reader = res.body!.getReader();
      const decoder = new TextDecoder();
      let full = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        for (const line of chunk.split('\n')) {
          if (!line.startsWith('data: ')) continue;
          const data = line.slice(6);
          if (data === '[DONE]') break;
          try {
            const j = JSON.parse(data);
            if (j.type === 'content_block_delta') {
              full += j.delta?.text ?? '';
              setMessages(prev => prev.map(m => m.id === aiId ? { ...m, content: full } : m));
            }
          } catch {}
        }
      }

      historyRef.current = [...history, { role: 'assistant', content: full }];
    } catch {
      setMessages(prev => prev.map(m =>
        m.id === aiId ? { ...m, content: 'შეცდომა. სცადეთ თავიდან.' } : m
      ));
    }
    setIsStreaming(false);
  }, [input, isStreaming]);

  const onKey = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#0a0a0c] flex flex-col">
      {/* ── Header ── */}
      <div className="flex items-center justify-between px-5 py-3 border-b border-white/08 flex-shrink-0 bg-[#0d0d10]">
        <div className="flex items-center gap-3">
          <span className="text-lg">⚙️</span>
          <div>
            <span className="font-bold text-[#f3ede1] text-sm tracking-wide">JARVIS Agent</span>
            <span className="ml-2 text-[10px] font-bold uppercase tracking-wider text-[#c8102e] bg-[#c8102e]/10 border border-[#c8102e]/25 px-2 py-0.5 rounded-full">
              A.I
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Model badge */}
          <span className="text-[10px] font-mono text-[#d4af37]/70 bg-[#d4af37]/08 border border-[#d4af37]/15 px-2.5 py-1 rounded-full">
            {activeModel}
          </span>

          {/* Connectors */}
          <button
            onClick={() => setShowConnectors(true)}
            className="w-8 h-8 flex items-center justify-center rounded-lg bg-white/05 hover:bg-white/10 text-white/50 hover:text-white/90 transition-all border border-white/08"
            title="Connectors"
          >
            🔗
          </button>

          {/* Close */}
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-lg bg-white/05 hover:bg-white/10 text-white/50 hover:text-white/90 transition-all border border-white/08 text-sm"
            title="Close Agent"
          >
            ✕
          </button>
        </div>
      </div>

      {/* ── Messages ── */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-6 py-6 flex flex-col gap-5">
        {messages.length === 0 && (
          <div className="flex-1 flex flex-col items-center justify-center text-center gap-4 mt-16">
            <div className="text-5xl">⚙️</div>
            <div>
              <p className="text-[#d4af37] font-semibold text-lg">JARVIS Agent</p>
              <p className="text-white/35 text-sm mt-1">კოდი, debug, არქიტექტურა — ყველაფერი</p>
            </div>
            <div className="flex flex-wrap gap-2 justify-center mt-2">
              {['Create a REST API', 'Debug this error', 'Explain async/await', 'Write a regex'].map(s => (
                <button
                  key={s}
                  onClick={() => { setInput(s); inputRef.current?.focus(); }}
                  className="text-xs px-3 py-1.5 rounded-lg bg-white/04 hover:bg-white/08 border border-white/08 text-white/50 hover:text-white/80 transition-all"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map(msg => <MessageBlock key={msg.id} msg={msg} />)}

        {isStreaming && messages[messages.length - 1]?.content === '' && (
          <div className="flex gap-3">
            <div className="w-8 h-8 rounded-full bg-[#1e1d24] border border-white/15 flex items-center justify-center text-xs text-[#d4af37]">⚙️</div>
            <div className="flex items-center gap-1.5 pt-2">
              {[0, 0.2, 0.4].map((d, i) => (
                <span key={i} className="w-2 h-2 rounded-full bg-[#d4af37]/60 animate-shimmer" style={{ animationDelay: `${d}s` }} />
              ))}
            </div>
          </div>
        )}
      </div>

      {/* ── Input ── */}
      <div className="border-t border-white/08 bg-[#0d0d10] p-4 flex-shrink-0">
        <div className="relative max-w-4xl mx-auto">
          <textarea
            ref={inputRef}
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={onKey}
            rows={3}
            placeholder="კოდი, შეკითხვა ან task... (Shift+Enter = ახალი სტრიქონი)"
            className="w-full bg-[#16151a] border border-white/10 rounded-xl px-5 py-4 pr-14 text-[13px] text-[#f3ede1] placeholder-white/25 outline-none resize-none font-sans focus:border-[#d4af37]/40 focus:ring-2 focus:ring-[#d4af37]/10 transition-all leading-relaxed"
          />
          <button
            onClick={send}
            disabled={isStreaming || !input.trim()}
            className="absolute right-3 bottom-3 w-9 h-9 flex items-center justify-center rounded-lg bg-gradient-to-br from-[#d4af37] to-[#c8102e] text-white disabled:opacity-30 disabled:cursor-not-allowed hover:scale-105 transition-all shadow-lg"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" className="w-4 h-4">
              <path d="M22 2L11 13M22 2L15 22 11 13 2 9l20-7z" />
            </svg>
          </button>
        </div>
        <p className="text-center text-[10px] text-white/20 mt-2">Enter to send · Shift+Enter for newline</p>
      </div>

      {/* Connectors panel */}
      {showConnectors && <ConnectorsPanel onClose={() => setShowConnectors(false)} />}

      {/* Syntax highlight styles */}
      <style>{`
        .hl-code { color: #c9d1d9; }
        .hl-kw   { color: #ff7b72; font-weight: 600; }
        .hl-str  { color: #a5d6ff; }
        .hl-num  { color: #79c0ff; }
        .hl-cmt  { color: #8b949e; font-style: italic; }
      `}</style>
    </div>
  );
}
