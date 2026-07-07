'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import GeorgianFlag from './GeorgianFlag';
import {
  getSupabase,
  JARVIS_FUNCTION_URL,
  FREE_LIMIT,
  RESET_MS,
} from '@/lib/supabase';

interface Message {
  id: number;
  role: 'user' | 'ai';
  content: string;
}

interface PaywallState {
  remain: number;
}

interface Props {
  user: User;
  onLogout: () => void;
}

// ── Language support ───────────────────────────────────────────────────────────
type Lang = 'ka' | 'en' | 'ru';
const LANGS: Lang[] = ['ka', 'en', 'ru'];
const FLAG_EMOJI: Record<Lang, string> = { ka: '🇬🇪', en: '🇺🇸', ru: '🇷🇺' };

const T: Record<Lang, {
  newChat: string; jarvisStory: string; nightDay: string; logout: string;
  greeting: string; placeholder: string; collapse: string; menu: string;
  uploadFile: string; switchLang: string;
  paywallTitle: string; paywallSub: string;
  paywallTimer: (hm: string, limit: number) => string;
  planProFeature: string; planMaxFeature: string; perMonth: string;
  subscribeMsg: (plan: string, price: string) => string;
  errorMsg: string; edgeFallback: (detail: string) => string;
  storyQuestion: string; storyAnswer: string;
  hSuffix: string; mSuffix: string;
}> = {
  ka: {
    newChat: 'ახალი ჩატი', jarvisStory: 'ჯარვისის შექმნის ისტორია',
    nightDay: 'ღამე / დღე', logout: 'გამოსვლა', greeting: 'Jarvis-ი გისმენთ',
    placeholder: 'დაწერეთ შეტყობინება...', collapse: 'ჩაკეცვა', menu: 'მენიუ',
    uploadFile: 'ფაილის ატვირთვა', switchLang: 'ენის შეცვლა',
    paywallTitle: 'უფასო მცდელობები ამოიწურა',
    paywallSub: 'გააგრძელეთ შეუზღუდავად Pro ან Max გეგმით',
    paywallTimer: (hm, limit) => `ან დაელოდეთ ${hm} — კიდევ ${limit} უფასო მცდელობა`,
    planProFeature: 'შეუზღუდავი შეტყობინებები', planMaxFeature: 'შეუზღუდავი + პრიორიტეტი',
    perMonth: '/ თვე',
    subscribeMsg: (plan, price) => `გადახდის გვერდზე გადამისამართება... ₾${price}/თვე — ${plan} გეგმა`,
    errorMsg: 'შეცდომა მოხდა. სცადეთ ხელახლა.',
    edgeFallback: (d) => `Edge Function ჯერ არ არის deploy-ირებული. გთხოვთ გამართოთ Supabase Edge Function "jarvis-chat". დეტალები: ${d}`,
    storyQuestion: 'მომიყევი ჯარვისის შექმნის ისტორია',
    storyAnswer: 'როდესაც მსოფლიოს უმსხვილესი კომპანიები ხელოვნურ ინტელექტში მილიარდებს დებდნენ, პატარა გუნდმა საქართველოში გადაწყვიტა: ჩვენს ქვეყანასაც უნდა ჰქონდეს საკუთარი, ქართულ ენაზე მოაზროვნე AI ასისტენტი.\n\nასე დაიბადა JARVIS — საქართველოს პირველი AI ასისტენტი, რომელიც ქართულ კულტურას, ენას და კონტექსტს ნამდვილად ესმის.',
    hSuffix: ' სთ ', mSuffix: ' წთ',
  },
  en: {
    newChat: 'New Chat', jarvisStory: 'The Story of JARVIS',
    nightDay: 'Night / Day', logout: 'Log Out', greeting: 'JARVIS is listening',
    placeholder: 'Type a message...', collapse: 'Collapse', menu: 'Menu',
    uploadFile: 'Upload file', switchLang: 'Switch language',
    paywallTitle: 'Free attempts exhausted',
    paywallSub: 'Continue without limits with Pro or Max plan',
    paywallTimer: (hm, limit) => `Or wait ${hm} — ${limit} more free attempts`,
    planProFeature: 'Unlimited messages', planMaxFeature: 'Unlimited + priority',
    perMonth: '/ mo',
    subscribeMsg: (plan, price) => `Redirecting to payment... ₾${price}/mo — ${plan} plan`,
    errorMsg: 'An error occurred. Please try again.',
    edgeFallback: (d) => `Edge Function not deployed yet. Please set up Supabase Edge Function "jarvis-chat". Details: ${d}`,
    storyQuestion: 'Tell me the story of how JARVIS was created',
    storyAnswer: "While the world's largest companies were pouring billions into artificial intelligence, a small team in Georgia decided: our country deserves its own AI assistant that truly thinks in Georgian.\n\nAnd so JARVIS was born — Georgia's first AI assistant that genuinely understands Georgian culture, language, and context.",
    hSuffix: 'h ', mSuffix: 'm',
  },
  ru: {
    newChat: 'Новый чат', jarvisStory: 'История создания JARVIS',
    nightDay: 'Ночь / День', logout: 'Выйти', greeting: 'JARVIS слушает',
    placeholder: 'Введите сообщение...', collapse: 'Свернуть', menu: 'Меню',
    uploadFile: 'Прикрепить файл', switchLang: 'Сменить язык',
    paywallTitle: 'Бесплатные попытки исчерпаны',
    paywallSub: 'Продолжайте без ограничений с планом Pro или Max',
    paywallTimer: (hm, limit) => `Или подождите ${hm} — ещё ${limit} бесплатных попыток`,
    planProFeature: 'Неограниченные сообщения', planMaxFeature: 'Неограниченно + приоритет',
    perMonth: '/ мес',
    subscribeMsg: (plan, price) => `Перенаправление на оплату... ₾${price}/мес — план ${plan}`,
    errorMsg: 'Произошла ошибка. Попробуйте ещё раз.',
    edgeFallback: (d) => `Edge Function ещё не развёрнута. Настройте Supabase Edge Function "jarvis-chat". Подробности: ${d}`,
    storyQuestion: 'Расскажи историю создания JARVIS',
    storyAnswer: 'Пока крупнейшие компании мира вкладывали миллиарды в искусственный интеллект, небольшая команда в Грузии решила: у нашей страны тоже должен быть собственный ИИ-ассистент, который по-настоящему думает по-грузински.\n\nТак родился JARVIS — первый ИИ-ассистент Грузии, который действительно понимает грузинскую культуру, язык и контекст.',
    hSuffix: 'ч ', mSuffix: 'м',
  },
};

