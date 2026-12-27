'use client';

import Link, { useLinkStatus } from 'next/link';
import { useSelectedLayoutSegment } from 'next/navigation';
import { type PointerEvent, useRef } from 'react';

import styles from './styles.module.css';

const OptionLabel = ({ children }: { children: string }) => {
  const { pending } = useLinkStatus();
  return <span aria-busy={pending}>{children}</span>;
};

export const ProjectLinks = () => {
  const segment = useSelectedLayoutSegment();
  const press = useRef<{ x: number; bounds: DOMRect } | null>(null);

  const finish = (e: PointerEvent<HTMLElement>) => {
    if (!e.isPrimary || !press.current) return;
    const { left, width, top, bottom } = press.current.bounds;
    press.current = null;
    const nav = e.currentTarget;
    const dragged = nav.dataset.pressed === 'drag';
    delete nav.dataset.pressed;
    nav.style.removeProperty('--drag');
    if (!dragged || e.type !== 'pointerup') return;
    if (e.clientY < top || e.clientY > bottom) return;
    const index = e.clientX - left < width / 2 ? 0 : 1;
    nav.querySelectorAll('a')[index].click();
  };

  return (
    <div
      className={styles.switcher}
      data-segment={segment}
      onPointerCancel={finish}
      onPointerDown={(e) => {
        if (
          !e.isPrimary ||
          e.button !== 0 ||
          e.ctrlKey ||
          e.metaKey ||
          e.shiftKey ||
          e.altKey
        ) {
          return;
        }
        const bounds = e.currentTarget.getBoundingClientRect();
        press.current = { x: e.clientX, bounds };
        e.currentTarget.dataset.pressed =
          e.clientX - bounds.left < bounds.width / 2 ? 'pinned' : 'all';
      }}
      onPointerLeave={finish}
      onPointerMove={(e) => {
        if (!e.isPrimary || !press.current) return;
        const nav = e.currentTarget;
        const { x, bounds } = press.current;
        // 只在横向拖动后接管指针，点按和纵向滚动交给浏览器。
        if (nav.dataset.pressed !== 'drag') {
          if (Math.abs(e.clientX - x) < 5) return;
          nav.setPointerCapture(e.pointerId);
          nav.dataset.pressed = 'drag';
        }
        nav.style.setProperty('--drag', `${e.clientX - bounds.left}px`);
      }}
      onPointerUp={finish}
    >
      <Link
        aria-current={segment === null ? 'page' : undefined}
        className={styles.switcherOption}
        draggable={false}
        href="/projects"
        prefetch={segment === null ? false : null}
      >
        <OptionLabel>精选</OptionLabel>
      </Link>
      <Link
        aria-current={segment === 'all' ? 'page' : undefined}
        className={styles.switcherOption}
        draggable={false}
        href="/projects/all"
        prefetch={segment === 'all' ? false : null}
      >
        <OptionLabel>全部</OptionLabel>
      </Link>
    </div>
  );
};
