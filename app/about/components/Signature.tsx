import signature from '../images/del.svg';
import styles from '../styles.module.css';

// 沿原签名的笔顺绘制蒙版，保留 SVG 本身的笔锋和粗细。
const strokes = [
  { d: 'M76 3 Q47 63 12 143', width: 25, start: 0, end: 0.08 },
  {
    d: 'M2 34 C36 22 151 33 151 69 Q151 108 10 144',
    width: 27,
    start: 0.08,
    end: 0.24,
  },
  {
    d: 'M159 111 C180 109 202 77 183 81 C157 85 141 149 185 127 Q195 122 205 112',
    width: 19,
    start: 0.24,
    end: 0.32,
  },
  {
    d: 'M205 112 C239 76 281 15 266 13 C245 10 186 135 218 135 Q232 134 250 112',
    width: 23,
    start: 0.32,
    end: 0.46,
  },
  {
    d: 'M341 6 C341 40 273 160 310 151 Q342 141 386 62 C384 91 363 164 409 130 Q462 81 457 18',
    width: 32,
    start: 0.48,
    end: 0.69,
  },
  {
    d: 'M507 78 C484 74 443 132 466 128 Q475 127 509 96 Q489 147 530 115',
    width: 21,
    start: 0.69,
    end: 0.77,
  },
  {
    d: 'M546 80 L527 128 Q599 62 570 119 Q566 142 603 112',
    width: 22,
    start: 0.77,
    end: 0.85,
  },
  {
    d: 'M650 70 C634 49 587 128 612 117 Q624 114 653 86 C628 119 616 174 591 179 Q582 156 633 131 Q658 123 667 112',
    width: 21,
    start: 0.85,
    end: 1,
  },
];

export function Signature() {
  return (
    <button
      aria-label="Del Wang"
      className={styles.signature}
      id="signature"
      title="Del Wang"
      type="button"
    >
      <svg aria-hidden="true" viewBox="0 0 668 185">
        <mask
          fill="none"
          id="ink"
          stroke="white"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {strokes.map(({ d, width, start, end }) => (
            <path
              d={d}
              key={d}
              pathLength="1"
              strokeDasharray="1 2"
              strokeWidth={width}
            >
              <animate
                attributeName="stroke-dashoffset"
                begin="signature.mouseenter;signature.click"
                dur="1.7s"
                keyTimes={`0;${start};${end};1`}
                restart="whenNotActive"
                values="1.1;1.1;0;0"
              />
            </path>
          ))}
        </mask>
        <image height="185" href={signature.src} mask="url(#ink)" width="668" />
      </svg>
    </button>
  );
}
