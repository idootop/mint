'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { MouseEvent } from 'react';

import { Expand, Row } from '@/common/components/Flex';
import { IconGithub } from '@/components/Icon/IconGithub';
import { IconLogo } from '@/components/Icon/IconLogo';

import { useDeploymentCheck } from '../hooks/useDeploymentCheck';
import { kHeaderHeight } from './sizes';
import styles from './styles.module.css';

// 项目列表页优先预取另一个列表，避免顶部导航占用弱网带宽。
const getNavPrefetch = (path: string) =>
  path === '/' || /^\/projects(?:\/all)?\/?$/.test(path) ? false : null;

function greet({ currentTarget }: MouseEvent<HTMLAnchorElement>) {
  currentTarget.dataset.greeting = '';
  // 悬停中点击或连续轻点时，从头播放。
  for (const animation of currentTarget.getAnimations({ subtree: true })) {
    animation.currentTime = 0;
  }
}

export const Header = () => {
  const currentPath = usePathname() ?? '';
  useDeploymentCheck(currentPath);
  const isHome = currentPath === '/';
  return (
    <>
      <header className={styles.header} id="header">
        <Row
          style={{
            margin: '0 auto',
            padding: '0 var(--page-padding)',
            height: kHeaderHeight,
            maxWidth: 'var(--page-width)',
          }}
        >
          <Link
            aria-label="首页"
            className={styles.home}
            href="/"
            onAnimationEnd={({ currentTarget }) => {
              delete currentTarget.dataset.greeting;
            }}
            onClick={greet}
            onMouseEnter={greet}
            prefetch={getNavPrefetch(currentPath)}
          >
            <IconLogo size={38} />
          </Link>
          <Expand justifyContent="center" width="100%">
            <LinkItem href="/projects">项目</LinkItem>
            <LinkItem href="/posts">博客</LinkItem>
            <LinkItem href="/about">关于</LinkItem>
          </Expand>
          <Link
            className={styles.github}
            href="https://github.com/idootop"
            target="_blank"
          >
            <IconGithub />
          </Link>
        </Row>
      </header>
      <div
        style={{
          height: isHome ? 0 : kHeaderHeight,
        }}
      ></div>
    </>
  );
};

const LinkItem = (props: { href: string; children: any }) => {
  const { href, children } = props;
  const currentPath = usePathname() ?? '';
  const active =
    href === '/' ? currentPath === '/' : currentPath.startsWith(href);
  return (
    <Link
      className={styles.link}
      data-active={active}
      href={href}
      prefetch={getNavPrefetch(currentPath)}
      style={{
        fontSize: '16px',
        fontWeight: active ? 'bold' : undefined,
      }}
    >
      {children}
    </Link>
  );
};
