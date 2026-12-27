'use client';

import { useEffect, useRef, useState } from 'react';

// 首次进入视口后停止观察，滚出视口时保留已加载的资源。
export function useIntersection<T extends Element = HTMLElement>({
  enabled = true,
  root,
  rootMargin,
  scrollMargin,
  threshold = 0.0001,
}: IntersectionObserverInit & { enabled?: boolean } = {}) {
  const intersectionRef = useRef<T>(null);
  const [isIntersected, setIsIntersected] = useState(false);
  // 调用方内联传入数组时，按阈值内容判断是否需要重新观察。
  const thresholds = Array.isArray(threshold) ? threshold.join(',') : threshold;

  useEffect(() => {
    const element = intersectionRef.current;
    if (!enabled || isIntersected || !element) return;
    if (typeof IntersectionObserver === 'undefined') {
      setIsIntersected(true);
      return;
    }

    let observer: IntersectionObserver;
    const observe = () => {
      // 超长竖屏视频可能永远无法显示自身的一半，按能容纳的高度计算。
      const height = element.getBoundingClientRect().height;
      const viewport =
        root instanceof Element ? root.clientHeight : window.innerHeight;
      const ratio = height > viewport ? viewport / height : 1;
      const values = String(thresholds)
        .split(',')
        .map((value) => Number(value) * ratio);
      const minimum = Math.min(...values);
      observer?.disconnect();
      observer = new IntersectionObserver(
        (entries) => {
          // 首次回调即使未达到 threshold，isIntersecting 也可能为 true。
          if (
            entries.some(
              (entry) =>
                entry.isIntersecting && entry.intersectionRatio >= minimum,
            )
          ) {
            setIsIntersected(true);
          }
        },
        { root, rootMargin, scrollMargin, threshold: values },
      );
      observer.observe(element);
    };
    observe();
    window.addEventListener('resize', observe);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', observe);
    };
  }, [enabled, isIntersected, root, rootMargin, scrollMargin, thresholds]);

  return { intersectionRef, isIntersected };
}
