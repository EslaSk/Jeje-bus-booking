/** Line-drawn coach in side view, facing right. Colours follow the accent token. */
export function BusSideView({ className }: { className?: string }) {
  const windows = [24, 66, 108, 150, 192, 234];
  return (
    <svg viewBox="0 0 400 140" className={className} fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="bus-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#13203a" />
          <stop offset="1" stopColor="#070c18" />
        </linearGradient>
        <linearGradient id="bus-glass" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2ef2b0" stopOpacity="0.22" />
          <stop offset="1" stopColor="#2ef2b0" stopOpacity="0.04" />
        </linearGradient>
      </defs>

      {/* body */}
      <path
        d="M28 20H330c20 0 32 8 40 24l14 34c3 7 4 12 4 18v8c0 5-4 8-9 8H22c-7 0-12-5-12-12V38c0-10 8-18 18-18Z"
        fill="url(#bus-fill)"
        stroke="var(--color-accent)"
        strokeWidth="2"
      />
      {/* roof light strip */}
      <path d="M40 24H320" stroke="var(--color-accent)" strokeOpacity="0.35" strokeWidth="1" strokeLinecap="round" />

      {/* passenger windows */}
      {windows.map((x) => (
        <rect key={x} x={x} y="32" width="36" height="30" rx="5" fill="url(#bus-glass)" stroke="var(--color-accent)" strokeOpacity="0.55" />
      ))}

      {/* front door */}
      <rect x="278" y="32" width="24" height="74" rx="4" fill="url(#bus-glass)" stroke="var(--color-accent)" strokeOpacity="0.75" />
      <path d="M290 34v70" stroke="var(--color-accent)" strokeOpacity="0.4" />

      {/* windscreen */}
      <path d="M308 32h28c10 0 17 5 21 13l12 25h-61Z" fill="url(#bus-glass)" stroke="var(--color-accent)" strokeOpacity="0.8" />

      {/* glowing belt line */}
      <path d="M16 80H272" stroke="var(--color-accent)" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M16 88H200" stroke="var(--color-accent)" strokeOpacity="0.35" strokeLinecap="round" />

      {/* lights */}
      <rect x="377" y="86" width="9" height="7" rx="2" fill="#eafff8" />
      <rect x="10" y="80" width="5" height="12" rx="2" fill="#ff4d6d" />

      {/* wheel arches and wheels */}
      {[84, 318].map((cx) => (
        <g key={cx}>
          <circle cx={cx} cy="112" r="22" fill="#060910" />
          <g className="intro-wheel">
            <circle cx={cx} cy="112" r="17" fill="#04060b" stroke="var(--color-accent)" strokeWidth="2" />
            <circle cx={cx} cy="112" r="7" stroke="var(--color-accent)" strokeOpacity="0.7" />
            <path
              d={`M${cx} 97v8M${cx} 119v8M${cx - 15} 112h8M${cx + 7} 112h8`}
              stroke="var(--color-accent)"
              strokeOpacity="0.6"
              strokeLinecap="round"
            />
          </g>
        </g>
      ))}
    </svg>
  );
}
