import { Background } from '@/layouts/Home/Background';
import { getOGMetadata } from '@/utils/metadata';

// @ts-expect-error
export const metadata = await getOGMetadata({
  path: '/',
  title: 'Del Wang',
  description: '让科技充满爱（AI）',
});

export default function Index() {
  return <Background />;
}
