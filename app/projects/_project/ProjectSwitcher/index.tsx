'use client';

import { useEffect, useRef, useState } from 'react';

import { ProjectLinks } from './ProjectLinks';
import styles from './styles.module.css';

export const ProjectSwitcher = () => {
  const dock = useRef<HTMLElement>(null);
  const [Tabs, setTabs] = useState<typeof import('./GlassTabs').GlassTabs>();

  useEffect(() => {
    const nav = dock.current;
    if (
      !nav ||
      !('OffscreenCanvas' in window) ||
      !('WebGL2RenderingContext' in window) ||
      !('popover' in HTMLElement.prototype) ||
      !CSS.supports('color', 'light-dark(black, white)') ||
      matchMedia(
        '(prefers-reduced-transparency: reduce), (prefers-contrast: more)',
      ).matches
    ) {
      return;
    }

    const controller = new AbortController();
    const { signal } = controller;
    const load = async () => {
      if (signal.aborted) return;
      try {
        const { GlassTabs, refreshGlass } = await import('./GlassTabs');
        if (signal.aborted) return;
        // WebGL 可能被浏览器禁用。先初始化引擎，成功后再替换链接。
        refreshGlass();

        const upgrade = () => {
          if (
            signal.aborted ||
            nav.querySelector('[data-pressed], :focus-visible')
          )
            return;
          controller.abort();
          setTabs(() => GlassTabs);
        };
        // 不打断正在进行的手势或键盘操作。
        const resume = () => requestAnimationFrame(upgrade);
        nav.addEventListener('focusout', resume, { signal });
        window.addEventListener('pointerup', resume, { signal });
        window.addEventListener('pointercancel', resume, { signal });
        upgrade();
      } catch {
        // 加载失败时继续使用可直接跳转的磨砂链接。
      }
    };

    const schedule = () => {
      if (window.requestIdleCallback) {
        window.requestIdleCallback(load, { timeout: 800 });
      } else {
        setTimeout(load, 0);
      }
    };
    if (document.readyState === 'complete') schedule();
    else window.addEventListener('load', schedule, { once: true, signal });
    return () => controller.abort();
  }, []);

  return (
    <nav aria-label="项目列表" className={styles.dock} ref={dock}>
      {Tabs ? <Tabs /> : <ProjectLinks />}
    </nav>
  );
};
