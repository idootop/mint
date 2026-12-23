'use client';

import Link from 'next/link';
import { type CSSProperties, useEffect, useRef } from 'react';

import { kFooterHeight } from '@/layouts/sizes';

import { Hello } from '../Hello';
import { animateRocks, tracks } from './motion';
import { RockShapes } from './Rock';
import styles from './styles.module.css';

export function Background() {
  const field = useRef<HTMLDivElement>(null);

  useEffect(() => animateRocks(field.current!), []);

  return (
    <main
      className={styles.background}
      style={{ height: `calc(100% - ${kFooterHeight}px)` }}
    >
      <Hello />
      <RockShapes />
      <div aria-hidden="true" className={styles.field} ref={field}>
        {tracks.map(([lane, y, diameter, period], index) => (
          <div
            className={styles.rock}
            key={lane}
            style={
              {
                '--lane': Math.abs(lane),
                '--side': Math.sign(lane),
                '--size': diameter,
                '--period': `${period}s`,
                '--delay': `${(((y - 1.18) * period) / 1.36).toFixed(4)}s`,
                filter:
                  diameter < 50
                    ? 'contrast(.36) brightness(1.47)'
                    : diameter < 90
                      ? 'contrast(.64) brightness(1.22)'
                      : undefined,
                zIndex: diameter,
              } as CSSProperties
            }
          >
            <svg aria-hidden="true">
              <use href={`#rock-${(index % 3) + 1}`} />
            </svg>
            {diameter >= 50 && <canvas />}
          </div>
        ))}
      </div>
      <Link
        aria-label="查看项目"
        className={styles.projects}
        href="/projects"
        prefetch={false}
      />
    </main>
  );
}
