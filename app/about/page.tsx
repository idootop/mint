import { MDXBody } from '@/components/MDX/MDXBody';
import { getOGMetadata } from '@/utils/metadata';

import Content from './content.mdx';
import styles from './styles.module.css';

// @ts-expect-error
export const metadata = await getOGMetadata({
  path: '/about',
  title: '关于',
  description: 'Del Wang 的个人简介',
});

export default function Page() {
  return (
    <main className={styles.page}>
      <MDXBody>
        <Content />
      </MDXBody>
    </main>
  );
}
