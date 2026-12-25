import type { ComponentType, ReactNode, SVGProps } from "react";

/**
 * The docs site's icons: Lucide's 24px grid and 2px line, with one part tinted
 * in the accent. The accent is the text color unless a parent sets
 * `--icon-accent`. Most shapes start from Lucide (ISC license).
 */
export type KickIcon = ComponentType<SVGProps<SVGSVGElement>>;

const accentLine = { stroke: "var(--icon-accent, currentColor)" };
const accent = {
  ...accentLine,
  fill: "var(--icon-accent, currentColor)",
  fillOpacity: 0.2,
};

function icon(children: ReactNode): KickIcon {
  return function Icon(props) {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        {...props}
      >
        {children}
      </svg>
    );
  };
}

export const AccessibilityIcon = icon(
  <>
    <circle cx="12" cy="4.5" r="2.5" {...accent} />
    <path d="M4 10c5 1.5 11 1.5 16 0M12 11.5V15m-4 7 4-7 4 7" />
  </>,
);

/** A plug. */
export const ConnectIcon = icon(
  <>
    <path d="M12 22v-5M15 8V2M9 8V2" />
    <path
      d="M17 8a1 1 0 0 1 1 1v4a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1z"
      {...accent}
    />
  </>,
);

/** An open book. */
export const BookIcon = icon(
  <>
    <path d="M12 21a3 3 0 0 0-3-3H3a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4" />
    <path
      d="M12 7a4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3z"
      {...accent}
    />
  </>,
);

/** A clock running back. */
export const HistoryIcon = icon(
  <>
    <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8M3 3v5h5" />
    <path d="M12 7v5l4 2" {...accentLine} />
  </>,
);

/** A rocket with a tinted window and flame. */
export const RocketIcon = icon(
  <g strokeWidth="1.5">
    <path d="M16.061 10.404 14 17h-4l-2.061-6.596a6 6 0 0 1 .998-5.484l2.59-3.315a.6.6 0 0 1 .946 0l2.59 3.315a6 6 0 0 1 .998 5.484M8.5 12.5C5 15 7 19 7 19l3-2M15.931 12.5c3.5 2.5 1.5 6.5 1.5 6.5l-3-2" />
    <path d="M10 20c0 2 2 3 2 3s2-1 2-3" {...accentLine} />
    <circle cx="12" cy="9" r="2" {...accent} />
  </g>,
);

/** A box with a tinted lid. */
export const PackageIcon = icon(
  <>
    <path d="M3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8M12 22V12" />
    <path d="M12 12 3.3 7 11 2.27a2 2 0 0 1 2 0L20.7 7Z" {...accent} />
  </>,
);

export const InstallIcon = icon(
  <>
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <path d="M12 15V3M7 10l5 5 5-5" {...accentLine} />
  </>,
);

export const TypeIcon = icon(
  <>
    <path d="M12 4v16M4 7V5a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v2" />
    <path d="M9 20h6" {...accentLine} />
  </>,
);

/** A paint palette. */
export const PaintIcon = icon(
  <>
    <path d="M12 22a1 1 0 0 1 0-20 10 9 0 0 1 10 9 5 5 0 0 1-5 5h-2.25a1.75 1.75 0 0 0-1.4 2.8l.3.4a1.75 1.75 0 0 1-1.4 2.8z" />
    <path
      d="M13.5 6.5h.01M17.5 10.5h.01M6.5 12.5h.01M8.5 7.5h.01"
      strokeWidth="2.5"
      {...accentLine}
    />
  </>,
);

/** A switch turned on. */
export const StatesIcon = icon(
  <>
    <rect width="20" height="14" x="2" y="5" rx="7" />
    <circle cx="15" cy="12" r="3" {...accent} />
  </>,
);

export const LiveIcon = icon(
  <>
    <path d="M16.247 7.761a6 6 0 0 1 0 8.478M19.075 4.933a10 10 0 0 1 0 14.134M4.925 19.067a10 10 0 0 1 0-14.134M7.753 16.239a6 6 0 0 1 0-8.478" />
    <circle cx="12" cy="12" r="2" {...accent} />
  </>,
);

export const RouteIcon = icon(
  <>
    <circle cx="6" cy="19" r="3" />
    <path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15" />
    <circle cx="18" cy="5" r="3" {...accent} />
  </>,
);

export const ControlsIcon = icon(
  <>
    <path d="M14 17H5M19 7h-9" />
    <circle cx="17" cy="17" r="3" />
    <circle cx="7" cy="7" r="3" {...accent} />
  </>,
);

/** A price tag. */
export const QuoteIcon = icon(
  <>
    <path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z" />
    <path d="M7.5 7.5h.01" strokeWidth="3" {...accentLine} />
  </>,
);

export const SwapIcon = icon(
  <>
    <path d="m3 16 4 4 4-4M7 20V4" />
    <path d="m21 8-4-4-4 4M17 4v16" {...accentLine} />
  </>,
);

/** A ball with speed lines. */
export const MotionIcon = icon(
  <>
    <path d="M3 6h6M2 12h3M3 18h6" />
    <circle cx="15.5" cy="12" r="6" {...accent} />
  </>,
);

