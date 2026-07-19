'use client';

import type { LimitType } from '@/lib/free-tier';

interface Props {
  limitType: LimitType;
  onClose: () => void;
  onSubscribe: (plan: 'pro' | 'max') => void;
}

const CONTENT: Record<LimitType, { body: string; sub: string }> = {
  code: {
    body: 'კოდის გენერაციის დღიური ლიმიტი ამოიწურა',
    sub:  'PRO-ზე გადასვლით მიიღე ულიმიტო კოდის გენერაცია',
  },
  daily: {
    body: 'დღიური ლიმიტი ამოიწურა',
    sub:  'გააგრძელე საუბარი PRO ან MAX ვერსიით',
  },
  hourly: {
    body: 'საათური ლიმიტი ამოიწურა',
    sub:  'დაბრუნდი 1 საათში ან გადადი PRO-ზე',
  },
};

export default function UpgradeModal({ limitType, onClose, onSubscribe }: Props) {
  const { body, sub } = CONTENT[limitType];

  return (
    <div className="upgrade-overlay" onClick={onClose} role="dialog" aria-modal="true">
      <div className="upgrade-modal" onClick={(e) => e.stopPropagation()}>
        <div className="upgrade-title ka">ლიმიტი ამოიწურა</div>
        <div className="upgrade-body ka">{body}</div>
        <div className="upgrade-sub ka">{sub}</div>

        <div className="upgrade-buttons">
          <button
            className="upgrade-btn upgrade-btn--pro ka"
            onClick={() => { onSubscribe('pro'); onClose(); }}
          >
            PRO — 20₾/თვე
          </button>
          <button
            className="upgrade-btn upgrade-btn--max ka"
            onClick={() => { onSubscribe('max'); onClose(); }}
          >
            MAX — 40₾/თვე
          </button>
          <button className="upgrade-btn upgrade-btn--dismiss ka" onClick={onClose}>
            მოგვიანებით
          </button>
        </div>
      </div>
    </div>
  );
}
