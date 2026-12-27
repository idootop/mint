import { useEffect, useRef } from 'react';

// 静态导出固定了 buildId，预取和历史导航可能完全不发请求。
// manifest.json 在页面和资源就位后才发布，只读响应头即可发现跨版本导航。
export const useDeploymentCheck = (pathname: string) => {
  const version = useRef<string | null>(null);

  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !pathname) return;

    let pending: AbortController | undefined;
    const check = async () => {
      // 后台打开的标签页也要先记下版本，否则切回时可能把新版当成初始版本。
      if (pending || (document.hidden && version.current)) return;
      const controller = new AbortController();
      pending = controller;
      const timeout = window.setTimeout(() => controller.abort(), 5000);
      try {
        const response = await fetch('/manifest.json', {
          method: 'HEAD',
          cache: 'no-store',
          redirect: 'error',
          signal: controller.signal,
        });
        if (response.status !== 200 || controller.signal.aborted) return;
        // Nginx 压缩时同一个文件的 ETag 可能带 W/ 前缀。
        const current =
          response.headers.get('ETag')?.replace(/^W\//, '') ||
          response.headers.get('Last-Modified');
        if (!current) return;
        if (!version.current) {
          version.current = current;
        } else if (version.current !== current && !document.hidden) {
          window.location.reload();
        }
      } catch {
        // 离线或请求超时不打断浏览，下次导航或切回标签页再检查。
      } finally {
        window.clearTimeout(timeout);
        pending = undefined;
      }
    };
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) void check();
    };

    void check();
    document.addEventListener('visibilitychange', check);
    window.addEventListener('pageshow', onPageShow);
    return () => {
      pending?.abort();
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('pageshow', onPageShow);
    };
  }, [pathname]);
};
