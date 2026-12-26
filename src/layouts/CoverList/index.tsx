import Link from 'next/link';
import type { ReactNode } from 'react';

import { BannerImage } from '@/components/Image/BannerImage';

import styles from './styles.module.css';

type CoverItem = {
  href: string;
  title: ReactNode;
  description?: string;
  cover?: string;
};

export function CoverList({
  items,
  variant,
}: {
  items: CoverItem[];
  variant: 'projects' | 'annual';
}) {
  const projects = variant === 'projects';
  return (
    <main className={projects ? styles.projects : undefined}>
      {items.map(({ href, title, description, cover }, index) => (
        <Link
          className={styles.item}
          href={href}
          key={href}
          prefetch={projects ? false : undefined}
          target={projects ? undefined : '_blank'}
        >
          <span className={styles.title}>{title}</span>
          {description && (
            <span className={styles.description}>{description}</span>
          )}
          {cover && (
            <BannerImage
              fetchPriority={projects && index === 0 ? 'high' : undefined}
              loading={projects && index === 0 ? 'eager' : 'lazy'}
              marginBottom="0px"
              src={cover}
            />
          )}
        </Link>
      ))}
    </main>
  );
}
