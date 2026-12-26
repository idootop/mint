'use client';

import Link, { useLinkStatus } from 'next/link';

import { Row } from '@/common/components/Flex';
import { PageFrom } from '@/utils/page/from';

import styles from './styles.module.css';

const OptionLabel = ({ children }: { children: string }) => {
  const { pending } = useLinkStatus();
  return <span aria-busy={pending}>{children}</span>;
};

export const ProjectSwitcher = ({ from }: { from: PageFrom }) => {
  return (
    <Row className={styles.switcher}>
      <Link
        aria-current={from === PageFrom.pinned ? 'page' : undefined}
        className={styles.switcherOption}
        href="/projects"
        prefetch={from === PageFrom.pinned ? false : null}
      >
        <OptionLabel>精选</OptionLabel>
      </Link>
      <Link
        aria-current={from === PageFrom.all ? 'page' : undefined}
        className={styles.switcherOption}
        href="/projects/all"
        prefetch={from === PageFrom.all ? false : null}
      >
        <OptionLabel>全部</OptionLabel>
      </Link>
    </Row>
  );
};
