import Link from 'next/link';
import type { ComponentPropsWithoutRef } from 'react';

import { kSiteMetadata } from '@/utils/metadata';

const siteURL = new URL(kSiteMetadata.home);

export function LinkExternal({
  href = '#',
  target,
  rel,
  ...props
}: ComponentPropsWithoutRef<'a'>) {
  const url = URL.parse(href, siteURL);
  const isWeb = url?.protocol === 'https:' || url?.protocol === 'http:';
  const external = isWeb && url.origin !== siteURL.origin;
  const linkTarget = target ?? (external ? '_blank' : undefined);

  // 只有站内页面需要 Next.js 的预取和客户端导航。
  if (
    isWeb &&
    !external &&
    !href.startsWith('#') &&
    props.download == null &&
    !target
  ) {
    return <Link href={href} rel={rel} {...props} />;
  }
  return (
    <a
      href={href}
      rel={rel ?? (linkTarget === '_blank' ? 'noopener noreferrer' : undefined)}
      target={linkTarget}
      {...props}
    />
  );
}
