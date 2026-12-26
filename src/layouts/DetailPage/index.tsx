import { type ReactNode, Suspense } from 'react';

import type { PageContext, PageMetadata } from '@/utils/page';
import type { PageFrom } from '@/utils/page/from';

import { PageNavigation } from './PageNavigation';
import styles from './styles.module.css';

export type DetailContext = Record<PageFrom, PageContext<PageMetadata>>;

export function DetailPage({
  children,
  ctx,
}: {
  children: ReactNode;
  ctx: DetailContext;
}) {
  return (
    <main className={styles.page}>
      {children}
      <Suspense>
        <PageNavigation ctx={ctx} />
      </Suspense>
    </main>
  );
}
