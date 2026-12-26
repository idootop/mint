import { GroupedList } from '@/layouts/GroupedList';
import { getOGMetadata } from '@/utils/metadata';

import {
  getProjectCategoryName,
  getProjectsGroupedByCategory,
} from '../../_project';

// @ts-expect-error
export const metadata = await getOGMetadata({
  path: '/projects/all',
  title: '全部项目',
});

export default async function Page() {
  const categories = await getProjectsGroupedByCategory();
  return (
    <GroupedList
      groups={categories.map(({ category, projects }) => ({
        id: category,
        title: getProjectCategoryName(category),
        items: projects
          .filter((project) => !project.hidden)
          .map(({ path, emoji, title, createAt, description }) => ({
            href: path,
            title: `${emoji} ${title}`,
            date: createAt.replaceAll('-', '.'),
            description,
          })),
      }))}
    />
  );
}
