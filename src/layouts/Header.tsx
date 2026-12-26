'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { Expand, Row } from '@/common/components/Flex';
import { IconGithub } from '@/components/Icon/IconGithub';
import { IconLogo } from '@/components/Icon/IconLogo';

import { kHeaderHeight, kPageMaxWidth, kPagePadding } from './sizes';
import styles from './styles.module.css';
import { useDeploymentCheck } from './useDeploymentCheck';

// 项目列表页优先预取另一个列表，避免顶部导航占用弱网带宽。
const getNavPrefetch = (path: string) =>
  path === '/' || /^\/projects(?:\/all)?\/?$/.test(path) ? false : null;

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
            padding: `0 ${kPagePadding}px`,
            height: kHeaderHeight,
            maxWidth: kPageMaxWidth,
          }}
        >
          <Link href="/" prefetch={getNavPrefetch(currentPath)}>
            <IconLogo borderRadius="50%" />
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
