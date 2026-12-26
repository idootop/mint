import { GroupedList } from '@/layouts/GroupedList';
import { getOGMetadata } from '@/utils/metadata';
import { getPageLinkWithFrom, PageFrom } from '@/utils/page/from';

import { getPostsGroupedByYear, getPostsPinned, type Post } from './_post';

// @ts-expect-error
export const metadata = await getOGMetadata({
  path: '/posts',
  title: '博客',
});

function postGroup(title: string, posts: Post[], from = PageFrom.all) {
  return {
    title,
    items: posts.map(({ path, title, createAt }) => ({
      href: getPageLinkWithFrom({ path, from }),
      title,
      date:
        from === PageFrom.pinned
          ? createAt.replaceAll('-', '.')
          : createAt.slice(5),
    })),
  };
}

export default async function Page() {
  const pinned = await getPostsPinned();
  const years = await getPostsGroupedByYear();
  return (
    <GroupedList
      groups={[
        postGroup('Pinned', pinned, PageFrom.pinned),
        ...years.map(({ year, posts }) =>
          postGroup(
            year,
            posts.filter((post) => !post.hidden),
          ),
        ),
      ]}
    />
  );
}
