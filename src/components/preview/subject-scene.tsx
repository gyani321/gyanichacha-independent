/**
 * Original decorative subject illustrations for the youngest learners.
 * Pure geometric SVG scenes; they carry no information on their own and are
 * hidden from assistive technology (the subject name sits beside them).
 */
export function SubjectScene({ subjectId }: { subjectId: string }) {
  if (subjectId === "math") {
    return (
      <svg viewBox="0 0 160 96" className="h-auto w-full" aria-hidden="true" focusable="false">
        <rect width="160" height="96" rx="14" fill="var(--color-brand-soft)" />
        <circle cx="118" cy="26" r="9" fill="var(--color-accent-light)" />
        <path d="M38 68l16-30 16 30z" fill="var(--color-brand)" />
        <rect
          x="82"
          y="46"
          width="24"
          height="24"
          rx="5"
          fill="var(--color-chart-2)"
          transform="rotate(12 94 58)"
        />
        <circle cx="66" cy="34" r="10" fill="var(--color-accent)" />
        <path d="M126 52h18M135 43v18" stroke="var(--color-brand)" strokeWidth="5" strokeLinecap="round" />
        <circle cx="28" cy="24" r="4" fill="var(--color-accent-light)" />
        <circle cx="140" cy="78" r="4" fill="var(--color-brand)" />
      </svg>
    );
  }

  if (subjectId === "english") {
    return (
      <svg viewBox="0 0 160 96" className="h-auto w-full" aria-hidden="true" focusable="false">
        <rect width="160" height="96" rx="14" fill="var(--color-accent-soft)" />
        <path
          d="M80 30C66 20 50 19 38 25v44c12-6 28-5 42 5 14-10 30-11 42-5V25c-12-6-28-5-42 5z"
          fill="var(--color-surface)"
          stroke="var(--color-accent)"
          strokeWidth="3"
        />
        <path d="M80 32v40" stroke="var(--color-accent)" strokeWidth="3" strokeLinecap="round" />
        <text
          x="48"
          y="58"
          textAnchor="middle"
          fontSize="24"
          fontWeight="800"
          fill="var(--color-accent-strong)"
          fontFamily="'Plus Jakarta Sans', sans-serif"
        >
          A
        </text>
        <text
          x="112"
          y="58"
          textAnchor="middle"
          fontSize="24"
          fontWeight="800"
          fill="var(--color-brand)"
          fontFamily="'Plus Jakarta Sans', sans-serif"
        >
          B
        </text>
        <circle cx="30" cy="20" r="4" fill="var(--color-accent)" />
        <circle cx="132" cy="16" r="4" fill="var(--color-chart-2)" />
      </svg>
    );
  }

  if (subjectId === "evs") {
    return (
      <svg viewBox="0 0 160 96" className="h-auto w-full" aria-hidden="true" focusable="false">
        <rect width="160" height="96" rx="14" fill="var(--color-brand-soft)" />
        <circle cx="128" cy="22" r="11" fill="var(--color-accent-light)" />
        <path d="M0 78c34-26 66-26 98-4 22 15 42 15 62 4v18H0z" fill="var(--color-brand)" />
        <rect x="36" y="46" width="6" height="22" rx="3" fill="var(--color-accent-strong)" />
        <circle cx="39" cy="38" r="15" fill="var(--color-chart-2)" />
        <circle cx="104" cy="58" r="10" fill="var(--color-chart-2)" />
        <path d="M96 66c4 4 12 4 16 0l-8-8z" fill="var(--color-accent)" />
        <ellipse cx="52" cy="18" rx="16" ry="6" fill="var(--color-surface)" opacity="0.85" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 160 96" className="h-auto w-full" aria-hidden="true" focusable="false">
      <rect width="160" height="96" rx="14" fill="var(--color-accent-soft)" />
      <ellipse cx="62" cy="52" rx="34" ry="26" fill="var(--color-surface)" stroke="var(--color-brand)" strokeWidth="3" />
      <circle cx="46" cy="44" r="7" fill="var(--color-accent)" />
      <circle cx="64" cy="38" r="7" fill="var(--color-accent-light)" />
      <circle cx="80" cy="48" r="7" fill="var(--color-brand)" />
      <circle cx="56" cy="62" r="7" fill="var(--color-chart-2)" />
      <g transform="rotate(38 118 54)">
        <rect x="112" y="22" width="12" height="58" rx="5" fill="var(--color-accent-light)" />
        <path d="M112 78h12l-6 12z" fill="var(--color-accent-soft)" />
        <path d="M117 86l1 4h2l-1-4z" fill="var(--color-ink)" />
      </g>
      <circle cx="28" cy="22" r="4" fill="var(--color-accent)" />
      <circle cx="138" cy="80" r="4" fill="var(--color-brand)" />
    </svg>
  );
}
