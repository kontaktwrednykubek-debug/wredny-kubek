/** Roześmiany Mikołaj — grafika SVG z przezroczystym tłem (do okienek). */
export function SantaArt({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 6 200 260" className={className} aria-hidden>
      {/* Głowa (powiększona względem czapki) */}
      <g transform="translate(0 14) translate(100 110) scale(1.6) translate(-100 -110)">
        {/* Twarz */}
        <ellipse cx="100" cy="128" rx="40" ry="36" fill="#fcd9bd" />
        {/* Brwi */}
        <path d="M74 112 Q84 104 94 111" stroke="#ffffff" strokeWidth="6" strokeLinecap="round" fill="none" />
        <path d="M106 111 Q116 104 126 112" stroke="#ffffff" strokeWidth="6" strokeLinecap="round" fill="none" />
        {/* Oczy zmrużone od śmiechu */}
        <path d="M78 123 Q85 116 92 123" stroke="#3f2a1d" strokeWidth="3.5" strokeLinecap="round" fill="none" />
        <path d="M108 123 Q115 116 122 123" stroke="#3f2a1d" strokeWidth="3.5" strokeLinecap="round" fill="none" />
        {/* Policzki */}
        <circle cx="74" cy="134" r="8" fill="#f87171" opacity="0.45" />
        <circle cx="126" cy="134" r="8" fill="#f87171" opacity="0.45" />

        {/* Broda */}
        <path
          d="M58 132 C50 156 62 178 80 184 C88 194 112 194 120 184 C138 178 150 156 142 132 C130 150 116 154 100 154 C84 154 70 150 58 132 Z"
          fill="#ffffff"
        />
        <circle cx="66" cy="160" r="9" fill="#f8fafc" />
        <circle cx="134" cy="160" r="9" fill="#f8fafc" />
        <circle cx="100" cy="186" r="9" fill="#f8fafc" />
        {/* Usta — śmiech */}
        <path d="M90 148 Q100 164 110 148 Z" fill="#7f1d1d" />
        <path d="M94 154 Q100 160 106 154 Q100 156 94 154 Z" fill="#f87171" />
        {/* Wąsy */}
        <path
          d="M100 142 C92 134 78 134 70 144 C80 150 92 150 100 145 C108 150 120 150 130 144 C122 134 108 134 100 142 Z"
          fill="#ffffff"
          stroke="#e2e8f0"
          strokeWidth="1.5"
        />
        {/* Nos */}
        <ellipse cx="100" cy="134" rx="8" ry="7" fill="#f2a081" />
        <circle cx="97" cy="131" r="2.2" fill="#ffffff" opacity="0.7" />
      </g>

      {/* Czapka (na wierzchu — rondo zachodzi na czoło), poszerzona do dużej głowy */}
      <g transform="translate(100 0) scale(0.833 1) translate(-100 0)">
        <path d="M42 92 C48 52 82 22 122 20 C142 19 158 26 166 40 L150 50 C140 40 128 40 118 46 C142 58 156 76 160 92 Z" fill="#dc2626" />
        <path d="M118 46 C142 58 156 76 160 92 L148 92 C142 78 132 64 118 54 Z" fill="#b91c1c" />
        <rect x="32" y="84" width="136" height="26" rx="13" fill="#ffffff" />
        <rect x="32" y="98" width="136" height="12" rx="6" fill="#e2e8f0" opacity="0.6" />
      </g>
      {/* Pompon (poza poszerzeniem — zostaje okrągły) */}
      <circle cx="155" cy="40" r="14" fill="#ffffff" />
      <circle cx="151" cy="35" r="5" fill="#f1f5f9" />
    </svg>
  );
}