function msToHm(ms: number, lang: Lang): string {
  const totalMin = Math.max(0, Math.ceil(ms / 60000));
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return (h > 0 ? h + T[lang].hSuffix : '') + m + T[lang].mSuffix;
}

export default function ChatView({ user, onLogout }: Props) {
  const sb = getSupabase();

  // ── UI state ──────────────────────────────────────────────────────────────
  const [messages, setMessages] = useState<Message[]>([]);
  const [isTyping, setIsTyping] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [paywall, setPaywall] = useState<PaywallState | null>(null);
  const [inputText, setInputText] = useState('');
  const [isLight, setIsLight] = useState(false);
  const [lang, setLang] = useState<Lang>('ka');

  // ── Non-reactive refs (preserve exactly from original) ────────────────────
  const conversationHistory = useRef<{ role: string; content: string }[]>([]);
  const isSending = useRef(false);
  const chatScrollRef = useRef<HTMLDivElement>(null);
  const chatInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const msgIdCounter = useRef(0);

  // ── Theme + lang init ─────────────────────────────────────────────────────
  useEffect(() => {
    const saved = localStorage.getItem('jarvis_theme');
    if (saved === 'light') {
      setIsLight(true);
      document.body.classList.add('light');
    }
    const savedLang = localStorage.getItem('jarvis_lang') as Lang | null;
    if (savedLang && LANGS.includes(savedLang)) setLang(savedLang);
  }, []);

  // ── Cycle language ────────────────────────────────────────────────────────
  function cycleLanguage() {
    setLang((prev) => {
      const next = LANGS[(LANGS.indexOf(prev) + 1) % LANGS.length];
      localStorage.setItem('jarvis_lang', next);
      return next;
    });
  }

  // ── Auto-scroll on new messages / typing ──────────────────────────────────
  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [messages, isTyping]);

  // Mobile sidebar: collapsed by default on small screens
  useEffect(() => {
    if (window.innerWidth <= 860) setSidebarCollapsed(true);
  }, []);

  // ── Load history + update last_login on mount ─────────────────────────────
  useEffect(() => {
    async function enterChat() {
      conversationHistory.current = [];
      await sb.from('users').update({ last_login_at: new Date().toISOString() }).eq('id', user.id);
      await loadChatHistory();
    }
    enterChat();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user.id]);

  // ── LOAD PAST CHAT HISTORY (last 20 messages) ─────────────────────────────
  async function loadChatHistory() {
    const { data } = await sb
      .from('chat_messages')
      .select('role, content, created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(20);

    if (!data || data.length === 0) return;

    const msgs = data.reverse();
    conversationHistory.current = msgs.map((m) => ({ role: m.role, content: m.content }));
    setMessages(
      msgs.map((m) => ({
        id: ++msgIdCounter.current,
        role: m.role === 'user' ? 'user' : 'ai',
        content: m.content,
      }))
    );
  }

  // ── ADD MESSAGE ───────────────────────────────────────────────────────────
  const addMsg = useCallback((text: string, isUser: boolean) => {
    setMessages((prev) => [
      ...prev,
      { id: ++msgIdCounter.current, role: isUser ? 'user' : 'ai', content: text },
    ]);
  }, []);

  // ── NEW CHAT ──────────────────────────────────────────────────────────────
  function startNewChat() {
    setMessages([]);
    setPaywall(null);
    conversationHistory.current = [];
    if (window.innerWidth <= 860) setSidebarCollapsed(true);
  }

  // ── JARVIS STORY (demo conversation) ─────────────────────────────────────
  function loadJarvisStory() {
    startNewChat();
    setTimeout(() => {
      addMsg(T[lang].storyQuestion, true);
      setTimeout(() => {
        addMsg(T[lang].storyAnswer, false);
      }, 600);
    }, 0);
    if (window.innerWidth <= 860) setSidebarCollapsed(true);
  }

  // ── THEME ─────────────────────────────────────────────────────────────────
  function toggleTheme() {
    const next = !isLight;
    setIsLight(next);
    document.body.classList.toggle('light', next);
    localStorage.setItem('jarvis_theme', next ? 'light' : 'dark');
  }

  // ── LOGOUT ────────────────────────────────────────────────────────────────
  async function logout() {
    await sb.auth.signOut();
    conversationHistory.current = [];
    onLogout();
  }

  // ── TRIAL HELPERS (preserved exactly) ────────────────────────────────────
  async function getTrialState() {
    const { data } = await sb
      .from('trial_usage')
      .select('message_count,window_start')
      .eq('user_id', user.id)
      .single();
    if (!data) return { count: 0, windowStart: Date.now() };
    const ws = new Date(data.window_start).getTime();
    if (Date.now() - ws >= RESET_MS) {
      await sb.from('trial_usage').upsert(
        { user_id: user.id, message_count: 0, window_start: new Date().toISOString(), updated_at: new Date().toISOString() },
        { onConflict: 'user_id' }
      );
      return { count: 0, windowStart: Date.now() };
    }
    return { count: data.message_count, windowStart: ws };
  }

  async function incrementTrial() {
    const { data } = await sb
      .from('trial_usage')
      .select('message_count')
      .eq('user_id', user.id)
      .single();
    const newCount = ((data && data.message_count) || 0) + 1;
    await sb.from('trial_usage').upsert(
      { user_id: user.id, message_count: newCount, updated_at: new Date().toISOString() },
      { onConflict: 'user_id' }
    );
    return newCount;
  }

  async function isPaidUser() {
    const { data } = await sb
      .from('subscriptions')
      .select('id')
      .eq('user_id', user.id)
      .eq('status', 'active')
      .maybeSingle();
    return !!data;
  }

  // ── PAYWALL ───────────────────────────────────────────────────────────────
  function showPaywall(remain: number) {
    setPaywall({ remain });
  }

  // ── SUBSCRIBE (pending until payment) ────────────────────────────────────
  async function subscribe(plan: 'pro' | 'max') {
    await sb.from('subscriptions').upsert(
      {
        user_id: user.id,
        plan,
        status: 'pending',
        started_at: new Date().toISOString(),
        current_period_end: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
      },
      { onConflict: 'user_id' }
    );
    addMsg(T[lang].subscribeMsg(plan.toUpperCase(), plan === 'max' ? '40' : '20'), false);
    // TODO: redirect to payment URL (Stripe / BOG Pay) when ready
    // window.location.href = paymentUrls[plan];
  }

  // ── CALL JARVIS AI (routes through Supabase Edge Function) ───────────────
  async function callJarvisAI(session: { access_token: string }) {
    const response = await fetch(JARVIS_FUNCTION_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + session.access_token,
      },
      body: JSON.stringify({
        messages: conversationHistory.current,
        userId: user.id,
      }),
    });

    if (!response.ok) {
      const err = await response.text();
      throw new Error('API Error: ' + err);
    }

    const data = await response.json();
    return data.reply as string;
  }

  // ── SEND MESSAGE ──────────────────────────────────────────────────────────
  async function sendMessage() {
    const text = inputText.trim();
    const files = pendingFiles.slice();
    if ((!text && files.length === 0) || isSending.current) return;

    // Paid check
    const paid = await isPaidUser();
    if (!paid) {
      const { count, windowStart } = await getTrialState();
      if (count >= FREE_LIMIT) {
        setInputText('');
        setPendingFiles([]);
        if (fileInputRef.current) fileInputRef.current.value = '';
        showPaywall(RESET_MS - (Date.now() - windowStart));
        return;
      }
    }

    // Build display text (preserves attachment display)
    let displayText = text;
    if (files.length) displayText += (text ? '\n' : '') + '📎 ' + files.map((f) => f.name).join(', ');

    addMsg(displayText, true);
    setInputText('');
    setPendingFiles([]);
    if (fileInputRef.current) fileInputRef.current.value = '';

    isSending.current = true;

    // Show typing
    setIsTyping(true);

    // Add to history BEFORE api call
    conversationHistory.current.push({ role: 'user', content: displayText });

    // Save user message to DB
    sb.from('chat_messages').insert({ user_id: user.id, role: 'user', content: displayText });

    try {
      const {
        data: { session },
      } = await sb.auth.getSession();

      let reply: string;
      try {
        reply = await callJarvisAI(session!);
      } catch (apiErr: unknown) {
        const msg = apiErr instanceof Error ? apiErr.message : String(apiErr);
        console.warn('Edge Function not deployed yet, using fallback:', msg);
        reply = T[lang].edgeFallback(msg);
      }

      setIsTyping(false);
      addMsg(reply, false);

      conversationHistory.current.push({ role: 'assistant', content: reply });
      sb.from('chat_messages').insert({ user_id: user.id, role: 'assistant', content: reply });

      // Increment trial if not paid
      if (!paid) {
        const newCount = await incrementTrial();
        if (newCount >= FREE_LIMIT) {
          const { windowStart } = await getTrialState();
          setTimeout(() => showPaywall(RESET_MS - (Date.now() - windowStart)), 300);
        }
      }
    } catch (err: unknown) {
      setIsTyping(false);
      const msg = err instanceof Error ? err.message : String(err);
      addMsg(T[lang].errorMsg + ' (' + msg + ')', false);
      conversationHistory.current.pop();
    } finally {
      isSending.current = false;
      chatInputRef.current?.focus();
    }
  }

  // ── FILE ATTACHMENTS ──────────────────────────────────────────────────────
  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    setPendingFiles(Array.from(e.target.files || []));
  }

  function removeFile(index: number) {
    setPendingFiles((prev) => prev.filter((_, i) => i !== index));
  }

  // ── RENDER ────────────────────────────────────────────────────────────────
  const isEmpty = messages.length === 0;

  return (
    <div className="view active" id="view-chat">
      {/* ── Mobile backdrop — closes drawer on tap ── */}
      {!sidebarCollapsed && (
        <div
          className="sidebar-backdrop"
          aria-hidden="true"
          onClick={() => setSidebarCollapsed(true)}
        />
      )}

      {/* ── Sidebar ── */}
      <div
        id="jarvis-sidebar"
        className={`sidebar${sidebarCollapsed ? ' collapsed' : ''}`}
      >
        <div className="sidebar-top">
          <button
            className="icon-btn"
            title={T[lang].collapse}
            onClick={() => setSidebarCollapsed(true)}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <line x1="4" y1="7" x2="20" y2="7" />
              <line x1="4" y1="12" x2="20" y2="12" />
              <line x1="4" y1="17" x2="20" y2="17" />
            </svg>
          </button>
          <div className="brand" style={{ fontSize: '14px' }}>
            <GeorgianFlag width={24} height={17} />
            <span className="brand-wordmark" style={{ fontSize: '14px' }}>
              JARVIS<span className="ai-badge" style={{ fontSize: '11px' }}>A.I</span>
            </span>
          </div>
        </div>

        <button className="new-chat-btn ka" onClick={startNewChat}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 5v14M5 12h14" />
          </svg>
          {T[lang].newChat}
        </button>

        <div className="chat-history">
          <div className="last-chat-item" onClick={loadJarvisStory}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            </svg>
            {T[lang].jarvisStory}
          </div>
        </div>

        <div className="sidebar-bottom">
          {/* Theme toggle */}
          <div className="theme-toggle">
            <span className="label ka">{T[lang].nightDay}</span>
            <div
              className={`daynight-toggle${isLight ? ' is-light' : ''}`}
              onClick={toggleTheme}
              role="button"
              aria-label="Toggle theme"
            >
              <div className="dn-stars">
                <span className="dn-star" style={{ top: '6px', left: '10px' }} />
                <span className="dn-star" style={{ top: '14px', left: '18px' }} />
                <span className="dn-star" style={{ top: '9px', left: '24px' }} />
                <span className="dn-star" style={{ top: '18px', left: '30px' }} />
              </div>
              <div className="dn-knob">
                <svg className="dn-icon-moon" viewBox="0 0 24 24" fill="#1c2b4a">
                  <path d="M21 12.79A9 9 0 1 1 11.21 3a7 7 0 0 0 9.79 9.79z" />
                </svg>
                <svg className="dn-icon-sun" viewBox="0 0 24 24" fill="#f5a623">
                  <circle cx="12" cy="12" r="4" />
                  <path stroke="#f5a623" strokeWidth="2" d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
                </svg>
              </div>
            </div>
          </div>

          {/* Logout */}
          <button className="sidebar-action logout ka" onClick={logout}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
            {T[lang].logout}
          </button>
        </div>
      </div>

      {/* ── Main chat area ── */}
      <div className="chat-main">
        {/* Topbar */}
        <div className="chat-topbar">

          {/* ── Left vine ornament ── */}
          <div className="topbar-vine topbar-vine--left" aria-hidden="true">
            <svg viewBox="0 0 130 66" fill="none" xmlns="http://www.w3.org/2000/svg" width="130" height="66">
              {/* Main stem from bottom-left sweeping up-right */}
              <path d="M2 64 C16 56 28 46 40 34 C50 24 58 16 70 10" stroke="#b8860b" strokeWidth="1.8" strokeLinecap="round" fill="none"/>
              {/* Large upper leaf */}
              <path d="M70 10 C76 2 90 -2 98 6 C106 14 102 28 92 32 C82 36 70 28 70 10Z" stroke="#b8860b" strokeWidth="1.5" strokeLinecap="round" fill="none"/>
              {/* Leaf midrib */}
              <path d="M70 10 C80 18 88 24 96 28" stroke="#b8860b" strokeWidth="0.9" fill="none" opacity="0.8"/>
              {/* Leaf side veins */}
              <path d="M76 16 C80 18 84 17 88 14" stroke="#b8860b" strokeWidth="0.7" fill="none" opacity="0.7"/>
              <path d="M78 22 C82 23 86 22 90 20" stroke="#b8860b" strokeWidth="0.7" fill="none" opacity="0.7"/>
              <path d="M80 27 C84 27 88 26 92 25" stroke="#b8860b" strokeWidth="0.65" fill="none" opacity="0.6"/>
              {/* Small secondary leaf on stem */}
              <path d="M42 34 C34 28 26 32 26 42 C26 50 36 52 42 46 C46 42 46 38 42 34Z" stroke="#b8860b" strokeWidth="1.2" strokeLinecap="round" fill="none"/>
              <path d="M42 34 C36 40 32 44 30 50" stroke="#b8860b" strokeWidth="0.75" fill="none" opacity="0.7"/>
              {/* Curling tendril at bottom */}
              <path d="M18 52 C14 44 6 46 4 54 C2 62 10 66 16 60" stroke="#b8860b" strokeWidth="1.1" strokeLinecap="round" fill="none"/>
              {/* Small tendril off stem */}
              <path d="M56 22 C60 14 68 14 68 22" stroke="#b8860b" strokeWidth="0.9" strokeLinecap="round" fill="none" opacity="0.7"/>
            </svg>
          </div>

          {/* ── Right vine ornament ── */}
          <div className="topbar-vine topbar-vine--right" aria-hidden="true">
            <svg viewBox="0 0 190 66" fill="none" xmlns="http://www.w3.org/2000/svg" width="190" height="66">
              {/* Main stem from left sweeping right */}
              <path d="M0 60 C24 56 46 52 62 44" stroke="#b8860b" strokeWidth="1.8" strokeLinecap="round" fill="none"/>
              {/* Branch up to main leaf */}
              <path d="M62 44 C72 32 82 20 94 12" stroke="#b8860b" strokeWidth="1.6" strokeLinecap="round" fill="none"/>
              {/* Upper-right branch */}
              <path d="M94 12 C108 6 126 4 144 8" stroke="#b8860b" strokeWidth="1.3" strokeLinecap="round" fill="none"/>
              {/* ── 5-lobed grapevine leaf ── */}
              {/* Center top lobe */}
              <path d="M94 12 C98 2 110 -2 118 6 C126 14 120 26 110 28" stroke="#b8860b" strokeWidth="1.4" strokeLinecap="round" fill="none"/>
              {/* Upper-right lobe */}
              <path d="M118 6 C128 -2 144 0 148 10 C152 20 142 30 132 28" stroke="#b8860b" strokeWidth="1.3" strokeLinecap="round" fill="none"/>
              {/* Lower-right lobe */}
              <path d="M132 28 C140 34 148 40 148 50 C148 58 138 62 130 56 C122 50 122 40 128 34" stroke="#b8860b" strokeWidth="1.2" strokeLinecap="round" fill="none"/>
              {/* Upper-left lobe */}
              <path d="M94 12 C84 4 72 6 70 16 C68 26 78 34 88 30" stroke="#b8860b" strokeWidth="1.3" strokeLinecap="round" fill="none"/>
              {/* Lower-left lobe */}
              <path d="M88 30 C80 36 76 46 80 54 C84 62 96 62 100 54 C104 46 100 36 94 32" stroke="#b8860b" strokeWidth="1.2" strokeLinecap="round" fill="none"/>
              {/* Leaf veins — midrib */}
              <path d="M94 12 C100 22 106 30 110 40 C112 48 108 54 100 56" stroke="#b8860b" strokeWidth="0.9" fill="none" opacity="0.75"/>
              {/* Left side veins */}
              <path d="M94 20 C88 24 84 28 82 34" stroke="#b8860b" strokeWidth="0.7" fill="none" opacity="0.65"/>
              <path d="M96 28 C90 32 88 36 88 42" stroke="#b8860b" strokeWidth="0.7" fill="none" opacity="0.65"/>
              {/* Right side veins */}
              <path d="M100 18 C106 22 110 26 112 32" stroke="#b8860b" strokeWidth="0.7" fill="none" opacity="0.65"/>
              <path d="M104 26 C110 30 114 34 116 40" stroke="#b8860b" strokeWidth="0.7" fill="none" opacity="0.65"/>
              {/* Small grape cluster lower-left */}
              <circle cx="42" cy="52" r="3.4" fill="#b8860b" opacity="0.8"/>
              <circle cx="50" cy="47" r="3.4" fill="#b8860b" opacity="0.8"/>
              <circle cx="58" cy="52" r="3.4" fill="#b8860b" opacity="0.8"/>
              <circle cx="50" cy="57" r="3.4" fill="#b8860b" opacity="0.75"/>
              <circle cx="42" cy="44" r="3.0" fill="#b8860b" opacity="0.7"/>
              <circle cx="58" cy="44" r="3.0" fill="#b8860b" opacity="0.7"/>
              {/* Tendrils at right edge */}
              <path d="M144 8 C154 2 168 4 172 14 C174 22 168 28 162 24" stroke="#b8860b" strokeWidth="1.1" strokeLinecap="round" fill="none"/>
              <path d="M158 10 C164 2 178 2 182 12" stroke="#b8860b" strokeWidth="0.9" strokeLinecap="round" fill="none"/>
              <path d="M168 18 C174 12 184 14 186 22" stroke="#b8860b" strokeWidth="0.8" strokeLinecap="round" fill="none"/>
            </svg>
          </div>

          {/* ── Content layer ── */}
          <div className="topbar-left">
            {/* Hamburger */}
            <button
              className="icon-btn mobile-hamburger topbar-hamburger"
              aria-label={T[lang].menu}
              onClick={() => setSidebarCollapsed((prev) => !prev)}
            >
              <svg viewBox="0 0 24 24" fill="none" strokeWidth="2.3" strokeLinecap="round">
                <line x1="3" y1="7" x2="21" y2="7" stroke="#c09020"/>
                <line x1="3" y1="12" x2="21" y2="12" stroke="#c09020"/>
                <line x1="3" y1="17" x2="21" y2="17" stroke="#c09020"/>
              </svg>
            </button>

            {/* Grape bunch icon */}
            <svg className="topbar-grape-icon" viewBox="0 0 32 44" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
              {/* Stem */}
              <path d="M16 2 C16 6 18 9 17 13" stroke="#c09020" strokeWidth="1.7" strokeLinecap="round"/>
              {/* Leaf tendril */}
              <path d="M16 2 C11 -2 7 4 11 9" stroke="#c09020" strokeWidth="1.4" strokeLinecap="round"/>
              {/* Row 1 */}
              <circle cx="16" cy="17" r="4.2" fill="#c09020"/>
              {/* Row 2 */}
              <circle cx="10.5" cy="23.2" r="4.2" fill="#c09020"/>
              <circle cx="21.5" cy="23.2" r="4.2" fill="#c09020"/>
              {/* Row 3 */}
              <circle cx="5.5" cy="29.5" r="4.2" fill="#c09020"/>
              <circle cx="16" cy="29.5" r="4.2" fill="#c09020"/>
              <circle cx="26.5" cy="29.5" r="4.2" fill="#c09020"/>
              {/* Row 4 */}
              <circle cx="10.5" cy="35.7" r="4.2" fill="#c09020"/>
              <circle cx="21.5" cy="35.7" r="4.2" fill="#c09020"/>
              {/* Row 5 */}
              <circle cx="16" cy="42" r="4.2" fill="#c09020"/>
            </svg>

            <div className="brand-wordmark">
              JARVIS<span className="ai-badge">A.I</span>
            </div>
          </div>

          {/* ── Flag / language button — circular badge ── */}
          <button
            onClick={cycleLanguage}
            title={T[lang].switchLang}
            className="topbar-flag-btn"
            aria-label={T[lang].switchLang}
          >
            {lang === 'ka' ? (
              /* Georgian flag — flat SVG in circle */
              <svg viewBox="0 0 30 30" width="30" height="30" xmlns="http://www.w3.org/2000/svg">
                <rect width="30" height="30" fill="white"/>
                {/* Main horizontal bar */}
                <rect x="0" y="12" width="30" height="6" fill="#C8102E"/>
                {/* Main vertical bar */}
                <rect x="12" y="0" width="6" height="30" fill="#C8102E"/>
                {/* Top-left small cross */}
                <rect x="1.5" y="4.5" width="7" height="2" fill="#C8102E"/>
                <rect x="4" y="2" width="2" height="7" fill="#C8102E"/>
                {/* Top-right small cross */}
                <rect x="21.5" y="4.5" width="7" height="2" fill="#C8102E"/>
                <rect x="24" y="2" width="2" height="7" fill="#C8102E"/>
                {/* Bottom-left small cross */}
                <rect x="1.5" y="23.5" width="7" height="2" fill="#C8102E"/>
                <rect x="4" y="21" width="2" height="7" fill="#C8102E"/>
                {/* Bottom-right small cross */}
                <rect x="21.5" y="23.5" width="7" height="2" fill="#C8102E"/>
                <rect x="24" y="21" width="2" height="7" fill="#C8102E"/>
              </svg>
            ) : (
              <span className="topbar-flag-emoji">{FLAG_EMOJI[lang]}</span>
            )}
          </button>
        </div>

        {/* Scroll area */}
        <div className="chat-scroll" ref={chatScrollRef}>
          {/* Empty state */}
          {isEmpty && !paywall && (
            <div className="chat-empty">
              <GeorgianFlag width={64} height={46} className="empty-flag" />
              <div className="empty-greeting ka">{T[lang].greeting}</div>
            </div>
          )}

          {/* Messages */}
          <div className="chat-inner">
            {messages.map((m) => (
              <div key={m.id} className={`msg ${m.role} ka`}>
                {m.content}
              </div>
            ))}

            {/* Typing indicator */}
            {isTyping && (
              <div className="typing-indicator">
                <div className="typing-dot" />
                <div className="typing-dot" />
                <div className="typing-dot" />
              </div>
            )}

            {/* Paywall card */}
            {paywall && (
              <div className="paywall-card">
                <div className="paywall-title ka">{T[lang].paywallTitle}</div>
                <div className="paywall-sub ka">{T[lang].paywallSub}</div>
                <div className="paywall-plans">
                  <div className="paywall-plan" onClick={() => subscribe('pro')}>
                    <div className="name ka">Pro</div>
                    <div className="price">₾20 {T[lang].perMonth}</div>
                    <div className="features ka">{T[lang].planProFeature}</div>
                  </div>
                  <div className="paywall-plan" onClick={() => subscribe('max')}>
                    <div className="name ka">Max</div>
                    <div className="price">₾40 {T[lang].perMonth}</div>
                    <div className="features ka">{T[lang].planMaxFeature}</div>
                  </div>
                </div>
                <div className="paywall-timer ka">
                  {T[lang].paywallTimer(msToHm(paywall.remain, lang), FREE_LIMIT)}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Attach preview chips */}
        {pendingFiles.length > 0 && (
          <div className="attach-preview">
            {pendingFiles.map((f, i) => (
              <div key={i} className="attach-chip ka" onClick={() => removeFile(i)}>
                {f.name} ✕
              </div>
            ))}
          </div>
        )}

        {/* Input bar */}
        <div className="chat-input-wrap">
          <div className="chat-input-bar">
            <button
              type="button"
              className="attach-btn"
              title={T[lang].uploadFile}
              onClick={() => fileInputRef.current?.click()}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" />
              </svg>
            </button>
            <input
              type="file"
              ref={fileInputRef}
              style={{ position: 'absolute', width: '1px', height: '1px', padding: 0, margin: '-1px', overflow: 'hidden', clip: 'rect(0,0,0,0)', whiteSpace: 'nowrap', border: 0 }}
              multiple
              accept="image/*,video/*,.pdf,.doc,.docx,.txt"
              onChange={handleFileChange}
            />
            <input
              type="text"
              className="chat-input ka"
              ref={chatInputRef}
              placeholder={T[lang].placeholder}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  sendMessage();
                }
              }}
            />
            <button
              type="button"
              className="send-btn"
              disabled={isSending.current}
              onClick={sendMessage}
            >
              <svg viewBox="0 0 24 24">
                <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z" />
              </svg>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
