'use client';

import { glassDrawn } from '@glass-hq/liquid-glass';
import {
  GlassSegmented,
  GlassSegmentedItem,
} from '@glass-hq/liquid-glass/react';
import { useRouter, useSelectedLayoutSegment } from 'next/navigation';
import { startTransition, useEffect, useOptimistic, useState } from 'react';

import styles from './styles.module.css';

export { refreshGlass } from '@glass-hq/liquid-glass';

export const GlassTabs = () => {
  const router = useRouter();
  const all = useSelectedLayoutSegment() === 'all';
  const [value, select] = useOptimistic(all ? '/projects/all' : '/projects');
  const [drawn, setDrawn] = useState(false);

  useEffect(() => {
    glassDrawn().then(() => setDrawn(true));
  }, []);

  useEffect(() => {
    router.prefetch(all ? '/projects' : '/projects/all');
  }, [all, router]);

  return (
    <GlassSegmented
      aria-label="项目列表"
      className={styles.glass}
      data-loading={!drawn || undefined}
      glass
      kind="tabs"
      onTouchMoveCapture={(e) => {
        // 玻璃控件长按后会取消默认手势，双指缩放交给浏览器处理。
        if (e.touches.length > 1) e.stopPropagation();
      }}
      onValueChange={(href) => {
        startTransition(() => {
          select(href);
          router.push(href);
        });
      }}
      value={value}
    >
      <GlassSegmentedItem value="/projects">精选</GlassSegmentedItem>
      <GlassSegmentedItem value="/projects/all">全部</GlassSegmentedItem>
    </GlassSegmented>
  );
};
