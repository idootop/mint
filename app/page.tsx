import { Background } from '@/layouts/Home/Background';
import { getOGMetadata } from '@/utils/metadata';

// @ts-expect-error
export const metadata = await getOGMetadata({
  path: '/',
  title: 'Del Wang',
  description: 'Where the heart leads, the way follows.',
});

export default function Index() {
  return <Background />;
}
