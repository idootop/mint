'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';

import { Column } from '@/common/components/Flex';
import type { PageMetadata } from '@/utils/page';
import { getPageLinkWithFrom, PageFrom } from '@/utils/page/from';

import type { DetailContext } from '.';
import styles from './styles.module.css';

export function PageNavigation({ ctx }: { ctx: DetailContext }) {
  const from =
    useSearchParams().get('from') === PageFrom.pinned
      ? PageFrom.pinned
      : PageFrom.all;
  const { previous, next } = ctx[from];
  if (!previous && !next) return null;

  return (
    <Column className={styles.footer}>
      {previous && <NavItem from={from} label="Previous" page={previous} />}
      {next && <NavItem from={from} label="Next" page={next} />}
    </Column>
  );
}

function NavItem({
  label,
  page,
  from,
}: {
  label: string;
  page: PageMetadata;
  from: PageFrom;
}) {
  const href = getPageLinkWithFrom({ path: page.path, from });
  return (
    <Column className={styles.footerLink}>
      <span className={styles.footerLabel}>{label}</span>
      <Link href={href}>{page.title}</Link>
    </Column>
  );
}
