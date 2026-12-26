import { CoverList } from '@/layouts/CoverList';
import { getOGMetadata } from '@/utils/metadata';

import echo from './images/2026.jpg';
import dazi from './images/dazi.jpg';
import ifa from './images/ifa.jpg';
import wuhan from './images/wuhan.jpg';

// @ts-expect-error
export const metadata = await getOGMetadata({
  path: '/2026',
  title: '请回答 2026',
  description: '我的 2026 年度总结',
});

export default function Page() {
  return (
    <CoverList
      items={[
        {
          title: '请回答 2026（现实）',
          href: '/posts/2026/year-end-review',
          cover: echo.src,
        },
        {
          title: 'IFA篇',
          href: 'https://www.bilibili.com/video/BV1fXsa6WEsC',
          cover: ifa.src,
        },
        {
          title: '武汉篇',
          href: 'https://www.bilibili.com/video/BV1uLyLzWE5M',
          cover: wuhan.src,
        },
        {
          title: '饭搭子篇',
          href: 'https://www.bilibili.com/video/BV1hR1czWE11',
          cover: dazi.src,
        },
      ]}
      variant="annual"
    />
  );
}
