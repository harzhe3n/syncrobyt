import React from 'react';

const SNOWFLAKES = Array.from({ length: 22 }, (_, i) => {
  const seed = (i * 53 + 311) % 97;
  return {
    id: i,
    left: ((i * 4.7 + (seed % 5)) % 98) + 1,
    size: 2.5 + (seed % 4) * 1.1,
    dur: 12 + (seed % 11),
    delay: -((seed * 0.7) % 16),
    drift: ((i % 2 === 0 ? 1 : -1) * (14 + (seed % 24))),
    opacity: 0.22 + (seed % 5) * 0.08,
  };
});

/** Gentle, low-density snowfall overlay matching SyncroByt's desktop Christmas theme. */
export const ChristmasSnowfall: React.FC<{ isDark: boolean }> = ({ isDark }) => (
  <div
    aria-hidden="true"
    className="pointer-events-none fixed inset-0 z-30 overflow-hidden select-none"
  >
    {SNOWFLAKES.map((f) => (
      <span
        key={f.id}
        className="animate-snow-flake absolute top-0 rounded-full"
        style={
          {
            left: `${f.left}%`,
            width: `${f.size}px`,
            height: `${f.size}px`,
            backgroundColor: isDark ? '#EAF6FF' : '#CBD5E1',
            boxShadow: isDark ? '0 0 8px rgba(234,246,255,0.45)' : 'none',
            '--snow-dur': `${f.dur}s`,
            '--snow-delay': `${f.delay}s`,
            '--snow-drift': `${f.drift}px`,
            '--snow-opacity': isDark ? f.opacity : f.opacity * 0.85,
          } as React.CSSProperties
        }
      />
    ))}
  </div>
);

/** Mini vector Santa hat perched on the SyncroByt logo (1:1 match to christmas_theme.rs). */
export const SantaHatSvg: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 32 24" fill="none" className={className} aria-hidden="true">
    <path
      d="M4 16 Q13 2 27 11 Q21 14 20 19 Z"
      fill="#DC2642"
    />
    <path
      d="M4 16.5 L20.5 19.2"
      stroke="#FAFBFF"
      strokeWidth="3.6"
      strokeLinecap="round"
    />
    <circle cx="27.5" cy="11.5" r="3" fill="#FFFFFF" />
  </svg>
);

/** Delicate twinkling fairy lights hugging the top navbar bezel (matches draw_cc_top_garland). */
export const ChristmasGarland: React.FC = () => {
  const bulbs = [
    { x: 65, y: 10.5, c: '#FFD875', d: 0.0 },
    { x: 145, y: 12.5, c: '#FF4567', d: 0.5 },
    { x: 225, y: 10.5, c: '#3EE690', d: 1.0 },
    { x: 315, y: 10.5, c: '#EAF6FF', d: 1.5 },
    { x: 400, y: 12.5, c: '#FFD875', d: 0.3 },
    { x: 485, y: 10.5, c: '#FF4567', d: 0.8 },
    { x: 575, y: 10.5, c: '#3EE690', d: 1.2 },
    { x: 660, y: 12.5, c: '#EAF6FF', d: 0.2 },
    { x: 745, y: 10.5, c: '#FFD875', d: 0.9 },
    { x: 835, y: 10.5, c: '#FF4567', d: 1.4 },
    { x: 920, y: 12.5, c: '#3EE690', d: 0.4 },
    { x: 1005, y: 10.5, c: '#EAF6FF', d: 1.1 },
    { x: 1095, y: 10.5, c: '#FFD875', d: 0.6 },
    { x: 1175, y: 12.5, c: '#FF4567', d: 1.3 },
  ];

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 top-0 h-4 overflow-hidden opacity-85"
    >
      <svg
        viewBox="0 0 1240 18"
        preserveAspectRatio="none"
        className="h-full w-full"
      >
        <path
          d="M 0 3 Q 145 13 280 3 Q 400 13 530 3 Q 660 13 790 3 Q 920 13 1050 3 Q 1165 13 1240 3"
          fill="none"
          stroke="rgba(60, 110, 82, 0.42)"
          strokeWidth="1.2"
        />
        {bulbs.map((b, idx) => (
          <g
            key={idx}
            className="animate-holiday-bulb"
            style={
              {
                transformOrigin: `${b.x}px ${b.y}px`,
                '--bulb-dur': `${2.6 + (idx % 4) * 0.45}s`,
                '--bulb-delay': `${b.d}s`,
              } as React.CSSProperties
            }
          >
            <circle cx={b.x} cy={b.y} r="5.5" fill={b.c} fillOpacity="0.24" />
            <circle cx={b.x} cy={b.y} r="2.2" fill={b.c} />
            <circle cx={b.x} cy={b.y - 0.4} r="0.9" fill="#FFFFFF" fillOpacity="0.9" />
          </g>
        ))}
      </svg>
    </div>
  );
};

/** Sculpted frosted snow cap for featured glass cards (matches draw_card_snow_cap). */
export const CardSnowCapSvg: React.FC<{ className?: string }> = ({
  className = 'pointer-events-none absolute -top-2 inset-x-8 z-20 h-5 w-[calc(100%-4rem)]',
}) => (
  <svg
    viewBox="0 0 600 28"
    preserveAspectRatio="none"
    fill="none"
    aria-hidden="true"
    className={className}
  >
    <defs>
      <linearGradient id="snowCapGrad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.96" />
        <stop offset="70%" stopColor="#E6F4FF" stopOpacity="0.88" />
        <stop offset="100%" stopColor="#BAE6FD" stopOpacity="0.65" />
      </linearGradient>
    </defs>
    {/* Soft ice-blue contact shadow */}
    <path
      d="M 16 14 Q 88 2 162 10 Q 236 3 306 14 Q 274 23 220 17 Q 158 26 106 17 Q 58 22 16 14 Z"
      fill="#7DD3FC"
      fillOpacity="0.22"
    />
    {/* Main left-center sculpted drift */}
    <path
      d="M 16 11 Q 88 0 162 8 Q 236 1 306 11 Q 274 20 220 14 Q 158 23 106 14 Q 58 19 16 11 Z"
      fill="url(#snowCapGrad)"
    />
    {/* Right shoulder drift */}
    <path
      d="M 358 11 Q 430 1 504 8 Q 556 3 586 11 Q 548 19 494 14 Q 430 22 358 11 Z"
      fill="url(#snowCapGrad)"
    />
  </svg>
);
