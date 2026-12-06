import { AnnualSummary } from '@/layouts/AnnualSummary';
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
    <AnnualSummary
      items={[
        {
          name: '请回答 2026（现实）',
          path: '/posts/2026/year-end-review',
          cover: echo.src,
        },
        {
          name: 'IFA篇',
          path: 'https://www.bilibili.com/video/BV1fXsa6WEsC',
          cover: ifa.src,
        },
        {
          name: '武汉篇',
          path: 'https://www.bilibili.com/video/BV1uLyLzWE5M',
          cover: wuhan.src,
        },
        {
          name: '饭搭子篇',
          path: 'https://www.bilibili.com/video/BV1hR1czWE11',
          cover: dazi.src,
        },
      ]}
    />
  );
}
