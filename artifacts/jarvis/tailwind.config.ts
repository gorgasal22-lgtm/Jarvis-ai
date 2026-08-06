import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        'j-bg':      '#0a0a0c',
        'j-surface': '#16151a',
        'j-surface2':'#1e1d24',
        'j-border':  'rgba(255,255,255,0.08)',
        'j-gold':    '#d4af37',
        'j-red':     '#c8102e',
        'j-cream':   '#f3ede1',
        'j-muted':   'rgba(243,237,225,0.5)',
      },
      fontFamily: {
        sans: ["'Space Grotesk'", 'sans-serif'],
        georgian: ["'Noto Sans Georgian'", 'sans-serif'],
      },
      keyframes: {
        fadeIn:  { from: { opacity: '0', transform: 'translateY(8px)' }, to: { opacity: '1', transform: 'translateY(0)' } },
        shimmer: { '0%,100%': { opacity: '0.4' }, '50%': { opacity: '1' } },
        blink:   { '0%,100%': { opacity: '1' }, '50%': { opacity: '0' } },
      },
      animation: {
        'fade-in':  'fadeIn .25s ease',
        'shimmer':  'shimmer 1.6s ease-in-out infinite',
        'blink':    'blink 1s step-end infinite',
      },
    },
  },
  plugins: [],
};

export default config;
