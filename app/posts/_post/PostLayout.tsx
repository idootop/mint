import { BaseImage } from '@/components/Image';
import { MDXBody } from '@/components/MDX/MDXBody';
import { DetailPage } from '@/layouts/DetailPage';
import { PageFrom } from '@/utils/page/from';

import { getPost, getPostContext } from '.';
import styles from './styles.module.css';

export async function PostLayout({ path, children }) {
  const page = await getPost(path);
  if (!page) {
    return '404';
  }

  const ctx = {
    all: await getPostContext(path, { from: PageFrom.all }),
    pinned: await getPostContext(path, { from: PageFrom.pinned }),
  };

  return (
    <DetailPage ctx={ctx}>
      {page.cover && (
        <BaseImage fetchPriority="high" loading="eager" src={page.cover} />
      )}
      <h1 className={styles.title}>{page.title}</h1>
      <p className={styles.date}>{page.createAt}</p>
      <MDXBody>{children}</MDXBody>
    </DetailPage>
  );
}
