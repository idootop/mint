import type { BoxProps } from '@/common/components/Box';

import { getIconProps } from '.';
import styles from './IconLogo.module.css';

const whiskers = 'M14 103L3 102M15 109L5 113M95 103L110 101M95 110L106 114';

export function IconLogo(p: BoxProps) {
  return (
    <svg
      {...getIconProps(p)}
      aria-label="Del Wang"
      fill="#18191f"
      overflow="visible"
      role="img"
      stroke="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      viewBox="0 26 116 116"
    >
      <g className={styles.head}>
        <g transform="rotate(-8 57 90)">
          <path
            className={styles.rim}
            d={whiskers}
            fill="none"
            strokeWidth="10"
          />
          <path
            className={styles.rim}
            d="M10 90L14 51Q17 40 26 47L47 64Q56 61 67 64L91 45Q98 39 101 52L105 93C111 144 0 141 10 90Z"
            paintOrder="stroke fill"
            strokeWidth="5.2"
          />
          <path d={whiskers} fill="none" stroke="#18191f" strokeWidth="4.8" />
          <g className={styles.eyes}>
            <ellipse cx="32" cy="94" fill="white" rx="13.5" ry="16.5" />
            <ellipse cx="72" cy="94" fill="white" rx="13.5" ry="16.5" />
            <circle cx="28.5" cy="99" r="7.5" />
            <circle cx="68.5" cy="99" r="7.5" />
          </g>
          <path d="M46 114L53 113L49 121Z" fill="white" />
        </g>
      </g>
    </svg>
  );
}
