import { CoverList } from '@/layouts/CoverList';
import { getOGMetadata } from '@/utils/metadata';
import { getPageLinkWithFrom, PageFrom } from '@/utils/page/from';

import { getProjectsPinned } from '../_project';

// @ts-expect-error
export const metadata = await getOGMetadata({
  path: '/projects',
  title: '精选项目',
});

export default async function Page() {
  const items = (await getProjectsPinned())
    .filter((project) => !project.hidden)
    .map(({ path, emoji, title, description, cover }) => ({
      href: getPageLinkWithFrom({ path, from: PageFrom.pinned }),
      title: (
        <>
          {emoji} {title}
        </>
      ),
      description,
      cover,
    }));
  return <CoverList items={items} variant="projects" />;
}
