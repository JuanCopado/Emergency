import type { CSSProperties } from 'react';
import photo from '../assets/img/pulso-medico.webp';

/**
 * Cover scene of the «02 · Pulso» direction: a physician and small monitor-robots that travel along an ECG trace.
 * Purely decorative (aria-hidden, no text nodes: labels are drawn from data attributes), it carries no clinical
 * information, state or control. The robots stand for functions of the application, not for autonomous agents.
 * The photograph is AI-generated and shows a fictional person.
 */
const ECG = 'M0 156H110l6-6 6 6h8l5 9 8-74 8 82 6-17h12l10-9 10 9H400l6-6 6 6h8l5 9 8-74 8 82 6-17h12l10-9 10 9H740l6-6 6 6h8l5 9 8-74 8 82 6-17h12l10-9 10 9H1000';
const ITEMS = [
  'M88 11s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z',
  'M82 11h9l4 4v14H82zM85 19h7M85 23h7',
  'M81 20a7 4.5 0 0 1 14 0a7 4.5 0 0 1-14 0zM88 15.5v9',
  'M82 28v-6M88 28V13M94 28v-10',
  'M80 13c3-1.500 6-1.500 8 0c2-1.500 5-1.500 8 0v14c-3-1.500-6-1.500-8 0c-2-1.500-5-1.500-8 0zM88 13v14',
  'M84 11h8M86 11v11a2 2.800 0 0 0 4 0V11',
];

export function PulsoScene({ labels }: { labels: readonly string[] }) {
  return (
    <div className="pul-scene" aria-hidden="true" data-testid="pulso-scene" data-ds-slot="home-cover">
      <div className="pul-photo"><img src={photo} alt="" width={776} height={720} decoding="async" /></div>
      <div className="pul-band">
        <svg className="pul-ecg" viewBox="0 0 1000 236" preserveAspectRatio="none" focusable="false">
          <path className="pul-ecg-base" d={ECG} />
          <path className="pul-ecg-beat" d={ECG} pathLength={1000} />
        </svg>
        {labels.slice(0, ITEMS.length).map((label, i) => (
          <div key={i} className="pul-ag" style={{ '--i': i } as CSSProperties}>
            <div className="pul-bob">
              <svg className="pul-robot" viewBox="0 0 104 96" focusable="false">
                <path className="pul-ink-stroke" d="M40 20V11" />
                <circle className="pul-pulse-fill" cx="40" cy="8" r="4.500" />
                <rect className="pul-body" x="6" y="20" width="68" height="50" rx="11" />
                <rect className="pul-ink-fill" x="13" y="27" width="54" height="34" rx="6" />
                <rect className="pul-eye" x="25" y="34" width="8" height="11" rx="4" />
                <rect className="pul-eye" x="47" y="34" width="8" height="11" rx="4" />
                <path className="pul-mouth" d="M19 53h11l3-4 4 7 3-3h21" />
                <path className="pul-ink-stroke" d="M74 44c8 0 12-6 13-14" />
                <rect className="pul-ink-fill" x="34" y="70" width="12" height="7" />
                <rect className="pul-ink-fill" x="22" y="77" width="36" height="6" rx="3" />
                <circle className="pul-body" cx="29" cy="89" r="5" />
                <circle className="pul-body" cx="51" cy="89" r="5" />
                <circle className="pul-body" cx="88" cy="20" r="14" />
                <path className="pul-item" d={ITEMS[i]} />
              </svg>
            </div>
            <span className="pul-tag" data-n={`0${i + 1}`} data-label={label} />
          </div>
        ))}
      </div>
    </div>
  );
}
