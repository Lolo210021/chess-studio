/**
 * Pictogrammes Chess Studio : SVG au trait (style feather), jamais d'emoji.
 * Tous héritent de currentColor et s'alignent dans le texte.
 */
export type IconName =
  | 'bolt' | 'swords' | 'globe' | 'user' | 'gear' | 'scale' | 'bulb' | 'shield'
  | 'target' | 'compass' | 'balance' | 'sparkles' | 'check' | 'knight' | 'chart'
  | 'book' | 'hat' | 'palette' | 'flag' | 'pause' | 'play' | 'refresh' | 'flip'
  | 'left' | 'right' | 'first' | 'last' | 'trophy' | 'hourglass' | 'x' | 'handshake' | 'clock'
  | 'menu' | 'grid' | 'trash' | 'copy' | 'chat' | 'sun' | 'moon' | 'monitor'
  | 'volume' | 'mute' | 'download' | 'upload' | 'info' | 'plus' | 'minus' | 'search'
  | 'eye' | 'eyeOff' | 'undo' | 'link' | 'pen' | 'circle'

const PATHS: Record<IconName, React.ReactNode> = {
  bolt: <path d="M13 2 4 14h6l-1 8 9-12h-6l1-8Z" />,
  swords: (
    <g>
      <path d="M3 3h4l8.5 8.5-2 2L3 7V3Z" />
      <path d="M21 3h-4l-8.5 8.5 2 2L21 7V3Z" />
      <path d="M12.5 14.5 6 21M6 18l3 3M11.5 14.5 18 21M18 18l-3 3" />
    </g>
  ),
  globe: (
    <g>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c2.5 2.6 4 5.7 4 9s-1.5 6.4-4 9c-2.5-2.6-4-5.7-4-9s1.5-6.4 4-9Z" />
    </g>
  ),
  user: (
    <g>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" />
    </g>
  ),
  gear: (
    <g>
      <circle cx="12" cy="12" r="3.2" />
      <path d="M12 2v3M12 19v3M4.9 4.9l2.2 2.2M16.9 16.9l2.1 2.1M2 12h3M19 12h3M4.9 19.1l2.2-2.2M16.9 7.1l2.1-2.2" />
    </g>
  ),
  scale: (
    <g>
      <path d="M12 3v18M8 21h8M12 6l-7 3 7-1.5L19 9l-7-3" />
      <path d="M5 9l-2 5a3 3 0 0 0 6 0l-2-5M19 9l-2 5a3 3 0 0 0 6 0l-2-5" transform="translate(0,1)" />
    </g>
  ),
  bulb: (
    <g>
      <path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.8.7 1 1.5 1 2.5h6c0-1 .2-1.8 1-2.5A6 6 0 0 0 12 3Z" />
    </g>
  ),
  shield: <path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6l7-3Z" />,
  target: (
    <g>
      <circle cx="12" cy="12" r="8" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="12" cy="12" r="0.8" fill="currentColor" />
    </g>
  ),
  compass: (
    <g>
      <circle cx="12" cy="12" r="9" />
      <path d="M15.5 8.5 13.5 13.5 8.5 15.5 10.5 10.5 15.5 8.5Z" />
    </g>
  ),
  balance: (
    <g>
      <path d="M12 4v16M5 8h14M12 20h4" />
      <path d="M5 8 3 13a2.5 2.5 0 0 0 5 0L6 8M19 8l-2 5a2.5 2.5 0 0 0 5 0L20 8" />
    </g>
  ),
  sparkles: (
    <g>
      <path d="M12 4l1.5 4.5L18 10l-4.5 1.5L12 16l-1.5-4.5L6 10l4.5-1.5L12 4Z" />
      <path d="M18.5 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2Z" />
    </g>
  ),
  check: <path d="M4 12.5 9.5 18 20 6.5" />,
  knight: (
    <g transform="translate(2,1) scale(0.8)">
      <path d="M6 21h11c0-3-1-5-3-6 2-4 3-8 1-11-1.5-2-4-3-6-2l-2 3-3 1c-1 .4-.8 2 .2 2.2L6 8.6C6 10 5.6 11 6.4 12.6 4.6 13.4 4 15.4 4.6 17" fill="none" />
    </g>
  ),
  chart: <path d="M4 20V4M4 20h16M8 16v-5M12 16V8M16 16v-3" />,
  book: <path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2V5ZM4 19a2 2 0 0 1 2-2h13M9 7h6" />,
  hat: <path d="M3 17c3-1 6-1.5 9-1.5S18 16 21 17v2H3v-2ZM12 15V6M12 6c-3 1-5 3-5 5M12 6c3 1 5 3 5 5" />,
  palette: (
    <g>
      <path d="M12 3a9 9 0 1 0 0 18c1.5 0 2-1 1.6-2-.5-1.4.4-2.5 2-2.5H18a3.5 3.5 0 0 0 3-3.5C21 8 17 3 12 3Z" />
      <circle cx="7.5" cy="11" r="1" fill="currentColor" />
      <circle cx="10.5" cy="7.5" r="1" fill="currentColor" />
      <circle cx="14.5" cy="7.5" r="1" fill="currentColor" />
    </g>
  ),
  flag: <path d="M5 21V4c4-2 7 2 14 0v10c-7 2-10-2-14 0" />,
  pause: (
    <g>
      <rect x="7" y="5" width="3.5" height="14" rx="1" />
      <rect x="13.5" y="5" width="3.5" height="14" rx="1" />
    </g>
  ),
  play: <path d="M7 4.5 19 12 7 19.5v-15Z" />,
  refresh: <path d="M20 11a8 8 0 1 0-2.3 6.3M20 5v6h-6" />,
  flip: <path d="M8 4 4 8l4 4M4 8h13a4 4 0 0 1 0 8h-2M16 20l4-4-4-4" />,
  left: <path d="M15 5l-7 7 7 7" />,
  right: <path d="M9 5l7 7-7 7" />,
  first: <path d="M17 5l-7 7 7 7M7 5v14" />,
  last: <path d="M7 5l7 7-7 7M17 5v14" />,
  trophy: (
    <g>
      <path d="M7 4h10v5a5 5 0 0 1-10 0V4Z" />
      <path d="M7 5H4v2a3 3 0 0 0 3 3M17 5h3v2a3 3 0 0 1-3 3" />
      <path d="M12 14v4M8 21h8M9 18h6" />
    </g>
  ),
  hourglass: <path d="M6 3h12M6 21h12M7 3v3a5 5 0 0 0 5 5 5 5 0 0 1 5 5v5M17 3v3a5 5 0 0 1-5 5 5 5 0 0 0-5 5v5" />,
  x: <path d="M5 5l14 14M19 5 5 19" />,
  handshake: <path d="M3 8l4-3 5 3 5-3 4 3v7l-3 3-3-3M12 8l-4 4 2 2 4-4M9 15l3 3M12 12l3 3" />,
  clock: (
    <g>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3.5 2" />
    </g>
  ),
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  grid: (
    <g>
      <rect x="4" y="4" width="7" height="7" rx="1.4" />
      <rect x="13" y="4" width="7" height="7" rx="1.4" />
      <rect x="4" y="13" width="7" height="7" rx="1.4" />
      <rect x="13" y="13" width="7" height="7" rx="1.4" />
    </g>
  ),
  trash: <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6" />,
  copy: (
    <g>
      <rect x="8" y="8" width="12" height="12" rx="2" />
      <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" />
    </g>
  ),
  chat: <path d="M21 12a8 8 0 0 1-8 8H5l-2 2V12a8 8 0 0 1 8-8h2a8 8 0 0 1 8 8Z" />,
  sun: (
    <g>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </g>
  ),
  moon: <path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5Z" />,
  monitor: (
    <g>
      <rect x="3" y="4" width="18" height="12" rx="2" />
      <path d="M8 20h8M12 16v4" />
    </g>
  ),
  volume: (
    <g>
      <path d="M4 9v6h4l5 4V5L8 9H4Z" />
      <path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" />
    </g>
  ),
  mute: (
    <g>
      <path d="M4 9v6h4l5 4V5L8 9H4Z" />
      <path d="M17 9l5 6M22 9l-5 6" />
    </g>
  ),
  download: <path d="M12 3v12M7 10l5 5 5-5M4 21h16" />,
  upload: <path d="M12 21V9M7 14l5-5 5 5M4 3h16" />,
  info: (
    <g>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5M12 8h.01" />
    </g>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  search: (
    <g>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-4.2-4.2" />
    </g>
  ),
  eye: (
    <g>
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
      <circle cx="12" cy="12" r="3" />
    </g>
  ),
  eyeOff: (
    <g>
      <path d="M3 3l18 18" />
      <path d="M10.6 6.1A9.8 9.8 0 0 1 12 6c6 0 9.5 6 9.5 6a17 17 0 0 1-3.1 3.7M6.6 6.6A17 17 0 0 0 2.5 12S6 18 12 18a9.7 9.7 0 0 0 4-.8" />
      <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
    </g>
  ),
  undo: (
    <g>
      <path d="M9 14 4 9l5-5" />
      <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
    </g>
  ),
  link: (
    <g>
      <path d="M10.5 13.5a4 4 0 0 0 5.66 0l3-3a4 4 0 1 0-5.66-5.66l-1.6 1.6" />
      <path d="M13.5 10.5a4 4 0 0 0-5.66 0l-3 3a4 4 0 1 0 5.66 5.66l1.6-1.6" />
    </g>
  ),
  pen: (
    <g>
      <path d="M17 3a2.8 2.8 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
      <path d="m15 5 4 4" />
    </g>
  ),
  circle: <circle cx="12" cy="12" r="8" />,
}

export function Icon({ name, size = 18, className }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`inline-block shrink-0 align-[-3px] ${className ?? ''}`}
      aria-hidden
    >
      {PATHS[name]}
    </svg>
  )
}

/** Pictogramme par personnalité de bot (remplace les avatars emoji). */
export const PERSONALITY_ICONS: Record<string, IconName> = {
  agressif: 'swords',
  positionnel: 'compass',
  defensif: 'shield',
  tactique: 'target',
  pragmatique: 'check',
  creatif: 'sparkles',
  equilibre: 'balance',
  romantique: 'sparkles',
  scientifique: 'scale',
  contre: 'shield',
}
