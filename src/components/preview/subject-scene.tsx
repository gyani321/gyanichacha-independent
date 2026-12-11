/**
 * Original decorative subject illustrations for the youngest learners.
 * Pure geometric SVG scenes; they carry no information on their own and are
 * hidden from assistive technology (the subject name sits beside them).
 */
export function SubjectScene({ subjectId }: { subjectId: string }) {
  if (subjectId === "math") {
    return (
      <svg viewBox="0 0 160 96" className="h-auto w-full" aria-hidden="true" focusable="false">
        <rect width="160" height="96" rx="14" fill="#E7F3FB" />
        <circle cx="118" cy="26" r="9" fill="#FFB340" />
        <path d="M38 68l16-30 16 30z" fill="#2F7FB8" />
        <rect
          x="82"
          y="46"
          width="24"
          height="24"
          rx="5"
          fill="#3F9D7B"
          transform="rotate(12 94 58)"
        />
        <circle cx="66" cy="34" r="10" fill="#F2785C" />
        <path d="M126 52h18M135 43v18" stroke="#4B3399" strokeWidth="5" strokeLinecap="round" />
        <circle cx="28" cy="24" r="4" fill="#FFB340" />
        <circle cx="140" cy="78" r="4" fill="#2F7FB8" />
      </svg>
    );
  }

  if (subjectId === "english") {
    return (
      <svg viewBox="0 0 160 96" className="h-auto w-full" aria-hidden="true" focusable="false">
        <rect width="160" height="96" rx="14" fill="#FFF1D6" />
        <path
          d="M80 30C66 20 50 19 38 25v44c12-6 28-5 42 5 14-10 30-11 42-5V25c-12-6-28-5-42 5z"
          fill="#FFFFFF"
          stroke="#E3B341"
          strokeWidth="3"
        />
        <path d="M80 32v40" stroke="#E3B341" strokeWidth="3" strokeLinecap="round" />
        <text
          x="48"
          y="58"
          textAnchor="middle"
          fontSize="24"
          fontWeight="800"
          fill="#B26A00"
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
          fill="#2F6FBA"
          fontFamily="'Plus Jakarta Sans', sans-serif"
        >
          B
        </text>
        <circle cx="30" cy="20" r="4" fill="#F2785C" />
        <circle cx="132" cy="16" r="4" fill="#3F9D7B" />
      </svg>
    );
  }

  if (subjectId === "evs") {
    return (
      <svg viewBox="0 0 160 96" className="h-auto w-full" aria-hidden="true" focusable="false">
        <rect width="160" height="96" rx="14" fill="#E2F5F0" />
        <circle cx="128" cy="22" r="11" fill="#FFB340" />
        <path d="M0 78c34-26 66-26 98-4 22 15 42 15 62 4v18H0z" fill="#57B894" />
        <rect x="36" y="46" width="6" height="22" rx="3" fill="#8A5A33" />
        <circle cx="39" cy="38" r="15" fill="#2F9E77" />
        <circle cx="104" cy="58" r="10" fill="#2F9E77" />
        <path d="M96 66c4 4 12 4 16 0l-8-8z" fill="#F2785C" />
        <ellipse cx="52" cy="18" rx="16" ry="6" fill="#FFFFFF" opacity="0.85" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 160 96" className="h-auto w-full" aria-hidden="true" focusable="false">
      <rect width="160" height="96" rx="14" fill="#FDECEA" />
      <ellipse cx="62" cy="52" rx="34" ry="26" fill="#FFFFFF" stroke="#D8C9F2" strokeWidth="3" />
      <circle cx="46" cy="44" r="7" fill="#F2785C" />
      <circle cx="64" cy="38" r="7" fill="#FFB340" />
      <circle cx="80" cy="48" r="7" fill="#2F7FB8" />
      <circle cx="56" cy="62" r="7" fill="#3F9D7B" />
      <g transform="rotate(38 118 54)">
        <rect x="112" y="22" width="12" height="58" rx="5" fill="#FFB340" />
        <path d="M112 78h12l-6 12z" fill="#F6E3C8" />
        <path d="M117 86l1 4h2l-1-4z" fill="#333333" />
      </g>
      <circle cx="28" cy="22" r="4" fill="#F2785C" />
      <circle cx="138" cy="80" r="4" fill="#2F7FB8" />
    </svg>
  );
}
