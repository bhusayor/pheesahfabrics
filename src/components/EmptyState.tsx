import type { ReactNode } from 'react';

export default function EmptyState({ title, children, action }: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return <div className="empty-state">
    <svg viewBox="0 0 120 88" aria-hidden="true">
      {['#292722', 'var(--gold)', '#fff3d2'].map((fill, i) =>
        <g key={fill} className="sample">
          <rect x="39" y="7" width="42" height="72" rx="5" fill={fill} />
          <rect x="43" y="11" width="34" height="64" rx="3" fill="none"
            stroke={i === 2 ? 'var(--gold)' : '#fff'} strokeWidth="1" strokeDasharray="3 3" />
          {i === 2 && <path d="M48 33l12-14 12 14-12 14zM55 33l5-6 5 6-5 6zM48 50h24" fill="none" stroke="var(--gold)" strokeWidth="1.4" />}
        </g>)}
      <circle cx="60" cy="65" r="4" fill="var(--gold)" stroke="white" />
    </svg>
    <h3>{title}</h3>
    <p>{children}</p>
    {action}
  </div>;
}
