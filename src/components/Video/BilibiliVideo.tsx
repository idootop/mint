'use client';

import { useIntersection } from '@/common/hooks/useIntersection';

export function BilibiliVideo({
  bvid,
  style,
  autoplay = false,
  aspectRatio = 16 / 9,
}: {
  bvid?: string;
  autoplay?: boolean;
  aspectRatio?: React.CSSProperties['aspectRatio'];
  style?: React.CSSProperties;
}) {
  const { intersectionRef, isIntersected } = useIntersection<HTMLIFrameElement>(
    {
      rootMargin: '200px 0px',
    },
  );
  const src = `//player.bilibili.com/player.html?isOutside=true&bvid=${bvid}&autoplay=${autoplay ? 1 : 0}`;
  return (
    <iframe
      allowFullScreen={true}
      // @ts-expect-error
      border="0"
      frameBorder="no"
      framespacing="0"
      loading="lazy"
      ref={intersectionRef}
      scrolling="no"
      src={isIntersected ? src : undefined}
      style={{
        width: '100%',
        aspectRatio,
        ...style,
      }}
      title="哔哩哔哩视频"
    />
  );
}
