import type { MDXComponents } from 'mdx/types';

import * as audio from '@/components/Audio';
import { CodeCard } from '@/components/Code/CodeCard';
import * as images from '@/components/Image';
import { RawImage } from '@/components/Image/RawImage';
import { LinkExternal } from '@/components/MDX/LinkExternal';
import * as video from '@/components/Video';
import { BilibiliVideo } from '@/components/Video/BilibiliVideo';

export function useMDXComponents(): MDXComponents {
  return {
    ...images,
    ...audio,
    ...video,
    RawImage,
    BilibiliVideo,

    a: LinkExternal,
    pre: CodeCard,
    img: images.BaseImage,
  } satisfies MDXComponents;
}