/** A page layout in blocks. */
export const LayoutIcon = icon(
  <>
    <rect width="18" height="7" x="3" y="3" rx="1.5" {...accent} />
    <rect width="9" height="7" x="3" y="14" rx="1.5" />
    <rect width="5" height="7" x="16" y="14" rx="1.5" />
  </>,
);

/** Two candles. */
export const MarketIcon = icon(
  <>
    <path d="M3 3v16a2 2 0 0 0 2 2h16M9 5v4M9 15v2" />
    <rect width="4" height="6" x="7" y="9" rx="1" />
    <path d="M17 3v2M17 13v3" {...accentLine} />
    <rect width="4" height="8" x="15" y="5" rx="1" {...accent} />
  </>,
);

export const FieldsIcon = icon(
  <>
    <path d="M13 5h8M13 12h8M13 19h8M3 17l2 2 4-4" />
    <rect x="3" y="4" width="6" height="6" rx="1" {...accent} />
  </>,
);

/** A page with a marker. */
export const NoteIcon = icon(
  <>
    <path d="M12 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7M8 12h4M8 16h8" />
    <circle cx="18" cy="5" r="3" {...accent} />
  </>,
);

export const WalletIcon = icon(
  <>
    <path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v3M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-3" />
    <path
      d="M21 11h-4a3 3 0 0 0 0 6h4a1 1 0 0 0 1-1v-4a1 1 0 0 0-1-1Z"
      {...accent}
    />
  </>,
);

export const CarouselIcon = icon(
  <>
    <path d="M2 6v12M22 6v12" />
    <rect width="12" height="18" x="6" y="3" rx="2" {...accent} />
  </>,
);

/** A stack. */
export const CardsIcon = icon(
  <>
    <path
      d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z"
      {...accent}
    />
    <path d="M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17" />
  </>,
);

/** A pointer mid-click. */
export const ButtonIcon = icon(
  <>
    <path d="M14 4.1 12 6M5.1 8l-2.9-.8M6 12l-1.9 2M7.2 2.2 8 5.1" />
    <path
      d="M9.037 9.69a.498.498 0 0 1 .653-.653l11 4.5a.5.5 0 0 1-.074.949l-4.349 1.041a1 1 0 0 0-.74.739l-1.04 4.35a.5.5 0 0 1-.95.074z"
      {...accent}
    />
  </>,
);

export const EffectsIcon = icon(
  <>
    <path
      d="M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z"
      {...accent}
    />
    <path d="M20 2v4M22 4h-4" />
    <circle cx="4" cy="20" r="2" />
  </>,
);

/** A menu with its first row selected. */
export const MenuIcon = icon(
  <>
    <rect width="18" height="7" x="3" y="3" rx="2" {...accent} />
    <path d="M4 15h16M4 20h10" />
  </>,
);

/** A page with its hero. */
export const SectionIcon = icon(
  <>
    <path d="M3 10v9a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-9M8 16h8" />
    <path d="M3 11V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v6Z" {...accent} />
  </>,
);

/** A robot with sparkles: the one solid icon in the set. */
export const AgentIcon = icon(
  <>
    <g fill="currentColor" stroke="none">
      <path
        fillRule="evenodd"
        d="M8.5 8h6A4.5 4.5 0 0 1 19 12.5v5a4.5 4.5 0 0 1-4.5 4.5h-6A4.5 4.5 0 0 1 4 17.5v-5A4.5 4.5 0 0 1 8.5 8Zm0 4.25A2.5 2.5 0 0 0 6 14.75v1a2.5 2.5 0 0 0 2.5 2.5h6a2.5 2.5 0 0 0 2.5-2.5v-1a2.5 2.5 0 0 0-2.5-2.5Z"
      />
      <path d="M3 12.5v6A2.5 2.5 0 0 1 .75 16v-1A2.5 2.5 0 0 1 3 12.5ZM20 12.5v6a2.5 2.5 0 0 0 2.25-2.5v-1A2.5 2.5 0 0 0 20 12.5Z" />
      <circle cx="8.75" cy="15.25" r="1.5" />
      <circle cx="14.25" cy="15.25" r="1.5" />
      <circle cx="2" cy="7" r="1.25" />
    </g>
    <path d="M2 7.5V12" strokeWidth="1.25" />
    <path
      d="M19.5.75Q20.06 3.69 23 4.25 20.06 4.81 19.5 7.75 18.94 4.81 16 4.25 18.94 3.69 19.5.75ZM22.25 7.25Q22.53 8.72 24 9 22.53 9.28 22.25 10.75 21.97 9.28 20.5 9 21.97 8.72 22.25 7.25Z"
      fill="var(--icon-accent, currentColor)"
      stroke="none"
    />
  </>,
);

export const PlusIcon = icon(
  <>
    <rect width="18" height="18" x="3" y="3" rx="4" {...accent} />
    <path d="M12 8v8M8 12h8" />
  </>,
);

export const FixIcon = icon(
  <>
    <circle cx="12" cy="12" r="9.5" {...accent} />
    <path d="m8 12.5 2.75 2.75L16 9.5" />
  </>,
);
