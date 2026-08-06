'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import GeorgianFlag from './GeorgianFlag';
import AgentPanel from './AgentPanel';

interface Message {
  id: number;
  role: 'user' | 'ai';
  content: string;
}

interface Props {
  user: User;
  onLogout: () => void;
}

function msToHm(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 60000));
  const h = Math.floor(total / 60);
  const m = total % 60;
  return (h > 0 ? h + ' სთ ' : '') + m + ' წთ';
}

function TypingDots() {
  return (
    <div className="flex items-center gap-1.5 px-4 py-3">
      {[0, 0.18, 0.36].map((d, i) => (
        <span
          key={i}
          className="w-2 h-2 rounded-full bg-[#d4af37]/60 animate-shimmer"
          style={{ animationDelay: `${d}s` }}
        />
      ))}
    </div>
  );
}

export default function ChatInterface({ user, onLogout }: Props) {
  const [messages,         setMessages]         = useState<Message[]>([]);
  const [isTyping,         setIsTyping]          = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed]  = useState(false);
  const [showBackdrop,     setShowBackdrop]      = useState(false);
  const [pendingFiles,     setPendingFiles]      = useState<File[]>([]);
  const [inputText,        setInputText]         = useState('');
  const [isLight,          setIsLight]           = useState(false);
  const [showAgent,        setShowAgent]         = useState(false);
  const [chatHistory,      setChatHistory]       = useState<string[]>([]);

  const conversationHistory = useRef<{ role: string; content: string }[]>([]);
  const isSending           = useRef(false);
  const msgIdCounter        = useRef(0);
  const chatScrollRef       = useRef<HTMLDivElement>(null);
  const inputRef            = useRef<HTMLInputElement>(null);
  const fileInputRef        = useRef<HTMLInputElement>(null);

  // Theme
  useEffect(() => {
    const saved = localStorage.getItem('jarvis_theme');
    if (saved === 'light') { setIsLight(true); document.body.classList.add('light'); }
  }, []);

  // Mobile sidebar collapsed by default
  useEffect(() => {
    if (window.innerWidth <= 860) { setSidebarCollapsed(true); }
  }, []);

  // Auto-scroll
  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [messages, isTyping]);

  // Session chat list from localStorage
  useEffect(() => {
    try {
      const raw = localStorage.getItem('jarvis_chats');
      if (raw) setChatHistory(JSON.parse(raw));
    } catch {}
  }, []);

  const addMsg = useCallback((text: string, isUser: boolean) => {
    setMessages(prev => [
      ...prev,
      { id: ++msgIdCounter.current, role: isUser ? 'user' : 'ai', content: text },
    ]);
  }, []);

  const startNewChat = () => {
    setMessages([]);
    conversationHistory.current = [];
    isSending.current = false;
    setIsTyping(false);
    if (window.innerWidth <= 860) { setSidebarCollapsed(true); setShowBackdrop(false); }
  };

  const toggleSidebar = () => {
    const next = !sidebarCollapsed;
    setSidebarCollapsed(next);
    if (window.innerWidth <= 860) setShowBackdrop(!next);
  };

  const toggleTheme = () => {
    const next = !isLight;
    setIsLight(next);
    document.body.classList.toggle('light', next);
    localStorage.setItem('jarvis_theme', next ? 'light' : 'dark');
  };

  // ── SEND MESSAGE (streams from /api/chat) ─────────────────────────────────
  async function sendMessage(text: string) {
    if (isSending.current || !text.trim()) return;
    isSending.current = true;
    setIsTyping(true);

    const userMsg = { role: 'user' as const, content: text };
    const newHistory = [...conversationHistory.current, userMsg];
    conversationHistory.current = newHistory;
    addMsg(text, true);

    // Save first message as chat session label
    if (newHistory.length === 1) {
      const label = text.slice(0, 40);
      setChatHistory(prev => {
        const updated = [label, ...prev].slice(0, 12);
        localStorage.setItem('jarvis_chats', JSON.stringify(updated));
        return updated;
      });
    }

    // Streaming AI message placeholder
    const aiId = ++msgIdCounter.current;
    setMessages(prev => [...prev, { id: aiId, role: 'ai', content: '' }]);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: newHistory }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: 'Network error' }));
        throw new Error(err.error || 'Server error');
      }

      const reader  = res.body!.getReader();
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
              setMessages(prev =>
                prev.map(m => m.id === aiId ? { ...m, content: full } : m)
              );
            }
          } catch {}
        }
      }

      conversationHistory.current = [...newHistory, { role: 'assistant', content: full }];
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'შეცდომა მოხდა';
      setMessages(prev => prev.map(m => m.id === aiId ? { ...m, content: msg } : m));
    }

    setIsTyping(false);
    isSending.current = false;
    setInputText('');
    setTimeout(() => inputRef.current?.focus(), 50);
  }

  const handleSend = () => { sendMessage(inputText); };
  const handleKey  = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(); }
  };

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length) setPendingFiles(prev => [...prev, ...files]);
  };

  const displayName =
    user.user_metadata?.full_name ||
    user.user_metadata?.name ||
    user.email?.split('@')[0] ||
    'User';
  const initials = displayName.charAt(0).toUpperCase();

  // ── RENDER ────────────────────────────────────────────────────────────────
  return (
    <div id="view-chat" className="flex h-screen w-full overflow-hidden bg-[#0a0a0c] relative">

      {/* Mobile backdrop */}
      {showBackdrop && (
        <div
          className="fixed inset-0 z-[39] bg-black/55 backdrop-blur-[1px] animate-fade-in"
          aria-hidden="true"
          onClick={() => { setSidebarCollapsed(true); setShowBackdrop(false); }}
        />
      )}

      {/* ── SIDEBAR ─────────────────────────────────────────────────────────── */}
      <aside
        className={`
          fixed top-0 left-0 bottom-0 z-40 flex flex-col
          bg-[#16151a] border-r border-white/08
          transition-transform duration-[280ms] ease-[cubic-bezier(.4,0,.2,1)]
          w-[240px]
          ${sidebarCollapsed ? '-translate-x-full' : 'translate-x-0'}
        `}
      >
        {/* Logo */}
        <div className="flex items-center gap-3 px-4 py-5 border-b border-white/08">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#c8102e] to-[#8b0a1e] flex items-center justify-center text-white font-black text-xs flex-shrink-0">
            J
          </div>
          <div className="leading-none">
            <span className="text-[#f3ede1] font-bold text-sm tracking-wide">JARVIS</span>
            <span className="ml-1.5 text-[9px] font-black text-[#c8102e] bg-[#c8102e]/12 border border-[#c8102e]/25 px-1.5 py-0.5 rounded-full align-middle">
              A.I
            </span>
          </div>
        </div>

        {/* New chat */}
        <div className="p-3 border-b border-white/06">
          <button
            onClick={startNewChat}
            className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg bg-white/04 hover:bg-white/08 border border-white/08 hover:border-white/15 text-[#f3ede1]/70 hover:text-[#f3ede1] transition-all text-sm"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="w-4 h-4 flex-shrink-0">
              <path d="M12 5v14M5 12h14" />
            </svg>
            ახალი საუბარი
          </button>
        </div>

        {/* Chat history */}
        <nav className="flex-1 overflow-y-auto py-2 scrollbar-thin">
          {chatHistory.length > 0 && (
            <div className="px-3 mb-1">
              <p className="text-[9px] font-bold uppercase tracking-widest text-white/20 px-1 mb-1">
                ბოლო საუბრები
              </p>
              {chatHistory.map((h, i) => (
                <button
                  key={i}
                  onClick={startNewChat}
                  className="w-full text-left text-xs text-white/45 hover:text-white/75 px-2 py-1.5 rounded-md hover:bg-white/04 transition-all truncate"
                >
                  {h}
                </button>
              ))}
            </div>
          )}
        </nav>

        {/* Agent button */}
        <div className="p-3 border-t border-white/06">
          <button
            onClick={() => setShowAgent(true)}
            className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg bg-[#d4af37]/08 hover:bg-[#d4af37]/15 border border-[#d4af37]/20 hover:border-[#d4af37]/35 text-[#d4af37] transition-all text-sm font-semibold"
          >
            <span>⚙️</span>
            Agent Mode
          </button>
        </div>

        {/* Footer: user + logout */}
        <div className="px-3 pb-4 border-t border-white/06 pt-3 flex items-center gap-2">
          <div className="w-7 h-7 rounded-full bg-gradient-to-br from-[#d4af37] to-[#c8102e] flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
            {initials}
          </div>
          <span className="text-xs text-white/50 flex-1 truncate">{displayName}</span>
          <button
            onClick={onLogout}
            title="გასვლა"
            className="text-white/25 hover:text-[#c8102e] transition-colors"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="w-4 h-4">
              <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9" />
            </svg>
          </button>
        </div>
      </aside>

      {/* ── MAIN CHAT AREA ───────────────────────────────────────────────────── */}
      <div
        className={`flex flex-col flex-1 min-w-0 relative transition-[margin] duration-[280ms]
          ${sidebarCollapsed ? 'ml-0' : 'ml-[240px]'}`}
      >
        {/* Topbar */}
        <header className="flex items-center gap-3 px-4 py-3 border-b border-white/08 bg-[#0d0d10]/90 backdrop-blur-xl flex-shrink-0 sticky top-0 z-30">
          {/* Hamburger */}
          <button
            onClick={toggleSidebar}
            className="w-8 h-8 flex items-center justify-center rounded-md bg-white/05 hover:bg-white/10 border border-white/08 text-white/45 hover:text-white/80 transition-all flex-shrink-0"
            aria-label="Toggle sidebar"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="w-4 h-4">
              <path d="M4 7h16M4 12h16M4 17h16" />
            </svg>
          </button>

          {/* Brand */}
          <div className="flex items-center gap-2 flex-shrink-0">
            <span className="text-[#f3ede1] font-bold text-sm tracking-wide">JARVIS</span>
            <span className="text-[9px] font-black text-[#c8102e] bg-[#c8102e]/12 border border-[#c8102e]/25 px-1.5 py-0.5 rounded-full">
              A.I
            </span>
          </div>

          <div className="flex-1" />

          {/* Pending files badge */}
          {pendingFiles.length > 0 && (
            <span className="text-[11px] bg-[#d4af37]/15 border border-[#d4af37]/25 text-[#d4af37] px-2 py-0.5 rounded-full flex-shrink-0">
              {pendingFiles.length} file{pendingFiles.length > 1 ? 's' : ''} attached
            </span>
          )}

          {/* Theme toggle */}
          <button
            onClick={toggleTheme}
            className="w-8 h-8 flex items-center justify-center rounded-md bg-white/05 hover:bg-white/10 border border-white/08 text-white/45 hover:text-white/80 transition-all flex-shrink-0 text-base"
            title={isLight ? 'Dark mode' : 'Light mode'}
          >
            {isLight ? '🌙' : '☀️'}
          </button>

          {/* Georgian flag */}
          <div className="flex-shrink-0">
            <GeorgianFlag width={46} height={33} />
          </div>
        </header>

        {/* Messages scroll area */}
        <div
          ref={chatScrollRef}
          className="flex-1 overflow-y-auto px-4 py-6 flex flex-col gap-4"
        >
          {/* Empty state */}
          {messages.length === 0 && (
            <div className="flex-1 flex flex-col items-center justify-center text-center gap-5 py-20">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#c8102e]/20 to-[#d4af37]/10 border border-[#d4af37]/15 flex items-center justify-center text-2xl">
                🤖
              </div>
              <div>
                <p className="text-[#d4af37] font-semibold text-xl font-georgian tracking-wide">
                  Jarvis-ი გისმენთ
                </p>
                <p className="text-white/30 text-sm mt-1">დასვი ნებისმიერი შეკითხვა</p>
              </div>
              {/* Quick prompts */}
              <div className="flex flex-wrap gap-2 justify-center mt-2 max-w-md">
                {[
                  'გამარჯობა! ვინ ხარ?',
                  'დამეხმარე კოდის წერაში',
                  'ქართული ლიტერატურა',
                  'AI-ის შესახებ',
                ].map(p => (
                  <button
                    key={p}
                    onClick={() => { setInputText(p); inputRef.current?.focus(); }}
                    className="text-xs px-3 py-1.5 rounded-full bg-white/04 hover:bg-white/08 border border-white/08 hover:border-[#d4af37]/25 text-white/45 hover:text-[#d4af37]/90 transition-all"
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Message list */}
          {messages.map(msg => {
            const isUser = msg.role === 'user';
            return (
              <div key={msg.id} className={`flex gap-3 animate-fade-in ${isUser ? 'flex-row-reverse' : ''}`}>
                {/* Avatar */}
                <div
                  className={`w-8 h-8 rounded-full flex-shrink-0 flex items-center justify-center text-xs font-bold self-start mt-0.5 ${
                    isUser
                      ? 'bg-gradient-to-br from-[#d4af37] to-[#c8102e] text-white'
                      : 'bg-[#1e1d24] border border-white/12 text-[#d4af37] text-sm'
                  }`}
                >
                  {isUser ? initials : '🤖'}
                </div>

                {/* Bubble */}
                <div className={`max-w-[78%] ${isUser ? 'items-end flex flex-col' : ''}`}>
                  <div
                    className={`px-4 py-3 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap ${
                      isUser
                        ? 'bg-gradient-to-br from-[#d4af37]/15 to-[#c8102e]/10 border border-[#d4af37]/20 text-[#f3ede1] rounded-tr-sm'
                        : 'bg-[#16151a] border border-white/08 text-[#f3ede1]/85 rounded-tl-sm'
                    }`}
                  >
                    {msg.content || (msg.role === 'ai' && <TypingDots />)}
                  </div>
                </div>
              </div>
            );
          })}

          {/* Standalone typing indicator */}
          {isTyping && messages.length > 0 && messages[messages.length - 1].content === '' && (
            <div className="flex gap-3">
              <div className="w-8 h-8 rounded-full bg-[#1e1d24] border border-white/12 flex items-center justify-center text-sm text-[#d4af37] flex-shrink-0">
                🤖
              </div>
              <div className="bg-[#16151a] border border-white/08 rounded-2xl rounded-tl-sm">
                <TypingDots />
              </div>
            </div>
          )}
        </div>

        {/* ── Input area ── */}
        <div className="border-t border-white/08 bg-[#0d0d10]/95 backdrop-blur-xl px-4 py-4 flex-shrink-0">
          {/* Pending files */}
          {pendingFiles.length > 0 && (
            <div className="flex flex-wrap gap-2 mb-3">
              {pendingFiles.map((f, i) => (
                <span
                  key={i}
                  className="flex items-center gap-1.5 text-xs bg-[#d4af37]/10 border border-[#d4af37]/20 text-[#d4af37] px-2.5 py-1 rounded-full"
                >
                  📎 {f.name.slice(0, 20)}{f.name.length > 20 ? '…' : ''}
                  <button
                    onClick={() => setPendingFiles(prev => prev.filter((_, j) => j !== i))}
                    className="text-[#d4af37]/50 hover:text-[#c8102e] transition-colors leading-none"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          )}

          <div className="flex items-center gap-2 max-w-4xl mx-auto">
            {/* File button */}
            <input ref={fileInputRef} type="file" multiple className="hidden" onChange={handleFile} />
            <button
              onClick={() => fileInputRef.current?.click()}
              className="w-10 h-10 flex items-center justify-center rounded-xl bg-white/05 hover:bg-white/10 border border-white/08 hover:border-[#d4af37]/25 text-white/40 hover:text-[#d4af37] transition-all flex-shrink-0"
              title="ფაილის მიმაგრება"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="w-4 h-4">
                <path d="M21.44 11.05l-9.19 9.19a6 6 0 01-8.49-8.49l9.19-9.19a4 4 0 015.66 5.66l-9.2 9.19a2 2 0 01-2.83-2.83l8.49-8.48" />
              </svg>
            </button>

            {/* Text input */}
            <div className="relative flex-1">
              <input
                ref={inputRef}
                type="text"
                value={inputText}
                onChange={e => setInputText(e.target.value)}
                onKeyDown={handleKey}
                placeholder="JARVIS-ს შეატყობინეთ..."
                disabled={isTyping}
                className="w-full bg-[#16151a] border border-white/10 rounded-xl px-4 py-3 pr-12 text-sm text-[#f3ede1] placeholder-white/25 outline-none focus:border-[#d4af37]/40 focus:ring-2 focus:ring-[#d4af37]/10 transition-all disabled:opacity-50"
              />
            </div>

            {/* Send button */}
            <button
              onClick={handleSend}
              disabled={isTyping || !inputText.trim()}
              className="w-10 h-10 flex items-center justify-center rounded-xl bg-gradient-to-br from-[#d4af37] to-[#c8102e] text-white flex-shrink-0 disabled:opacity-30 disabled:cursor-not-allowed hover:scale-105 transition-all shadow-lg shadow-[#c8102e]/20"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" className="w-4 h-4">
                <path d="M22 2L11 13M22 2L15 22 11 13 2 9l20-7z" />
              </svg>
            </button>
          </div>

          <p className="text-center text-[10px] text-white/20 mt-2">
            JARVIS A.I · GBGE · კლოდ claude-haiku-4-5
          </p>
        </div>
      </div>

      {/* Agent Panel */}
      {showAgent && <AgentPanel onClose={() => setShowAgent(false)} />}
    </div>
  );
}
