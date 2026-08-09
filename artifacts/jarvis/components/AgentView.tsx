'use client';

type AgentLang = 'ka' | 'en' | 'ru';

interface AgentViewProps {
  lang: AgentLang;
  onBack: () => void;
  onStart: (prompt: string) => void;
}

const COPY: Record<AgentLang, {
  back: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  codeTitle: string;
  codeDescription: string;
  websiteTitle: string;
  websiteDescription: string;
  appTitle: string;
  appDescription: string;
  start: string;
}> = {
  ka: {
    back: 'ჩატში დაბრუნება',
    eyebrow: 'JARVIS · AGENT',
    title: 'რის შექმნაში დაგეხმაროთ?',
    subtitle: 'აირჩიეთ მიმართულება და ერთად დავიწყოთ მუშაობა.',
    codeTitle: 'დავწეროთ კოდი',
    codeDescription: 'შექმენით ფუნქცია, მოაგვარეთ შეცდომა ან გააუმჯობესეთ არსებული კოდი.',
    websiteTitle: 'შევქმნათ ვებსაიტი',
    websiteDescription: 'იდეიდან დაწყებული, თანამედროვე და სწრაფი ვებსაიტი ავაწყოთ.',
    appTitle: 'შევქმნათ აპლიკაცია',
    appDescription: 'დაგეგმეთ და შექმენით მობილური ან ვებ აპლიკაცია.',
    start: 'დაწყება',
  },
  en: {
    back: 'Back to chat',
    eyebrow: 'JARVIS · AGENT',
    title: 'What would you like to create?',
    subtitle: 'Choose a direction and let’s start building together.',
    codeTitle: 'Write code',
    codeDescription: 'Create a feature, fix a bug, or improve code you already have.',
    websiteTitle: 'Create a website',
    websiteDescription: 'Turn an idea into a modern, fast, and polished website.',
    appTitle: 'Create an application',
    appDescription: 'Plan and build a mobile or web application from the ground up.',
    start: 'Get started',
  },
  ru: {
    back: 'Вернуться в чат',
    eyebrow: 'JARVIS · AGENT',
    title: 'Что вы хотите создать?',
    subtitle: 'Выберите направление — и начнём работать вместе.',
    codeTitle: 'Написать код',
    codeDescription: 'Создать функцию, исправить ошибку или улучшить существующий код.',
    websiteTitle: 'Создать веб-сайт',
    websiteDescription: 'Превратить идею в современный и быстрый веб-сайт.',
    appTitle: 'Создать приложение',
    appDescription: 'Спланировать и создать мобильное или веб-приложение.',
    start: 'Начать',
  },
};

const PROMPTS: Record<AgentLang, [string, string, string]> = {
  ka: [
    'დამეხმარე კოდის დაწერაში.',
    'დამეხმარე თანამედროვე ვებსაიტის შექმნაში.',
    'დამეხმარე აპლიკაციის შექმნაში.',
  ],
  en: [
    'Help me write some code.',
    'Help me create a modern website.',
    'Help me create an application.',
  ],
  ru: [
    'Помоги мне написать код.',
    'Помоги мне создать современный веб-сайт.',
    'Помоги мне создать приложение.',
  ],
};

export default function AgentView({ lang, onBack, onStart }: AgentViewProps) {
  const copy = COPY[lang];
  const prompts = PROMPTS[lang];
  const options = [
    { icon: '</>', title: copy.codeTitle, description: copy.codeDescription, prompt: prompts[0] },
    { icon: '⌁', title: copy.websiteTitle, description: copy.websiteDescription, prompt: prompts[1] },
    { icon: '▦', title: copy.appTitle, description: copy.appDescription, prompt: prompts[2] },
  ];

  return (
    <div className="agent-view">
      <header className="agent-view-topbar">
        <button type="button" className="agent-back-btn" onClick={onBack}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M19 12H5" />
            <path d="m12 19-7-7 7-7" />
          </svg>
          {copy.back}
        </button>
        <div className="agent-view-mark">JARVIS<span className="ai-badge">A.I</span></div>
      </header>

      <main className="agent-view-content">
        <div className="agent-view-intro">
          <div className="agent-eyebrow">{copy.eyebrow}</div>
          <h1>{copy.title}</h1>
          <p>{copy.subtitle}</p>
        </div>

        <div className="agent-options">
          {options.map((option) => (
            <button
              type="button"
              className="agent-option"
              key={option.title}
              onClick={() => onStart(option.prompt)}
            >
              <span className="agent-option-icon" aria-hidden="true">{option.icon}</span>
              <span className="agent-option-copy">
                <strong>{option.title}</strong>
                <span>{option.description}</span>
              </span>
              <svg className="agent-option-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M5 12h14" />
                <path d="m13 6 6 6-6 6" />
              </svg>
            </button>
          ))}
        </div>

        <p className="agent-view-footer">GBGE · JARVIS</p>
      </main>
    </div>
  );
}