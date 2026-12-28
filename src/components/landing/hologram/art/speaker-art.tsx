/* Exported from the approved sketch. Coordinates are speaker.svg's own viewBox. */
export const SPEAKER_VIEWBOX = "613 31 493 695";
/** The bars and the key are drawn flat: wrap them in <g transform={FRONT}>. */
export const FRONT = "matrix(1 -0.1701 0 1 770 245)";
/** Level bars: x, height. Each is a 9px wide rect whose bottom is y=108. */
export const LEVEL_BARS = [
  [40, 22],
  [55.4, 38],
  [70.8, 54],
  [86.2, 44],
  [101.6, 30],
  [117, 48],
  [132.4, 60],
  [147.8, 40],
  [163.2, 26],
  [178.6, 18],
] as const;
/** The two wires and their splitter, drawn over the plugs. */
export const CABLE = (
  <g>
    <path
      d="M528,372C556 344 548 261.3 627.9,259.3"
      fill="none"
      stroke="var(--edge)"
      strokeWidth="20.6"
      strokeLinecap="round"
    />
    <path
      d="M528,372C556 344 548 261.3 627.9,259.3"
      fill="none"
      stroke="var(--cable)"
      strokeWidth="12"
      strokeLinecap="round"
    />
    <path
      d="M528,372C556 344 572 351.3 627.9,347.3"
      fill="none"
      stroke="var(--edge)"
      strokeWidth="20.6"
      strokeLinecap="round"
    />
    <path
      d="M528,372C556 344 572 351.3 627.9,347.3"
      fill="none"
      stroke="var(--cable)"
      strokeWidth="12"
      strokeLinecap="round"
    />
    <g className="holo-outline">
      <g transform="translate(528 372) rotate(-45)">
        <rect
          x="-26"
          y="-17"
          width="52"
          height="34"
          rx="9"
          fill="#4a4069"
          stroke="#0d0818"
          strokeWidth="4.9"
        />
        <path
          d="M-14 -7H14"
          stroke="#9a90bb"
          strokeWidth="5"
          strokeLinecap="round"
        />
      </g>
    </g>
  </g>
);
/** The sound key, same parts as KEYS in board-art. */
export const SOUND_KEY = {
  body: "M27 165L27.2 162.5L28 160L29.2 157.8L30.8 155.8L32.8 154.2L35 153L37.5 152.2L40 152L94 152L96.5 152.2L99 153L101.2 154.2L103.2 155.8L112.2 166.2L113.8 168.2L115 170.4L115.8 172.9L116 175.4L116 223.4L115.8 225.9L115 228.4L113.8 230.6L112.2 232.6L110.2 234.2L108 235.4L105.5 236.2L103 236.4L49 236.4L46.5 236.2L44 235.4L41.8 234.2L39.8 232.6L30.8 222.2L29.2 220.2L28 218L27.2 215.5L27 213Z",
  front:
    "M30.8 155.8L32.8 154.2L35 153L37.5 152.2L40 152L94 152L96.5 152.2L99 153L101.2 154.2L103.2 155.8L112.2 166.2L110.2 164.6L108 163.4L105.5 162.7L103 162.4L49 162.4L46.5 162.7L44 163.4L41.8 164.6L39.8 166.2Z",
  side: "M30.8 222.2L29.2 220.2L28 218L27.2 215.5L27 213L27 165L27.2 162.5L28 160L29.2 157.8L30.8 155.8L39.8 166.2L38.2 168.2L37 170.4L36.2 172.9L36 175.4L36 223.4L36.2 225.9L37 228.4L38.2 230.6L39.8 232.6Z",
  top: "M103 162.4L105.5 162.7L108 163.4L110.2 164.6L112.2 166.2L113.8 168.2L115 170.4L115.8 172.9L116 175.4L116 223.4L115.8 225.9L115 228.4L113.8 230.6L112.2 232.6L110.2 234.2L108 235.4L105.5 236.2L103 236.4L49 236.4L46.5 236.2L44 235.4L41.8 234.2L39.8 232.6L38.2 230.6L37 228.4L36.2 225.9L36 223.4L36 175.4L36.2 172.9L37 170.4L38.2 168.2L39.8 166.2L41.8 164.6L44 163.4L46.5 162.7L49 162.4Z",
  foot: "M30.8 222.2L29.2 220.2L28 218L27.2 215.5L27 213L27 165L27.2 162.5L28 160L29.2 157.8L30.8 155.8L32.8 154.2L35 153L37.5 152.2L40 152L94 152L96.5 152.2L99 153L101.2 154.2L103.2 155.8",
  clip: "M26.2 164.5L26.5 161.9L27.2 159.4L28.4 157.2L30.1 155.1L32.1 153.5L34.4 152.3L36.9 151.5L39.5 151.3L94.5 151.3L97.1 151.5L99.6 152.3L101.9 153.5L113.6 161.1L115.8 162.9L117.6 165.1L118.9 167.5L119.7 170.2L120 173L120 225.8L119.7 228.6L118.9 231.3L117.6 233.8L115.8 235.9L113.6 237.7L111.2 239L108.5 239.8L105.7 240.1L46.3 240.1L43.5 239.8L40.8 239L38.4 237.7L36.2 235.9L34.4 233.8L33.1 231.3L27.2 218.6L26.5 216.1L26.2 213.5Z",
  shine: "M45 202.4V180.4q0-9 9-9h26",
};
/** The sound key after FRONT, in viewBox units. */
export const SOUND_KEY_BOX = { x: 797, y: 380.8, width: 89, height: 92.5 };
