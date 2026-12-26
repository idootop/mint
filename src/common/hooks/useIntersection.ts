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

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setIsIntersected(true);
        }
      },
      {
        root,
        rootMargin,
        scrollMargin,
        threshold:
          typeof thresholds === 'string'
            ? thresholds.split(',').map(Number)
            : thresholds,
      },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [enabled, isIntersected, root, rootMargin, scrollMargin, thresholds]);

  return { intersectionRef, isIntersected };
}
